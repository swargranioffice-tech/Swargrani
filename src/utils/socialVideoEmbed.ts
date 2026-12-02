import { SocialVideoPlatform } from '../types/store';

export interface ParsedSocialVideoEmbed {
  ok: boolean;
  platform?: SocialVideoPlatform;
  canonicalUrl?: string;
  embedSrc?: string;
  aspectRatio?: 'portrait' | 'landscape';
  watchLabel?: string;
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

export function detectSocialPlatformFromUrl(rawUrl: string): SocialVideoPlatform | null {
  try {
    const parsed = new URL(rawUrl.trim());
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
 * Validates and converts an Instagram Reel/Video or Facebook Video/Reel URL
 * into its official Meta embed URL and canonical watch URL.
 */
export function parseOfficialMetaVideoUrl(
  rawUrl: string,
  expectedPlatform?: SocialVideoPlatform
): ParsedSocialVideoEmbed {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste a valid Instagram Reel or Facebook video URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Please enter a complete URL starting with https://.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Only secure https:// Instagram and Facebook links are supported.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  // Official Instagram Reel / Post / TV Embed
  if (INSTAGRAM_HOSTS.has(host)) {
    if (expectedPlatform && expectedPlatform !== 'instagram') {
      return {
        ok: false,
        error: 'This is an Instagram link. Switch Platform to Instagram Reel.',
      };
    }

    // Supports /reel/{code}, /reels/{code}, /p/{code}, /tv/{code}, or /{username}/reel/{code}
    const match = parsed.pathname.match(
      /(?:^|\/)(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,40})(?:\/|$)/i
    );
    if (!match) {
      return {
        ok: false,
        error:
          'Enter a direct Instagram Reel or Post URL (e.g., https://www.instagram.com/reel/CODE/).',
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
      canonicalUrl,
      embedSrc,
      aspectRatio: 'portrait',
      watchLabel: 'Watch on Instagram',
    };
  }

  // Official Facebook Video / Reel Plugin Embed
  if (FACEBOOK_HOSTS.has(host)) {
    if (expectedPlatform && expectedPlatform !== 'facebook') {
      return {
        ok: false,
        error: 'This is a Facebook link. Switch Platform to Facebook Video / Reel.',
      };
    }

    const path = parsed.pathname || '';
    const isReel = /\/reel\/|\/share\/r\//i.test(path);
    const isVideo =
      host.endsWith('fb.watch') ||
      isReel ||
      /\/videos\/|\/watch\/?|\/video\.php|\/share\/v\//i.test(path);

    if (!isVideo) {
      return {
        ok: false,
        error:
          'Enter a direct Facebook Video or Reel URL (e.g., https://www.facebook.com/reel/ID or https://www.facebook.com/watch/?v=ID).',
      };
    }

    // Keep clean canonical HTTPS URL (preserve ?v= query param for /watch/ links)
    const videoIdParam = parsed.searchParams.get('v');
    const cleanPath = path.replace(/\/+$/, '') || '/';
    const canonicalUrl = videoIdParam
      ? `https://www.facebook.com/watch/?v=${encodeURIComponent(videoIdParam)}`
      : `${parsed.origin}${cleanPath}`;

    const embedSrc = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
      canonicalUrl
    )}&show_text=false&t=0`;

    return {
      ok: true,
      platform: 'facebook',
      canonicalUrl,
      embedSrc,
      aspectRatio: isReel ? 'portrait' : 'landscape',
      watchLabel: 'Watch on Facebook',
    };
  }

  return {
    ok: false,
    error: 'Only official Instagram (instagram.com) and Facebook (facebook.com / fb.watch) URLs are supported.',
  };
}
