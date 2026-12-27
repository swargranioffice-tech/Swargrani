/* SWARGRANI.com Progressive Web App Service Worker */
const SW_VERSION = 'swargrani-v1.4.0';
const STATIC_CACHE = `${SW_VERSION}-static`;
const PAGES_CACHE = `${SW_VERSION}-pages`;

const ESSENTIAL_ASSETS = [
  '/',
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/favicon-32x32.png',
  '/favicon-16x16.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const SENSITIVE_OR_DYNAMIC_PREFIXES = [
  '/__/auth',
  '/__/firebase',
  '/admin',
  '/auth',
  '/login',
  '/cart',
  '/checkout',
  '/dashboard',
  '/api/',
  '/uploads/',
  '/robots.txt',
  '/sitemap',
  '/llms.txt',
  '/llms-full.txt',
  '/.well-known/',
];

const NEVER_CACHE_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
  'www.googleapis.com',
  'oauth2.googleapis.com',
  'content.googleapis.com',
  'ssl.gstatic.com',
  'www.gstatic.com',
  'api.razorpay.com',
  'checkout.razorpay.com',
  'www.instagram.com',
  'instagram.com',
  'www.facebook.com',
  'facebook.com',
  'connect.facebook.net',
];

const NEVER_CACHE_HOST_SUFFIXES = [
  '.firebaseapp.com',
  '.web.app',
  '.googleapis.com',
];

const STATIC_EXTENSIONS = /\.(?:js|mjs|css|png|jpg|jpeg|webp|avif|svg|ico|woff|woff2|ttf)$/i;

function isSensitivePath(pathname) {
  const lower = (pathname || '').toLowerCase();
  return SENSITIVE_OR_DYNAMIC_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(prefix)
  );
}

function isCacheableStaticAsset(url) {
  if (url.origin === self.location.origin) {
    if (isSensitivePath(url.pathname)) return false;
    return STATIC_EXTENSIONS.test(url.pathname);
  }
  // Cache Google Fonts stylesheets & font files safely
  return (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          ESSENTIAL_ASSETS.map((asset) =>
            cache.add(new Request(asset, { cache: 'reload' }))
          )
        )
      )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== PAGES_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept non-GET requests (POST/PUT/DELETE/etc.) or range/auth requests
  if (request.method !== 'GET') return;
  if (request.headers.has('authorization')) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle http(s) requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Bypass Firebase, Google OAuth, Razorpay, Meta embeds, and any sensitive/API/SEO endpoints completely
  if (NEVER_CACHE_HOSTS.includes(url.hostname)) return;
  if (
    url.hostname !== 'fonts.googleapis.com' &&
    NEVER_CACHE_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix))
  ) {
    return;
  }
  if (url.origin === self.location.origin && isSensitivePath(url.pathname)) return;
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/__vite')) return;

  // 1. Navigation / HTML documents: Network-First with safe offline fallback
  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
          if (
            response.ok &&
            response.type === 'basic' &&
            !cacheControl.includes('no-store') &&
            !cacheControl.includes('private')
          ) {
            const copy = response.clone();
            caches.open(PAGES_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          const cachedOffline = await caches.match('/offline.html');
          if (cachedOffline) return cachedOffline;
          const cachedHome = await caches.match('/');
          if (cachedHome) return cachedHome;
          return new Response(
            '<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Offline — SWARGRANI</title></head><body><h1>SWARGRANI</h1><p>You appear to be offline. Please reconnect and try again.</p></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // 2. Static assets (images, fonts, CSS, JS bundles): Cache-First with background refresh
  if (isCacheableStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request).then((response) => {
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});
