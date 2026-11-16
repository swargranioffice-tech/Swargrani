import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { IMAGES, formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { ResilientImage } from '../ui/ResilientImage';
import { TiltCard3D } from '../ui/TiltCard3D';

export const CollectionsShowcaseSection: React.FC = () => {
  const { navigateToCategory, navigateToProduct, publishedProducts, storeSettings } = useStore();

  const stitchedHighlights = publishedProducts
    .filter((p) => p.productType === 'Stitched' || p.category === 'stitched-suits')
    .slice(0, 3);

  const unstitchedHighlights = publishedProducts
    .filter((p) => p.productType === 'Unstitched' || p.category === 'unstitched-suits')
    .slice(0, 2);

  return (
    <>
      {/* 6. Stitched Collection */}
      {storeSettings.showStitchedSection && (
      <section className="py-16 sm:py-20 lg:py-24 bg-[#FAF7F2]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-4 space-y-5">
              <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
                Ready-to-Wear Precision
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] leading-tight [text-wrap:balance]">
                The Stitched Collection
              </h2>
              <p className="text-sm sm:text-[15px] text-[#554749] leading-relaxed">
                Immaculately tailored Indo-Western kurtas, sculpted blazer suits, shararas, and
                fluid anarkalis finished with breathable mulmul linings—ready to slip on straight
                from the garment box.
              </p>
              <ul className="space-y-2 text-sm text-[#1F1718] pt-1">
                <li className="flex items-center gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8A464]" aria-hidden="true" />
                  <span>Ergonomic Indian sizing from XS to XXL</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8A464]" aria-hidden="true" />
                  <span>Reinforced seams with 2-inch alteration margin</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8A464]" aria-hidden="true" />
                  <span>Soft cotton-mul linings for all-day comfort</span>
                </li>
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigateToCategory('stitched-suits')}
                  className="inline-flex items-center gap-2.5 min-h-[44px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-[0.14em] uppercase rounded-md transition-colors whitespace-nowrap"
                >
                  <span>Explore Stitched Suits</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-5">
              {stitchedHighlights.map((item) => (
                <TiltCard3D key={item.id} maxTilt={5} className="group h-full">
                  <button
                    type="button"
                    onClick={() => navigateToProduct(item.slug)}
                    className="w-full h-full text-left flex flex-col bg-[#F3EDE2]/60 border border-[#E5DACB] rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
                  >
                    <div className="aspect-[3/4] w-full overflow-hidden bg-[#E9DFD0]">
                      <ResilientImage
                        src={item.images[0]}
                        alt={item.name}
                        fallbackTitle={item.name}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4 flex flex-col flex-1 justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">
                          {item.subcategory || item.categoryLabel}
                        </p>
                        <h3 className="font-serif text-lg font-semibold text-[#1F1718] mt-0.5 leading-snug group-hover:text-[#5A1424]">
                          {item.name}
                        </h3>
                      </div>
                      <p className="text-sm font-semibold text-[#5A1424] tabular-nums">
                        {formatInr(item.discountPrice)}
                      </p>
                    </div>
                  </button>
                </TiltCard3D>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 7. Unstitched Collection */}
      {storeSettings.showUnstitchedSection && (
      <section className="py-16 sm:py-20 lg:py-24 bg-[#EBD2D4]/30 border-y border-[#E5DACB]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45 }}
                className="rounded-lg overflow-hidden border border-[#C8A464]/45 bg-[#FAF7F2] shadow-md"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <ResilientImage
                    src={IMAGES.unstitchedFlatlay}
                    alt="Ivory Banarasi silk yardage and blush organza embroidered dupatta"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 border-t border-[#E5DACB]">
                  <p className="text-xs text-[#6B5D5F]">Banarasi Katan & Organza</p>
                  <p className="font-serif text-lg font-semibold text-[#1F1718]">
                    Scalloped Dupatta Yardage
                  </p>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: 0.1 }}
                className="rounded-lg overflow-hidden border border-[#C8A464]/45 bg-[#FAF7F2] shadow-md sm:translate-y-6"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <ResilientImage
                    src={IMAGES.unstitchedGeorgette}
                    alt="Deep wine maroon embroidered georgette unstitched 3-piece suit set"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 border-t border-[#E5DACB]">
                  <p className="text-xs text-[#6B5D5F]">3-Piece Embroidered Georgette</p>
                  <p className="font-serif text-lg font-semibold text-[#1F1718]">
                    Zardozi & Chiffon Craft
                  </p>
                </div>
              </motion.div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-4">
                <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
                  Heirloom Dress Materials
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] leading-tight [text-wrap:balance]">
                  The Unstitched Collection
                </h2>
                <p className="text-sm sm:text-[15px] text-[#554749] leading-relaxed">
                  Curate your own silhouette with generous 2.5m–3m designer fabrics, hand-embroidered
                  kurta panels, luminous organza dupattas, and pure shantoon bottoms sourced directly
                  from master weavers.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {unstitchedHighlights.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToProduct(item.slug)}
                    className="w-full flex items-center justify-between gap-4 p-4 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] hover:border-[#5A1424] text-left transition-colors group"
                  >
                    <div>
                      <p className="font-serif text-lg font-semibold text-[#1F1718] group-hover:text-[#5A1424]">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#6B5D5F] mt-0.5">
                        {item.fabric} · {item.subcategory}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-semibold text-[#5A1424]">
                        {formatInr(item.discountPrice)}
                      </p>
                      <p className="text-[11px] text-[#6B5D5F]">{item.discountPercent}% Off</p>
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigateToCategory('unstitched-suits')}
                className="inline-flex items-center gap-2.5 min-h-[44px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-[0.14em] uppercase rounded-md transition-colors whitespace-nowrap"
              >
                <span>Shop Unstitched Fabrics</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
      )}
    </>
  );
};
