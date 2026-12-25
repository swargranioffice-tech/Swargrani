import { formatInr } from '../data/seedCatalog';
import { Product } from '../types/store';
import { getProductMoq } from './wholesale';

type ShareableProduct = Pick<
  Product,
  'slug' | 'name' | 'sku' | 'discountPrice' | 'minOrderQty' | 'packSize' | 'fabric'
>;

export function isPrivateDevPreviewOrigin(): boolean {
  if (typeof window === 'undefined' || !window.location.origin) return false;
  return /^https:\/\/ais-dev-/i.test(window.location.origin);
}

export function getPublicShareOrigin(): string {
  if (typeof window === 'undefined' || !window.location.origin) {
    return 'https://swargrani.com';
  }
  const origin = window.location.origin.replace(/\/+$/, '');
  // AI Studio dev preview URLs (ais-dev-*) are private to the owner and fail to open for buyers;
  // map them to the public shared URL (ais-pre-*) automatically.
  if (/^https:\/\/ais-dev-/i.test(origin)) {
    return origin.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
  }
  return origin;
}

export function buildProductShareUrl(slug: string): string {
  const cleanSlug = encodeURIComponent(slug.trim());
  return `${getPublicShareOrigin()}/product/${cleanSlug}`;
}

export function buildProductShareText(product: ShareableProduct): string {
  const url = buildProductShareUrl(product.slug);
  const moq = getProductMoq(product);
  const rate = formatInr(product.discountPrice);
  const parts = [
    `${product.name} (${product.sku})`,
    `Wholesale: ${rate}/pc · MOQ ${moq} pcs`,
  ];
  if (product.fabric && product.fabric.trim()) {
    parts.push(`Fabric: ${product.fabric.trim()}`);
  }
  return `${parts.join('\n')}\n${url}`;
}

export function buildWhatsAppShareUrl(product: ShareableProduct): string {
  return `https://wa.me/?text=${encodeURIComponent(buildProductShareText(product))}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for restricted iframe contexts
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareOrCopyProduct(
  product: ShareableProduct
): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = buildProductShareUrl(product.slug);
  const moq = getProductMoq(product);
  const text = `${product.name} (${product.sku}) · Wholesale ${formatInr(product.discountPrice)}/pc · MOQ ${moq} pcs`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `${product.name} | SWARGRANI`,
        text,
        url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to copy link if native share isn't allowed in iframe
    }
  }

  const copied = await copyTextToClipboard(url);
  return copied ? 'copied' : 'failed';
}
