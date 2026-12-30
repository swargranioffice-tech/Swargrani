import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FirestoreConfigLike, generateDynamicSitemapBundle } from '../server/sitemapEngine.ts';
import { generateDynamicGeoBundle } from '../server/geoEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

function loadFirebaseConfig(): FirestoreConfigLike {
  const configPath = path.join(rootDir, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirestoreConfigLike;
  }
  return {};
}

function resolveStaticSiteOrigin(): string {
  const raw = (process.env.PUBLIC_SITE_URL || process.env.SITE_URL || '').trim();
  if (raw && /^https?:\/\//i.test(raw) && !/^https:\/\/ais-dev-/i.test(raw)) {
    try {
      return new URL(raw).origin;
    } catch {
      // fall back to production domain
    }
  }
  return 'https://swargrani.com';
}

function writeFileIfNeeded(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf-8');
}

async function main() {
  const origin = resolveStaticSiteOrigin();
  const config = loadFirebaseConfig();

  const [sitemapBundle, geoBundle] = await Promise.all([
    generateDynamicSitemapBundle(config, origin, true, { staticHostMode: true }),
    generateDynamicGeoBundle(config, origin, true),
  ]);

  const productsPath = path.join(publicDir, 'sitemap-products.xml');
  const keepExistingProducts =
    !sitemapBundle.firestoreLiveConnected && fs.existsSync(productsPath);

  writeFileIfNeeded(path.join(publicDir, 'robots.txt'), sitemapBundle.robotsTxt);
  writeFileIfNeeded(path.join(publicDir, 'sitemap.xml'), sitemapBundle.indexXml);
  writeFileIfNeeded(path.join(publicDir, 'sitemap_index.xml'), sitemapBundle.indexXml);
  writeFileIfNeeded(path.join(publicDir, 'sitemap-index.xml'), sitemapBundle.indexXml);
  writeFileIfNeeded(path.join(publicDir, 'sitemap-pages.xml'), sitemapBundle.children.pages.xml);
  if (!keepExistingProducts) {
    writeFileIfNeeded(productsPath, sitemapBundle.children.products.xml);
  }
  writeFileIfNeeded(
    path.join(publicDir, 'sitemap-categories.xml'),
    sitemapBundle.children.categories.xml
  );
  writeFileIfNeeded(
    path.join(publicDir, 'sitemap-collections.xml'),
    sitemapBundle.children.collections.xml
  );
  writeFileIfNeeded(path.join(publicDir, 'sitemap-blogs.xml'), sitemapBundle.children.blogs.xml);
  writeFileIfNeeded(path.join(publicDir, 'sitemap-images.xml'), sitemapBundle.children.images.xml);
  writeFileIfNeeded(path.join(publicDir, 'llms.txt'), geoBundle.llmsTxt);
  writeFileIfNeeded(path.join(publicDir, 'llms-full.txt'), geoBundle.llmsFullTxt);

  console.log(
    `Generated static SEO files for ${origin}: ` +
      `${sitemapBundle.totalCanonicalUrls} URLs (Firestore live: ${sitemapBundle.firestoreLiveConnected})`
  );
}

main().catch((err) => {
  console.warn('Static sitemap generation skipped:', err instanceof Error ? err.message : err);
});
