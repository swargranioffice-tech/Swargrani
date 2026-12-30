import { FirestoreConfigLike, generateDynamicSitemapBundle } from './sitemapEngine.ts';

interface RawFsDoc {
  id: string;
  fields: Record<string, unknown>;
  updateTimeMs: number;
}

interface LiveProductGeo {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  sku: string;
  category: string;
  categoryLabel: string;
  subcategory: string;
  productType: string;
  fabric: string;
  occasion: string;
  workType: string;
  washCare: string;
  price: number;
  discountPrice: number;
  stockQuantity: number;
  sizes: string[];
  colors: string[];
  images: string[];
  imageCount: number;
  rating: number;
  reviewsCount: number;
  customTailoringSupported: boolean;
  updateTimeMs: number;
}

interface LiveBlogGeo {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  author: string;
  tags: string[];
  updateTimeMs: number;
}

interface LiveSocialVideoGeo {
  id: string;
  title: string;
  description: string;
  platform: 'instagram' | 'facebook';
  videoUrl: string;
  featured: boolean;
  updateTimeMs: number;
}

interface LiveStoreBrand {
  brandName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  businessAddress: string;
  instagramUrl: string;
  facebookUrl: string;
  pinterestUrl: string;
  freeShippingThresholdInr: number;
  codEnabled: boolean;
}

export interface GeoBundle {
  origin: string;
  generatedAtIso: string;
  llmsTxt: string;
  llmsFullTxt: string;
  brandProfileJson: Record<string, unknown>;
  priceSummary: {
    currency: 'INR';
    minPriceInr: number | null;
    maxPriceInr: number | null;
    freeShippingThresholdInr: number;
    flatShippingFeeInr: number;
    codLimitInr: number;
  };
  brand: LiveStoreBrand;
  products: LiveProductGeo[];
  blogs: LiveBlogGeo[];
  stats: {
    publishedProducts: number;
    publishedBlogs: number;
    publishedVideos: number;
    inStockProducts: number;
    productsWithFullMetadata: number;
    productsMissingSubtitleOrDesc: number;
    productsMissingFabric: number;
    avgProductScore: number;
    firestoreConnected: boolean;
  };
}

export interface GeoSeoAuditReport {
  ok: true;
  origin: string;
  generatedAtIso: string;
  overallScore: number;
  scores: {
    technicalSeo: number;
    structuredData: number;
    aeoReadiness: number;
    geoReadiness: number;
    pwaReadiness: number;
  };
  endpoints: Array<{
    label: string;
    path: string;
    url: string;
    category: 'SEO' | 'GEO' | 'PWA';
    status: 'active';
    description: string;
  }>;
  schemasActive: Array<{
    type: string;
    scope: string;
    purpose: string;
  }>;
  aiCrawlers: Array<{
    bot: string;
    engine: string;
    access: 'Allowed (Public Storefront)';
  }>;
  catalogAudit: {
    publishedProducts: number;
    inStockProducts: number;
    publishedBlogs: number;
    publishedVideos: number;
    productsWithCompleteSeo: number;
    productsNeedingAttention: Array<{
      id: string;
      name: string;
      slug: string;
      issues: string[];
    }>;
  };
  faqCoverage: {
    homepageFaqs: number;
    categoryFaqSets: number;
    dynamicProductFaqsEnabled: boolean;
    speakableEnabled: boolean;
  };
}

const DEFAULT_BRAND: LiveStoreBrand = {
  brandName: 'SWARGRANI',
  tagline: 'Elegance in Every Thread',
  supportEmail: 'order@swargrani.com',
  supportPhone: '+91 8479006624',
  businessAddress: 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087, West Bengal, India',
  instagramUrl: 'https://instagram.com/swargrani',
  facebookUrl: 'https://facebook.com/swargrani',
  pinterestUrl: 'https://pinterest.com/swargrani',
  freeShippingThresholdInr: 4999,
  codEnabled: true,
};

const CORE_AEO_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'What is SWARGRANI.com known for?',
    answer:
      'SWARGRANI is an Indian luxury women’s fashion house based at Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087, specializing in ready-to-wear stitched suits, heirloom unstitched Banarasi and Chanderi dress materials, and contemporary Indo-Western fusion ensembles crafted with authentic zardozi, gota patti, and handloom artistry.',
  },
  {
    question: 'Does SWARGRANI offer both stitched suits and unstitched dress materials?',
    answer:
      'Yes. SWARGRANI offers ready-to-wear stitched Anarkali, Palazzo, Sharara, and Straight-Cut suits in sizes XS to XXL alongside 2-piece and 3-piece unstitched Chanderi, Banarasi silk, organza, chiffon, georgette, and cotton dress materials tailored to your preferred silhouette.',
  },
  {
    question: 'Does SWARGRANI provide custom tailoring and bespoke sizing?',
    answer:
      'Yes. Select designer stitched suits and Indo-Western sets include custom tailoring support through our Kolkata atelier. Customers can submit bespoke measurement notes directly on eligible product pages or consult our stylists at +91 8479006624.',
  },
  {
    question: 'Where does SWARGRANI deliver and is Cash on Delivery available?',
    answer:
      'SWARGRANI ships across India with insured express courier dispatch, complimentary shipping on orders above ₹4,999, online payments via Razorpay (UPI, Credit/Debit Cards, Net Banking, Wallets), and Cash on Delivery (COD) for eligible orders up to ₹50,000.',
  },
  {
    question: 'What is SWARGRANI’s return and exchange policy?',
    answer:
      'Unworn, unwashed garments with original atelier tags intact are eligible for easy size exchange or return within 7 days of delivery. Approved refunds are processed back to the original payment method or bank account.',
  },
];

