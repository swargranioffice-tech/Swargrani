import React, { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../../utils/wholesale';

interface ResilientImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackTitle?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle = 'SWARGRANI',
  ...rest
}) => {
  const resolvedSrc = resolveMediaUrl(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackTitle}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3EDE2] via-[#FAF7F2] to-[#EBD2D4]/40 text-[#5A1424] p-6 text-center ${className}`}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="mb-2 opacity-70"
        >
          <path
            d="M18 3L22 14L33 18L22 22L18 33L14 22L3 18L14 14L18 3Z"
            stroke="#C8A464"
            strokeWidth="1.25"
          />
          <circle cx="18" cy="18" r="3" stroke="#5A1424" strokeWidth="1.25" />
        </svg>
        <span className="font-serif text-base tracking-wide text-[#5A1424]">{fallbackTitle}</span>
        <span className="text-[11px] text-[#6B5D5F] mt-1">Atelier Visual Preview</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      {...rest}
    />
  );
};
