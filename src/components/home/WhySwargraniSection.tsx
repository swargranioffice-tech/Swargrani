import React from 'react';
import { Award, Gem, ShieldCheck, Sparkles, Truck } from 'lucide-react';

const PILLARS = [
  {
    icon: Sparkles,
    title: 'Premium Quality Fabrics',
    description: 'Hand-selected Chanderi, Banarasi Katan, pure organza, and breathable natural weaves.',
  },
  {
    icon: Gem,
    title: 'Elegant Designs',
    description: 'Thoughtful Indo-Western silhouettes uniting heritage zardozi with modern drape.',
  },
  {
    icon: Award,
    title: 'Affordable Luxury',
    description: 'Direct-from-atelier couture craftsmanship priced honestly without middleman markups.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Payments',
    description: 'Encrypted checkout readiness supporting UPI, cards, net banking, and COD verification.',
  },
  {
    icon: Truck,
    title: 'Reliable Delivery',
    description: 'Insured pan-India & global dispatch in signature garment-safe keepsake boxes.',
  },
];

export const WhySwargraniSection: React.FC = () => {
  return (
    <section className="py-16 sm:py-20 bg-[#FAF7F2] border-b border-[#E5DACB]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="text-center max-w-2xl mx-auto pb-12">
          <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
            The SWARGRANI Promise
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] mt-1.5 [text-wrap:balance]">
            Why Choose SWARGRANI?
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 lg:gap-0 lg:divide-x lg:divide-[#E5DACB]">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="flex flex-col items-start lg:items-center lg:text-center p-5 lg:px-6 rounded-lg lg:rounded-none bg-[#F3EDE2]/45 lg:bg-transparent border lg:border-0 border-[#E5DACB]"
              >
                <div className="w-11 h-11 rounded-full bg-[#EBD2D4]/45 border border-[#C8A464]/45 flex items-center justify-center text-[#5A1424] mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#1F1718]">{pillar.title}</h3>
                <p className="text-xs sm:text-[13px] text-[#6B5D5F] leading-relaxed mt-2">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
