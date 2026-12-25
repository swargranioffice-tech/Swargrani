import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Film,
  Heart,
  ImageOff,
  Minus,
  Plus,
  Share2,
  ShieldAlert,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../data/seedCatalog';
import { ProductColor } from '../../types/store';
import {
  getProductAvailability,
  getProductMoq,
  getProductPackSize,
  getWholesaleSetCount,
  isSafeMediaUrl,
} from '../../utils/wholesale';
import { shareOrCopyProduct } from '../../utils/shareProduct';
import { ResilientImage } from '../ui/ResilientImage';

export const QuickViewModal: React.FC = () => {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToBag,
    isWishlisted,
    toggleWishlist,
    navigateToProduct,
    showToast,
  } = useStore();
  const { t } = useLanguage();

  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(4);
  const [showVideo, setShowVideo] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  useEffect(() => {
    if (!quickViewProduct) return;
    const moq = getProductMoq(quickViewProduct);
    setSelectedColor(quickViewProduct.colors[0] || { name: 'Assorted Set', hex: '#5A1424' });
    setSelectedSize(quickViewProduct.sizes[0] || 'Full Set');
    setQuantity(moq);
    const hasImages = quickViewProduct.images.some((img) => isSafeMediaUrl(img));
    setShowVideo(!hasImages && isSafeMediaUrl(quickViewProduct.videoUrl));
    setCopiedShare(false);
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const activeColor = selectedColor ||
    quickViewProduct.colors[0] || { name: 'Assorted Set', hex: '#5A1424' };
  const activeSize = selectedSize || quickViewProduct.sizes[0] || 'Full Set';
  const wishlisted = isWishlisted(quickViewProduct.id);
  const availability = getProductAvailability(quickViewProduct);

  const moq = getProductMoq(quickViewProduct);
  const packSize = getProductPackSize(quickViewProduct);
  const setCount = getWholesaleSetCount(quantity, packSize);
  const safeVideoUrl = isSafeMediaUrl(quickViewProduct.videoUrl)
    ? quickViewProduct.videoUrl
    : undefined;
  const safePhoto =
    (isSafeMediaUrl(activeColor.image) ? activeColor.image : undefined) ||
    quickViewProduct.images.find((img) => isSafeMediaUrl(img));

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setQuickViewProduct(null)}
          className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view: ${quickViewProduct.name}`}
          className="relative z-10 w-full max-w-3xl max-h-[92dvh] overflow-y-auto bg-[#FAF7F2] border-t sm:border border-[#C8A464]/50 rounded-t-3xl sm:rounded-xl shadow-2xl grid grid-cols-1 md:grid-cols-12 pb-safe"
        >
          {/* Mobile bottom-sheet grab handle */}
          <div className="sm:hidden col-span-full flex justify-center pt-2.5 pb-1 bg-[#FAF7F2]">
            <span aria-hidden="true" className="w-10 h-1 rounded-full bg-[#C8A464]/60" />
          </div>

          <button
            type="button"
            onClick={() => setQuickViewProduct(null)}
            aria-label="Close quick view"
            className="absolute top-3 right-3 z-20 w-10 h-10 rounded-full bg-[#FAF7F2]/95 border border-[#E5DACB] flex items-center justify-center text-[#1F1718] hover:bg-[#5A1424] hover:text-[#FAF7F2] active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Left Real Photo / Video Frame */}
          <div className="md:col-span-5 relative aspect-[4/3] sm:aspect-[3/4] md:aspect-auto md:min-h-[420px] bg-[#1A090E] flex flex-col">
            <div className="flex-1 relative overflow-hidden bg-[#F3EDE2]">
              {showVideo && safeVideoUrl ? (
                <video
                  src={safeVideoUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain bg-[#1A090E]"
                />
              ) : safePhoto ? (
                <ResilientImage
                  src={safePhoto}
                  alt={quickViewProduct.name}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#554749]">
                  <ImageOff className="w-8 h-8 text-[#8B6B32]/70 mb-2" />
                  <p className="font-serif text-lg font-semibold text-[#1F1718]">
                    {t('noPhotoUploaded')}
                  </p>
                </div>
              )}
            </div>

            {safeVideoUrl && safePhoto && (
              <div className="p-2 bg-[#230B12] flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowVideo(false)}
                  className={`px-3 py-1 rounded text-[11px] font-semibold transition-colors ${
                    !showVideo ? 'bg-[#C8A464] text-[#230B12]' : 'text-[#E9DFD0]/80 hover:text-white'
                  }`}
                >
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() => setShowVideo(true)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded text-[11px] font-semibold transition-colors ${
                    showVideo ? 'bg-[#C8A464] text-[#230B12]' : 'text-[#E9DFD0]/80 hover:text-white'
                  }`}
                >
                  <Film className="w-3 h-3" />
                  <span>{t('realVideoTag')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Wholesale Lot Details */}
          <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B5D5F] pr-8">
                <span className="uppercase tracking-[0.14em] text-[#5A1424] font-semibold">
                  {quickViewProduct.categoryLabel} · {quickViewProduct.subcategory}
                </span>
                <span className="tabular-nums">{quickViewProduct.sku}</span>
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718] leading-snug">
                {quickViewProduct.name}
              </h2>

              <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 font-medium text-[#1F1718]">
                  <Star className="w-3.5 h-3.5 fill-[#C8A464] text-[#C8A464]" />
                  {quickViewProduct.rating.toFixed(1)} ({quickViewProduct.reviewCount})
                </span>
                <span
                  className={
                    availability.isPreOrder
                      ? 'text-[#8B5A12] font-semibold'
                      : availability.isBlockedOutOfStock
                        ? 'text-[#8B1E2B] font-semibold'
                        : 'text-[#1F5132] font-semibold'
                  }
                >
                  {availability.isPreOrder
                    ? t('noStockPreOrder')
                    : availability.isBlockedOutOfStock
                      ? availability.isStockEnded
                        ? t('stockEndedLabel')
                        : t('outOfStock')
                      : `${t('readyStock')} (${quickViewProduct.stockQuantity} pcs)`}
                </span>
              </div>

              {(availability.launchDateFormatted ||
                availability.stockEndDateFormatted ||
                (availability.isPreOrder && quickViewProduct.preOrderNote)) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#554749] tabular-nums">
                  {availability.launchDateFormatted && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#5A1424]" />
                      <span>{t('launchDateLabel', { date: availability.launchDateFormatted })}</span>
                    </span>
                  )}
                  {availability.stockEndDateFormatted && (
                    <span className="inline-flex items-center gap-1 text-[#8B1E2B]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t('stockEndDateLabel', { date: availability.stockEndDateFormatted })}</span>
                    </span>
                  )}
                  {availability.isPreOrder && quickViewProduct.preOrderNote && (
                    <span className="w-full text-[11px] font-medium text-[#8B5A12]">
                      {quickViewProduct.preOrderNote}
                    </span>
                  )}
                </div>
              )}

              {/* Wholesale Pricing & MOQ Box */}
              <div className="p-3.5 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                  <span className="text-xl font-semibold text-[#1F1718]">
                    {formatInr(quickViewProduct.discountPrice)}
                  </span>
                  <span className="text-xs font-medium text-[#554749]">{t('perPieceRate')}</span>
                  {quickViewProduct.price > quickViewProduct.discountPrice && (
                    <span className="text-xs text-[#6B5D5F] line-through">
                      {formatInr(quickViewProduct.price)}
                    </span>
                  )}
                </div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A1424] tabular-nums">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t('wholesaleOnlyShort')} · {t('minOrderLabel', { moq })} ·{' '}
                    {t('setPackLabel', { pack: packSize })}
                  </span>
                </p>
              </div>

              <p className="text-xs sm:text-sm text-[#554749] leading-relaxed line-clamp-3">
                {quickViewProduct.description}
              </p>

              {/* Colours */}
              {quickViewProduct.colors.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#1F1718]">
                    Colour: <span className="text-[#5A1424]">{activeColor.name}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {quickViewProduct.colors.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => {
                          setSelectedColor(c);
                          setShowVideo(false);
                        }}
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
              )}

              {/* Sizes */}
              {quickViewProduct.sizes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#1F1718]">Size / Set Option:</p>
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
              )}

              {/* Wholesale Set Quantity Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="inline-flex items-center border border-[#E5DACB] rounded-md bg-white">
                  <button
                    type="button"
                    aria-label="Decrease wholesale set"
                    onClick={() => setQuantity((q) => Math.max(moq, q - packSize))}
                    className="w-9 h-9 flex items-center justify-center hover:bg-[#F3EDE2] text-[#1F1718]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs font-semibold tabular-nums text-[#1F1718]">
                    {t('bagSetsSummary', { pcs: quantity, sets: setCount })}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase wholesale set"
                    onClick={() => setQuantity((q) => Math.min(1000, q + packSize))}
                    className="w-9 h-9 flex items-center justify-center hover:bg-[#F3EDE2] text-[#1F1718]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="text-sm font-semibold text-[#5A1424] tabular-nums">
                  {formatInr(quickViewProduct.discountPrice * quantity)}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={availability.isBlockedOutOfStock}
                  onClick={() => {
                    setQuickViewProduct(null);
                    addToBag(quickViewProduct, activeSize, activeColor, quantity, true);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md ${
                    availability.isPreOrder
                      ? 'bg-[#8B5A12] hover:bg-[#6E460C]'
                      : 'bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E]'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {availability.isPreOrder
                      ? t('preOrderSetCta', { moq: quantity })
                      : availability.isBlockedOutOfStock
                        ? availability.isStockEnded
                          ? t('stockEndedLabel')
                          : t('outOfStock')
                        : t('addWholesaleSet', { moq: quantity })}
                  </span>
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
                <button
                  type="button"
                  onClick={async () => {
                    const res = await shareOrCopyProduct(quickViewProduct);
                    if (res === 'copied') {
                      setCopiedShare(true);
                      showToast('Shareable product link copied!', 'success');
                      window.setTimeout(() => setCopiedShare(false), 1800);
                    } else if (res === 'failed') {
                      showToast('Could not copy product link.', 'error');
                    }
                  }}
                  aria-label={`Share ${quickViewProduct.name}`}
                  title="Copy or share product link"
                  className={`w-11 h-11 rounded-md border flex items-center justify-center ${
                    copiedShare
                      ? 'border-[#1F5132] bg-[#EAF4EE] text-[#1F5132]'
                      : 'border-[#E5DACB] text-[#1F1718] hover:border-[#5A1424]'
                  }`}
                >
                  {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigateToProduct(quickViewProduct.slug)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#5A1424] hover:underline"
              >
                <span>{t('viewDetails')}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
