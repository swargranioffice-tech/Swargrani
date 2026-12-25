import React, { useEffect, useState } from 'react';
import { AppLanguage } from '../../data/translations';
import { isSafeMediaUrl } from '../../utils/wholesale';

export const DEFAULT_BRAND_LOGO_URL = '/assets/aistudio/swargrani_logo_c8986537.png';

interface BrandLogoProps {
  brandName: string;
  lang?: AppLanguage;
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  logoUrl?: string;
  className?: string;
}

/**
 * Official SWARGRANI brand logo featuring the embossed gold wordmark and
 * Devanagari / Bengali script ("स्वर्गरानी | স্বর্গরানী") on deep maroon.
 * Uses the exact 554:148 aspect ratio so the emblem renders cleanly across
 * mobile, tablet, and desktop viewports with zero clipping or overflow.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName,
  theme = 'light',
  size = 'md',
  logoUrl,
  className = '',
}) => {
  const cleanName = (brandName || 'SWARGRANI').trim().replace(/\.com$/i, '');
  const resolvedOverride = logoUrl && isSafeMediaUrl(logoUrl) ? logoUrl.trim() : '';
  const initialSrc = resolvedOverride || DEFAULT_BRAND_LOGO_URL;
  const [imgSrc, setImgSrc] = useState(initialSrc);

  useEffect(() => {
    setImgSrc(resolvedOverride || DEFAULT_BRAND_LOGO_URL);
  }, [resolvedOverride]);

  const isDark = theme === 'dark';

  const heightClass =
    size === 'lg'
      ? 'h-12 sm:h-14'
      : size === 'sm'
      ? 'h-8 sm:h-9'
      : 'h-7 min-[375px]:h-8 min-[420px]:h-9 sm:h-11';

  const frameClass = isDark
    ? 'border-[#C8A464]/35 bg-[#33080F]'
    : 'border-[#C8A464]/60 bg-[#33080F] shadow-xs group-hover:border-[#5A1424]';

  return (
    <span
      className={`group inline-flex items-center shrink-0 select-none overflow-hidden rounded-md border transition-colors duration-200 aspect-[554/148] ${heightClass} ${frameClass} ${className}`}
    >
      <img
        src={imgSrc}
        alt={`${cleanName} — स्वर्गरानी | স্বর্গরানী`}
        width={554}
        height={148}
        decoding="async"
        onError={() => {
          if (imgSrc !== DEFAULT_BRAND_LOGO_URL) {
            setImgSrc(DEFAULT_BRAND_LOGO_URL);
          }
        }}
        className="w-full h-full object-contain block"
      />
    </span>
  );
};