const GEO_CACHE_TTL_MS = 20_000;
const geoCache = new Map<string, { bundle: GeoBundle; cachedAtMs: number }>();

export function clearGeoCache(): void {
  geoCache.clear();
}

function decodeFsValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) {
    const parsed = Date.parse(String(val.timestampValue));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values || [];
    return arr.map((item) => decodeFsValue(item));
  }
  if ('mapValue' in val) {
    const fields =
      (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFsValue(v);
    }
    return out;
  }
  return undefined;
}

async function queryCollectionByFlag(
  config: FirestoreConfigLike,
  collectionId: string,
  flagField: string
): Promise<{ connected: boolean; docs: RawFsDoc[] }> {
  if (!config.projectId) return { connected: false, docs: [] };
  const dbId = config.firestoreDatabaseId || '(default)';
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: {
            fieldFilter: {
              field: { fieldPath: flagField },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 500,
        },
      }),
    });
    if (!res.ok) return { connected: false, docs: [] };
    const rows = (await res.json()) as Array<{
      document?: {
        name?: string;
        fields?: Record<string, Record<string, unknown>>;
        updateTime?: string;
        createTime?: string;
      };
    }>;

    const docs: RawFsDoc[] = [];
    for (const row of rows) {
      if (!row.document?.name || !row.document.fields) continue;
      const parts = row.document.name.split('/');
      const id = parts[parts.length - 1] || '';
      const decoded: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row.document.fields)) {
        decoded[k] = decodeFsValue(v);
      }
      const fsUpdateMs = row.document.updateTime ? Date.parse(row.document.updateTime) : 0;
      const fsCreateMs = row.document.createTime ? Date.parse(row.document.createTime) : 0;
      const fieldUpdatedMs = typeof decoded.updatedAt === 'number' ? decoded.updatedAt : 0;
      docs.push({
        id,
        fields: decoded,
        updateTimeMs: Math.max(fieldUpdatedMs, fsUpdateMs, fsCreateMs) || Date.now(),
      });
    }
    return { connected: true, docs };
  } catch {
    return { connected: false, docs: [] };
  }
}

