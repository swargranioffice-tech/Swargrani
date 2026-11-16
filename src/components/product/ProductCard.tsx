import React, { useState } from 'react';
import { Eye, Heart, ArrowUpRight, Star } from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { Product, ProductColor } from '../../types/store';
import { ResilientImage } from '../ui/ResilientImage';
import { TiltCard3D } from '../ui/TiltCard3D';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, compact = false }) => {
  const { isWishlisted, toggleWishlist, setQuickViewProduct, navigateToProduct } = useStore();
  const [selectedColor, setSelectedColor] = useState<ProductColor>(product.colors[0]);
  const [isHovered, setIsHovered] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const primaryImage = selectedColor?.image || product.images[0];
  const secondaryImage = product.images[1] || primaryImage;
  const displayImage = isHovered && secondaryImage !== primaryImage ? secondaryImage : primaryImage;

  const availabilityText =
    product.stockQuantity <= 0
      ? 'Out of Stock'
      : product.stockQuantity <= 5
        ? `Only ${product.stockQuantity} left`
        : 'In Stock';

  return (
    <TiltCard3D maxTilt={4} className="group h-full">
      <article
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="flex flex-col h-full bg-[#FAF7F2] border border-[#E5DACB] rounded-lg overflow-hidden transition-shadow duration-200 hover:shadow-[0_20px_45px_-18px_rgba(90,20,36,0.18)]"
      >
        {/* Image Canvas */}
        <div className="relative aspect-[3/4] w-full bg-[#F3EDE2] overflow-hidden">
          <button
            type="button"
            onClick={() => navigateToProduct(product.slug)}
            aria-label={`View details for ${product.name}`}
            className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424]"
          >
            <ResilientImage
              src={displayImage}
              alt={`${product.name} in ${selectedColor?.name || 'signature shade'}`}
              fallbackTitle={product.name}
              className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          </button>

          {/* Top-left subtle availability / best-seller text label */}
          <div className="absolute top-2.5 left-2.5 pointer-events-none">
            {product.stockQuantity <= 0 ? (
              <span className="inline-block px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#1F1718]/85 text-[#FAF7F2] rounded-sm">
                Out of Stock
              </span>
            ) : product.bestSeller ? (
              <span className="inline-block px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#FAF7F2]/92 text-[#5A1424] border border-[#C8A464]/50 rounded-sm">
                Best Seller
              </span>
            ) : null}
          </div>

          {/* Wishlist button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product);
            }}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Add ${product.name} to wishlist`
            }
            className={`absolute top-2.5 right-2.5 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all duration-200 backdrop-blur-sm border ${
              wishlisted
                ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                : 'bg-[#FAF7F2]/90 text-[#1F1718] border-[#E5DACB] hover:bg-[#5A1424] hover:text-[#FAF7F2] hover:border-[#5A1424]'
            }`}
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
          </button>

          {/* Bottom hover action bar */}
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-1.5 opacity-100 lg:opacity-0 lg:translate-y-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuickViewProduct(product);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 bg-[#FAF7F2]/95 hover:bg-[#5A1424] text-[#1F1718] hover:text-[#FAF7F2] text-[11px] sm:text-xs font-medium border border-[#E5DACB] rounded-md shadow-sm transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Quick View</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigateToProduct(product.slug);
              }}
              className="hidden sm:inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-[11px] sm:text-xs font-medium rounded-md shadow-sm transition-colors whitespace-nowrap"
            >
              <span>View Details</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Clean Metadata & Pricing */}
        <div className={`flex flex-col flex-1 ${compact ? 'p-3 sm:p-4 gap-2' : 'p-3.5 sm:p-5 gap-2.5'}`}>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B5D5F]">
            <span className="truncate font-medium">{product.sku}</span>
            <span className="inline-flex items-center gap-1 text-[#1F1718] font-medium tabular-nums shrink-0">
              <Star className="w-3 h-3 fill-[#C8A464] text-[#C8A464]" />
              <span>{product.rating.toFixed(1)}</span>
              <span className="hidden sm:inline text-[#6B5D5F]">({product.reviewCount})</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigateToProduct(product.slug)}
            className="text-left focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="font-serif text-base sm:text-lg lg:text-xl font-semibold text-[#1F1718] leading-snug line-clamp-2 group-hover:text-[#5A1424] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-[11px] sm:text-xs text-[#6B5D5F] truncate">
            {product.subcategory || product.categoryLabel} <span aria-hidden="true">·</span>{' '}
            <span className={product.stockQuantity <= 0 ? 'text-[#8B1E2B]' : 'text-[#554749]'}>
              {availabilityText}
            </span>
          </p>

          <div className="mt-auto pt-2.5 border-t border-[#E9DFD0] flex flex-wrap items-center justify-between gap-2">
            {/* INR Price */}
            <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
              <span className="text-sm sm:text-[15px] font-semibold text-[#1F1718]">
                {formatInr(product.discountPrice)}
              </span>
              {product.price > product.discountPrice && (
                <>
                  <span className="text-[11px] text-[#6B5D5F] line-through">
                    {formatInr(product.price)}
                  </span>
                  <span className="text-[11px] font-semibold text-[#5A1424]">
                    {product.discountPercent}% Off
                  </span>
                </>
              )}
            </div>

            {/* Interactive Colour Swatches */}
            <div className="flex items-center gap-1.5" role="group" aria-label="Available colours">
              {product.colors.map((color) => {
                const active = selectedColor?.name === color.name;
                return (
                  <button
                    key={color.name}
                    type="button"
                    title={color.name}
                    aria-label={`Select colour ${color.name}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedColor(color);
                    }}
                    className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border transition-transform ${
                      active
                        ? 'scale-110 ring-2 ring-[#5A1424] ring-offset-1 ring-offset-[#FAF7F2] border-[#5A1424]'
                        : 'border-[#C8A464]/70 hover:scale-105'
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </article>
    </TiltCard3D>
  );
};
