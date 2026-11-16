import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { CATEGORIES } from '../../data/catalog';
import { useStore } from '../../context/StoreContext';
import { ResilientImage } from '../ui/ResilientImage';
import { TiltCard3D } from '../ui/TiltCard3D';

export const CategoryGridSection: React.FC = () => {
  const { navigateToCategory } = useStore();

  return (
    <section className="py-16 sm:py-20 lg:py-24 bg-[#FAF7F2]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-[#E5DACB]">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
              Curated Silhouettes
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] mt-1.5 [text-wrap:balance]">
              Shop by Category
            </h2>
          </div>
          <p className="text-sm text-[#6B5D5F] max-w-md">
            From ready-to-wear stitched tailoring to heirloom unstitched dress materials, discover
            six signature edits tailored for every occasion.
          </p>
        </div>

        {/* 6 Interactive 3D Category Cards */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {CATEGORIES.map((category, index) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
            >
              <TiltCard3D maxTilt={6} className="group h-full">
                <button
                  type="button"
                  onClick={() => navigateToCategory(category.slug)}
                  className="w-full text-left flex flex-col bg-[#F3EDE2]/65 hover:bg-[#F3EDE2] border border-[#E5DACB] rounded-lg overflow-hidden transition-shadow duration-200 hover:shadow-[0_20px_42px_-16px_rgba(90,20,36,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E9DFD0]">
                    <ResilientImage
                      src={category.image}
                      alt={`${category.title} — ${category.subtitle}`}
                      fallbackTitle={category.title}
                      className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#1F1718]/55 via-transparent to-transparent opacity-80"
                    />
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between text-[#FAF7F2]">
                      <span className="text-xs tracking-[0.1em] uppercase text-[#E2CCA2]">
                        {category.itemCountLabel}
                      </span>
                      <span className="w-9 h-9 rounded-full bg-[#FAF7F2]/90 text-[#5A1424] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-[#1F1718] group-hover:text-[#5A1424] transition-colors">
                        {category.title}
                      </h3>
                      <p className="text-xs text-[#6B5D5F] mt-1">{category.subtitle}</p>
                    </div>
                  </div>
                </button>
              </TiltCard3D>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