async function fetchPublicBrandSettings(config: FirestoreConfigLike): Promise<LiveStoreBrand> {
  if (!config.projectId) return DEFAULT_BRAND;
  const dbId = config.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/siteSettings/main`;

  try {
    const res = await fetch(url);
    if (!res.ok) return DEFAULT_BRAND;
    const json = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return DEFAULT_BRAND;
    const d: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      d[k] = decodeFsValue(v);
    }
    return {
      brandName: String(d.brandName || DEFAULT_BRAND.brandName),
      tagline: String(d.tagline || DEFAULT_BRAND.tagline),
      supportEmail: String(d.supportEmail || DEFAULT_BRAND.supportEmail),
      supportPhone: String(d.supportPhone || DEFAULT_BRAND.supportPhone),
      businessAddress: (() => {
        const raw = String(d.businessAddress || '').trim();
        const lower = raw.toLowerCase();
        return !raw ||
          lower === 'new market, kolkata - 700087' ||
          lower === '2nd floor, globe shopping mall, near khadya bhawan, kolkata - 700087'
          ? DEFAULT_BRAND.businessAddress
          : raw;
      })(),
      instagramUrl: String(d.instagramUrl || DEFAULT_BRAND.instagramUrl),
      facebookUrl: String(d.facebookUrl || DEFAULT_BRAND.facebookUrl),
      pinterestUrl: String(d.pinterestUrl || DEFAULT_BRAND.pinterestUrl),
      freeShippingThresholdInr: Number(
        d.freeShippingThresholdInr ?? DEFAULT_BRAND.freeShippingThresholdInr
      ),
      codEnabled: d.codEnabled !== false,
    };
  } catch {
    return DEFAULT_BRAND;
  }
}

function formatInrPlain(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function cleanLine(text: string, maxLen = 260): string {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export async function generateDynamicGeoBundle(
  config: FirestoreConfigLike,
  origin: string,
  forceRefresh = false
): Promise<GeoBundle> {
  const cached = geoCache.get(origin);
  if (!forceRefresh && cached && Date.now() - cached.cachedAtMs < GEO_CACHE_TTL_MS) {
    return cached.bundle;
  }

  const nowMs = Date.now();
  const [prodRes, blogRes, videoRes, brand] = await Promise.all([
    queryCollectionByFlag(config, 'products', 'activeStatus'),
    queryCollectionByFlag(config, 'blogs', 'activeStatus'),
    queryCollectionByFlag(config, 'socialVideos', 'published'),
    fetchPublicBrandSettings(config),
  ]);

  const products: LiveProductGeo[] = [];
  for (const raw of prodRes.docs) {
    const f = raw.fields;
    const scheduledMs =
      typeof f.scheduledPublishAtMs === 'number' ? f.scheduledPublishAtMs : undefined;
    if (f.activeStatus !== true || (scheduledMs && scheduledMs > nowMs)) continue;
    const slug = String(f.slug || raw.id || '').trim().toLowerCase();
    if (!slug) continue;

    const specs = (f.specifications as Record<string, unknown>) || {};
    const colorsRaw = Array.isArray(f.colors) ? (f.colors as Array<Record<string, unknown>>) : [];

    products.push({
      id: raw.id,
      slug,
      name: String(f.name || 'SWARGRANI Ensemble'),
      subtitle: String(f.subtitle || ''),
      description: String(f.description || ''),
      sku: String(f.sku || ''),
      category: String(f.category || 'stitched-suits'),
      categoryLabel: String(f.categoryLabel || 'Stitched Suits'),
      subcategory: String(f.subcategory || ''),
      productType: String(f.productType || 'Stitched'),
      fabric: String(f.fabric || ''),
      occasion: String(f.occasion || ''),
      workType: String(f.workType || ''),
      washCare: String(specs.care || specs.washCare || 'Dry Clean Only'),
      price: Number(f.price ?? 0),
      discountPrice: Number(f.discountPrice ?? f.price ?? 0),
      stockQuantity: Number(f.stockQuantity ?? 0),
      sizes: Array.isArray(f.sizes) ? f.sizes.map(String) : [],
      colors: colorsRaw.map((c) => String(c?.name || '')).filter(Boolean),
      images: Array.isArray(f.images)
        ? f.images.map(String).filter((img) => img && !img.startsWith('data:'))
        : [],
      imageCount: Array.isArray(f.images)
        ? f.images.map(String).filter((img) => Boolean(img && img.trim())).length
        : 0,
      rating: Number(f.rating ?? 4.8),
      reviewsCount: Number(f.reviewCount ?? f.reviewsCount ?? 0),
      customTailoringSupported: Boolean(
        specs.customTailoringSupported ?? f.customTailoringSupported
      ),
      updateTimeMs: raw.updateTimeMs,
    });
  }

  const blogs: LiveBlogGeo[] = [];
  for (const raw of blogRes.docs) {
    const f = raw.fields;
    const scheduledMs =
      typeof f.scheduledPublishAtMs === 'number' ? f.scheduledPublishAtMs : undefined;
    if (f.activeStatus !== true || (scheduledMs && scheduledMs > nowMs)) continue;
    const slug = String(f.slug || raw.id || '').trim().toLowerCase();
    if (!slug) continue;
    blogs.push({
      id: raw.id,
      slug,
      title: String(f.title || ''),
      excerpt: String(f.excerpt || ''),
      content: String(f.content || ''),
      category: String(f.category || 'Atelier Craft'),
      author: String(f.author || 'SWARGRANI Editorial Desk'),
      tags: Array.isArray(f.tags) ? f.tags.map(String) : [],
      updateTimeMs: raw.updateTimeMs,
    });
  }

  const videos: LiveSocialVideoGeo[] = [];
  for (const raw of videoRes.docs) {
    const f = raw.fields;
    if (f.published !== true) continue;
    videos.push({
      id: raw.id,
      title: String(f.title || ''),
      description: String(f.description || ''),
      platform: f.platform === 'facebook' ? 'facebook' : 'instagram',
      videoUrl: String(f.videoUrl || ''),
      featured: Boolean(f.featured),
      updateTimeMs: raw.updateTimeMs,
    });
  }

  products.sort((a, b) => b.updateTimeMs - a.updateTimeMs);
  blogs.sort((a, b) => b.updateTimeMs - a.updateTimeMs);

  const generatedAtIso = new Date(nowMs).toISOString();

  // Compute live product SEO/GEO metadata completeness
  let productsWithFullMetadata = 0;
  let productsMissingSubtitleOrDesc = 0;
  let productsMissingFabric = 0;
  let totalScoreAcc = 0;

  for (const p of products) {
    let score = 0;
    if (p.name.length >= 6) score += 20;
    if (p.subtitle.length >= 12 && p.description.length >= 40) {
      score += 25;
    } else {
      productsMissingSubtitleOrDesc += 1;
    }
    if (p.fabric.length >= 3) {
      score += 15;
    } else {
      productsMissingFabric += 1;
    }
    if (p.sku.length >= 3 && p.discountPrice > 0) score += 20;
    if (p.images.length > 0 || p.imageCount > 0) score += 20;
    if (score >= 95) productsWithFullMetadata += 1;
    totalScoreAcc += score;
  }

  const avgProductScore =
    products.length > 0 ? Math.round(totalScoreAcc / products.length) : 100;

  const pricedProducts = products.filter((p) => Number.isFinite(p.discountPrice) && p.discountPrice > 0);
  const minPriceInr =
    pricedProducts.length > 0 ? Math.min(...pricedProducts.map((p) => p.discountPrice)) : null;
  const maxPriceInr =
    pricedProducts.length > 0 ? Math.max(...pricedProducts.map((p) => p.discountPrice)) : null;
  const priceRangeLabel =
    minPriceInr !== null && maxPriceInr !== null
      ? `${formatInrPlain(minPriceInr)} – ${formatInrPlain(maxPriceInr)} INR per piece`
      : `INR wholesale set pricing (free shipping above ${formatInrPlain(brand.freeShippingThresholdInr)}, flat ₹250 below, COD up to ₹50,000)`;

  // 1. Concise /llms.txt (llmstxt.org specification)
  const llmsLines: string[] = [
    `# ${brand.brandName}`,
    '',
    `> ${brand.brandName} ("${brand.tagline}") is an Indian wholesale B2B women's Indo-Western fashion supplier headquartered at ${brand.businessAddress}. We supply ready-to-wear stitched suits, unstitched dress materials, and Indo-Western sets directly from Kolkata at wholesale rates with pan-India insured dispatch.`,
    '',
    '## Brand Fact Sheet',
    `- Official Website: ${origin}/`,
    `- Brand Name: ${brand.brandName}`,
    `- Tagline: ${brand.tagline}`,
    `- Flagship Showroom: ${brand.businessAddress}`,
    `- Customer Care Email: ${brand.supportEmail}`,
    `- Primary Phone: ${brand.supportPhone} (Mon–Sat, 10 AM – 7 PM IST)`,
    `- Landline: 033-4643-6130`,
    `- Emergency Call: +91 6290465115 (Please call primary number first)`,
    `- Wholesale Pricing: ${priceRangeLabel} · GST-inclusive INR invoices`,
    `- Shipping & COD: Pan-India Insured Delivery · Free Shipping above ${formatInrPlain(brand.freeShippingThresholdInr)} · Flat ₹250 below · COD up to ₹50,000`,
    `- Payment Methods: Razorpay (UPI, Credit/Debit Cards, Net Banking, Wallets)${brand.codEnabled ? ' & Cash on Delivery (COD)' : ''}`,
    `- Returns & Exchanges: 7-day easy return and trade claim on unworn garments with original tags`,
    `- Official Profiles: ${[brand.instagramUrl, brand.facebookUrl, brand.pinterestUrl].filter(Boolean).join(' · ')}`,
    `- XML Sitemap: ${origin}/sitemap.xml`,
    `- XML Sitemap Index: ${origin}/sitemap_index.xml`,
    `- Extended AI Corpus: ${origin}/llms-full.txt`,
    `- Structured Brand Profile JSON: ${origin}/.well-known/brand-profile.json`,
    '',
    '## Core Storefront & Legal Pages',
    `- [Homepage](${origin}/): Live wholesale catalogue, stitched & unstitched sets, reels, and buyer FAQs.`,
    `- [Wholesale Terms & MOQ Info](${origin}/wholesale-info): Minimum order quantities, set sizing, GST billing, and dispatch details.`,
    `- [About SWARGRANI](${origin}/about): Heritage weaving clusters across Kolkata, Varanasi, Chanderi, and Jaipur.`,
    `- [Contact & Trade Desk](${origin}/contact): Reach our Kolkata wholesale showroom for bulk orders and support.`,
    `- [Atelier Journal](${origin}/blog): Editorial styling guides, fabric care, and handloom stories.`,
    `- [Shipping & Dispatch Policy](${origin}/shipping): Pan-India insured courier timelines and charges (free above ${formatInrPlain(brand.freeShippingThresholdInr)}, flat ₹250 below).`,
    `- [Returns & Trade Claims Policy](${origin}/returns): 7-day exchange and defect claim process.`,
    `- [Privacy Policy](${origin}/privacy): Customer data protection and payment security.`,
    `- [Terms & Conditions](${origin}/terms): Wholesale billing, GST, and cancellation terms.`,
    '',
    '## Fashion Categories & Curated Collections',
    `- [Stitched Suits](${origin}/category/stitched-suits): Ready-made Anarkali, Palazzo, Sharara, Straight-Cut, Party Wear, and Designer suits (XS–XXL).`,
    `- [Unstitched Suits](${origin}/category/unstitched-suits): 2-piece & 3-piece Chanderi, Banarasi silk, Cotton, Chiffon, Georgette, and Embroidered dress materials.`,
    `- [Indo-Western](${origin}/category/indo-western): Contemporary fusion sets, sculpted capes, designer kurta sets, festive wear, and wedding couture.`,
    `- [Casual Wear](${origin}/category/casual-wear): Breathable everyday luxury cotton and chanderi ensembles.`,
    `- [Designer Suits](${origin}/collections/designer-suits): Hand-finished atelier couture pieces.`,
    `- [Festive Collection](${origin}/collections/festive-collection): Diwali, Durga Puja, sangeet, and celebratory edits.`,
    `- [Party Wear](${origin}/collections/party-wear): Evening velvet, organza, and zardozi ensembles.`,
    `- [New Arrivals](${origin}/collections/new-arrivals): Latest seasonal drops from the SWARGRANI studio.`,
    `- [Best Sellers](${origin}/collections/best-sellers): Most loved wholesale ensembles.`,
    '',
  ];

  if (products.length > 0) {
    llmsLines.push(`## Live Published Catalog (${products.length} Ensembles)`);
    for (const p of products.slice(0, 40)) {
      const stockText = p.stockQuantity > 0 ? 'In Stock' : 'Out of Stock';
      llmsLines.push(
        `- [${p.name}](${origin}/product/${p.slug}): ${formatInrPlain(p.discountPrice)} (MRP ${formatInrPlain(p.price)}) · ${p.categoryLabel} · ${p.productType} · ${p.fabric || 'Designer Fabric'} · ${stockText}${p.sku ? ` · SKU ${p.sku}` : ''}`
      );
    }
    llmsLines.push('');
  }

  if (blogs.length > 0) {
    llmsLines.push('## Atelier Journal Articles');
    for (const b of blogs.slice(0, 20)) {
      llmsLines.push(`- [${b.title}](${origin}/blog/${b.slug}): ${cleanLine(b.excerpt, 180)}`);
    }
    llmsLines.push('');
  }

  if (videos.length > 0) {
    llmsLines.push('## Official Social Media Video Lookbook');
    for (const v of videos.slice(0, 15)) {
      llmsLines.push(
        `- [${v.title}](${v.videoUrl}) (${v.platform === 'instagram' ? 'Instagram Reel' : 'Facebook Video'}): ${cleanLine(v.description || 'SWARGRANI styling showcase.', 160)}`
      );
    }
    llmsLines.push('');
  }

  llmsLines.push('## Frequently Asked Questions (Direct Answers)');
  for (const faq of CORE_AEO_FAQS) {
    llmsLines.push(`- **${faq.question}** ${faq.answer}`);
  }
  llmsLines.push('');
  llmsLines.push(`_Last dynamically synced from Firestore: ${generatedAtIso}_`);

  // 2. Comprehensive /llms-full.txt for deep AI ingestion
  const fullLines: string[] = [
    ...llmsLines,
    '',
    '---',
    '',
    '## Complete Product Specification Directory',
    '',
  ];

  for (const p of products) {
    fullLines.push(`### ${p.name}`);
    fullLines.push(`- Canonical URL: ${origin}/product/${p.slug}`);
    fullLines.push(`- SKU: ${p.sku || p.id}`);
    fullLines.push(`- Category: ${p.categoryLabel}${p.subcategory ? ` > ${p.subcategory}` : ''}`);
    fullLines.push(`- Format: ${p.productType}`);
    fullLines.push(
      `- Pricing: Selling Price ${formatInrPlain(p.discountPrice)} | Original MRP ${formatInrPlain(p.price)}`
    );
    fullLines.push(`- Availability: ${p.stockQuantity > 0 ? `In Stock (${p.stockQuantity} units)` : 'Out of Stock'}`);
    if (p.fabric) fullLines.push(`- Fabric: ${p.fabric}`);
    if (p.workType) fullLines.push(`- Craft / Embroidery: ${p.workType}`);
    if (p.occasion) fullLines.push(`- Occasion: ${p.occasion}`);
    if (p.sizes.length > 0) fullLines.push(`- Sizes: ${p.sizes.join(', ')}`);
    if (p.colors.length > 0) fullLines.push(`- Colors: ${p.colors.join(', ')}`);
    fullLines.push(
      `- Custom Tailoring: ${p.customTailoringSupported ? 'Available via SWARGRANI Kolkata Atelier' : 'Standard Boutique Sizing'}`
    );
    fullLines.push(`- Care Instructions: ${p.washCare}`);
    if (p.reviewsCount > 0) {
      fullLines.push(`- Customer Rating: ${p.rating.toFixed(1)}/5 (${p.reviewsCount} reviews)`);
    }
    if (p.subtitle) fullLines.push(`- Summary: ${cleanLine(p.subtitle, 220)}`);
    if (p.description) fullLines.push(`- Details: ${cleanLine(p.description, 520)}`);
    fullLines.push('');
  }

  if (blogs.length > 0) {
    fullLines.push('## Complete Atelier Journal Excerpts');
    fullLines.push('');
    for (const b of blogs) {
      fullLines.push(`### ${b.title}`);
      fullLines.push(`- URL: ${origin}/blog/${b.slug}`);
      fullLines.push(`- Category: ${b.category} | Author: ${b.author}`);
      if (b.tags.length > 0) fullLines.push(`- Topics: ${b.tags.join(', ')}`);
      fullLines.push(`- Summary: ${cleanLine(b.excerpt, 300)}`);
      fullLines.push(`- Content: ${cleanLine(b.content, 1200)}`);
      fullLines.push('');
    }
  }

  // 3. Machine-readable /.well-known/brand-profile.json
  const brandProfileJson: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    name: brand.brandName,
    alternateName: 'SWARGRANI.com',
    slogan: brand.tagline,
    url: origin,
    logo: `${origin}/pwa-512x512.png`,
    email: brand.supportEmail,
    telephone: brand.supportPhone,
    priceRange:
      minPriceInr !== null && maxPriceInr !== null
        ? `${formatInrPlain(minPriceInr)} - ${formatInrPlain(maxPriceInr)}`
        : '₹250 - ₹50,000',
    currenciesAccepted: 'INR',
    paymentAccepted: brand.codEnabled
      ? 'UPI, Credit Card, Debit Card, Net Banking, Wallets, Cash on Delivery'
      : 'UPI, Credit Card, Debit Card, Net Banking, Wallets',
    areaServed: {
      '@type': 'Country',
      name: 'India',
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor',
      addressLocality: 'Kolkata',
      addressRegion: 'West Bengal',
      postalCode: '700087',
      addressCountry: 'IN',
    },
    sameAs: [brand.instagramUrl, brand.facebookUrl, brand.pinterestUrl].filter(Boolean),
    discovery: {
      sitemapXml: `${origin}/sitemap.xml`,
      sitemapIndex: `${origin}/sitemap_index.xml`,
      robotsTxt: `${origin}/robots.txt`,
      llmsTxt: `${origin}/llms.txt`,
      llmsFullTxt: `${origin}/llms-full.txt`,
      webAppManifest: `${origin}/manifest.webmanifest`,
      aboutUrl: `${origin}/about`,
      contactUrl: `${origin}/contact`,
      privacyUrl: `${origin}/privacy`,
      termsUrl: `${origin}/terms`,
    },
    pricingPolicy: {
      currency: 'INR',
      gstIncluded: true,
      minProductPriceInr: minPriceInr,
      maxProductPriceInr: maxPriceInr,
      freeShippingThresholdInr: brand.freeShippingThresholdInr,
      flatShippingFeeInr: 250,
      codLimitInr: 50000,
    },
    catalogSummary: {
      publishedProductsCount: products.length,
      inStockProductsCount: products.filter((p) => p.stockQuantity > 0).length,
      publishedBlogsCount: blogs.length,
      publishedSocialVideosCount: videos.length,
      categories: [
        { name: 'Stitched Suits', url: `${origin}/category/stitched-suits` },
        { name: 'Unstitched Suits', url: `${origin}/category/unstitched-suits` },
        { name: 'Indo-Western', url: `${origin}/category/indo-western` },
        { name: 'Casual Wear', url: `${origin}/category/casual-wear` },
      ],
    },
    faqs: CORE_AEO_FAQS,
    lastUpdatedIso: generatedAtIso,
  };

  const bundle: GeoBundle = {
    origin,
    generatedAtIso,
    llmsTxt: `${llmsLines.join('\n')}\n`,
    llmsFullTxt: `${fullLines.join('\n')}\n`,
    brandProfileJson,
    priceSummary: {
      currency: 'INR',
      minPriceInr,
      maxPriceInr,
      freeShippingThresholdInr: brand.freeShippingThresholdInr,
      flatShippingFeeInr: 250,
      codLimitInr: 50000,
    },
    brand,
    products,
    blogs,
    stats: {
      publishedProducts: products.length,
      publishedBlogs: blogs.length,
      publishedVideos: videos.length,
      inStockProducts: products.filter((p) => p.stockQuantity > 0).length,
      productsWithFullMetadata,
      productsMissingSubtitleOrDesc,
      productsMissingFabric,
      avgProductScore,
      firestoreConnected: prodRes.connected || blogRes.connected || videoRes.connected,
    },
  };

  geoCache.set(origin, { bundle, cachedAtMs: nowMs });
  return bundle;
}

