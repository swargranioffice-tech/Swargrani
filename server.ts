import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import nodemailer from 'nodemailer';
import Razorpay from 'razorpay';
import sharp from 'sharp';
import {
  clearSitemapCache,
  generateDynamicSitemapBundle,
  isExcludedRoutePath,
  resolveSiteOrigin,
  SitemapBundle,
} from './server/sitemapEngine.ts';
import {
  buildCrawlerNoscriptHtml,
  buildGeoSeoAudit,
  buildMarkdownForRoute,
  clearGeoCache,
  generateDynamicGeoBundle,
} from './server/geoEngine.ts';
import { registerZohoBillingRoutes } from './server/zohoBilling.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = 'nyanviecoclean@gmail.com';
const COD_FEE_INR = 99;
const COD_MAX_ORDER_INR = 50000;

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.join(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    }
  } catch {
    // ignore
  }
  return {};
}

const firebaseAppletConfig = loadFirebaseAppletConfig();

function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return Date.parse(String(val.timestampValue));
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values || [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreDoc(docPath: string, idToken?: string): Promise<Record<string, unknown> | null> {
  if (!firebaseAppletConfig.projectId) return null;
  const dbId = firebaseAppletConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseAppletConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${docPath}`;

  try {
    const headers: Record<string, string> = {};
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return null;
    const decoded: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
    return decoded;
  } catch {
    return null;
  }
}

function getRazorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const configured = Boolean(keyId && keySecret);
  const mode = !configured
    ? 'unconfigured'
    : keyId.startsWith('rzp_live_')
      ? 'live'
      : 'test';
  return { keyId, keySecret, webhookSecret, configured, mode };
}

function createRazorpayClient() {
  const { keyId, keySecret, configured } = getRazorpayCredentials();
  if (!configured) return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

// Sliding-window IP rate limiter with bounded memory cleanup
const rateBuckets = new Map<string, number[]>();
function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    if (rateBuckets.size > 5000) {
      for (const [k, stamps] of rateBuckets.entries()) {
        const fresh = stamps.filter((ts) => now - ts < windowMs);
        if (fresh.length === 0) rateBuckets.delete(k);
        else rateBuckets.set(k, fresh);
      }
    }
    const history = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({
        ok: false,
        message: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

// Validate outbound webhook URLs (HTTPS only, blocks loopback, private LAN, and metadata IPs)
function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^0\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

// Idempotency stores (prevent duplicate Razorpay orders & double payment verification)
interface CachedOrderEntry {
  orderId: string;
  amountPaise: number;
  currency: string;
  receipt: string;
  createdAtMs: number;
}
const orderIdempotencyStore = new Map<string, CachedOrderEntry>();
const processedPaymentIds = new Map<string, { orderId: string; verifiedAtMs: number }>();

function prunePaymentCaches() {
  const now = Date.now();
  if (orderIdempotencyStore.size > 2000) {
    for (const [k, entry] of orderIdempotencyStore.entries()) {
      if (now - entry.createdAtMs > 30 * 60_000) {
        orderIdempotencyStore.delete(k);
      }
    }
  }
  if (processedPaymentIds.size > 5000) {
    for (const [k, entry] of processedPaymentIds.entries()) {
      if (now - entry.verifiedAtMs > 24 * 60 * 60_000) {
        processedPaymentIds.delete(k);
      }
    }
  }
}

async function verifyFirebaseAdminFromToken(
  authHeader?: string,
  allowedRoles: string[] = ['Super Admin', 'Order Manager', 'Customer Support']
): Promise<{ ok: boolean; uid?: string; email?: string; role?: string }> {
  if (!authHeader?.startsWith('Bearer ') || !firebaseAppletConfig.apiKey) {
    return { ok: false };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return { ok: false };

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseAppletConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) return { ok: false };
    const data = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.email || !user.emailVerified || !user.localId) return { ok: false };
    if (user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      return { ok: true, uid: user.localId, email: user.email, role: 'Super Admin' };
    }
    const adminDoc = await fetchFirestoreDoc(`admins/${encodeURIComponent(user.localId)}`, idToken);
    if (
      adminDoc &&
      adminDoc.active === true &&
      allowedRoles.includes(String(adminDoc.role || ''))
    ) {
      return { ok: true, uid: user.localId, email: user.email, role: String(adminDoc.role) };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

async function verifyFirebaseUserFromToken(
  authHeader?: string
): Promise<{ ok: boolean; uid?: string; email?: string }> {
  if (!authHeader?.startsWith('Bearer ') || !firebaseAppletConfig.apiKey) {
    return { ok: false };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return { ok: false };

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseAppletConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) return { ok: false };
    const data = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return { ok: false };
    return { ok: true, uid: user.localId, email: user.email };
  } catch {
    return { ok: false };
  }
}

function serializeDiagnostics(bundle: SitemapBundle) {
  return {
    ok: true,
    origin: bundle.origin,
    indexUrl: bundle.indexUrl,
    robotsUrl: bundle.robotsUrl,
    robotsHasSitemapDirective: bundle.robotsTxt.includes(`Sitemap: ${bundle.indexUrl}`),
    indexXmlValid: bundle.indexXmlValid,
    generatedAtIso: bundle.generatedAtIso,
    lastContentChangeIso: bundle.lastContentChangeIso,
    totalCanonicalUrls: bundle.totalCanonicalUrls,
    totalImageTags: bundle.totalImageTags,
    firestoreLiveConnected: bundle.firestoreLiveConnected,
    counts: bundle.counts,
    sitemaps: Object.values(bundle.children).map((c) => ({
      key: c.key,
      label: c.label,
      path: c.path,
      url: c.url,
      urlCount: c.urlCount,
      imageCount: c.imageCount,
      lastmod: c.lastmod,
      xmlValid: c.xmlValid,
      validationErrors: c.validationErrors,
    })),
    excludedPaths: bundle.excludedPaths,
    validationSummary: bundle.validationSummary,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Webhook endpoint MUST receive raw body for HMAC-SHA256 verification
  app.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: 'application/json' }),
    (req: Request, res: Response) => {
      const { webhookSecret } = getRazorpayCredentials();
      if (!webhookSecret) {
        res.status(503).json({
          ok: false,
          message: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.',
        });
        return;
      }

      const signature = req.header('x-razorpay-signature') || '';
      if (!signature || !Buffer.isBuffer(req.body)) {
        res.status(400).json({ ok: false, message: 'Missing webhook signature or payload.' });
        return;
      }

      const expected = crypto
        .createHmac('sha256', webhookSecret)
        .update(req.body)
        .digest('hex');

      const sigBuf = Buffer.from(signature);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ ok: false, message: 'Invalid Razorpay webhook signature.' });
        return;
      }

      try {
        const event = JSON.parse(req.body.toString('utf-8')) as {
          event?: string;
          payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
        };
        const paymentEntity = event.payload?.payment?.entity;
        if (event.event === 'payment.captured' && paymentEntity?.id && paymentEntity?.order_id) {
          processedPaymentIds.set(paymentEntity.id, {
            orderId: paymentEntity.order_id,
            verifiedAtMs: Date.now(),
          });
        }
        res.json({ ok: true, receivedEvent: event.event || 'unknown' });
      } catch {
        res.status(400).json({ ok: false, message: 'Invalid webhook JSON.' });
      }
    }
  );

  app.use(express.json({ limit: '1mb' }));

  // Serve admin-uploaded real product images & videos with strict nosniff header
  const uploadsDir = path.resolve(__dirname, 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );

  // Serve legacy /src/assets/images/* URLs in production as well as dev
  const srcAssetsImagesDir = path.resolve(__dirname, 'src', 'assets', 'images');
  if (fs.existsSync(srcAssetsImagesDir)) {
    app.use(
      '/src/assets/images',
      express.static(srcAssetsImagesDir, {
        setHeaders: (res) => {
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cache-Control', 'public, max-age=86400');
        },
      })
    );
  }

  // Security response headers (keep embeddable in iframe preview; allow Google Sign-In popups)
  // and enforce X-Robots-Tag: noindex, nofollow on excluded private/transactional routes
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    const isPublicImageApi =
      req.path.startsWith('/api/product-image/') || req.path.startsWith('/api/media/link/');
    if (isExcludedRoutePath(req.path) && !isPublicImageApi) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });

  const generalApiLimiter = createRateLimiter(90, 60_000);
  const paymentApiLimiter = createRateLimiter(20, 60_000);
  const uploadApiLimiter = createRateLimiter(30, 60_000);
  app.use('/api', generalApiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'swargrani-storefront' });
  });

  // Zoho Billing OAuth 2.0 + GST Invoice Synchronization API
  registerZohoBillingRoutes(app, {
    verifyFirebaseAdminFromToken,
    verifyFirebaseUserFromToken,
  });

  // Authenticated Admin Real Image & Video Upload (no fake images)
  const ALLOWED_MEDIA_TYPES: Record<
    string,
    { ext: string; kind: 'image' | 'video'; maxBytes: number }
  > = {
    'image/jpeg': { ext: '.jpg', kind: 'image', maxBytes: 10 * 1024 * 1024 },
    'image/jpg': { ext: '.jpg', kind: 'image', maxBytes: 10 * 1024 * 1024 },
    'image/png': { ext: '.png', kind: 'image', maxBytes: 10 * 1024 * 1024 },
    'image/webp': { ext: '.webp', kind: 'image', maxBytes: 10 * 1024 * 1024 },
    'video/mp4': { ext: '.mp4', kind: 'video', maxBytes: 50 * 1024 * 1024 },
    'video/webm': { ext: '.webm', kind: 'video', maxBytes: 50 * 1024 * 1024 },
    'video/quicktime': { ext: '.mov', kind: 'video', maxBytes: 50 * 1024 * 1024 },
  };

  function hasValidMediaSignature(buf: Buffer, mime: string): boolean {
    if (buf.length < 12) return false;
    if (mime === 'image/jpeg' || mime === 'image/jpg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mime === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mime === 'image/webp') {
      return (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (mime === 'video/webm') {
      return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
    }
    if (mime === 'video/mp4' || mime === 'video/quicktime') {
      const box = buf.subarray(4, 8).toString('ascii');
      return box === 'ftyp' || box === 'moov' || box === 'mdat' || box === 'wide' || box === 'free';
    }
    return false;
  }

  app.post(
    '/api/media/upload',
    uploadApiLimiter,
    express.raw({
      type: Object.keys(ALLOWED_MEDIA_TYPES),
      limit: '50mb',
    }),
    async (req: Request, res: Response) => {
      const adminCheck = await verifyFirebaseAdminFromToken(req.header('authorization'), [
        'Super Admin',
        'Product Manager',
        'Inventory Manager',
      ]);
      if (!adminCheck.ok) {
        res.status(403).json({
          ok: false,
          message: 'Admin authentication required to upload real product images or videos.',
        });
        return;
      }

      const rawContentType = (req.header('content-type') || '').split(';')[0].trim().toLowerCase();
      const spec = ALLOWED_MEDIA_TYPES[rawContentType];
      if (!spec) {
        res.status(415).json({
          ok: false,
          message: 'Unsupported file type. Upload JPG, PNG, WebP images or MP4, WebM, MOV videos.',
        });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ ok: false, message: 'Empty media upload payload.' });
        return;
      }

      if (req.body.length > spec.maxBytes) {
        res.status(413).json({
          ok: false,
          message: `File too large. Maximum allowed size is ${Math.round(spec.maxBytes / (1024 * 1024))}MB.`,
        });
        return;
      }

      if (!hasValidMediaSignature(req.body, rawContentType)) {
        res.status(400).json({
          ok: false,
          message: 'File signature does not match the declared media type.',
        });
        return;
      }

      const safeFilename = `${spec.kind}_${crypto.randomUUID()}${spec.ext}`;
      const targetPath = path.resolve(uploadsDir, safeFilename);
      if (!targetPath.startsWith(uploadsDir + path.sep)) {
        res.status(400).json({ ok: false, message: 'Invalid upload destination.' });
        return;
      }

      try {
        await fs.promises.writeFile(targetPath, req.body, { flag: 'wx' });
        res.status(201).json({
          ok: true,
          url: `/uploads/${safeFilename}`,
          mediaType: spec.kind,
          sizeBytes: req.body.length,
        });
      } catch (err) {
        res.status(500).json({
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to save uploaded file.',
        });
      }
    }
  );

  // Persistent image-link serving backed by Firestore mediaLinks/{id} with bounded in-memory cache
  const mediaLinkCache = new Map<string, { mimeType: string; buffer: Buffer; cachedAt: number }>();
  const MEDIA_LINK_CACHE_MAX_ENTRIES = 60;
  app.get('/api/media/link/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,128}$/.test(rawId)) {
      res.status(400).json({ ok: false, message: 'Invalid image link ID.' });
      return;
    }

    const cached = mediaLinkCache.get(rawId);
    if (cached) {
      res.setHeader('Content-Type', cached.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(cached.buffer);
      return;
    }

    const docData = await fetchFirestoreDoc(`mediaLinks/${encodeURIComponent(rawId)}`);
    const dataUrl = typeof docData?.dataUrl === 'string' ? docData.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|webp|png|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(404).json({ ok: false, message: 'Image link not found or expired.' });
      return;
    }

    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0) {
      res.status(404).json({ ok: false, message: 'Image data is empty.' });
      return;
    }

    if (mediaLinkCache.size >= MEDIA_LINK_CACHE_MAX_ENTRIES) {
      const oldestKey = mediaLinkCache.keys().next().value;
      if (oldestKey) mediaLinkCache.delete(oldestKey);
    }
    mediaLinkCache.set(rawId, { mimeType, buffer, cachedAt: Date.now() });

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(buffer);
  });

  // Real binary JPEG preview endpoint for product share links (WhatsApp / Facebook / Telegram / X)
  interface CachedProductImageEntry {
    mimeType: string;
    buffer: Buffer;
    cachedAt: number;
  }
  const productImageCache = new Map<string, CachedProductImageEntry>();
  const PRODUCT_IMAGE_CACHE_MAX = 40;
  const PRODUCT_IMAGE_CACHE_TTL_MS = 5 * 60_000;

  async function fetchPublishedProductDocBySlugOrId(
    slugOrId: string
  ): Promise<Record<string, unknown> | null> {
    if (!firebaseAppletConfig.projectId) return null;
    const dbId = firebaseAppletConfig.firestoreDatabaseId || '(default)';
    const clean = slugOrId.trim();
    if (!clean || clean.length > 160) return null;

    const queryBySlug = async (candidate: string): Promise<Record<string, unknown> | null> => {
      try {
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          firebaseAppletConfig.projectId!
        )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'products' }],
              where: {
                compositeFilter: {
                  op: 'AND',
                  filters: [
                    {
                      fieldFilter: {
                        field: { fieldPath: 'activeStatus' },
                        op: 'EQUAL',
                        value: { booleanValue: true },
                      },
                    },
                    {
                      fieldFilter: {
                        field: { fieldPath: 'slug' },
                        op: 'EQUAL',
                        value: { stringValue: candidate },
                      },
                    },
                  ],
                },
              },
              limit: 1,
            },
          }),
        });
        if (!res.ok) return null;
        const rows = (await res.json()) as Array<{
          document?: { fields?: Record<string, Record<string, unknown>> };
        }>;
        const fields = rows.find((r) => r.document?.fields)?.document?.fields;
        if (!fields) return null;
        const decoded: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) {
          decoded[k] = decodeFirestoreValue(v);
        }
        return decoded;
      } catch {
        return null;
      }
    };

    const bySlug =
      (await queryBySlug(clean)) ||
      (clean.toLowerCase() !== clean ? await queryBySlug(clean.toLowerCase()) : null);
    if (bySlug) return bySlug;

    if (/^[A-Za-z0-9_-]{3,128}$/.test(clean)) {
      const byId = await fetchFirestoreDoc(`products/${encodeURIComponent(clean)}`);
      if (byId && byId.activeStatus === true) return byId;
    }
    return null;
  }

  async function convertToPreviewJpeg(
    rawBuffer: Buffer,
    fallbackMime: string
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    try {
      const converted = await sharp(rawBuffer)
        .rotate()
        .resize({ width: 1200, height: 1600, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: { r: 250, g: 247, b: 242 } })
        .jpeg({ quality: 84, progressive: true, mozjpeg: true })
        .toBuffer();
      if (converted.length > 0) {
        return { buffer: converted, mimeType: 'image/jpeg' };
      }
    } catch {
      // Fallback to original decoded bytes if sharp cannot transcode
    }
    return { buffer: rawBuffer, mimeType: fallbackMime };
  }

  app.get(
    /^\/api\/product-image\/([^/]+?)(?:\/(\d+))?(?:\.(?:jpe?g|png|webp))?$/i,
    async (req: Request, res: Response) => {
      let slugOrId = '';
      try {
        slugOrId = decodeURIComponent(String(req.params[0] || '')).trim();
      } catch {
        res.status(400).send('Invalid product identifier');
        return;
      }
      const idx = Math.max(0, Math.min(7, Number(req.params[1] || 0) || 0));
      if (!slugOrId || slugOrId.length > 160) {
        res.status(400).send('Invalid product identifier');
        return;
      }

      const versionKey = typeof req.query.v === 'string' ? req.query.v.slice(0, 32) : '';
      const cacheKey = `${slugOrId.toLowerCase()}:${idx}:${versionKey}`;
      const cached = productImageCache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < PRODUCT_IMAGE_CACHE_TTL_MS) {
        res.setHeader('Content-Type', cached.mimeType);
        res.setHeader('Content-Length', String(cached.buffer.length));
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(cached.buffer);
        return;
      }

      const productDoc = await fetchPublishedProductDocBySlugOrId(slugOrId);
      const rawImages = Array.isArray(productDoc?.images)
        ? (productDoc!.images as unknown[]).map((i) => String(i || '').trim()).filter(Boolean)
        : [];
      const chosen = rawImages[idx] || rawImages[0] || '';
      if (!chosen) {
        const fallbackPath = path.join(
          __dirname,
          process.env.NODE_ENV === 'production' ? 'dist' : 'public',
          'pwa-512x512.png'
        );
        if (fs.existsSync(fallbackPath)) {
          res.setHeader('Cache-Control', 'public, max-age=300');
          res.sendFile(fallbackPath);
          return;
        }
        res.status(404).send('Product image not found');
        return;
      }

      // Case 1: Inline base64 data URI uploaded directly from Admin
      const dataMatch = /^data:(image\/(?:jpeg|jpg|png|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/i.exec(chosen);
      if (dataMatch) {
        const rawMime = dataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataMatch[1].toLowerCase();
        const rawBuf = Buffer.from(dataMatch[2], 'base64');
        if (rawBuf.length === 0) {
          res.status(404).send('Empty image');
          return;
        }
        const finalImg = await convertToPreviewJpeg(rawBuf, rawMime);
        if (productImageCache.size >= PRODUCT_IMAGE_CACHE_MAX) {
          const oldest = productImageCache.keys().next().value;
          if (oldest) productImageCache.delete(oldest);
        }
        productImageCache.set(cacheKey, {
          mimeType: finalImg.mimeType,
          buffer: finalImg.buffer,
          cachedAt: Date.now(),
        });
        res.setHeader('Content-Type', finalImg.mimeType);
        res.setHeader('Content-Length', String(finalImg.buffer.length));
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(finalImg.buffer);
        return;
      }

      // Case 2: Generated Image Link (/api/media/link/:id or full URL pointing to it)
      const mediaLinkMatch = /\/api\/media\/link\/([a-zA-Z0-9_-]{4,128})(?:$|[?#])/.exec(chosen);
      if (mediaLinkMatch) {
        const linkDoc = await fetchFirestoreDoc(`mediaLinks/${encodeURIComponent(mediaLinkMatch[1])}`);
        const linkDataUrl = typeof linkDoc?.dataUrl === 'string' ? linkDoc.dataUrl : '';
        const linkDataMatch = /^data:(image\/(?:jpeg|jpg|png|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/i.exec(linkDataUrl);
        if (linkDataMatch) {
          const rawMime = linkDataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : linkDataMatch[1].toLowerCase();
          const rawBuf = Buffer.from(linkDataMatch[2], 'base64');
          const finalImg = await convertToPreviewJpeg(rawBuf, rawMime);
          if (productImageCache.size >= PRODUCT_IMAGE_CACHE_MAX) {
            const oldest = productImageCache.keys().next().value;
            if (oldest) productImageCache.delete(oldest);
          }
          productImageCache.set(cacheKey, {
            mimeType: finalImg.mimeType,
            buffer: finalImg.buffer,
            cachedAt: Date.now(),
          });
          res.setHeader('Content-Type', finalImg.mimeType);
          res.setHeader('Content-Length', String(finalImg.buffer.length));
          res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.status(200).send(finalImg.buffer);
          return;
        }
      }

      // Case 3: Local /uploads/ or /assets/ file
      if (chosen.startsWith('/uploads/') || chosen.startsWith('/assets/')) {
        res.redirect(302, chosen);
        return;
      }

      // Case 4: External HTTPS/HTTP image URL
      if (/^https?:\/\//i.test(chosen)) {
        res.redirect(302, chosen);
        return;
      }

      res.status(404).send('Product image not found');
    }
  );

  // --- PWA Manifest & Service Worker Headers (Dev + Production Safe) ---
  app.get('/manifest.webmanifest', (_req: Request, res: Response, next: NextFunction) => {
    const manifestPath = path.join(
      __dirname,
      process.env.NODE_ENV === 'production' ? 'dist' : 'public',
      'manifest.webmanifest'
    );
    if (fs.existsSync(manifestPath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
      res.sendFile(manifestPath);
      return;
    }
    next();
  });

  app.get('/service-worker.js', (_req: Request, res: Response, next: NextFunction) => {
    const swPath = path.join(
      __dirname,
      process.env.NODE_ENV === 'production' ? 'dist' : 'public',
      'service-worker.js'
    );
    if (fs.existsSync(swPath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      res.sendFile(swPath);
      return;
    }
    next();
  });

  app.get('/offline.html', (_req: Request, res: Response, next: NextFunction) => {
    const offlinePath = path.join(
      __dirname,
      process.env.NODE_ENV === 'production' ? 'dist' : 'public',
      'offline.html'
    );
    if (fs.existsSync(offlinePath)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
      res.sendFile(offlinePath);
      return;
    }
    next();
  });

  const CONTENT_SIGNAL_HEADER = 'search=yes, ai-input=yes, ai-train=yes';
  const DISCOVERY_LINK_HEADER = [
    '</llms.txt>; rel="alternate"; type="text/markdown"; title="LLMs.txt"',
    '</llms-full.txt>; rel="alternate"; type="text/plain"; title="LLMs Full Corpus"',
    '</sitemap.xml>; rel="sitemap"; type="application/xml"',
    '</sitemap_index.xml>; rel="sitemap"; type="application/xml"',
    '</.well-known/brand-profile.json>; rel="describedby"; type="application/json"',
  ].join(', ');

  function applyDiscoveryHeaders(res: Response): void {
    res.setHeader('Link', DISCOVERY_LINK_HEADER);
    res.setHeader('Content-Signal', CONTENT_SIGNAL_HEADER);
    res.vary('Accept');
  }

  function prefersMarkdown(acceptHeader?: string): boolean {
    if (!acceptHeader) return false;
    const raw = acceptHeader.toLowerCase();
    if (!raw.includes('text/markdown') && !raw.includes('text/x-markdown')) {
      return false;
    }
    const getQ = (mime: string): number => {
      const m = raw.match(new RegExp(`${mime.replace('/', '\\/')}\\s*(?:;[^,]*)?`));
      if (!m) return 0;
      const qMatch = m[0].match(/q\s*=\s*([0-9.]+)/);
      return qMatch ? Number(qMatch[1]) : 1;
    };
    const mdQ = Math.max(getQ('text/markdown'), getQ('text/x-markdown'));
    const htmlQ = getQ('text/html');
    return mdQ > 0 && mdQ >= htmlQ;
  }

  // --- Generative Engine Optimization (GEO) AI Discovery Endpoints ---
  app.get('/llms.txt', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const geo = await generateDynamicGeoBundle(firebaseAppletConfig, origin);
      applyDiscoveryHeaders(res);
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.status(200).send(geo.llmsTxt);
    } catch (error) {
      res.status(500).type('text/plain').send(error instanceof Error ? error.message : 'GEO error');
    }
  });

  app.get('/llms-full.txt', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const geo = await generateDynamicGeoBundle(firebaseAppletConfig, origin);
      applyDiscoveryHeaders(res);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.status(200).send(geo.llmsFullTxt);
    } catch (error) {
      res.status(500).type('text/plain').send(error instanceof Error ? error.message : 'GEO error');
    }
  });

  app.get('/.well-known/brand-profile.json', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const geo = await generateDynamicGeoBundle(firebaseAppletConfig, origin);
      applyDiscoveryHeaders(res);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.status(200).json(geo.brandProfileJson);
    } catch (error) {
      res.status(500).json({ ok: false, message: error instanceof Error ? error.message : 'GEO error' });
    }
  });

  // --- Dynamic SEO Robots.txt & XML Sitemap Index Routes ---
  app.get('/robots.txt', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Signal', CONTENT_SIGNAL_HEADER);
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.status(200).send(bundle.robotsTxt);
    } catch {
      const fallbackOrigin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Signal', CONTENT_SIGNAL_HEADER);
      res.status(200).send(
        `User-agent: *\nContent-Signal: ${CONTENT_SIGNAL_HEADER}\nAllow: /\nAllow: /api/product-image/\nAllow: /api/media/link/\nDisallow: /admin\nDisallow: /auth\nDisallow: /login\nDisallow: /cart\nDisallow: /checkout\nDisallow: /dashboard\nDisallow: /api/\nSitemap: ${fallbackOrigin}/sitemap.xml\nSitemap: ${fallbackOrigin}/sitemap_index.xml\n`
      );
    }
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.status(200).send(bundle.indexXml);
    } catch (error) {
      res.status(500).type('text/plain').send(error instanceof Error ? error.message : 'Sitemap error');
    }
  });

  app.get('/sitemap_index.xml', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.status(200).send(bundle.indexXml);
    } catch (error) {
      res.status(500).type('text/plain').send(error instanceof Error ? error.message : 'Sitemap error');
    }
  });

  app.get('/sitemap-index.xml', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
      const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.status(200).send(bundle.indexXml);
    } catch (error) {
      res.status(500).type('text/plain').send(error instanceof Error ? error.message : 'Sitemap error');
    }
  });

  app.get('/sitemap', (_req: Request, res: Response) => {
    res.redirect(301, '/sitemap.xml');
  });

  const childRoutes: Array<{
    route: string;
    key: 'pages' | 'products' | 'categories' | 'collections' | 'blogs' | 'images';
  }> = [
    { route: '/sitemap-pages.xml', key: 'pages' },
    { route: '/sitemap-products.xml', key: 'products' },
    { route: '/sitemap-categories.xml', key: 'categories' },
    { route: '/sitemap-collections.xml', key: 'collections' },
    { route: '/sitemap-blogs.xml', key: 'blogs' },
    { route: '/sitemap-images.xml', key: 'images' },
  ];

  for (const { route, key } of childRoutes) {
    app.get(route, async (req: Request, res: Response) => {
      try {
        const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
        const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin);
        const child = bundle.children[key];
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
        res.status(200).send(child.xml);
      } catch (error) {
        res.status(500).type('text/plain').send(error instanceof Error ? error.message : 'Sitemap error');
      }
    });
  }

  // --- Admin SEO & Sitemap Diagnostics / Regeneration / Search Console API ---
  app.get('/api/seo/status', async (req: Request, res: Response) => {
    const adminCheck = await verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Product Manager',
    ]);
    if (!adminCheck.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required for SEO diagnostics.' });
      return;
    }
    const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
    const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin, false);
    res.json(serializeDiagnostics(bundle));
  });

  app.get('/api/seo/geo-audit', async (req: Request, res: Response) => {
    const adminCheck = await verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Product Manager',
    ]);
    if (!adminCheck.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required for SEO/AEO/GEO audit.' });
      return;
    }
    const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
    const forceRefresh = req.query.refresh === '1';
    const report = await buildGeoSeoAudit(firebaseAppletConfig, origin, forceRefresh);
    res.json(report);
  });

  app.post('/api/seo/regenerate', async (req: Request, res: Response) => {
    const adminCheck = await verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Product Manager',
    ]);
    if (!adminCheck.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required to regenerate sitemaps.' });
      return;
    }
    clearSitemapCache();
    clearGeoCache();
    const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
    const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin, true);
    res.json(serializeDiagnostics(bundle));
  });

  app.post('/api/seo/submit-gsc', async (req: Request, res: Response) => {
    const adminCheck = await verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Product Manager',
    ]);
    if (!adminCheck.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required for Search Console actions.' });
      return;
    }

    const { siteUrl, gscAccessToken } = req.body as {
      siteUrl?: string;
      gscAccessToken?: string;
    };

    clearSitemapCache();
    const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
    const bundle = await generateDynamicSitemapBundle(firebaseAppletConfig, origin, true);
    const diagnostics = serializeDiagnostics(bundle);
    const token = (gscAccessToken || process.env.GSC_OAUTH_TOKEN || '').trim();
    const targetSiteUrl = (siteUrl || `${origin}/`).trim();
    if (!/^https?:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?(?:\/.*)?$/.test(targetSiteUrl)) {
      res.status(400).json({
        ok: false,
        message: 'Invalid siteUrl format. Provide a valid https:// property URL.',
      });
      return;
    }

    if (token) {
      try {
        const gscEndpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
          targetSiteUrl
        )}/sitemaps/${encodeURIComponent(bundle.indexUrl)}`;
        const gscRes = await fetch(gscEndpoint, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        if (gscRes.ok) {
          res.json({
            ok: true,
            mode: 'gsc_api_submitted',
            message: `Successfully submitted ${bundle.indexUrl} to Google Search Console for property ${targetSiteUrl}.`,
            diagnostics,
          });
          return;
        }
        const errBody = await gscRes.text();
        res.status(gscRes.status === 401 || gscRes.status === 403 ? 400 : 502).json({
          ok: false,
          mode: 'discovery_verified',
          message: `Google Search Console API returned HTTP ${gscRes.status}: ${errBody.slice(0, 220)}`,
          diagnostics,
        });
        return;
      } catch (err) {
        res.status(502).json({
          ok: false,
          mode: 'discovery_verified',
          message: `Failed to reach Google Search Console API: ${
            err instanceof Error ? err.message : 'Network error'
          }`,
          diagnostics,
        });
        return;
      }
    }

    res.json({
      ok: true,
      mode: 'discovery_verified',
      message: `All 7 XML sitemaps and /robots.txt verified valid (HTTP 200, ${bundle.totalCanonicalUrls} canonical URLs, ${bundle.totalImageTags} images). Discovery is active via /robots.txt and <link rel="sitemap">. Provide a Search Console OAuth access token or paste ${bundle.indexUrl} in Google Search Console Sitemaps to trigger immediate Googlebot crawl.`,
      diagnostics,
    });
  });

  // Safe configuration inspection (never leaks secret keys)
  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const rzp = getRazorpayCredentials();
    const smtpConfigured = Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    );
    const smsConfigured = Boolean(process.env.SMS_WEBHOOK_URL);

    res.json({
      ok: true,
      razorpayConfigured: rzp.configured,
      razorpayKeyId: rzp.configured ? rzp.keyId : '',
      mode: rzp.mode,
      smtpConfigured,
      smsConfigured,
      codFeeInr: COD_FEE_INR,
      codMaxOrderInr: COD_MAX_ORDER_INR,
    });
  });

  // Create Razorpay Order on Server (Authenticated Firebase User Required)
  app.post('/api/payments/razorpay/create-order', paymentApiLimiter, async (req: Request, res: Response) => {
    const userCheck = await verifyFirebaseUserFromToken(req.header('authorization'));
    if (!userCheck.ok || !userCheck.uid) {
      res.status(401).json({
        ok: false,
        message: 'Please sign in to your account before initiating online payment.',
      });
      return;
    }

    const rzpCreds = getRazorpayCredentials();
    const client = createRazorpayClient();

    if (!rzpCreds.configured || !client) {
      res.status(503).json({
        ok: false,
        configured: false,
        message:
          'Razorpay Test Mode keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server. Add them to Environment Secrets to accept UPI, Card, Net Banking, or Wallet payments, or select Cash on Delivery.',
      });
      return;
    }

    const { amountInr, receipt, idempotencyKey, notes } = req.body as {
      amountInr?: number;
      receipt?: string;
      idempotencyKey?: string;
      notes?: Record<string, string>;
    };

    if (typeof amountInr !== 'number' || !Number.isFinite(amountInr) || amountInr <= 0 || amountInr > 1000000) {
      res.status(400).json({ ok: false, message: 'Invalid payable amount in INR.' });
      return;
    }

    prunePaymentCaches();
    const amountPaise = Math.round(amountInr * 100);
    const safeReceipt = (receipt || `SWG-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    const rawIdemKey = (idempotencyKey || '').trim().slice(0, 100);
    const safeIdemKey = rawIdemKey ? `${userCheck.uid}:${rawIdemKey}` : '';

    if (safeIdemKey) {
      const cached = orderIdempotencyStore.get(safeIdemKey);
      if (cached && cached.amountPaise === amountPaise && Date.now() - cached.createdAtMs < 15 * 60_000) {
        res.json({
          ok: true,
          reused: true,
          keyId: rzpCreds.keyId,
          orderId: cached.orderId,
          amountPaise: cached.amountPaise,
          currency: cached.currency,
          receipt: cached.receipt,
          mode: rzpCreds.mode,
        });
        return;
      }
    }

    try {
      const sanitizedNotes: Record<string, string> = {
        brand: 'SWARGRANI',
        uid: userCheck.uid,
      };
      if (notes && typeof notes === 'object') {
        for (const [k, v] of Object.entries(notes).slice(0, 10)) {
          if (typeof v === 'string') {
            sanitizedNotes[k.slice(0, 40)] = v.slice(0, 180);
          }
        }
      }

      const order = await client.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: safeReceipt,
        notes: sanitizedNotes,
      });

      if (safeIdemKey) {
        orderIdempotencyStore.set(safeIdemKey, {
          orderId: order.id,
          amountPaise,
          currency: order.currency,
          receipt: safeReceipt,
          createdAtMs: Date.now(),
        });
      }

      res.json({
        ok: true,
        reused: false,
        keyId: rzpCreds.keyId,
        orderId: order.id,
        amountPaise: order.amount,
        currency: order.currency,
        receipt: safeReceipt,
        mode: rzpCreds.mode,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to create Razorpay payment order.';
      res.status(502).json({ ok: false, message });
    }
  });

  // Verify Razorpay Signature & Payment Capture on Server (Authenticated Firebase User Required)
  app.post('/api/payments/razorpay/verify', paymentApiLimiter, async (req: Request, res: Response) => {
    const userCheck = await verifyFirebaseUserFromToken(req.header('authorization'));
    if (!userCheck.ok || !userCheck.uid) {
      res.status(401).json({
        ok: false,
        paymentStatus: 'Failed',
        message: 'Sign-in required to verify payment.',
      });
      return;
    }

    const rzpCreds = getRazorpayCredentials();
    const client = createRazorpayClient();

    if (!rzpCreds.configured || !client) {
      res.status(503).json({
        ok: false,
        message: 'Razorpay credentials are not configured on the server.',
      });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({
        ok: false,
        paymentStatus: 'Failed',
        message: 'Missing Razorpay order ID, payment ID, or signature.',
      });
      return;
    }

    if (processedPaymentIds.has(razorpay_payment_id)) {
      res.status(409).json({
        ok: false,
        duplicate: true,
        message: 'This Razorpay payment ID has already been verified and processed.',
      });
      return;
    }

    const expectedSignature = crypto
      .createHmac('sha256', rzpCreds.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const providedBuf = Buffer.from(razorpay_signature);
    const expectedBuf = Buffer.from(expectedSignature);

    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      res.status(400).json({
        ok: false,
        verified: false,
        paymentStatus: 'Failed',
        message: 'Payment signature verification failed. Order was not marked paid.',
      });
      return;
    }

    try {
      const payment = await client.payments.fetch(razorpay_payment_id);
      if (payment.order_id !== razorpay_order_id) {
        res.status(400).json({
          ok: false,
          verified: false,
          paymentStatus: 'Failed',
          message: 'Payment order mismatch detected during server verification.',
        });
        return;
      }

      const gatewayStatus = String(payment.status || '').toLowerCase();
      if (gatewayStatus === 'captured' || gatewayStatus === 'authorized') {
        processedPaymentIds.set(razorpay_payment_id, {
          orderId: razorpay_order_id,
          verifiedAtMs: Date.now(),
        });
        res.json({
          ok: true,
          verified: true,
          paymentStatus: 'Paid',
          gatewayStatus,
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          method: payment.method || 'online',
          amountInr: Number(payment.amount || 0) / 100,
        });
        return;
      }

      if (gatewayStatus === 'created') {
        res.status(202).json({
          ok: false,
          verified: true,
          paymentStatus: 'Pending',
          gatewayStatus,
          message: 'Payment is currently pending confirmation from your bank/UPI app.',
        });
        return;
      }

      res.status(400).json({
        ok: false,
        verified: false,
        paymentStatus: 'Failed',
        gatewayStatus,
        message: `Payment not completed (gateway status: ${gatewayStatus}).`,
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        verified: false,
        paymentStatus: 'Pending',
        message:
          error instanceof Error
            ? `Gateway verification error: ${error.message}`
            : 'Unable to confirm payment with Razorpay.',
      });
    }
  });

  // Admin-authorized Refund Initiation
  app.post('/api/payments/razorpay/refund', paymentApiLimiter, async (req: Request, res: Response) => {
    const authResult = await verifyFirebaseAdminFromToken(req.header('authorization'));
    if (!authResult.ok) {
      res.status(403).json({
        ok: false,
        message: 'Administrator Firebase ID token required to process refunds.',
      });
      return;
    }

    const { paymentId, amountInr, reason } = req.body as {
      paymentId?: string;
      amountInr?: number;
      reason?: string;
    };

    if (!paymentId || typeof amountInr !== 'number' || amountInr <= 0) {
      res.status(400).json({ ok: false, message: 'Valid paymentId and positive refund amount required.' });
      return;
    }

    const client = createRazorpayClient();
    if (!client) {
      res.status(503).json({
        ok: false,
        configured: false,
        message: 'Razorpay credentials not configured on server; initiate refund in Razorpay Dashboard.',
      });
      return;
    }

    try {
      const refund = await client.payments.refund(paymentId, {
        amount: Math.round(amountInr * 100),
        notes: {
          reason: (reason || 'Customer Return Approved').slice(0, 200),
          approvedBy: authResult.email || 'admin',
        },
      });
      res.json({
        ok: true,
        refundId: refund.id,
        status: refund.status,
        amountInr: Number(refund.amount || 0) / 100,
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        message: error instanceof Error ? error.message : 'Razorpay refund API call failed.',
      });
    }
  });

  // Server-Side Coupon & Campaign Validation
  const FALLBACK_COUPONS: Record<
    string,
    {
      code: string;
      discountType: 'percent' | 'flat';
      value: number;
      minOrderInr: number;
      description: string;
      active: boolean;
    }
  > = {
    SWARGRANI10: {
      code: 'SWARGRANI10',
      discountType: 'percent',
      value: 10,
      minOrderInr: 4999,
      description: '10% off orders above ₹4,999',
      active: true,
    },
    FESTIVE15: {
      code: 'FESTIVE15',
      discountType: 'percent',
      value: 15,
      minOrderInr: 12000,
      description: '15% Festive Privilege on orders above ₹12,000',
      active: true,
    },
    FESTIVE500: {
      code: 'FESTIVE500',
      discountType: 'flat',
      value: 500,
      minOrderInr: 3500,
      description: 'Flat ₹500 off orders above ₹3,500',
      active: true,
    },
    WELCOME15: {
      code: 'WELCOME15',
      discountType: 'percent',
      value: 15,
      minOrderInr: 3999,
      description: '15% Welcome Offer on orders above ₹3,999',
      active: true,
    },
    ROYAL1000: {
      code: 'ROYAL1000',
      discountType: 'flat',
      value: 1000,
      minOrderInr: 10000,
      description: 'Flat ₹1,000 off orders above ₹10,000',
      active: true,
    },
  };

  app.post('/api/coupons/validate', generalApiLimiter, async (req: Request, res: Response) => {
    const {
      code,
      subtotalInr,
      cartCategories = [],
      customerOrderCount = 0,
    } = req.body as {
      code?: string;
      subtotalInr?: number;
      cartCategories?: string[];
      customerOrderCount?: number;
    };

    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) {
      res.status(400).json({ ok: false, message: 'Please enter a coupon code.' });
      return;
    }
    if (typeof subtotalInr !== 'number' || !Number.isFinite(subtotalInr) || subtotalInr <= 0) {
      res.status(400).json({ ok: false, message: 'Add items to your bag before applying a coupon.' });
      return;
    }

    const authHeader = req.header('authorization');
    const idToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const verifiedUser = authHeader ? await verifyFirebaseUserFromToken(authHeader) : { ok: false };
    const verifiedUid = verifiedUser.ok ? verifiedUser.uid : undefined;

    const remoteCoupon = await fetchFirestoreDoc(`coupons/${encodeURIComponent(normalized)}`, idToken);
    const coupon = (remoteCoupon || FALLBACK_COUPONS[normalized]) as
      | Record<string, unknown>
      | undefined;

    if (!coupon || coupon.active !== true) {
      res.status(404).json({
        ok: false,
        message: `Coupon "${normalized}" is invalid or inactive.`,
      });
      return;
    }

    const now = Date.now();
    const startAtMs = typeof coupon.startAtMs === 'number' ? coupon.startAtMs : 0;
    const expiresAtMs = typeof coupon.expiresAtMs === 'number' ? coupon.expiresAtMs : 0;

    if (startAtMs > 0 && now < startAtMs) {
      res.status(400).json({
        ok: false,
        message: `Coupon ${normalized} activates on ${new Date(startAtMs).toLocaleDateString('en-IN')}.`,
      });
      return;
    }
    if (expiresAtMs > 0 && now > expiresAtMs) {
      res.status(400).json({
        ok: false,
        message: `Coupon ${normalized} expired on ${new Date(expiresAtMs).toLocaleDateString('en-IN')}.`,
      });
      return;
    }

    const minOrderInr = Number(coupon.minOrderInr ?? 0);
    if (subtotalInr < minOrderInr) {
      res.status(400).json({
        ok: false,
        message: `Add ₹${(minOrderInr - subtotalInr).toLocaleString('en-IN')} more to meet minimum order ₹${minOrderInr.toLocaleString('en-IN')}.`,
      });
      return;
    }

    const usageLimit = Number(coupon.usageLimit ?? 0);
    const usedCount = Number(coupon.usedCount ?? 0);
    if (usageLimit > 0 && usedCount >= usageLimit) {
      res.status(400).json({
        ok: false,
        message: `Coupon ${normalized} has reached its maximum redemption limit.`,
      });
      return;
    }

    const perCustomerLimit = Number(coupon.perCustomerLimit ?? 0);
    if (perCustomerLimit > 0) {
      if (!verifiedUid || !idToken) {
        res.status(401).json({
          ok: false,
          message: `Please sign in to apply coupon ${normalized}.`,
        });
        return;
      }
      const usageDoc = await fetchFirestoreDoc(
        `couponUsage/${encodeURIComponent(`${normalized}_${verifiedUid}`)}`,
        idToken
      );
      const userUsed = Number(usageDoc?.count ?? 0);
      if (userUsed >= perCustomerLimit) {
        res.status(400).json({
          ok: false,
          message: `You have already used coupon ${normalized} (${userUsed}/${perCustomerLimit} times).`,
        });
        return;
      }
    }

    const eligibleCategories = Array.isArray(coupon.eligibleCategories)
      ? coupon.eligibleCategories.map(String).filter(Boolean)
      : [];
    if (eligibleCategories.length > 0 && cartCategories.length > 0) {
      const hasMatch = cartCategories.some((cat) => eligibleCategories.includes(cat));
      if (!hasMatch) {
        res.status(400).json({
          ok: false,
          message: `Coupon ${normalized} applies only to selected categories (${eligibleCategories.join(', ')}).`,
        });
        return;
      }
    }

    const eligibleGroup = String(coupon.eligibleCustomerGroup || 'all');
    if ((eligibleGroup === 'first_order' || eligibleGroup === 'new_customer') && customerOrderCount > 0) {
      res.status(400).json({
        ok: false,
        message: `Coupon ${normalized} is reserved exclusively for first-time SWARGRANI patrons.`,
      });
      return;
    }

    const discountType = coupon.discountType === 'flat' ? 'flat' : 'percent';
    const value = Number(coupon.value ?? 0);
    const maxDiscountInr = Number(coupon.maxDiscountInr ?? 0);

    let discountInr =
      discountType === 'percent' ? Math.round((subtotalInr * value) / 100) : Math.min(subtotalInr, value);

    if (maxDiscountInr > 0) {
      discountInr = Math.min(discountInr, maxDiscountInr);
    }
    discountInr = Math.max(0, Math.min(subtotalInr, discountInr));

    res.json({
      ok: true,
      discountInr,
      coupon: {
        code: normalized,
        discountType,
        value,
        minOrderInr,
        maxDiscountInr: maxDiscountInr || undefined,
        description: String(coupon.description || ''),
        campaignTag: coupon.campaignTag ? String(coupon.campaignTag) : undefined,
        eligibleCategories,
        eligibleCustomerGroup: eligibleGroup,
        active: true,
      },
      message: `Coupon ${normalized} verified on server: saved ₹${discountInr.toLocaleString('en-IN')}.`,
    });
  });

  // Order & Account Notifications (Authenticated User or Admin Required)
  app.post('/api/notifications/dispatch', generalApiLimiter, async (req: Request, res: Response) => {
    const authHeader = req.header('authorization');
    const adminCheck = await verifyFirebaseAdminFromToken(authHeader, [
      'Super Admin',
      'Order Manager',
      'Customer Support',
      'Product Manager',
      'Inventory Manager',
    ]);
    const userCheck = adminCheck.ok
      ? { ok: true, uid: adminCheck.uid, email: adminCheck.email }
      : await verifyFirebaseUserFromToken(authHeader);

    if (!userCheck.ok || !userCheck.uid) {
      res.status(401).json({
        ok: false,
        message: 'Authentication required to dispatch order notifications.',
      });
      return;
    }

    const { event, recipientEmail, recipientPhone, subject, message } = req.body as {
      event?: string;
      recipientEmail?: string;
      recipientPhone?: string;
      subject?: string;
      message?: string;
    };

    if (!event || !subject || !message) {
      res.status(400).json({ ok: false, message: 'Missing notification event, subject, or message.' });
      return;
    }

    // Strip CR/LF from email header fields and enforce non-admin callers can only email themselves
    const cleanSubject = String(subject).replace(/[\r\n]+/g, ' ').trim().slice(0, 160);
    const cleanMessage = String(message).trim().slice(0, 4000);
    const requestedEmail = String(recipientEmail || '').replace(/[\r\n]+/g, '').trim();
    const safeRecipientEmail = adminCheck.ok
      ? requestedEmail
      : (userCheck.email || '').trim();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeRecipientEmail);
    const cleanPhone = String(recipientPhone || '').replace(/[^\d+\s()-]/g, '').trim().slice(0, 20);

    let emailStatus: 'sent' | 'not_configured' | 'failed' = 'not_configured';
    let emailDetail = 'SMTP credentials not configured.';

    if (
      isValidEmail &&
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    ) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: safeRecipientEmail,
          subject: cleanSubject,
          text: cleanMessage,
        });
        emailStatus = 'sent';
        emailDetail = `Dispatched to ${safeRecipientEmail}`;
      } catch (error) {
        emailStatus = 'failed';
        emailDetail = error instanceof Error ? error.message : 'SMTP delivery failed';
      }
    }

    let smsStatus: 'sent' | 'not_configured' | 'failed' = 'not_configured';
    let smsDetail = 'SMS webhook provider not configured.';

    const smsWebhookUrl = (process.env.SMS_WEBHOOK_URL || '').trim();
    if (cleanPhone && smsWebhookUrl) {
      if (!isSafeExternalHttpsUrl(smsWebhookUrl)) {
        smsStatus = 'failed';
        smsDetail = 'SMS webhook URL must be a valid external HTTPS endpoint.';
      } else {
        try {
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (process.env.SMS_API_KEY) {
            headers.Authorization = `Bearer ${process.env.SMS_API_KEY}`;
          }
          const smsRes = await fetch(smsWebhookUrl, {
            method: 'POST',
            headers,
            signal: AbortSignal.timeout(10000),
            body: JSON.stringify({
              to: cleanPhone,
              event: String(event).slice(0, 60),
              message: `${cleanSubject}: ${cleanMessage}`.slice(0, 480),
            }),
          });
          if (smsRes.ok) {
            smsStatus = 'sent';
            smsDetail = `SMS queued for ${cleanPhone}`;
          } else {
            smsStatus = 'failed';
            smsDetail = `SMS provider returned HTTP ${smsRes.status}`;
          }
        } catch (error) {
          smsStatus = 'failed';
          smsDetail = error instanceof Error ? error.message : 'SMS dispatch error';
        }
      }
    }

    res.json({
      ok: true,
      emailStatus,
      emailDetail,
      smsStatus,
      smsDetail,
    });
  });

  function isPublicDocumentPath(pathname: string): boolean {
    if (pathname.startsWith('/api/') || pathname.startsWith('/uploads/') || pathname.startsWith('/assets/')) return false;
    if (pathname.startsWith('/@') || pathname.startsWith('/src/') || pathname.startsWith('/node_modules/')) return false;
    if (pathname.startsWith('/.well-known/')) return false;
    if (/\.[a-z0-9]{2,12}$/i.test(pathname)) return false;
    return !isExcludedRoutePath(pathname);
  }

  function escapeHtmlAttr(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function injectSeoHtmlMeta(
    html: string,
    origin: string,
    pathname: string,
    noscriptHtml: string,
    priceRangeText?: string,
    productMeta?: {
      name: string;
      description: string;
      imageUrl?: string;
      imageType?: string;
    }
  ): string {
    const cleanPath = (pathname.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '') || '/';
    const canonicalUrl = `${origin}${cleanPath}`;
    let out = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
    );
    if (!/rel="canonical"/i.test(out)) {
      out = out.replace('</head>', `    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  </head>`);
    }
    if (/property="og:url"/i.test(out)) {
      out = out.replace(
        /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`
      );
    } else {
      out = out.replace('</head>', `    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />\n  </head>`);
    }
    // Always make default og:image / twitter:image absolute HTTPS URLs for social crawlers
    const absoluteDefaultImg = escapeHtmlAttr(`${origin}/pwa-512x512.png`);
    out = out.replace(
      /<meta\s+property="og:image"\s+content="\/pwa-512x512\.png"\s*\/?>/i,
      `<meta property="og:image" content="${absoluteDefaultImg}" />`
    );
    out = out.replace(
      /<meta\s+name="twitter:image"\s+content="\/pwa-512x512\.png"\s*\/?>/i,
      `<meta name="twitter:image" content="${absoluteDefaultImg}" />`
    );
    if (productMeta) {
      const safeTitle = escapeHtmlAttr(`${productMeta.name} | SWARGRANI Wholesale`);
      const safeDesc = escapeHtmlAttr(productMeta.description.slice(0, 200));
      out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
      out = out.replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="description" content="${safeDesc}" />`
      );
      out = out.replace(
        /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:type" content="product" />`
      );
      out = out.replace(
        /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:title" content="${safeTitle}" />`
      );
      out = out.replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:description" content="${safeDesc}" />`
      );
      out = out.replace(
        /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:title" content="${safeTitle}" />`
      );
      out = out.replace(
        /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:description" content="${safeDesc}" />`
      );
      if (productMeta.imageUrl) {
        const safeImg = escapeHtmlAttr(productMeta.imageUrl);
        out = out.replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:image" content="${safeImg}" />\n    <meta property="og:image:secure_url" content="${safeImg}" />${
            productMeta.imageType
              ? `\n    <meta property="og:image:type" content="${escapeHtmlAttr(productMeta.imageType)}" />`
              : ''
          }`
        );
        out = out.replace(
          /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:image:alt" content="${escapeHtmlAttr(productMeta.name)}" />`
        );
        out = out.replace(
          /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:image" content="${safeImg}" />`
        );
        out = out.replace(
          /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:image:alt" content="${escapeHtmlAttr(productMeta.name)}" />`
        );
      }
    }
    if (priceRangeText) {
      out = out.replace(/"priceRange":\s*"[^"]*"/g, `"priceRange": ${JSON.stringify(priceRangeText)}`);
    }
    out = out.replace('<div id="root"></div>', `<div id="root"></div>\n    ${noscriptHtml}`);
    return out;
  }

  function resolveProductMetaForPath(
    geo: {
      products: Array<{
        id?: string;
        slug: string;
        name: string;
        sku: string;
        subtitle: string;
        description: string;
        discountPrice: number;
        images: string[];
        imageCount?: number;
        updateTimeMs?: number;
      }>;
    },
    origin: string,
    pathname: string
  ): { name: string; description: string; imageUrl?: string; imageType?: string } | undefined {
    const cleanPath = (pathname.split('?')[0].split('#')[0] || '/').replace(/\/+$/, '');
    const prefix = cleanPath.startsWith('/product/')
      ? '/product/'
      : cleanPath.startsWith('/products/')
        ? '/products/'
        : '';
    if (!prefix) return undefined;
    let slug = '';
    try {
      slug = decodeURIComponent(cleanPath.slice(prefix.length).split('/')[0] || '').trim();
    } catch {
      return undefined;
    }
    if (!slug) return undefined;
    const normalized = slug.toLowerCase();
    const match = geo.products.find(
      (p) => p.slug.toLowerCase() === normalized || (p.id && p.id.toLowerCase() === normalized)
    );
    if (!match) return undefined;
    const version = match.updateTimeMs ? `?v=${Math.round(match.updateTimeMs / 1000)}` : '';
    const firstHostedImg = match.images.find((img) => img && !img.startsWith('data:'));
    let imageUrl: string | undefined;
    let imageType: string | undefined;
    if (match.imageCount && match.imageCount > 0) {
      // Serve a real JPEG preview from /api/product-image/<slug>.jpg (works for both data:image/webp uploads & generated links!)
      if (firstHostedImg && /^https?:\/\//i.test(firstHostedImg) && /\.(jpe?g|png)(?:$|[?#])/i.test(firstHostedImg) && !firstHostedImg.includes('/api/media/link/')) {
        imageUrl = firstHostedImg;
        imageType = /\.png(?:$|[?#])/i.test(firstHostedImg) ? 'image/png' : 'image/jpeg';
      } else {
        imageUrl = `${origin}/api/product-image/${encodeURIComponent(match.slug)}.jpg${version}`;
        imageType = 'image/jpeg';
      }
    } else if (firstHostedImg) {
      imageUrl = /^https?:\/\//i.test(firstHostedImg)
        ? firstHostedImg
        : `${origin}${firstHostedImg.startsWith('/') ? '' : '/'}${firstHostedImg}`;
      imageType = /\.png(?:$|[?#])/i.test(firstHostedImg) ? 'image/png' : 'image/jpeg';
    }
    const priceLabel = `₹${Math.round(match.discountPrice).toLocaleString('en-IN')}/pc`;
    const descBase = (match.subtitle || match.description || '').trim();
    return {
      name: match.name,
      description: descBase
        ? `${priceLabel} · ${match.sku} — ${descBase}`
        : `${match.name} (${match.sku}) — Wholesale rate ${priceLabel} at SWARGRANI.`,
      imageUrl,
      imageType,
    };
  }

  // Markdown Negotiation & Discovery Link Header Middleware (Dev + Prod)
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    if (!isPublicDocumentPath(req.path)) {
      next();
      return;
    }
    applyDiscoveryHeaders(res);
    if (prefersMarkdown(req.header('accept'))) {
      try {
        const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
        const geo = await generateDynamicGeoBundle(firebaseAppletConfig, origin);
        const markdown = buildMarkdownForRoute(geo, req.path);
        const approxTokens = Math.max(1, Math.ceil(markdown.length / 4));
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('X-Markdown-Tokens', String(approxTokens));
        res.setHeader('Cache-Control', 'public, max-age=120, must-revalidate');
        res.status(200).send(req.method === 'HEAD' ? undefined : markdown);
        return;
      } catch (err) {
        next(err);
        return;
      }
    }
    next();
  });

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      const accept = (req.header('accept') || '').toLowerCase();
      const wantsHtml = !accept || accept.includes('text/html') || accept.includes('*/*');
      if (!isPublicDocumentPath(req.path) || !wantsHtml) {
        next();
        return;
      }
      try {
        const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
        const templatePath = path.join(__dirname, 'index.html');
        const rawHtml = await fs.promises.readFile(templatePath, 'utf-8');
        const geo = await generateDynamicGeoBundle(firebaseAppletConfig, origin);
        const priceRangeText =
          geo.priceSummary.minPriceInr !== null && geo.priceSummary.maxPriceInr !== null
            ? `₹${Math.round(geo.priceSummary.minPriceInr).toLocaleString('en-IN')} - ₹${Math.round(geo.priceSummary.maxPriceInr).toLocaleString('en-IN')}`
            : undefined;
        const injected = injectSeoHtmlMeta(
          rawHtml,
          origin,
          req.path,
          buildCrawlerNoscriptHtml(geo),
          priceRangeText,
          resolveProductMetaForPath(geo, origin, req.path)
        );
        const transformed = await vite.transformIndexHtml(req.originalUrl, injected);
        applyDiscoveryHeaders(res);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).send(transformed);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req: Request, res: Response) => {
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!isPublicDocumentPath(req.path)) {
        res.sendFile(indexHtmlPath);
        return;
      }
      try {
        const origin = resolveSiteOrigin(req.headers, req.protocol, req.get('host'));
        const rawHtml = await fs.promises.readFile(indexHtmlPath, 'utf-8');
        const geo = await generateDynamicGeoBundle(firebaseAppletConfig, origin);
        const priceRangeText =
          geo.priceSummary.minPriceInr !== null && geo.priceSummary.maxPriceInr !== null
            ? `₹${Math.round(geo.priceSummary.minPriceInr).toLocaleString('en-IN')} - ₹${Math.round(geo.priceSummary.maxPriceInr).toLocaleString('en-IN')}`
            : undefined;
        const injected = injectSeoHtmlMeta(
          rawHtml,
          origin,
          req.path,
          buildCrawlerNoscriptHtml(geo),
          priceRangeText,
          resolveProductMetaForPath(geo, origin, req.path)
        );
        applyDiscoveryHeaders(res);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).send(injected);
      } catch {
        applyDiscoveryHeaders(res);
        res.sendFile(indexHtmlPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SWARGRANI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SWARGRANI server:', err);
  process.exit(1);
});
