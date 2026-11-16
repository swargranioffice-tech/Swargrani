import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Heart, ShoppingBag, Star, X } from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { ProductColor } from '../../types/store';
import { ResilientImage } from '../ui/ResilientImage';

export const QuickViewModal: React.FC = () => {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToBag,
    isWishlisted,
    toggleWishlist,
    navigateToProduct,
  } = useStore();

  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');

  useEffect(() => {
    if (!quickViewProduct) return;
    setSelectedColor(quickViewProduct.colors[0]);
    setSelectedSize(quickViewProduct.sizes[0]);
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const activeColor = selectedColor || quickViewProduct.colors[0];
  const activeSize = selectedSize || quickViewProduct.sizes[0];
  const wishlisted = isWishlisted(quickViewProduct.id);
  const isOutOfStock = quickViewProduct.stockQuantity <= 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setQuickViewProduct(null)}
          className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view: ${quickViewProduct.name}`}
          className="relative z-10 w-full max-w-3xl bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
        >
          <button
            type="button"
            onClick={() => setQuickViewProduct(null)}
            aria-label="Close quick view"
            className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-[#FAF7F2]/90 border border-[#E5DACB] flex items-center justify-center text-[#1F1718] hover:bg-[#5A1424] hover:text-[#FAF7F2]"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="md:col-span-5 aspect-[3/4] md:aspect-auto bg-[#F3EDE2]">
            <ResilientImage
              src={activeColor.image || quickViewProduct.images[0]}
              alt={quickViewProduct.name}
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B5D5F]">
                <span className="uppercase tracking-[0.14em] text-[#5A1424] font-medium">
                  {quickViewProduct.categoryLabel} · {quickViewProduct.subcategory}
                </span>
                <span>{quickViewProduct.sku}</span>
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
                {quickViewProduct.name}
              </h2>

              <div className="flex items-center gap-3 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 font-medium text-[#1F1718]">
                  <Star className="w-3.5 h-3.5 fill-[#C8A464] text-[#C8A464]" />
                  {quickViewProduct.rating.toFixed(1)} ({quickViewProduct.reviewCount})
                </span>
                <span className={isOutOfStock ? 'text-[#8B1E2B] font-semibold' : 'text-[#1F5132] font-semibold'}>
                  {isOutOfStock ? 'Out of Stock' : `In Stock (${quickViewProduct.stockQuantity})`}
                </span>
              </div>

              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span className="text-xl font-semibold text-[#1F1718]">
                  {formatInr(quickViewProduct.discountPrice)}
                </span>
                {quickViewProduct.price > quickViewProduct.discountPrice && (
                  <>
                    <span className="text-sm text-[#6B5D5F] line-through">
                      {formatInr(quickViewProduct.price)}
                    </span>
                    <span className="text-xs font-semibold text-[#5A1424]">
                      {quickViewProduct.discountPercent}% Off
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#554749] leading-relaxed line-clamp-3">
                {quickViewProduct.description}
              </p>

              {/* Colours */}
              <div className="pt-1 space-y-2">
                <p className="text-xs font-medium text-[#1F1718]">
                  Colour: <span className="text-[#5A1424]">{activeColor.name}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {quickViewProduct.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs ${
                        activeColor.name === c.name
                          ? 'border-[#5A1424] bg-[#F3EDE2]'
                          : 'border-[#E5DACB]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[#C8A464]/70"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sizes */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#1F1718]">Size:</p>
                <div className="flex flex-wrap gap-2">
                  {quickViewProduct.sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSize(s)}
                      className={`px-3 py-1.5 rounded-md border text-xs font-medium ${
                        activeSize === s
                          ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                          : 'border-[#E5DACB] text-[#1F1718]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => {
                    setQuickViewProduct(null);
                    addToBag(quickViewProduct, activeSize, activeColor, 1, true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E] text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isOutOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(quickViewProduct)}
                  aria-label="Toggle wishlist"
                  className={`w-11 h-11 rounded-md border flex items-center justify-center ${
                    wishlisted
                      ? 'border-[#5A1424] bg-[#EBD2D4]/55 text-[#5A1424]'
                      : 'border-[#E5DACB] text-[#1F1718]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigateToProduct(quickViewProduct.slug)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#5A1424] hover:underline"
              >
                <span>View Full Product Details</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