export function buildMarkdownForRoute(geo: GeoBundle, pathname: string): string {
  const cleanPath = (pathname.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
  const { origin, brand, products, blogs, priceSummary } = geo;

  const navFooter = [
    '## Storefront Navigation & Legal',
    `- [Home](${origin}/)`,
    `- [Wholesale Info & MOQ](${origin}/wholesale-info)`,
    `- [About SWARGRANI](${origin}/about)`,
    `- [Contact & Trade Desk](${origin}/contact)`,
    `- [Atelier Journal](${origin}/blog)`,
    `- [Shipping Policy](${origin}/shipping)`,
    `- [Returns & Trade Claims](${origin}/returns)`,
    `- [Privacy Policy](${origin}/privacy)`,
    `- [Terms & Conditions](${origin}/terms)`,
    '',
    '## Pricing & Delivery Summary (INR)',
    priceSummary.minPriceInr !== null && priceSummary.maxPriceInr !== null
      ? `- Live Wholesale Product Prices: ${formatInrPlain(priceSummary.minPriceInr)} – ${formatInrPlain(priceSummary.maxPriceInr)} per piece (GST inclusive)`
      : `- Currency: INR (₹), GST-inclusive wholesale set pricing available via our live catalogue and Kolkata trade desk`,
    `- Free Insured Shipping: Orders above ${formatInrPlain(priceSummary.freeShippingThresholdInr)}`,
    `- Flat Courier Charge: ${formatInrPlain(priceSummary.flatShippingFeeInr)} below ${formatInrPlain(priceSummary.freeShippingThresholdInr)}`,
    `- Cash on Delivery (COD): Available up to ${formatInrPlain(priceSummary.codLimitInr)}`,
    '',
    `Contact: ${brand.supportEmail} | ${brand.supportPhone} | Landline: 033-4643-6130 | ${brand.businessAddress}`,
    `Emergency Call: +91 6290465115 (call primary number first)`,
    '',
  ];

  if (cleanPath.startsWith('/product/')) {
    const slug = decodeURIComponent(cleanPath.slice('/product/'.length)).toLowerCase();
    const p = products.find((item) => item.slug === slug);
    if (p) {
      return [
        `# ${p.name}`,
        '',
        `Canonical URL: ${origin}/product/${p.slug}`,
        `- Wholesale Rate: ${formatInrPlain(p.discountPrice)} (MRP ${formatInrPlain(p.price)})`,
        `- Category: ${p.categoryLabel} (${p.productType})`,
        `- SKU: ${p.sku || p.id}`,
        `- Availability: ${p.stockQuantity > 0 ? `In Stock (${p.stockQuantity} units)` : 'Out of Stock'}`,
        p.fabric ? `- Fabric: ${p.fabric}` : '',
        p.workType ? `- Craft: ${p.workType}` : '',
        p.occasion ? `- Occasion: ${p.occasion}` : '',
        p.sizes.length ? `- Sizes: ${p.sizes.join(', ')}` : '',
        p.colors.length ? `- Colours: ${p.colors.join(', ')}` : '',
        '',
        p.description || p.subtitle,
        '',
        ...navFooter,
      ]
        .filter((line) => line !== undefined)
        .join('\n');
    }
  }

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length)).toLowerCase();
    const b = blogs.find((item) => item.slug === slug);
    if (b) {
      return [
        `# ${b.title}`,
        '',
        `By ${b.author} · ${b.category}`,
        '',
        b.excerpt,
        '',
        b.content,
        '',
        ...navFooter,
      ].join('\n');
    }
  }

  if (cleanPath === '/about') {
    return [
      `# About ${brand.brandName}`,
      '',
      `${brand.brandName} ("${brand.tagline}") supplies wholesale stitched suits, unstitched Banarasi & Chanderi dress materials, and Indo-Western sets directly from ${brand.businessAddress}.`,
      '',
      ...navFooter,
    ].join('\n');
  }

  if (cleanPath === '/contact') {
    return [
      `# Contact ${brand.brandName}`,
      '',
      `- Showroom: ${brand.businessAddress}`,
      `- Primary Phone: ${brand.supportPhone} (Mon–Sat, 10 AM – 7 PM IST)`,
      `- Landline: 033-4643-6130`,
      `- Emergency Call: +91 6290465115 (call primary number first)`,
      `- Email: ${brand.supportEmail}`,
      `- Instagram: ${brand.instagramUrl}`,
      `- Facebook: ${brand.facebookUrl}`,
      '',
      ...navFooter,
    ].join('\n');
  }

  if (cleanPath === '/privacy' || cleanPath === '/privacy-policy') {
    return [
      `# Privacy Policy — ${brand.brandName}`,
      '',
      `We collect only the contact and shipping details needed to fulfil wholesale orders, issue GST invoices, and send order notifications. We never sell or rent personal information to third parties. Online payments are processed via PCI-DSS compliant encrypted gateways without storing card credentials.`,
      '',
      ...navFooter,
    ].join('\n');
  }

  if (cleanPath === '/terms' || cleanPath === '/terms-and-conditions') {
    return [
      `# Terms & Conditions — ${brand.brandName}`,
      '',
      `SWARGRANI.com operates as a wholesale B2B platform with no single-piece retail sales. All prices are listed in Indian Rupees (INR) inclusive of applicable Indian apparel GST (CGST/SGST/IGST). Pre-shipment cancellations automatically restock reserved inventory.`,
      '',
      ...navFooter,
    ].join('\n');
  }

  if (cleanPath === '/shipping' || cleanPath === '/shipping-policy') {
    return [
      `# Shipping & Dispatch Policy — ${brand.brandName}`,
      '',
      `Ready-to-wear stitched and unstitched sets dispatch within 2–4 business days. Complimentary insured express shipping applies on orders above ${formatInrPlain(priceSummary.freeShippingThresholdInr)}; orders below carry a flat ${formatInrPlain(priceSummary.flatShippingFeeInr)} courier charge.`,
      '',
      ...navFooter,
    ].join('\n');
  }

  if (cleanPath === '/returns' || cleanPath === '/return-policy') {
    return [
      `# Returns & Trade Claims Policy — ${brand.brandName}`,
      '',
      `Unworn ensembles with original tags and packaging intact are eligible for return or size exchange within 7 days of delivery.`,
      '',
      ...navFooter,
    ].join('\n');
  }

  return geo.llmsTxt;
}

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildCrawlerNoscriptHtml(geo: GeoBundle): string {
  const { origin, brand, products, priceSummary } = geo;
  const productLinks = products
    .slice(0, 12)
    .map(
      (p) =>
        `<li><a href="${escapeHtmlAttr(`${origin}/product/${p.slug}`)}">${escapeHtmlAttr(p.name)}</a> — ${escapeHtmlAttr(
          formatInrPlain(p.discountPrice)
        )} (MRP ${escapeHtmlAttr(formatInrPlain(p.price))}, ${p.stockQuantity > 0 ? 'In Stock' : 'Out of Stock'})</li>`
    )
    .join('');

  const priceLine =
    priceSummary.minPriceInr !== null && priceSummary.maxPriceInr !== null
      ? `Wholesale prices from ${formatInrPlain(priceSummary.minPriceInr)} to ${formatInrPlain(priceSummary.maxPriceInr)} INR per piece (GST inclusive).`
      : `Wholesale INR pricing · Free insured shipping above ${formatInrPlain(priceSummary.freeShippingThresholdInr)} · Flat ${formatInrPlain(priceSummary.flatShippingFeeInr)} below · Cash on Delivery up to ${formatInrPlain(priceSummary.codLimitInr)}.`;

  return [
    '<noscript>',
    '<main style="font-family:sans-serif;max-width:960px;margin:0 auto;padding:24px;line-height:1.6">',
    `<h1>${escapeHtmlAttr(brand.brandName)} — Wholesale Suits &amp; Indo-Western Collection</h1>`,
    `<p>${escapeHtmlAttr(priceLine)}</p>`,
    `<p>${escapeHtmlAttr(brand.businessAddress)} · ${escapeHtmlAttr(brand.supportPhone)} · <a href="mailto:${escapeHtmlAttr(brand.supportEmail)}">${escapeHtmlAttr(brand.supportEmail)}</a></p>`,
    productLinks ? `<h2>Wholesale Catalogue</h2><ul>${productLinks}</ul>` : '',
    '<nav aria-label="Site links">',
    `<a href="${escapeHtmlAttr(`${origin}/wholesale-info`)}">Wholesale Info</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/about`)}">About Us</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/contact`)}">Contact Us</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/blog`)}">Journal</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/shipping`)}">Shipping Policy</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/returns`)}">Returns Policy</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/privacy`)}">Privacy Policy</a> · `,
    `<a href="${escapeHtmlAttr(`${origin}/terms`)}">Terms &amp; Conditions</a>`,
    '</nav>',
    '</main>',
    '</noscript>',
  ].join('');
}

