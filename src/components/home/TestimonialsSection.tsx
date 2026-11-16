import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react';
import { TESTIMONIALS } from '../../data/catalog';

export const TestimonialsSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = TESTIMONIALS[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % TESTIMONIALS.length);
  };

  return (
    <section className="py-16 sm:py-20 lg:py-24 bg-[#F3EDE2]/65 border-b border-[#E5DACB]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-[#E5DACB]">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
              Patron Voices
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] mt-1.5 [text-wrap:balance]">
              Loved by Women Across India
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous testimonial"
              className="w-11 h-11 rounded-full border border-[#C8A464]/60 bg-[#FAF7F2] hover:bg-[#5A1424] hover:text-[#FAF7F2] hover:border-[#5A1424] text-[#1F1718] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next testimonial"
              className="w-11 h-11 rounded-full border border-[#C8A464]/60 bg-[#FAF7F2] hover:bg-[#5A1424] hover:text-[#FAF7F2] hover:border-[#5A1424] text-[#1F1718] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Review Carousel Stage */}
        <div className="mt-10 max-w-4xl mx-auto">
          <div className="relative bg-[#FAF7F2] border border-[#E5DACB] rounded-xl p-7 sm:p-10 lg:p-12 shadow-[0_18px_40px_-24px_rgba(90,20,36,0.18)]">
            <Quote className="w-9 h-9 text-[#C8A464]/50 mb-4" aria-hidden="true" />

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                <div className="flex items-center gap-1" aria-label={`${current.rating} out of 5 stars`}>
                  {Array.from({ length: current.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-[#C8A464] text-[#C8A464]" />
                  ))}
                </div>

                <blockquote className="font-serif text-xl sm:text-2xl lg:text-[26px] text-[#1F1718] leading-relaxed">
                  “{current.quote}”
                </blockquote>

                <div className="pt-4 border-t border-[#E9DFD0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-[#1F1718]">{current.name}</p>
                    <p className="text-xs text-[#6B5D5F]">
                      Verified Patron <span aria-hidden="true">·</span> {current.city}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-[#5A1424]">
                    Purchased: {current.purchasedItem}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Carousel Indicators */}
          <div className="flex items-center justify-center gap-2.5 mt-6">
            {TESTIMONIALS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`View review by ${item.name}`}
                aria-current={idx === activeIndex}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all duration-200 ${
                  idx === activeIndex ? 'w-8 bg-[#5A1424]' : 'w-2 bg-[#C8A464]/50 hover:bg-[#C8A464]'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
