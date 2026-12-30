export interface FirestoreConfigLike {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

export interface PublishedProductRecord {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  categoryLabel: string;
  images: string[];
  colorImages: string[];
  bestSeller: boolean;
  isNewArrival: boolean;
  featuredStatus: boolean;
  activeStatus: boolean;
  scheduledPublishAtMs?: number;
  updateTimeMs: number;
}

export interface PublishedBlogRecord {
  id: string;
  slug: string;
  title: string;
  category: string;
  coverImage: string;
  activeStatus: boolean;
  scheduledPublishAtMs?: number;
  updateTimeMs: number;
}

export interface SitemapChildArtifact {
  key: 'pages' | 'products' | 'categories' | 'collections' | 'blogs' | 'images';
  label: string;
  path: string;
  url: string;
  xml: string;
  urlCount: number;
  imageCount?: number;
  lastmod: string;
  xmlValid: boolean;
  validationErrors: string[];
}

export interface SitemapBundle {
  origin: string;
  indexUrl: string;
  robotsUrl: string;
  robotsTxt: string;
  indexXml: string;
  indexXmlValid: boolean;
  generatedAtIso: string;
  lastContentChangeIso: string;
  firestoreLiveConnected: boolean;
  totalCanonicalUrls: number;
  totalImageTags: number;
  counts: {
    pages: number;
    products: number;
    categories: number;
    collections: number;
    blogs: number;
    images: number;
  };
  children: Record<'pages' | 'products' | 'categories' | 'collections' | 'blogs' | 'images', SitemapChildArtifact>;
  excludedPaths: string[];
  validationSummary: {
    allXmlValid: boolean;
    duplicateUrlsRemoved: number;
    unpublishedProductsExcluded: number;
    unpublishedBlogsExcluded: number;
    inlineDataImagesSkipped: number;
  };
}

export const EXCLUDED_ROUTES = [
  '/admin',
  '/admin/login',
  '/auth',
  '/login',
  '/cart',
  '/checkout',
  '/dashboard',
  '/api/',
];

const CORE_CATEGORIES: Array<{ slug: string; label: string }> = [
  { slug: 'stitched-suits', label: 'Stitched Suits' },
  { slug: 'unstitched-suits', label: 'Unstitched Suits' },
  { slug: 'indo-western', label: 'Indo-Western' },
  { slug: 'casual-wear', label: 'Casual Wear' },
];

const CORE_COLLECTIONS: Array<{ slug: string; label: string }> = [
  { slug: 'designer-suits', label: 'Designer Suits' },
  { slug: 'party-wear', label: 'Party Wear' },
  { slug: 'festive-collection', label: 'Festive Collection' },
  { slug: 'new-arrivals', label: 'New Arrivals' },
  { slug: 'best-sellers', label: 'Best Sellers' },
];

const CACHE_TTL_MS = 15_000;
const bundleCache = new Map<string, { bundle: SitemapBundle; cachedAtMs: number }>();

export function clearSitemapCache(): void {
  bundleCache.clear();
}

function normalizePublicOrigin(origin: string): string {
  // AI Studio private dev previews (ais-dev-*) are login-gated and unreachable by crawlers;
  // map them to the public shared preview origin (ais-pre-*) while leaving custom domains untouched.
  if (/^https:\/\/ais-dev-/i.test(origin)) {
    return origin.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
  }
  return origin;
}

export function resolveSiteOrigin(headers: Record<string, string | string[] | undefined>, protocol: string, host?: string): string {
  const forwardedProtoRaw = headers['x-forwarded-proto'];
  const forwardedProto = Array.isArray(forwardedProtoRaw)
    ? forwardedProtoRaw[0]
    : forwardedProtoRaw;
  const rawProto = (forwardedProto || protocol || 'https').split(',')[0].trim().toLowerCase();
  const proto = rawProto === 'http' ? 'http' : 'https';

  const forwardedHostRaw = headers['x-forwarded-host'];
  const forwardedHost = Array.isArray(forwardedHostRaw)
    ? forwardedHostRaw[0]
    : forwardedHostRaw;
  const candidateHost = (forwardedHost || host || `localhost:${process.env.PORT || 3000}`)
    .split(',')[0]
    .trim();
  const isLocalHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(candidateHost);

  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    try {
      const envOrigin = new URL(envUrl).origin;
      const envIsPrivateDev = /^https:\/\/ais-dev-/i.test(envOrigin);
      const reqIsPublicNonDev =
        candidateHost &&
        !isLocalHost &&
        !/^ais-dev-/i.test(candidateHost) &&
        /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(candidateHost);
      // If running behind a public host (ais-pre-* or custom domain), use that exact public host
      if (envIsPrivateDev && reqIsPublicNonDev) {
        return `${proto}://${candidateHost}`;
      }
      return normalizePublicOrigin(envOrigin);
    } catch {
      // fall through to validated request headers
    }
  }

  const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(candidateHost)
    ? candidateHost
    : `localhost:${process.env.PORT || 3000}`;

  return normalizePublicOrigin(`${proto}://${safeHost}`);
}

