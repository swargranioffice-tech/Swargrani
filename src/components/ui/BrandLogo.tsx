import React, { useEffect, useState } from 'react';
import { AppLanguage } from '../../data/translations';
import { isSafeMediaUrl } from '../../utils/wholesale';

export const DEFAULT_BRAND_LOGO_LIGHT_URL =
  '/assets/aistudio/swargrani_logo_transparent_light.png';
export const DEFAULT_BRAND_LOGO_DARK_URL =
  '/assets/aistudio/swargrani_logo_transparent_dark.png';

interface BrandLogoProps {
  brandName: string;
  lang?: AppLanguage;
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  logoUrl?: string;
  className?: string;
}

/**
 * Transparent-background SWARGRANI logo tuned to the website palette:
 * - Light backgrounds (#FAF7F2 ivory): signature royal maroon (#5A1424)
 * - Dark backgrounds (#230B12 / #1F1718): luminous champagne gold (#C8A464–#F7E5B9)
 * No background box or border — blends seamlessly across every viewport.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName,
  theme = 'light',
  size = 'md',
  logoUrl,
  className = '',
}) => {
  const cleanName = (brandName || 'SWARGRANI').trim().replace(/\.com$/i, '');
  const isDark = theme === 'dark';
  const defaultSrc = isDark ? DEFAULT_BRAND_LOGO_DARK_URL : DEFAULT_BRAND_LOGO_LIGHT_URL;
  const resolvedOverride = logoUrl && isSafeMediaUrl(logoUrl) ? logoUrl.trim() : '';
  const initialSrc = resolvedOverride || defaultSrc;
  const [imgSrc, setImgSrc] = useState(initialSrc);

  useEffect(() => {
    setImgSrc(resolvedOverride || defaultSrc);
  }, [resolvedOverride, defaultSrc]);

  const heightClass =
    size === 'lg'
      ? 'h-12 sm:h-14'
      : size === 'sm'
      ? 'h-8 sm:h-9'
      : 'h-7 min-[375px]:h-8 min-[420px]:h-9 sm:h-11';

  return (
    <span
      className={`group inline-flex items-center shrink-0 select-none bg-transparent aspect-[519/157] ${heightClass} ${className}`}
    >
      <img
        src={imgSrc}
        alt={`${cleanName} — स्वर्गरानी | স্বর্গরানী`}
        width={519}
        height={157}
        decoding="async"
        onError={() => {
          if (imgSrc !== defaultSrc) {
            setImgSrc(defaultSrc);
          }
        }}
        className="w-full h-full object-contain block"
      />
    </span>
  );
};
