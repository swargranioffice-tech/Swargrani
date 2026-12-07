import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BannerItem, CategorySlug } from '../../types/store';
import { isSafeMediaUrl, resolveMediaUrl } from '../../utils/wholesale';

const AUTO_SLIDE_INTERVAL_MS = 4500;

export const MarketingBannerSlider: React.FC = () => {
  const {
    publishedBanners,
    navigateToCategory,
    navigateToProduct,
    navigateToContact,
  } = useStore();

  const [failedSlideIds, setFailedSlideIds] = useState<Record<string, boolean>>({});

  // Clear failure flags whenever the underlying banner list/urls change
  const bannerFingerprint = useMemo(
    () => publishedBanners.map((b) => `${b.id}:${b.imageUrl.slice(0, 64)}`).join('|'),
    [publishedBanners]
  );

  useEffect(() => {
    setFailedSlideIds({});
  }, [bannerFingerprint]);

  const slides = useMemo(
    () =>
      publishedBanners
        .filter((b) => isSafeMediaUrl(b.imageUrl) && !failedSlideIds[b.id])
        .map((b) => ({
          ...b,
          resolvedImageUrl: resolveMediaUrl(b.imageUrl),
        })),
    [publishedBanners, failedSlideIds]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (slides.length === 0) {
      setActiveIndex(0);
    } else if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [slides.length, isPaused, activeIndex]);

  const goPrev = () => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const handleBannerClick = (banner: BannerItem) => {
    const val = banner.destinationValue.trim();
    if (!val && banner.destinationType !== 'contact') return;
    if (banner.destinationType === 'category' && val) {
      navigateToCategory(val as CategorySlug);
    } else if (banner.destinationType === 'product' && val) {
      navigateToProduct(val);
    } else if (banner.destinationType === 'contact') {
      navigateToContact();
    }
  };

  const markSlideFailed = (id: string) => {
    setFailedSlideIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  // Empty Marketing Slider Slot (visible cleanly without any Admin Upload Banners button)
  if (slides.length === 0) {
    return (
      <div className="bg-[#F3EDE2] border-b border-[#E5DACB]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
          <div className="rounded-xl bg-white border border-[#E5DACB] px-6 py-7 sm:py-9 flex items-center justify-center sm:justify-start gap-4 text-center sm:text-left">
            <div className="w-12 h-12 rounded-lg bg-[#F3EDE2] text-[#5A1424] flex items-center justify-center shrink-0">
              <ImagePlus className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display text-lg sm:text-xl font-semibold text-[#1F1718]">
                Marketing Banner Slider
              </p>
              <p className="text-xs sm:text-sm text-[#554749] mt-0.5">
                Featured wholesale promotions and seasonal collections will auto-slide here.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentSlide = slides[activeIndex] || slides[0];
  const hasClickableLink =
    Boolean(currentSlide.destinationValue.trim()) || currentSlide.destinationType === 'contact';

  return (
    <div
      className="bg-[#FAF7F2] border-b border-[#E5DACB]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 pt-3 sm:pt-5 pb-2.5 sm:pb-3">
        <div
          className="relative w-full aspect-[16/9] sm:aspect-[21/8] lg:aspect-[24/7] max-h-[430px] rounded-xl overflow-hidden bg-[#1F1718] border border-[#E5DACB]"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const diff = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(diff) > 40) {
              if (diff < 0) goNext();
              else goPrev();
            }
            touchStartX.current = null;
          }}
        >
          {/* Auto-Sliding Marketing Images */}
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const clickable =
              Boolean(slide.destinationValue.trim()) || slide.destinationType === 'contact';
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-500 ease-out ${
                  isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => handleBannerClick(slide)}
                    aria-label={slide.title || `Marketing slide ${idx + 1}`}
                    className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A464]"
                  >
                    <img
                      src={slide.resolvedImageUrl}
                      alt={slide.title || `SWARGRANI Marketing Banner ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      onError={() => markSlideFailed(slide.id)}
                      className="w-full h-full object-cover object-center"
                    />
                  </button>
                ) : (
                  <img
                    src={slide.resolvedImageUrl}
                    alt={slide.title || `SWARGRANI Marketing Banner ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={() => markSlideFailed(slide.id)}
                    className="w-full h-full object-cover object-center"
                  />
                )}
              </div>
            );
          })}

          {/* Optional Clean Bottom-Left Action Button only when Banner has a target link + custom CTA */}
          {hasClickableLink && currentSlide.ctaText && currentSlide.ctaText !== 'View' && (
            <div className="absolute bottom-4 left-4 z-20">
              <button
                type="button"
                onClick={() => handleBannerClick(currentSlide)}
                className="px-4 py-2 rounded-md bg-[#FAF7F2]/95 hover:bg-[#5A1424] text-[#1F1718] hover:text-[#FAF7F2] text-xs font-semibold shadow-md transition-colors"
              >
                {currentSlide.ctaText}
              </button>
            </div>
          )}

          {/* Prev / Next Arrows */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous marketing image"
                className="flex absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-[#FAF7F2]/85 hover:bg-white text-[#1F1718] items-center justify-center shadow-sm active:scale-95 transition-all"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next marketing image"
                className="flex absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-[#FAF7F2]/85 hover:bg-white text-[#1F1718] items-center justify-center shadow-sm active:scale-95 transition-all"
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </>
          )}

          {/* Slide Dot Indicators */}
          {slides.length > 1 && (
            <div
              className="absolute bottom-2.5 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1F1718]/55 backdrop-blur-xs"
              role="tablist"
              aria-label="Marketing slides"
            >
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  aria-label={`Show slide ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === activeIndex ? 'w-6 bg-[#FAF7F2]' : 'w-2 bg-[#FAF7F2]/50 hover:bg-[#FAF7F2]/80'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
