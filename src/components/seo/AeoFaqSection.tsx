import React, { useId, useState } from 'react';
import { ChevronDown, MapPin, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { AeoFaqItem } from '../../data/aeoContent';

interface AeoFaqSectionProps {
  eyebrow?: string;
  heading: string;
  intro?: string;
  faqs: AeoFaqItem[];
  compact?: boolean;
  showQuickFacts?: boolean;
}

export const AeoFaqSection: React.FC<AeoFaqSectionProps> = ({
  eyebrow = 'Atelier Guide & Direct Answers',
  heading,
  intro,
  faqs,
  compact = false,
  showQuickFacts = false,
}) => {
  const [openIndex, setOpenIndex] = useState<number>(0);
  const baseId = useId();

  if (!faqs || faqs.length === 0) return null;

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className={
        compact
          ? 'mt-12 pt-10 border-t border-[#E5DACB]'
          : 'py-16 lg:py-20 bg-[#FAF7F2] border-t border-[#E5DACB]'
      }
    >
      <div className={compact ? '' : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10'}>
        <div
          className={
            compact
              ? 'space-y-6'
              : 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start'
          }
        >
          {/* Heading & Concise Entity Summary */}
          <div className={compact ? 'space-y-2' : 'lg:col-span-4 space-y-3.5'}>
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8B6B32]">
              {eyebrow}
            </p>
            <h2
              id={`${baseId}-heading`}
              className={`font-serif font-semibold text-[#1F1718] leading-tight [text-wrap:balance] ${
                compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
              }`}
            >
              {heading}
            </h2>
            {intro && (
              <p
                data-speakable="true"
                className="text-sm text-[#6B5D5F] leading-relaxed"
              >
                {intro}
              </p>
            )}

            {showQuickFacts && (
              <dl className="pt-4 mt-4 border-t border-[#E5DACB] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 text-xs text-[#3B2E30]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#5A1424] shrink-0 mt-0.5" />
                  <div>
                    <dt className="font-semibold text-[#1F1718]">Flagship Atelier</dt>
                    <dd className="text-[#6B5D5F]">Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Truck className="w-4 h-4 text-[#5A1424] shrink-0 mt-0.5" />
                  <div>
                    <dt className="font-semibold text-[#1F1718]">Pan-India Dispatch</dt>
                    <dd className="text-[#6B5D5F]">Free shipping above ₹4,999 · COD available</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#5A1424] shrink-0 mt-0.5" />
                  <div>
                    <dt className="font-semibold text-[#1F1718]">7-Day Exchange &amp; Returns</dt>
                    <dd className="text-[#6B5D5F]">Verified handloom &amp; zardozi authenticity</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#8B6B32] shrink-0 mt-0.5" />
                  <div>
                    <dt className="font-semibold text-[#1F1718]">Custom Tailoring</dt>
                    <dd className="text-[#6B5D5F]">XS–XXL stitched &amp; bespoke measurements</dd>
                  </div>
                </div>
              </dl>
            )}
          </div>

          {/* Semantic Q&A Accordion */}
          <div className={compact ? 'space-y-3' : 'lg:col-span-8 space-y-3'}>
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `${baseId}-panel-${idx}`;
              const triggerId = `${baseId}-trigger-${idx}`;
              return (
                <article
                  key={faq.question}
                  className={`rounded-xl border transition-colors ${
                    isOpen
                      ? 'bg-white border-[#C8A464]/70 shadow-2xs'
                      : 'bg-[#F3EDE2]/45 border-[#E5DACB] hover:border-[#C8A464]/50'
                  }`}
                >
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="font-serif text-lg sm:text-[19px] font-semibold text-[#1F1718] leading-snug">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#5A1424] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    hidden={!isOpen}
                    className="px-5 pb-5 pt-0.5"
                  >
                    <p
                      data-speakable="true"
                      className="text-sm text-[#4A3B3D] leading-relaxed"
                    >
                      {faq.answer}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