export function isExcludedRoutePath(pathname: string): boolean {
  const clean = pathname.trim().toLowerCase().split('?')[0].split('#')[0];
  return EXCLUDED_ROUTES.some((prefix) => {
    const norm = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
    return clean === norm || clean.startsWith(`${norm}/`);
  });
}

function normalizeCanonicalUrl(origin: string, rawPath: string): string | null {
  const pathOnly = rawPath.split('?')[0].split('#')[0].trim();
  if (!pathOnly) return null;
  let cleanPath = pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
  if (cleanPath.length > 1) {
    cleanPath = cleanPath.replace(/\/+$/, '');
  }
  if (isExcludedRoutePath(cleanPath)) return null;
  return `${origin}${cleanPath}`;
}

function escapeXml(input: string): string {
  return String(input || '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toW3cIso(ms: number | undefined): string {
  const safe = typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? ms : Date.now();
  return new Date(safe).toISOString();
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
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFsValue(v);
    }
    return out;
  }
  return undefined;
}

interface RawFsDoc {
  id: string;
  fields: Record<string, unknown>;
  updateTimeMs: number;
}

async function queryPublishedFirestoreDocs(
  config: FirestoreConfigLike,
  collectionId: string
): Promise<{ connected: boolean; docs: RawFsDoc[] }> {
  if (!config.projectId) {
    return { connected: false, docs: [] };
  }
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
              field: { fieldPath: 'activeStatus' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 1000,
        },
      }),
    });

    if (!res.ok) {
      return { connected: false, docs: [] };
    }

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
      const fieldUpdatedMs =
        typeof decoded.updatedAt === 'number'
          ? decoded.updatedAt
          : typeof decoded.createdAt === 'number'
            ? decoded.createdAt
            : 0;
      const fsUpdateMs = row.document.updateTime ? Date.parse(row.document.updateTime) : 0;
      const fsCreateMs = row.document.createTime ? Date.parse(row.document.createTime) : 0;
      const updateTimeMs = Math.max(fieldUpdatedMs || 0, fsUpdateMs || 0, fsCreateMs || 0) || Date.now();

      docs.push({ id, fields: decoded, updateTimeMs });
    }
    return { connected: true, docs };
  } catch {
    return { connected: false, docs: [] };
  }
}

