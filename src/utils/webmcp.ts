import React, { useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { CategorySlug, PolicyTopic } from '../types/store';
import { getProductAvailability, getProductMoq, getProductPackSize } from './wholesale';

interface WebMCPToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface WebMCPRegistrationHandle {
  unregister?: () => void;
}

interface ModelContextLike {
  registerTool?: (
    tool: WebMCPToolDefinition,
    options?: { signal?: AbortSignal }
  ) => WebMCPRegistrationHandle | void;
  unregisterTool?: (name: string) => void;
  provideContext?: (context: { tools: WebMCPToolDefinition[] }) => void;
  clearContext?: () => void;
}

declare global {
  interface Navigator {
    modelContext?: ModelContextLike;
  }
}

const VALID_POLICY_TOPICS = new Set<PolicyTopic>(['shipping', 'returns', 'privacy', 'terms']);
const VALID_CATEGORIES = new Set<CategorySlug>([
  'all',
  'stitched-suits',
  'unstitched-suits',
  'indo-western',
  'new-arrivals',
  'best-sellers',
  'designer-suits',
  'party-wear',
  'festive-collection',
  'casual-wear',
]);

function asTextResult(payload: unknown) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

/**
 * Registers W3C WebMCP tools against `navigator.modelContext` when available.
 * Gives AI agents structured access to SWARGRANI's live wholesale catalogue,
 * navigation, bag actions, INR pricing, and trade policy/contact details.
 */
export const WebMCPRegistrar: React.FC = () => {
  const store = useStore();
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.modelContext) return;
    const mc = navigator.modelContext;
    const controller = new AbortController();
    const registeredHandles: WebMCPRegistrationHandle[] = [];

    const tools: WebMCPToolDefinition[] = [
      {
        name: 'search_wholesale_catalog',
        description:
          'Search SWARGRANI wholesale B2B Indo-Western, stitched, and unstitched suit sets. Returns live INR prices, SKUs, MOQ, pack size, stock availability, and URLs.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Optional keyword (name, SKU, fabric, work type, color).' },
            category: {
              type: 'string',
              description:
                'Optional category slug: all, stitched-suits, unstitched-suits, indo-western, designer-suits, party-wear, festive-collection, casual-wear.',
            },
            maxPriceInr: { type: 'number', description: 'Optional maximum wholesale unit price in INR.' },
            limit: { type: 'number', description: 'Maximum results to return (default 12, max 30).' },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        execute: (input) => {
          const s = storeRef.current;
          const q = typeof input.query === 'string' ? input.query.trim().toLowerCase() : '';
          const category = typeof input.category === 'string' ? input.category.trim() : 'all';
          const maxPrice =
            typeof input.maxPriceInr === 'number' && Number.isFinite(input.maxPriceInr)
              ? input.maxPriceInr
              : Infinity;
          const limit = Math.min(
            Math.max(typeof input.limit === 'number' && Number.isFinite(input.limit) ? Math.floor(input.limit) : 12, 1),
            30
          );

          const matches = s.publishedProducts
            .filter((p) => {
              if (category && category !== 'all') {
                if (category === 'new-arrivals' && !p.isNewArrival) return false;
                if (category === 'best-sellers' && !p.bestSeller) return false;
                if (
                  category !== 'new-arrivals' &&
                  category !== 'best-sellers' &&
                  p.category !== category
                ) {
                  return false;
                }
              }
              if (p.discountPrice > maxPrice) return false;
              if (q) {
                const hay = [
                  p.name,
                  p.sku,
                  p.categoryLabel,
                  p.subcategory,
                  p.fabric,
                  p.workType,
                  p.occasion,
                  ...p.colors.map((c) => c.name),
                ]
                  .join(' ')
                  .toLowerCase();
                if (!hay.includes(q)) return false;
              }
              return true;
            })
            .slice(0, limit)
            .map((p) => {
              const avail = getProductAvailability(p);
              return {
                id: p.id,
                sku: p.sku,
                slug: p.slug,
                name: p.name,
                category: p.categoryLabel,
                fabric: p.fabric,
                priceInr: p.discountPrice,
                mrpInr: p.price,
                currency: 'INR',
                moq: getProductMoq(p),
                packSize: getProductPackSize(p),
                inStock: avail.hasReadyStock,
                isPreOrder: avail.isPreOrder,
                stockQuantity: p.stockQuantity,
                url: `${window.location.origin}/product/${encodeURIComponent(p.slug)}`,
              };
            });

          return asTextResult({
            totalPublished: s.publishedProducts.length,
            returned: matches.length,
            currency: 'INR',
            wholesaleOnly: true,
            freeShippingThresholdInr: s.storeSettings.freeShippingThresholdInr || 4999,
            flatShippingFeeInr: s.storeSettings.flatShippingFeeInr || 250,
            codMaxOrderInr: s.storeSettings.codMaxOrderInr || 50000,
            products: matches,
          });
        },
      },
      {
        name: 'get_product_details',
        description:
          'Fetch full wholesale specifications, colors, sizes, MOQ, pack size, stock, and INR pricing for a SWARGRANI product by slug or SKU.',
        inputSchema: {
          type: 'object',
          properties: {
            slugOrSku: { type: 'string', description: 'Product slug or SKU.' },
          },
          required: ['slugOrSku'],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        execute: (input) => {
          const needle = typeof input.slugOrSku === 'string' ? input.slugOrSku.trim().toLowerCase() : '';
          const s = storeRef.current;
          const prod = s.publishedProducts.find(
            (p) => p.slug.toLowerCase() === needle || p.sku.toLowerCase() === needle
          );
          if (!prod) {
            return asTextResult({ found: false, message: `No published product matched "${needle}".` });
          }
          const avail = getProductAvailability(prod);
          return asTextResult({
            found: true,
            id: prod.id,
            sku: prod.sku,
            slug: prod.slug,
            name: prod.name,
            subtitle: prod.subtitle,
            description: prod.description,
            category: prod.categoryLabel,
            subcategory: prod.subcategory,
            fabric: prod.fabric,
            workType: prod.workType,
            occasion: prod.occasion,
            priceInr: prod.discountPrice,
            mrpInr: prod.price,
            currency: 'INR',
            moq: getProductMoq(prod),
            packSize: getProductPackSize(prod),
            colors: prod.colors.map((c) => c.name),
            sizes: prod.sizes,
            inStock: avail.hasReadyStock,
            isPreOrder: avail.isPreOrder,
            stockQuantity: prod.stockQuantity,
            url: `${window.location.origin}/product/${encodeURIComponent(prod.slug)}`,
          });
        },
      },
      {
        name: 'navigate_storefront',
        description:
          'Navigate the SWARGRANI storefront to a specific page (home, wholesale-info, about, contact, blog, privacy, terms, shipping, returns, category, or product).',
        inputSchema: {
          type: 'object',
          properties: {
            page: {
              type: 'string',
              enum: [
                'home',
                'wholesale-info',
                'about',
                'contact',
                'blog',
                'privacy',
                'terms',
                'shipping',
                'returns',
                'category',
                'product',
              ],
            },
            slug: {
              type: 'string',
              description: 'Required when page is category or product.',
            },
          },
          required: ['page'],
          additionalProperties: false,
        },
        execute: (input) => {
          const s = storeRef.current;
          const page = String(input.page || '').trim();
          const slug = typeof input.slug === 'string' ? input.slug.trim() : '';

          if (page === 'home') {
            s.navigateToHome();
            return asTextResult({ navigatedTo: '/' });
          }
          if (page === 'wholesale-info') {
            s.navigateToWholesaleInfo();
            return asTextResult({ navigatedTo: '/wholesale-info' });
          }
          if (page === 'about') {
            s.navigateToAbout();
            return asTextResult({ navigatedTo: '/about' });
          }
          if (page === 'contact') {
            s.navigateToContact();
            return asTextResult({ navigatedTo: '/contact' });
          }
          if (page === 'blog') {
            s.navigateToBlogs();
            return asTextResult({ navigatedTo: '/blog' });
          }
          if (VALID_POLICY_TOPICS.has(page as PolicyTopic)) {
            s.navigateToPolicy(page as PolicyTopic);
            return asTextResult({ navigatedTo: `/${page}` });
          }
          if (page === 'category') {
            const cat = (VALID_CATEGORIES.has(slug as CategorySlug) ? slug : 'all') as CategorySlug;
            s.navigateToCategory(cat);
            return asTextResult({ navigatedTo: `/category/${cat}` });
          }
          if (page === 'product' && slug) {
            s.navigateToProduct(slug);
            return asTextResult({ navigatedTo: `/product/${slug}` });
          }
          return asTextResult({ error: `Unsupported navigation target "${page}".` });
        },
      },
      {
        name: 'add_wholesale_lot_to_bag',
        description:
          'Add a published wholesale product lot to the shopping bag while enforcing minimum order quantity (MOQ) and pack size.',
        inputSchema: {
          type: 'object',
          properties: {
            slugOrSku: { type: 'string', description: 'Product slug or SKU.' },
            size: { type: 'string', description: 'Optional size; defaults to the first available size.' },
            color: { type: 'string', description: 'Optional color name; defaults to the first available color.' },
            quantity: { type: 'number', description: 'Requested quantity in pieces (rounded up to MOQ/pack size).' },
          },
          required: ['slugOrSku'],
          additionalProperties: false,
        },
        execute: (input) => {
          const s = storeRef.current;
          const needle = typeof input.slugOrSku === 'string' ? input.slugOrSku.trim().toLowerCase() : '';
          const prod = s.publishedProducts.find(
            (p) => p.slug.toLowerCase() === needle || p.sku.toLowerCase() === needle
          );
          if (!prod) {
            return asTextResult({ ok: false, message: `Product "${needle}" not found.` });
          }
          const size =
            (typeof input.size === 'string' && prod.sizes.find((sz) => sz.toLowerCase() === input.size!.toString().toLowerCase())) ||
            prod.sizes[0] ||
            'Free Size';
          const color =
            (typeof input.color === 'string' &&
              prod.colors.find((c) => c.name.toLowerCase() === input.color!.toString().toLowerCase())) ||
            prod.colors[0] || { name: 'Standard', hex: '#5A1424' };
          const moq = getProductMoq(prod);
          const requested =
            typeof input.quantity === 'number' && Number.isFinite(input.quantity) && input.quantity > 0
              ? Math.floor(input.quantity)
              : moq;

          s.addToBag(prod, size, color, requested, false);
          return asTextResult({
            ok: true,
            sku: prod.sku,
            name: prod.name,
            size,
            color: color.name,
            moq,
            requestedQuantity: requested,
            unitPriceInr: prod.discountPrice,
          });
        },
      },
      {
        name: 'get_store_contact_and_policies',
        description:
          'Return SWARGRANI trade desk contact details, Kolkata address, emergency phone, INR shipping/COD thresholds, and official policy URLs.',
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true },
        execute: () => {
          const s = storeRef.current;
          const origin = window.location.origin;
          return asTextResult({
            brandName: s.storeSettings.brandName || 'SWARGRANI',
            wholesaleOnly: true,
            currency: 'INR',
            address:
              s.storeSettings.businessAddress ||
              'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087',
            primaryPhone: s.storeSettings.supportPhone || '+91 8479006624',
            landlinePhone: '033-4643-6130',
            emergencyPhone: '+91 6290465115',
            emergencyPhoneNote: 'Please call on Primary number first, then this number.',
            email: s.storeSettings.supportEmail || 'order@swargrani.com',
            freeShippingThresholdInr: s.storeSettings.freeShippingThresholdInr || 4999,
            flatShippingFeeInr: s.storeSettings.flatShippingFeeInr || 250,
            codEnabled: s.storeSettings.codEnabled !== false,
            codMaxOrderInr: s.storeSettings.codMaxOrderInr || 50000,
            policies: {
              wholesaleInfo: `${origin}/wholesale-info`,
              about: `${origin}/about`,
              contact: `${origin}/contact`,
              shipping: `${origin}/shipping`,
              returns: `${origin}/returns`,
              privacy: `${origin}/privacy`,
              terms: `${origin}/terms`,
            },
            profiles: [
              s.storeSettings.instagramUrl || 'https://instagram.com/swargrani',
              s.storeSettings.facebookUrl || 'https://facebook.com/swargrani',
              'https://pinterest.com/swargrani',
            ],
          });
        },
      },
    ];

    try {
      if (typeof mc.registerTool === 'function') {
        for (const tool of tools) {
          const handle = mc.registerTool(tool, { signal: controller.signal });
          if (handle) registeredHandles.push(handle);
        }
      } else if (typeof mc.provideContext === 'function') {
        mc.provideContext({ tools });
      }
    } catch {
      // Ignore WebMCP registration errors on partial/experimental implementations
    }

    return () => {
      controller.abort();
      try {
        for (const handle of registeredHandles) {
          handle.unregister?.();
        }
        if (typeof mc.unregisterTool === 'function') {
          for (const tool of tools) {
            mc.unregisterTool(tool.name);
          }
        }
        if (typeof mc.clearContext === 'function' && typeof mc.registerTool !== 'function') {
          mc.clearContext();
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  return null;
};
