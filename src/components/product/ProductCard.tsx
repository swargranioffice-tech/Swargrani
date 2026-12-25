import React, { useEffect, useState } from 'react';
import { Calendar, Check, Clock, Eye, Film, Heart, ImageOff, Share2, ShoppingBag, Star } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../data/seedCatalog';
import { Product, ProductColor } from '../../types/store';
import {
  getProductAvailability,
  getProductMoq,
  getProductPackSize,
  isSafeMediaUrl,
} from '../../utils/wholesale';
import { shareOrCopyProduct } from '../../utils/shareProduct';
import { ResilientImage } from '../ui/ResilientImage';
import { TiltCard3D } from '../ui/TiltCard3D';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, compact = false }) => {
  const { isWishlisted, toggleWishlist, setQuickViewProduct, navigateToProduct, addToBag, showToast } =
    useStore();
  const { t } = useLanguage();

  const defaultColor: ProductColor = product.colors[0] || {
    name: 'Assorted Set',
    hex: '#5A1424',
  };
  const [selectedColor, setSelectedColor] = useState<ProductColor>(defaultColor);
  const [isHovered, setIsHovered] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setSelectedColor((prev) => {
      const matched = product.colors.find((c) => c.name === prev.name);
      return matched || product.colors[0] || { name: 'Assorted Set', hex: '#5A1424' };
    });
  }, [product.id, product.colors]);

  const wishlisted = isWishlisted(product.id);
  const safeColorImage = isSafeMediaUrl(selectedColor?.image) ? selectedColor?.image : undefined;
  const safeImages = product.images.filter((img) => isSafeMediaUrl(img));
  const primaryImage = safeColorImage || safeImages[0];
  const secondaryImage = safeImages[1] || primaryImage;
  const displayImage = isHovered && secondaryImage !== primaryImage ? secondaryImage : primaryImage;
  const safeVideoUrl = isSafeMediaUrl(product.videoUrl) ? product.videoUrl : undefined;

  const moq = getProductMoq(product);
  const packSize = getProductPackSize(product);
  const defaultSize = product.sizes[0] || 'Full Set';
  const availability = getProductAvailability(product);
  const lotTotalInr = product.discountPrice * moq;

  const availabilityText = availability.isPreOrder
    ? t('noStockPreOrder')
    : availability.isUpcomingLaunch
      ? t('launchingSoonBadge', { date: availability.launchDateFormatted })
      : availability.isBlockedOutOfStock
        ? availability.isStockEnded
          ? t('stockEndedLabel')
          : t('outOfStock')
        : t('readyStock');

  return (
    <TiltCard3D maxTilt={3} className="group h-full">
      <article
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="flex flex-col h-full bg-white border border-[#E5DACB] rounded-lg overflow-hidden transition-shadow duration-200 hover:shadow-[0_18px_40px_-18px_rgba(90,20,36,0.18)]"
      >
        {/* Real Media Canvas (Uploaded Photo OR Real Video — Never Fake Stock) */}
        <div className="relative aspect-[3/4] w-full bg-[#F3EDE2] overflow-hidden">
          <button
            type="button"
            onClick={() => navigateToProduct(product.slug)}
            aria-label={`View wholesale lot ${product.name}`}
            className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424]"
          >
            {displayImage ? (
              <ResilientImage
                src={displayImage}
                alt={`${product.name} in ${selectedColor?.name || 'wholesale shade'}`}
                fallbackTitle={product.name}
                className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            ) : safeVideoUrl ? (
              <video
                src={safeVideoUrl}
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-[#F3EDE2] text-[#554749]">
                <ImageOff className="w-7 h-7 text-[#8B6B32]/70 mb-2" />
                <p className="font-serif text-base font-semibold text-[#1F1718]">
                  {t('noPhotoUploaded')}
                </p>
              </div>
            )}
          </button>

          {/* Subtle Top-Left Status / Pre-Order / Real Video Indicator */}
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 pointer-events-none">
            {availability.isPreOrder && (
              <span className="inline-block px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#8B5A12] text-[#FAF7F2] rounded-sm">
                {t('noStockPreOrder')}
              </span>
            )}
            {!availability.isPreOrder && availability.isUpcomingLaunch && (
              <span className="inline-block px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#5A1424] text-[#FAF7F2] rounded-sm">
                {t('launchingSoonBadge', { date: availability.launchDateFormatted })}
              </span>
            )}
            {availability.isBlockedOutOfStock && !availability.isUpcomingLaunch && (
              <span className="inline-block px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#1F1718]/85 text-[#FAF7F2] rounded-sm">
                {availability.isStockEnded ? t('stockEndedLabel') : t('outOfStock')}
              </span>
            )}
            {safeVideoUrl && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold tracking-wide bg-[#230B12]/85 text-[#E2CCA2] rounded-sm">
                <Film className="w-3 h-3" />
                <span>{t('realVideoTag')}</span>
              </span>
            )}
          </div>

          {/* Wishlist & Share buttons (40px touch target on mobile/tablet) */}
          <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 flex flex-col gap-1.5">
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
              className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-95 transition-all duration-200 backdrop-blur-sm border ${
                wishlisted
                  ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                  : 'bg-[#FAF7F2]/92 text-[#1F1718] border-[#E5DACB] hover:bg-[#5A1424] hover:text-[#FAF7F2] hover:border-[#5A1424]'
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation();
                const res = await shareOrCopyProduct(product);
                if (res === 'copied') {
                  setCopiedShare(true);
                  showToast('Shareable product link copied!', 'success');
                  window.setTimeout(() => setCopiedShare(false), 1800);
                } else if (res === 'failed') {
                  showToast('Could not copy product link.', 'error');
                }
              }}
              aria-label={`Share ${product.name}`}
              title="Copy or share product link"
              className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-95 transition-all duration-200 backdrop-blur-sm border ${
                copiedShare
                  ? 'bg-[#1F5132] text-[#FAF7F2] border-[#1F5132]'
                  : 'bg-[#FAF7F2]/92 text-[#1F1718] border-[#E5DACB] hover:bg-[#5A1424] hover:text-[#FAF7F2] hover:border-[#5A1424]'
              }`}
            >
              {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Quick View overlay button */}
          <div className="absolute inset-x-2 sm:inset-x-2.5 bottom-2 sm:bottom-2.5 flex items-center gap-1.5 opacity-100 lg:opacity-0 lg:translate-y-1.5 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuickViewProduct(product);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2 sm:px-2.5 py-1.5 bg-[#FAF7F2]/95 hover:bg-[#5A1424] text-[#1F1718] hover:text-[#FAF7F2] text-[11px] font-semibold border border-[#E5DACB] rounded-md shadow-sm active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('quickView')}</span>
            </button>
          </div>
        </div>

        {/* Wholesale Metadata, MOQ, Schedule Dates & Bulk Set Actions */}
        <div
          className={`flex flex-col flex-1 ${compact ? 'p-2.5 sm:p-3 gap-1.5 sm:gap-2' : 'p-2.5 sm:p-4 gap-1.5 sm:gap-2'}`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B5D5F]">
            <span className="truncate font-medium tabular-nums">{product.sku}</span>
            {product.reviewCount > 0 && product.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-[#1F1718] font-medium tabular-nums shrink-0">
                <Star className="w-3 h-3 fill-[#C8A464] text-[#C8A464]" />
                <span>{product.rating.toFixed(1)}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateToProduct(product.slug)}
            className="text-left focus-visible:outline-none focus-visible:underline"
          >
            <h3 className="font-serif text-[15px] sm:text-lg font-semibold text-[#1F1718] leading-snug line-clamp-2 group-hover:text-[#5A1424] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-[11px] text-[#6B5D5F] truncate">
            {product.fabric || product.subcategory} <span aria-hidden="true">·</span>{' '}
            <span
              className={
                availability.isPreOrder
                  ? 'text-[#8B5A12] font-semibold'
                  : availability.isBlockedOutOfStock
                    ? 'text-[#8B1E2B] font-medium'
                    : 'text-[#1F5132] font-medium'
              }
            >
              {availabilityText}
            </span>
          </p>

          {/* Launching Date & Stock Ending Date (when configured by Admin) */}
          {(availability.launchDateFormatted || availability.stockEndDateFormatted) && (
            <div className="space-y-0.5 text-[11px] text-[#554749] tabular-nums">
              {availability.launchDateFormatted && (
                <p className="flex items-center gap-1 truncate">
                  <Calendar className="w-3 h-3 text-[#5A1424] shrink-0" />
                  <span className="truncate">
                    {t('launchDateLabel', { date: availability.launchDateFormatted })}
                  </span>
                </p>
              )}
              {availability.stockEndDateFormatted && (
                <p className="flex items-center gap-1 truncate text-[#8B1E2B]">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {t('stockEndDateLabel', { date: availability.stockEndDateFormatted })}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Wholesale Rate & MOQ Specification Block */}
          <div className="pt-2 border-t border-[#E9DFD0] space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-1 tabular-nums">
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-semibold text-[#1F1718]">
                  {formatInr(product.discountPrice)}
                </span>
                <span className="text-[11px] text-[#554749] font-medium">{t('perPieceRate')}</span>
              </div>
              {product.price > product.discountPrice && (
                <span className="text-[11px] text-[#6B5D5F] line-through">
                  {formatInr(product.price)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#5A1424] font-semibold tabular-nums">
              <span>{t('minOrderLabel', { moq })}</span>
              <span className="text-[#6B5D5F] font-medium">{t('setPackLabel', { pack: packSize })}</span>
            </div>

            <p className="text-[11px] text-[#554749] tabular-nums">
              {t('lotTotalLabel', { moq, total: formatInr(lotTotalInr) })}
            </p>
          </div>

          {/* Swatches */}
          {product.colors.length > 0 && (
            <div className="flex items-center gap-2 sm:gap-1.5 pt-0.5" role="group" aria-label="Available colours">
              {product.colors.slice(0, 5).map((color) => {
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
                    className={`w-5 h-5 sm:w-4 sm:h-4 rounded-full border transition-transform ${
                      active
                        ? 'scale-110 ring-2 ring-[#5A1424] ring-offset-1 ring-offset-white border-[#5A1424]'
                        : 'border-[#C8A464]/70 hover:scale-105'
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                );
              })}
            </div>
          )}

          {/* Direct Add Wholesale Set / Pre-Order Set CTA */}
          <div className="mt-auto pt-2">
            <button
              type="button"
              disabled={availability.isBlockedOutOfStock}
              onClick={() => addToBag(product, defaultSize, selectedColor, moq, true)}
              className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[40px] px-2.5 sm:px-3 py-2 text-[#FAF7F2] text-[11px] sm:text-xs font-semibold tracking-wide rounded-md active:scale-[0.98] transition-all whitespace-nowrap ${
                availability.isPreOrder
                  ? 'bg-[#8B5A12] hover:bg-[#6E460C]'
                  : 'bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {availability.isPreOrder
                  ? t('preOrderSetCta', { moq })
                  : availability.isBlockedOutOfStock
                    ? availability.isStockEnded
                      ? t('stockEndedLabel')
                      : t('outOfStock')
                    : t('addWholesaleSet', { moq })}
              </span>
            </button>
          </div>
        </div>
      </article>
    </TiltCard3D>
  );
};