export function validateSitemapXml(xml: string, kind: 'index' | 'urlset'): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push('Missing UTF-8 XML declaration header.');
  }
  if (kind === 'index') {
    if (!xml.includes('<sitemapindex') || !xml.includes('</sitemapindex>')) {
      errors.push('Missing <sitemapindex> root wrapper.');
    }
    const openCount = (xml.match(/<sitemap>/g) || []).length;
    const closeCount = (xml.match(/<\/sitemap>/g) || []).length;
    if (openCount !== closeCount || openCount === 0) {
      errors.push(`Invalid <sitemap> entry balance (${openCount}/${closeCount}).`);
    }
  } else {
    if (!xml.includes('<urlset') || !xml.includes('</urlset>')) {
      errors.push('Missing <urlset> root wrapper.');
    }
    const openUrl = (xml.match(/<url>/g) || []).length;
    const closeUrl = (xml.match(/<\/url>/g) || []).length;
    if (openUrl !== closeUrl) {
      errors.push(`Mismatched <url> tags (${openUrl}/${closeUrl}).`);
    }
  }

  // Check for unescaped ampersands
  const badAmp = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
  if (badAmp.test(xml)) {
    errors.push('Detected unescaped & character in XML payload.');
  }

  // Verify every <loc> is HTTP(S), canonical, non-excluded, and unique
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
  const seen = new Set<string>();
  for (const loc of locs) {
    if (!/^https?:\/\//i.test(loc)) {
      errors.push(`Non-absolute <loc> detected: ${loc}`);
    }
    try {
      const parsed = new URL(loc);
      if (isExcludedRoutePath(parsed.pathname)) {
        errors.push(`Excluded route leaked into sitemap: ${parsed.pathname}`);
      }
    } catch {
      errors.push(`Malformed URL in <loc>: ${loc}`);
    }
    if (seen.has(loc)) {
      errors.push(`Duplicate <loc> detected: ${loc}`);
    }
    seen.add(loc);
  }

  return { valid: errors.length === 0, errors };
}

interface UrlEntry {
  loc: string;
  lastmod: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: string;
}

