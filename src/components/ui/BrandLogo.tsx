import React from 'react';
import { AppLanguage } from '../../data/translations';

interface BrandLogoProps {
  brandName: string;
  lang?: AppLanguage;
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Pure typographic couture wordmark: SWARGRANI.com
 * Zero icons, zero symbols, zero pill boxes — crafted exclusively through
 * high-contrast editorial serif uppercase typography, subtle gilded accent, and italic ".com".
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName,
  lang = 'en',
  theme = 'light',
  size = 'md',
  className = '',
}) => {
  const cleanName = (brandName || 'SWARGRANI').trim().replace(/\.com$/i, '');
  const isEnglish = lang === 'en';
  const isDefaultSwargrani = isEnglish && cleanName.toLowerCase() === 'swargrani';
  const isDark = theme === 'dark';

  const baseSize =
    size === 'lg'
      ? 'text-[24px] sm:text-[34px]'
      : size === 'sm'
      ? 'text-[17px] sm:text-[21px]'
      : 'text-[16px] min-[390px]:text-[18px] sm:text-[26px]';

  const dotSize =
    size === 'lg'
      ? 'text-[22px] sm:text-[30px]'
      : size === 'sm'
      ? 'text-[16px] sm:text-[20px]'
      : 'text-[15px] min-[390px]:text-[17px] sm:text-[24px]';

  const comSize =
    size === 'lg'
      ? 'text-[15px] sm:text-[20px]'
      : size === 'sm'
      ? 'text-[11px] sm:text-[14px]'
      : 'text-[11px] min-[390px]:text-[12.5px] sm:text-[16px]';

  const primaryInk = isDark
    ? 'text-[#FAF7F2] group-hover:text-[#F6E8C8]'
    : 'text-[#5A1424] group-hover:text-[#440D19]';

  const accentGoldInk = isDark
    ? 'bg-gradient-to-b from-[#FFF3D1] via-[#DFBC74] to-[#B68634] bg-clip-text text-transparent'
    : 'bg-gradient-to-b from-[#A87620] via-[#7A4E10] to-[#5A1424] bg-clip-text text-transparent';

  const dotInk = isDark ? 'text-[#E5C886]' : 'text-[#B58126]';

  const comInk = isDark
    ? 'bg-gradient-to-r from-[#F7E5B9] via-[#DEC07D] to-[#C8A464] bg-clip-text text-transparent'
    : 'bg-gradient-to-r from-[#8E5F13] via-[#70460E] to-[#5A1424] bg-clip-text text-transparent';

  const hairlineColor = isDark
    ? 'from-[#E2CCA2] via-[#C8A464] to-transparent'
    : 'from-[#C8A464] via-[#8E5F13] to-transparent';

  return (
    <span
      className={`group inline-flex items-baseline whitespace-nowrap shrink-0 select-none leading-none font-brand-wordmark ${className}`}
    >
      {isDefaultSwargrani ? (
        <span
          className={`inline-flex items-baseline leading-none uppercase tracking-[0.07em] sm:tracking-[0.09em] ${baseSize}`}
        >
          {/* Sculpted opening S */}
          <span
            className={`font-bold text-[1.12em] transition-colors duration-200 ${primaryInk}`}
          >
            S
          </span>
          <span className={`font-semibold transition-colors duration-200 ${primaryInk}`}>
            WARG
          </span>
          {/* Signature gilded R */}
          <span
            className={`font-bold text-[1.1em] transition-transform duration-300 ease-out group-hover:-translate-y-[0.5px] ${accentGoldInk}`}
          >
            R
          </span>
          <span className={`font-semibold transition-colors duration-200 ${primaryInk}`}>
            ANI
          </span>
        </span>
      ) : (
        <span
          className={`font-bold leading-none transition-colors duration-200 ${baseSize} ${
            isEnglish ? 'uppercase tracking-[0.08em]' : 'tracking-normal'
          } ${primaryInk}`}
        >
          {cleanName}
        </span>
      )}

      {/* Pure Typographic Italic ".com" with delicate gold hairline */}
      <span className="inline-flex items-baseline ml-[1px]">
        <span className={`font-bold leading-none ${dotSize} ${dotInk}`}>.</span>
        <span className="relative inline-flex flex-col">
          <span
            className={`italic font-bold lowercase leading-none tracking-[0.05em] pr-[1px] ${comSize} ${comInk}`}
          >
            com
          </span>
          <span
            aria-hidden="true"
            className={`block h-[1.5px] mt-[2px] w-full bg-gradient-to-r opacity-75 group-hover:opacity-100 transition-opacity duration-200 ${hairlineColor}`}
          />
        </span>
      </span>
    </span>
  );
};
