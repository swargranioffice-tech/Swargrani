import { SocialVideoPlatform } from '../types/store';

export interface ParsedSocialVideoEmbed {
  ok: boolean;
  platform?: SocialVideoPlatform;
  embedKind?: 'video' | 'post';
  canonicalUrl?: string;
  embedSrc?: string;
  aspectRatio?: 'portrait' | 'landscape';
  watchLabel?: string;
  extractedFromHtml?: boolean;
  error?: string;
}

const INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
]);

const FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
  'www.fb.watch',
]);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

/**
 * Safely extracts an official Instagram or Facebook URL from either:
 * - A plain URL (https://www.instagram.com/reel/... or https://www.facebook.com/...)
 * - Official pasted Meta Embed HTML (<iframe src="...">, <blockquote data-instgrm-permalink="...">,
 *   <div class="fb-video" data-href="...">, <div class="fb-post" data-href="...">, or <a href="...">)
 *
 * Never injects or executes raw HTML or <script> tags.
 */
export function extractMetaUrlFromHtmlOrLink(rawInput: string): {
  url: string | null;
  extractedFromHtml: boolean;
  hintKind?: 'video' | 'post';
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { url: null, extractedFromHtml: false };

  const looksLikeHtml = trimmed.includes('<') && trimmed.includes('>');
  if (!looksLikeHtml) {
    return { url: trimmed, extractedFromHtml: false };
  }

  const decoded = decodeHtmlEntities(trimmed);

  // 1. Official Facebook plugin iframe: <iframe src="https://www.facebook.com/plugins/video.php?href=...">
  const iframeSrcMatch = decoded.match(/<iframe[^>]+src\s*=\s*["']([^"']+)["']/i);
  if (iframeSrcMatch?.[1]) {
    const candidateSrc = iframeSrcMatch[1].trim();
    try {
      const srcUrl = new URL(candidateSrc);
      const host = srcUrl.hostname.toLowerCase();
      if (FACEBOOK_HOSTS.has(host) && srcUrl.pathname.startsWith('/plugins/')) {
        const innerHref = srcUrl.searchParams.get('href');
        const hintKind = srcUrl.pathname.includes('post.php') ? 'post' : 'video';
        if (innerHref) {
          return { url: innerHref.trim(), extractedFromHtml: true, hintKind };
        }
      }
      if (INSTAGRAM_HOSTS.has(host) || FACEBOOK_HOSTS.has(host)) {
        return { url: candidateSrc, extractedFromHtml: true };
      }
    } catch {
      // continue checking other attributes
    }
  }

  // 2. Official Instagram blockquote embed: data-instgrm-permalink="https://www.instagram.com/..."
  const igPermalinkMatch = decoded.match(/data-instgrm-permalink\s*=\s*["']([^"']+)["']/i);
  if (igPermalinkMatch?.[1]) {
    return { url: igPermalinkMatch[1].trim(), extractedFromHtml: true };
  }

  // 3. Official Facebook XFBML embed: <div class="fb-video" data-href="..."> or <div class="fb-post" data-href="...">
  const fbHrefMatch = decoded.match(/data-href\s*=\s*["']([^"']+)["']/i);
  if (fbHrefMatch?.[1]) {
    const hintKind = /class\s*=\s*["'][^"']*fb-post/i.test(decoded) ? 'post' : 'video';
    return { url: fbHrefMatch[1].trim(), extractedFromHtml: true, hintKind };
  }

  // 4. Fallback: find first https:// instagram.com or facebook.com / fb.watch link inside pasted snippet
  const anyMetaLinkMatch = decoded.match(
    /https:\/\/(?:www\.|m\.|web\.|fb\.)?(?:instagram\.com|facebook\.com|fb\.watch)\/[^\s"'<>]+/i
  );
  if (anyMetaLinkMatch?.[0]) {
    return { url: anyMetaLinkMatch[0].trim(), extractedFromHtml: true };
  }

  return { url: null, extractedFromHtml: true };
}

export function detectSocialPlatformFromUrl(rawInput: string): SocialVideoPlatform | null {
  const { url } = extractMetaUrlFromHtmlOrLink(rawInput);
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (INSTAGRAM_HOSTS.has(host)) return 'instagram';
    if (FACEBOOK_HOSTS.has(host)) return 'facebook';
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates and converts an Instagram Reel/Post or Facebook Video/Reel/Post URL
 * (or official pasted FB/IG HTML embed code) into its official Meta iframe embed URL
 * and canonical watch URL.
 */
export function parseOfficialMetaVideoUrl(
  rawInput: string,
  expectedPlatform?: SocialVideoPlatform
): ParsedSocialVideoEmbed {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Paste an official Instagram/Facebook embed HTML code or direct https:// link.',
    };
  }

  const extracted = extractMetaUrlFromHtmlOrLink(trimmed);
  if (!extracted.url) {
    return {
      ok: false,
      error:
        'Could not find a valid Instagram or Facebook URL inside the pasted HTML embed snippet.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(extracted.url);
  } catch {
    return { ok: false, error: 'Please paste a valid https:// Instagram/Facebook link or official embed HTML.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Only secure https:// Instagram and Facebook embeds are allowed.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  // Official Instagram Reel / Post / TV Embed
  if (INSTAGRAM_HOSTS.has(host)) {
    if (expectedPlatform && expectedPlatform !== 'instagram') {
      return {
        ok: false,
        error: 'This is an Instagram embed. Switch Platform to Instagram.',
      };
    }

    const match = parsed.pathname.match(
      /(?:^|\/)(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,40})(?:\/|$)/i
    );
    if (!match) {
      return {
        ok: false,
        error:
          'Paste a direct Instagram Reel/Post link or official Instagram embed HTML (e.g., instagram.com/reel/CODE/ or instagram.com/p/CODE/).',
      };
    }

    const rawKind = match[1].toLowerCase();
    const kind = rawKind === 'reels' ? 'reel' : rawKind;
    const shortcode = match[2];
    const canonicalUrl = `https://www.instagram.com/${kind}/${shortcode}/`;
    const embedSrc = `https://www.instagram.com/${kind}/${shortcode}/embed/`;

    return {
      ok: true,
      platform: 'instagram',
      embedKind: kind === 'p' ? 'post' : 'video',
      canonicalUrl,
      embedSrc,
      aspectRatio: 'portrait',
      watchLabel: 'Open on Instagram',
      extractedFromHtml: extracted.extractedFromHtml,
    };
  }

  // Official Facebook Video / Reel / Post Plugin Embed
  if (FACEBOOK_HOSTS.has(host)) {
    if (expectedPlatform && expectedPlatform !== 'facebook') {
      return {
        ok: false,
        error: 'This is a Facebook embed. Switch Platform to Facebook.',
      };
    }

    const pathname = parsed.pathname || '';
    const isReel = /\/reel\/|\/share\/r\//i.test(pathname);
    const isVideo =
      host.endsWith('fb.watch') ||
      isReel ||
      /\/videos\/|\/watch\/?|\/video\.php|\/share\/v\//i.test(pathname);
    const isPost =
      extracted.hintKind === 'post' ||
      /\/posts\/|\/photos\/|\/permalink\.php|\/photo\.php|\/share\/p\//i.test(pathname);

    if (!isVideo && !isPost) {
      return {
        ok: false,
        error:
          'Paste a Facebook Video, Reel, or Post link/embed HTML (e.g., facebook.com/reel/..., facebook.com/watch/?v=..., or facebook.com/page/posts/...).',
      };
    }

    const videoIdParam = parsed.searchParams.get('v');
    const storyFbid = parsed.searchParams.get('story_fbid');
    const pageId = parsed.searchParams.get('id');
    const cleanPath = pathname.replace(/\/+$/, '') || '/';

    let canonicalUrl = `${parsed.origin}${cleanPath}`;
    if (videoIdParam) {
      canonicalUrl = `https://www.facebook.com/watch/?v=${encodeURIComponent(videoIdParam)}`;
    } else if (storyFbid && pageId) {
      canonicalUrl = `https://www.facebook.com/permalink.php?story_fbid=${encodeURIComponent(
        storyFbid
      )}&id=${encodeURIComponent(pageId)}`;
    }

    const usePostPlugin = isPost && !isVideo;
    const embedSrc = usePostPlugin
      ? `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(
          canonicalUrl
        )}&show_text=true&width=500`
      : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
          canonicalUrl
        )}&show_text=false&t=0`;

    return {
      ok: true,
      platform: 'facebook',
      embedKind: usePostPlugin ? 'post' : 'video',
      canonicalUrl,
      embedSrc,
      aspectRatio: isReel || usePostPlugin ? 'portrait' : 'landscape',
      watchLabel: 'Open on Facebook',
      extractedFromHtml: extracted.extractedFromHtml,
    };
  }

  return {
    ok: false,
    error:
      'Only official Instagram (instagram.com) and Facebook (facebook.com / fb.watch) embeds are supported.',
  };
}