function buildStandardUrlsetXml(entries: UrlEntry[]): { xml: string; count: number; duplicatesRemoved: number } {
  const seen = new Set<string>();
  const uniqueEntries: UrlEntry[] = [];
  let duplicatesRemoved = 0;

  for (const entry of entries) {
    if (seen.has(entry.loc)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(entry.loc);
    uniqueEntries.push(entry);
  }

  const rows = uniqueEntries
    .map(
      (e) =>
        `  <url>\n` +
        `    <loc>${escapeXml(e.loc)}</loc>\n` +
        `    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n` +
        `    <changefreq>${e.changefreq}</changefreq>\n` +
        `    <priority>${e.priority}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${rows ? `${rows}\n` : ''}` +
    `</urlset>\n`;

  return { xml, count: uniqueEntries.length, duplicatesRemoved };
}

export async function generateDynamicSitemapBundle(
  config: FirestoreConfigLike,
  origin: string,
  forceRefresh = false,
  options?: { staticHostMode?: boolean }
): Promise<SitemapBundle> {
  const staticHostMode = Boolean(options?.staticHostMode);
  const cacheKey = `${origin}|${staticHostMode ? 'static' : 'dynamic'}`;
  const cached = bundleCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.cachedAtMs < CACHE_TTL_MS) {
    return cached.bundle;
  }

  const nowMs = Date.now();
  const [prodResult, blogResult] = await Promise.all([
    queryPublishedFirestoreDocs(config, 'products'),
    queryPublishedFirestoreDocs(config, 'blogs'),
  ]);

  let unpublishedProductsExcluded = 0;
  const publishedProducts: PublishedProductRecord[] = [];
  for (const raw of prodResult.docs) {
    const f = raw.fields;
    const scheduledMs = typeof f.scheduledPublishAtMs === 'number' ? f.scheduledPublishAtMs : undefined;
    if (f.activeStatus !== true || (scheduledMs && scheduledMs > nowMs)) {
      unpublishedProductsExcluded += 1;
      continue;
    }
    const slug = String(f.slug || raw.id || '').trim().toLowerCase();
    if (!slug) continue;

    const colors = Array.isArray(f.colors) ? (f.colors as Array<Record<string, unknown>>) : [];
    const colorImages = colors
      .map((c) => (c?.image ? String(c.image) : ''))
      .filter(Boolean);

    publishedProducts.push({
      id: raw.id,
      slug,
      name: String(f.name || 'SWARGRANI Ensemble'),
      subtitle: String(f.subtitle || ''),
      category: String(f.category || 'stitched-suits'),
      categoryLabel: String(f.categoryLabel || 'Stitched Suits'),
      images: Array.isArray(f.images) ? f.images.map(String).filter(Boolean) : [],
      colorImages,
      bestSeller: Boolean(f.bestSeller),
      isNewArrival: Boolean(f.isNewArrival),
      featuredStatus: Boolean(f.featuredStatus),
      activeStatus: true,
      scheduledPublishAtMs: scheduledMs,
      updateTimeMs: raw.updateTimeMs,
    });
  }

  let unpublishedBlogsExcluded = 0;
  const publishedBlogs: PublishedBlogRecord[] = [];
  for (const raw of blogResult.docs) {
    const f = raw.fields;
    const scheduledMs = typeof f.scheduledPublishAtMs === 'number' ? f.scheduledPublishAtMs : undefined;
    if (f.activeStatus !== true || (scheduledMs && scheduledMs > nowMs)) {
      unpublishedBlogsExcluded += 1;
      continue;
    }
    const slug = String(f.slug || raw.id || '').trim().toLowerCase();
    if (!slug) continue;

    publishedBlogs.push({
      id: raw.id,
      slug,
      title: String(f.title || 'SWARGRANI Editorial'),
      category: String(f.category || 'Editorial'),
      coverImage: String(f.coverImage || ''),
      activeStatus: true,
      scheduledPublishAtMs: scheduledMs,
      updateTimeMs: raw.updateTimeMs,
    });
  }

  publishedProducts.sort((a, b) => b.updateTimeMs - a.updateTimeMs);
  publishedBlogs.sort((a, b) => b.updateTimeMs - a.updateTimeMs);

  const maxProductUpdateMs = publishedProducts.reduce(
    (max, p) => Math.max(max, p.updateTimeMs),
    0
  );
  const maxBlogUpdateMs = publishedBlogs.reduce(
    (max, b) => Math.max(max, b.updateTimeMs),
    0
  );
  const maxContentChangeMs = Math.max(maxProductUpdateMs, maxBlogUpdateMs) || nowMs;

  // 1. Pages sitemap
  const pageEntries: UrlEntry[] = [
    {
      loc: normalizeCanonicalUrl(origin, '/')!,
      lastmod: toW3cIso(maxProductUpdateMs || nowMs),
      changefreq: 'daily',
      priority: '1.0',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/wholesale-info')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'monthly',
      priority: '0.8',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/about')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'monthly',
      priority: '0.7',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/contact')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'monthly',
      priority: '0.7',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/blog')!,
      lastmod: toW3cIso(maxBlogUpdateMs || maxContentChangeMs),
      changefreq: 'weekly',
      priority: '0.8',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/privacy')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'yearly',
      priority: '0.4',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/terms')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'yearly',
      priority: '0.4',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/shipping')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'monthly',
      priority: '0.5',
    },
    {
      loc: normalizeCanonicalUrl(origin, '/returns')!,
      lastmod: toW3cIso(maxContentChangeMs),
      changefreq: 'monthly',
      priority: '0.5',
    },
  ];
  const pagesBuilt = buildStandardUrlsetXml(pageEntries);
  const pagesValid = validateSitemapXml(pagesBuilt.xml, 'urlset');

  // 2. Categories sitemap (dynamically derived lastmod from matching published products)
  const knownCollectionSlugs = new Set(CORE_COLLECTIONS.map((c) => c.slug));
  const categorySlugSet = new Set(CORE_CATEGORIES.map((c) => c.slug));
  for (const p of publishedProducts) {
    if (p.category && !knownCollectionSlugs.has(p.category)) {
      categorySlugSet.add(p.category);
    }
  }
  const categoryEntries: UrlEntry[] = [];
  for (const catSlug of categorySlugSet) {
    const loc = normalizeCanonicalUrl(origin, `/category/${catSlug}`);
    if (!loc) continue;
    const latestCatUpdate = publishedProducts
      .filter((p) => p.category === catSlug)
      .reduce((max, p) => Math.max(max, p.updateTimeMs), 0);
    categoryEntries.push({
      loc,
      lastmod: toW3cIso(latestCatUpdate || maxProductUpdateMs || nowMs),
      changefreq: 'daily',
      priority: '0.85',
    });
  }
  const categoriesBuilt = buildStandardUrlsetXml(categoryEntries);
  const categoriesValid = validateSitemapXml(categoriesBuilt.xml, 'urlset');

  // 3. Collections sitemap (designer, party, festive, new arrivals, best sellers)
  const collectionEntries: UrlEntry[] = [];
  for (const col of CORE_COLLECTIONS) {
    const loc = normalizeCanonicalUrl(origin, `/collections/${col.slug}`);
    if (!loc) continue;
    const matching = publishedProducts.filter((p) => {
      if (col.slug === 'new-arrivals') return p.isNewArrival;
      if (col.slug === 'best-sellers') return p.bestSeller;
      return p.category === col.slug;
    });
    const latestColUpdate = matching.reduce((max, p) => Math.max(max, p.updateTimeMs), 0);
    collectionEntries.push({
      loc,
      lastmod: toW3cIso(latestColUpdate || maxProductUpdateMs || nowMs),
      changefreq: 'daily',
      priority: '0.85',
    });
  }
  const collectionsBuilt = buildStandardUrlsetXml(collectionEntries);
  const collectionsValid = validateSitemapXml(collectionsBuilt.xml, 'urlset');

  // 4. Products sitemap (strictly live published Firestore products)
  const productEntries: UrlEntry[] = [];
  for (const p of publishedProducts) {
    const loc = normalizeCanonicalUrl(origin, `/product/${p.slug}`);
    if (!loc) continue;
    productEntries.push({
      loc,
      lastmod: toW3cIso(p.updateTimeMs),
      changefreq: 'daily',
      priority: p.featuredStatus ? '0.95' : '0.9',
    });
  }
  const productsBuilt = buildStandardUrlsetXml(productEntries);
  const productsValid = validateSitemapXml(productsBuilt.xml, 'urlset');

  // 5. Blogs sitemap (strictly live published Firestore blogs)
  const blogEntries: UrlEntry[] = [];
  for (const b of publishedBlogs) {
    const loc = normalizeCanonicalUrl(origin, `/blog/${b.slug}`);
    if (!loc) continue;
    blogEntries.push({
      loc,
      lastmod: toW3cIso(b.updateTimeMs),
      changefreq: 'weekly',
      priority: '0.75',
    });
  }
  const blogsBuilt = buildStandardUrlsetXml(blogEntries);
  const blogsValid = validateSitemapXml(blogsBuilt.xml, 'urlset');

  // 6. Product Images sitemap (Google Image Sitemap schema 1.1)
  let inlineDataImagesSkipped = 0;
  let totalImageTags = 0;
  const seenProductImageLocs = new Set<string>();
  const imageUrlBlocks: string[] = [];

  for (const p of publishedProducts) {
    const pageLoc = normalizeCanonicalUrl(origin, `/product/${p.slug}`);
    if (!pageLoc || seenProductImageLocs.has(pageLoc)) continue;
    seenProductImageLocs.add(pageLoc);

    const seenImgsForProduct = new Set<string>();
    const resolvedHttpImgs: string[] = [];
    const versionParam = p.updateTimeMs ? `?v=${Math.round(p.updateTimeMs / 1000)}` : '';

    // Primary product images: on Express (dynamic), map inline data:image/* uploads to
    // /api/product-image/:slug.jpg. On static hosting (e.g. Hostinger), skip inline data URIs
    // so sitemap-images.xml never references a missing /api/ endpoint.
    for (let idx = 0; idx < p.images.length; idx += 1) {
      const trimmed = (p.images[idx] || '').trim();
      if (!trimmed) continue;

      let candidateUrl = '';
      if (/^data:image\/(?:jpeg|jpg|png|webp|gif|avif);base64,/i.test(trimmed)) {
        if (staticHostMode) {
          inlineDataImagesSkipped += 1;
          continue;
        }
        const suffix = idx > 0 ? `/${idx}` : '';
        candidateUrl = `${origin}/api/product-image/${encodeURIComponent(p.slug)}${suffix}.jpg${versionParam}`;
      } else if (trimmed.startsWith('data:')) {
        inlineDataImagesSkipped += 1;
        continue;
      } else if (/^https?:\/\//i.test(trimmed)) {
        candidateUrl = trimmed;
      } else if (trimmed.startsWith('/')) {
        candidateUrl = `${origin}${trimmed}`;
      }

      if (candidateUrl && !seenImgsForProduct.has(candidateUrl)) {
        seenImgsForProduct.add(candidateUrl);
        resolvedHttpImgs.push(candidateUrl);
      }
    }

    // Include any crawlable HTTP/relative color variant swatch images
    for (const rawImg of p.colorImages) {
      const trimmed = rawImg.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('data:')) {
        inlineDataImagesSkipped += 1;
        continue;
      }
      const candidateUrl = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : trimmed.startsWith('/')
          ? `${origin}${trimmed}`
          : '';
      if (candidateUrl && !seenImgsForProduct.has(candidateUrl)) {
        seenImgsForProduct.add(candidateUrl);
        resolvedHttpImgs.push(candidateUrl);
      }
    }

    if (resolvedHttpImgs.length === 0) continue;

    const imageNodes = resolvedHttpImgs
      .map((imgUrl) => {
        totalImageTags += 1;
        return (
          `    <image:image>\n` +
          `      <image:loc>${escapeXml(imgUrl)}</image:loc>\n` +
          `      <image:title>${escapeXml(p.name)}</image:title>\n` +
          `      <image:caption>${escapeXml(p.subtitle || `${p.categoryLabel} — SWARGRANI`)}</image:caption>\n` +
          `    </image:image>`
        );
      })
      .join('\n');

    imageUrlBlocks.push(
      `  <url>\n` +
      `    <loc>${escapeXml(pageLoc)}</loc>\n` +
      `    <lastmod>${escapeXml(toW3cIso(p.updateTimeMs))}</lastmod>\n` +
      `${imageNodes}\n` +
      `  </url>`
    );
  }

  const imagesXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    `${imageUrlBlocks.length > 0 ? `${imageUrlBlocks.join('\n')}\n` : ''}` +
    `</urlset>\n`;
  const imagesValid = validateSitemapXml(imagesXml, 'urlset');

  const childMap: Record<
    'pages' | 'products' | 'categories' | 'collections' | 'blogs' | 'images',
    SitemapChildArtifact
  > = {
    pages: {
      key: 'pages',
      label: 'Core Storefront Pages',
      path: '/sitemap-pages.xml',
      url: `${origin}/sitemap-pages.xml`,
      xml: pagesBuilt.xml,
      urlCount: pagesBuilt.count,
      lastmod: toW3cIso(maxContentChangeMs),
      xmlValid: pagesValid.valid,
      validationErrors: pagesValid.errors,
    },
    products: {
      key: 'products',
      label: 'Published Products',
      path: '/sitemap-products.xml',
      url: `${origin}/sitemap-products.xml`,
      xml: productsBuilt.xml,
      urlCount: productsBuilt.count,
      lastmod: toW3cIso(maxProductUpdateMs || nowMs),
      xmlValid: productsValid.valid,
      validationErrors: productsValid.errors,
    },
    categories: {
      key: 'categories',
      label: 'Fashion Categories',
      path: '/sitemap-categories.xml',
      url: `${origin}/sitemap-categories.xml`,
      xml: categoriesBuilt.xml,
      urlCount: categoriesBuilt.count,
      lastmod: toW3cIso(maxProductUpdateMs || nowMs),
      xmlValid: categoriesValid.valid,
      validationErrors: categoriesValid.errors,
    },
    collections: {
      key: 'collections',
      label: 'Curated Collections',
      path: '/sitemap-collections.xml',
      url: `${origin}/sitemap-collections.xml`,
      xml: collectionsBuilt.xml,
      urlCount: collectionsBuilt.count,
      lastmod: toW3cIso(maxProductUpdateMs || nowMs),
      xmlValid: collectionsValid.valid,
      validationErrors: collectionsValid.errors,
    },
    blogs: {
      key: 'blogs',
      label: 'Atelier Journal Blogs',
      path: '/sitemap-blogs.xml',
      url: `${origin}/sitemap-blogs.xml`,
      xml: blogsBuilt.xml,
      urlCount: blogsBuilt.count,
      lastmod: toW3cIso(maxBlogUpdateMs || maxContentChangeMs),
      xmlValid: blogsValid.valid,
      validationErrors: blogsValid.errors,
    },
    images: {
      key: 'images',
      label: 'Product Image Sitemap',
      path: '/sitemap-images.xml',
      url: `${origin}/sitemap-images.xml`,
      xml: imagesXml,
      urlCount: imageUrlBlocks.length,
      imageCount: totalImageTags,
      lastmod: toW3cIso(maxProductUpdateMs || maxContentChangeMs),
      xmlValid: imagesValid.valid,
      validationErrors: imagesValid.errors,
    },
  };

  // Master Sitemap Index (omit empty child sitemaps so Search Console never flags empty sitemaps)
  const nonEmptyChildren = Object.values(childMap).filter((child) => child.urlCount > 0);
  const indexChildren = nonEmptyChildren.length > 0 ? nonEmptyChildren : [childMap.pages];
  const indexRows = indexChildren
    .map(
      (child) =>
        `  <sitemap>\n` +
        `    <loc>${escapeXml(child.url)}</loc>\n` +
        `    <lastmod>${escapeXml(child.lastmod)}</lastmod>\n` +
        `  </sitemap>`
    )
    .join('\n');

  const indexXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${indexRows}\n` +
    `</sitemapindex>\n`;
  const indexValid = validateSitemapXml(indexXml, 'index');

  const apiAllowLines = staticHostMode
    ? ''
    : `Allow: /api/product-image/\nAllow: /api/media/link/\n`;

  const sharedDisallowRules =
    `Content-Signal: search=yes, ai-input=yes, ai-train=yes\n` +
    `Allow: /\n` +
    apiAllowLines +
    `Disallow: /admin\n` +
    `Disallow: /admin/\n` +
    `Disallow: /auth\n` +
    `Disallow: /login\n` +
    `Disallow: /cart\n` +
    `Disallow: /checkout\n` +
    `Disallow: /dashboard\n` +
    `Disallow: /api/\n`;

  const robotsTxt =
    `# SWARGRANI.com Robots Exclusion, Content-Signal, Sitemap & AI Discovery Policy\n` +
    `# AI & LLM Knowledge Index: ${origin}/llms.txt\n` +
    `# Full AI Catalog Corpus: ${origin}/llms-full.txt\n` +
    `# Brand Entity Profile: ${origin}/.well-known/brand-profile.json\n\n` +
    `User-agent: *\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: Googlebot\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: Google-Extended\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: OAI-SearchBot\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: ChatGPT-User\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: PerplexityBot\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: ClaudeBot\n` +
    `${sharedDisallowRules}\n` +
    `User-agent: Applebot\n` +
    `${sharedDisallowRules}\n` +
    `Sitemap: ${origin}/sitemap.xml\n` +
    `Sitemap: ${origin}/sitemap_index.xml\n`;

  const duplicateUrlsRemoved =
    pagesBuilt.duplicatesRemoved +
    productsBuilt.duplicatesRemoved +
    categoriesBuilt.duplicatesRemoved +
    collectionsBuilt.duplicatesRemoved +
    blogsBuilt.duplicatesRemoved;

  const totalCanonicalUrls =
    pagesBuilt.count +
    productsBuilt.count +
    categoriesBuilt.count +
    collectionsBuilt.count +
    blogsBuilt.count;

  const allXmlValid =
    indexValid.valid && Object.values(childMap).every((c) => c.xmlValid);

  const bundle: SitemapBundle = {
    origin,
    indexUrl: `${origin}/sitemap_index.xml`,
    robotsUrl: `${origin}/robots.txt`,
    robotsTxt,
    indexXml,
    indexXmlValid: indexValid.valid,
    generatedAtIso: toW3cIso(nowMs),
    lastContentChangeIso: toW3cIso(maxContentChangeMs),
    firestoreLiveConnected: prodResult.connected || blogResult.connected,
    totalCanonicalUrls,
    totalImageTags,
    counts: {
      pages: pagesBuilt.count,
      products: productsBuilt.count,
      categories: categoriesBuilt.count,
      collections: collectionsBuilt.count,
      blogs: blogsBuilt.count,
      images: totalImageTags,
    },
    children: childMap,
    excludedPaths: EXCLUDED_ROUTES,
    validationSummary: {
      allXmlValid,
      duplicateUrlsRemoved,
      unpublishedProductsExcluded,
      unpublishedBlogsExcluded,
      inlineDataImagesSkipped,
    },
  };

  bundleCache.set(cacheKey, { bundle, cachedAtMs: nowMs });
  return bundle;
}