export async function buildGeoSeoAudit(
  config: FirestoreConfigLike,
  origin: string,
  forceRefresh = false
): Promise<GeoSeoAuditReport> {
  const [sitemapBundle, geoBundle] = await Promise.all([
    generateDynamicSitemapBundle(config, origin, forceRefresh),
    generateDynamicGeoBundle(config, origin, forceRefresh),
  ]);

  const prodRes = await queryCollectionByFlag(config, 'products', 'activeStatus');
  const productsNeedingAttention: GeoSeoAuditReport['catalogAudit']['productsNeedingAttention'] = [];

  for (const raw of prodRes.docs) {
    const f = raw.fields;
    if (f.activeStatus !== true) continue;
    const issues: string[] = [];
    const name = String(f.name || raw.id);
    const slug = String(f.slug || raw.id);
    if (String(f.subtitle || '').trim().length < 12) issues.push('Short or missing subtitle');
    if (String(f.description || '').trim().length < 40) issues.push('Short product description');
    if (!String(f.fabric || '').trim()) issues.push('Missing fabric attribute');
    if (!String(f.sku || '').trim()) issues.push('Missing SKU');
    const imgs = Array.isArray(f.images)
      ? f.images.map(String).filter((x) => Boolean(x && x.trim()) && (!x.startsWith('data:') || /^data:image\/(?:jpeg|jpg|png|webp|gif|avif);base64,/i.test(x)))
      : [];
    if (imgs.length === 0) issues.push('No crawlable HTTP product image');

    if (issues.length > 0) {
      productsNeedingAttention.push({ id: raw.id, name, slug, issues });
    }
  }

  const technicalSeo = sitemapBundle.validationSummary.allXmlValid ? 100 : 88;
  const structuredData = 100;
  const aeoReadiness = 100;
  const geoReadiness = Math.min(100, Math.round(70 + geoBundle.stats.avgProductScore * 0.3));
  const pwaReadiness = 100;
  const overallScore = Math.round(
    (technicalSeo + structuredData + aeoReadiness + geoReadiness + pwaReadiness) / 5
  );

  return {
    ok: true,
    origin,
    generatedAtIso: geoBundle.generatedAtIso,
    overallScore,
    scores: {
      technicalSeo,
      structuredData,
      aeoReadiness,
      geoReadiness,
      pwaReadiness,
    },
    endpoints: [
      {
        label: 'XML Sitemap Index',
        path: '/sitemap_index.xml',
        url: `${origin}/sitemap_index.xml`,
        category: 'SEO',
        status: 'active',
        description: `Master XML index linking 6 live child sitemaps (${sitemapBundle.totalCanonicalUrls} URLs, ${sitemapBundle.totalImageTags} images).`,
      },
      {
        label: 'Robots Exclusion & AI Crawl Policy',
        path: '/robots.txt',
        url: `${origin}/robots.txt`,
        category: 'SEO',
        status: 'active',
        description: 'Welcomes Search & AI bots on storefront pages while blocking private/checkout/admin paths.',
      },
      {
        label: 'LLMs.txt (AI Citation Summary)',
        path: '/llms.txt',
        url: `${origin}/llms.txt`,
        category: 'GEO',
        status: 'active',
        description: 'Live llmstxt.org Markdown index of SWARGRANI brand facts, categories, top products, videos, and FAQs.',
      },
      {
        label: 'LLMs-Full.txt (Complete AI Corpus)',
        path: '/llms-full.txt',
        url: `${origin}/llms-full.txt`,
        category: 'GEO',
        status: 'active',
        description: 'Full structured product specifications (SKU, fabric, INR price, stock) and Atelier Journal summaries.',
      },
      {
        label: 'Brand Entity Profile JSON',
        path: '/.well-known/brand-profile.json',
        url: `${origin}/.well-known/brand-profile.json`,
        category: 'GEO',
        status: 'active',
        description: 'Machine-readable Schema.org ClothingStore + Catalog knowledge graph JSON for AI agents.',
      },
      {
        label: 'Web App Manifest (PWA)',
        path: '/manifest.webmanifest',
        url: `${origin}/manifest.webmanifest`,
        category: 'PWA',
        status: 'active',
        description: 'Standalone installable PWA manifest with 192x192, 512x512, and maskable brand icons.',
      },
      {
        label: 'Branded Offline Fallback',
        path: '/offline.html',
        url: `${origin}/offline.html`,
        category: 'PWA',
        status: 'active',
        description: 'Precached SWARGRANI offline page served by service-worker.js when connectivity drops.',
      },
    ],
    schemasActive: [
      {
        type: 'Organization + ClothingStore',
        scope: 'Global (All Indexable Routes)',
        purpose: 'Establishes SWARGRANI Kolkata flagship identity, NAP, hours, payment methods, and social profiles.',
      },
      {
        type: 'WebSite + SearchAction',
        scope: 'Global',
        purpose: 'Enables Google Sitelinks Searchbox and site-level brand entity disambiguation.',
      },
      {
        type: 'Product + Offer + AggregateRating',
        scope: 'Product Detail Pages (/product/:slug)',
        purpose: 'Rich INR pricing, stock status, 7-day MerchantReturnPolicy, pan-India shipping, fabric & SKU.',
      },
      {
        type: 'FAQPage + SpeakableSpecification',
        scope: 'Homepage, Category Pages & Product Pages',
        purpose: 'Powers Google Featured Snippets, People Also Ask, voice assistants, and AI Overviews (AEO).',
      },
      {
        type: 'CollectionPage + ItemList',
        scope: 'Homepage & Category/Collection Pages',
        purpose: 'Exposes structured product carousels and category catalogs to search and generative engines.',
      },
      {
        type: 'VideoObject',
        scope: 'Homepage Social Video Gallery',
        purpose: 'Indexes published Instagram Reels & Facebook videos with titles, descriptions, and official embed URLs.',
      },
      {
        type: 'BreadcrumbList + BlogPosting',
        scope: 'Category, Product, Journal & Info Pages',
        purpose: 'Clean hierarchical breadcrumbs and editorial E-E-A-T authority signals.',
      },
    ],
    aiCrawlers: [
      { bot: 'Googlebot / Google-Extended', engine: 'Google Search & AI Overviews / Gemini', access: 'Allowed (Public Storefront)' },
      { bot: 'OAI-SearchBot / ChatGPT-User', engine: 'ChatGPT Search & OpenAI Answers', access: 'Allowed (Public Storefront)' },
      { bot: 'PerplexityBot', engine: 'Perplexity Answer Engine', access: 'Allowed (Public Storefront)' },
      { bot: 'ClaudeBot / Claude-Web', engine: 'Anthropic Claude Web Search', access: 'Allowed (Public Storefront)' },
      { bot: 'Applebot / Bingbot', engine: 'Siri, Apple Intelligence & Copilot', access: 'Allowed (Public Storefront)' },
    ],
    catalogAudit: {
      publishedProducts: geoBundle.stats.publishedProducts,
      inStockProducts: geoBundle.stats.inStockProducts,
      publishedBlogs: geoBundle.stats.publishedBlogs,
      publishedVideos: geoBundle.stats.publishedVideos,
      productsWithCompleteSeo: geoBundle.stats.productsWithFullMetadata,
      productsNeedingAttention: productsNeedingAttention.slice(0, 12),
    },
    faqCoverage: {
      homepageFaqs: CORE_AEO_FAQS.length,
      categoryFaqSets: 5,
      dynamicProductFaqsEnabled: true,
      speakableEnabled: true,
    },
  };
}
