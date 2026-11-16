import React, { useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { IMAGES } from '../../data/catalog';
import { useStore } from '../../context/StoreContext';
import { CategorySlug } from '../../types/store';
import { ResilientImage } from '../ui/ResilientImage';

export const HeroSection: React.FC = () => {
  const {
    navigateToCategory,
    navigateToProduct,
    navigateToContact,
    publishedBanners,
    storeSettings,
  } = useStore();
  const containerRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const activeHeroBanner = publishedBanners.find((b) => b.placement === 'hero');
  const activePromoStrip = publishedBanners.find((b) => b.placement === 'promo_strip');

  const handleBannerAction = (b: { destinationType: string; destinationValue: string }) => {
    if (b.destinationType === 'product' && b.destinationValue) {
      navigateToProduct(b.destinationValue);
    } else if (b.destinationType === 'contact') {
      navigateToContact();
    } else {
      navigateToCategory((b.destinationValue as CategorySlug) || 'all');
    }
  };

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  const parallaxImageY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);
  const parallaxCardY = useTransform(scrollYProgress, [0, 1], ['0%', '-12%']);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 140, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 140, damping: 24 });
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-4, 4]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [3, -3]);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (shouldReduceMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <section
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden bg-gradient-to-b from-[#FAF7F2] via-[#FAF7F2] to-[#F3EDE2]/60 border-b border-[#E5DACB]"
    >
      {activePromoStrip && (
        <div className="bg-[#EBD2D4]/65 border-b border-[#C8A464]/40 px-4 py-2 text-center text-xs text-[#5A1424]">
          <span className="font-semibold">{activePromoStrip.title}:</span>{' '}
          <span>{activePromoStrip.subtitle}</span>{' '}
          <button
            type="button"
            onClick={() => handleBannerAction(activePromoStrip)}
            className="ml-2 font-semibold underline hover:text-[#1F1718]"
          >
            {activePromoStrip.ctaText}
          </button>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-7 lg:py-8">
            <div className="space-y-4">
              <p className="text-xs tracking-[0.2em] uppercase text-[#5A1424] font-medium">
                {storeSettings.brandName} Atelier · Autumn / Festive Edit
              </p>

              <h1 className="font-serif text-[clamp(2.5rem,4.5vw,4.15rem)] font-semibold leading-[1.06] text-[#1F1718] [text-wrap:balance]">
                {activeHeroBanner ? activeHeroBanner.title : storeSettings.tagline}
              </h1>

              <p className="text-[15px] sm:text-base text-[#554749] leading-relaxed max-w-md">
                {activeHeroBanner
                  ? activeHeroBanner.subtitle
                  : 'Discover Beautiful Indo-Western Fashion Designed to Celebrate Your Style.'}
              </p>
            </div>

            {/* Dual Primary / Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  activeHeroBanner
                    ? handleBannerAction(activeHeroBanner)
                    : navigateToCategory('stitched-suits')
                }
                className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-7 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-[0.14em] uppercase rounded-md shadow-sm transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <span>{activeHeroBanner ? activeHeroBanner.ctaText : 'SHOP STITCHED'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => navigateToCategory('unstitched-suits')}
                className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-7 py-3 bg-transparent hover:bg-[#EBD2D4]/45 text-[#5A1424] border border-[#5A1424]/45 hover:border-[#5A1424] text-xs font-semibold tracking-[0.14em] uppercase rounded-md transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <span>SHOP UNSTITCHED</span>
              </button>
            </div>

            {/* Clean Atelier Highlights */}
            <div className="pt-6 border-t border-[#E5DACB] grid grid-cols-3 gap-4 max-w-md">
              <div>
                <p className="font-serif text-xl font-semibold text-[#5A1424]">Handwoven</p>
                <p className="text-xs text-[#6B5D5F] mt-0.5">Chanderi & Banarasi</p>
              </div>
              <div>
                <p className="font-serif text-xl font-semibold text-[#5A1424]">Tailored</p>
                <p className="text-xs text-[#6B5D5F] mt-0.5">XS to XXL Precision</p>
              </div>
              <div>
                <p className="font-serif text-xl font-semibold text-[#5A1424]">Pan-India</p>
                <p className="text-xs text-[#6B5D5F] mt-0.5">Insured Express Ship</p>
              </div>
            </div>
          </div>

          {/* Right 3D Parallax Visual Stage */}
          <div className="lg:col-span-7 relative perspective-1200 flex items-center">
            <motion.div
              style={
                shouldReduceMotion
                  ? undefined
                  : {
                      rotateX,
                      rotateY,
                      transformStyle: 'preserve-3d',
                    }
              }
              className="relative w-full h-full min-h-[340px] sm:min-h-[440px] lg:min-h-[540px] rounded-xl overflow-hidden border border-[#C8A464]/45 shadow-[0_28px_60px_-24px_rgba(90,20,36,0.28)] bg-[#F3EDE2]"
            >
              <motion.div
                style={shouldReduceMotion ? undefined : { y: parallaxImageY }}
                className="w-full h-[112%] -mt-[6%]"
              >
                <ResilientImage
                  src={activeHeroBanner?.imageUrl || IMAGES.heroMaroonCape}
                  alt={
                    activeHeroBanner?.title ||
                    'Indian woman wearing deep maroon and champagne gold embroidered Indo-Western cape suit'
                  }
                  fallbackTitle="Noor-e-Jaipur Cape Suit"
                  className="w-full h-full object-cover object-center"
                />
              </motion.div>

              {/* Subtle bottom scrim for high-contrast caption */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#1F1718]/75 via-[#1F1718]/30 to-transparent"
              />

              {/* Interactive Lookbook Spotlight Caption */}
              <div className="absolute inset-x-5 bottom-5 sm:inset-x-7 sm:bottom-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="text-[#FAF7F2]">
                  <p className="text-[11px] tracking-[0.14em] uppercase text-[#E2CCA2]">
                    Featured Couture Look
                  </p>
                  <p className="font-serif text-2xl font-medium mt-0.5">
                    {activeHeroBanner ? activeHeroBanner.title : 'Noor-e-Jaipur Zardozi Cape Suit'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    activeHeroBanner
                      ? handleBannerAction(activeHeroBanner)
                      : navigateToProduct('royal-zardozi-maroon-cape-suit')
                  }
                  className="self-start sm:self-auto inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#FAF7F2]/95 hover:bg-[#FAF7F2] text-[#1F1718] text-xs font-semibold tracking-wider uppercase rounded-md transition-colors whitespace-nowrap"
                >
                  <span>{activeHeroBanner ? activeHeroBanner.ctaText : 'Explore Look'}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#5A1424]" />
                </button>
              </div>
            </motion.div>

            {/* Floating 3D Detail Accent Card on Desktop */}
            <motion.button
              type="button"
              onClick={() => navigateToCategory('unstitched-suits')}
              style={shouldReduceMotion ? undefined : { y: parallaxCardY }}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
              className="hidden xl:flex items-center gap-3.5 p-3 pr-5 bg-[#FAF7F2]/95 backdrop-blur-md border border-[#C8A464]/50 rounded-lg shadow-[0_18px_38px_-14px_rgba(31,23,24,0.25)] absolute -left-8 bottom-10 text-left transition-colors hover:border-[#5A1424]"
            >
              <div className="w-16 h-16 rounded-md overflow-hidden shrink-0 bg-[#F3EDE2]">
                <ResilientImage
                  src={IMAGES.fabricZariDetail}
                  alt="Champagne gold zari and blush silk textile detail"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-[11px] tracking-[0.12em] uppercase text-[#5A1424] font-medium">
                  Heirloom Weaves
                </p>
                <p className="font-serif text-lg font-semibold text-[#1F1718] leading-tight">
                  Unstitched Silk Yardage
                </p>
                <p className="text-xs text-[#6B5D5F] mt-0.5">Starting ₹6,490</p>
              </div>
            </motion.button>
          </div>
        </div>
      </div>
    </section>
  );
};
