import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  Heart,
  ImageOff,
  Link2,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatInr } from '../../data/seedCatalog';
import { catalogService } from '../../services/catalogService';
import { firestoreService } from '../../services/firestoreService';
import { useStore } from '../../context/StoreContext';
import { Product, ProductColor } from '../../types/store';
import {
  getProductAvailability,
  getProductMoq,
  getProductPackSize,
  getWholesaleSetCount,
  isSafeMediaUrl,
} from '../../utils/wholesale';
import {
  buildProductShareUrl,
  buildWhatsAppShareUrl,
  copyTextToClipboard,
  shareOrCopyProduct,
} from '../../utils/shareProduct';
import { RecommendationsSection } from '../product/RecommendationsSection';
import { ResilientImage } from '../ui/ResilientImage';
import { AeoFaqSection } from '../seo/AeoFaqSection';
import { buildProductAeoFaqs } from '../../data/aeoContent';

interface ProductDetailViewProps {
  slug: string;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({ slug }) => {
  const {
    authReady,
    products,
    productsLoading,
    publishedProducts,
    navigateToHome,
    navigateToCategory,
    addToBag,
    navigateToCheckout,
    isWishlisted,
    toggleWishlist,
    getVariantStock,
    recordProductView,
    userProfile,
    storeSettings,
    signInWithGoogle,
    showToast,
  } = useStore();

  const { t } = useLanguage();
  const normalizedRouteSlug = slug.trim().toLowerCase();
  const catalogPool = userProfile.isAdmin ? products : publishedProducts;
  const streamProduct = catalogPool.find(
    (p) =>
      p.slug.trim().toLowerCase() === normalizedRouteSlug ||
      p.id.trim().toLowerCase() === normalizedRouteSlug
  );

  const [fallbackProduct, setFallbackProduct] = useState<Product | null>(null);
  const [fallbackStatus, setFallbackStatus] = useState<'idle' | 'loading' | 'done'>('idle');

  useEffect(() => {
    setFallbackProduct(null);
    setFallbackStatus('idle');
  }, [slug]);

  useEffect(() => {
    if (!authReady || productsLoading || streamProduct) return;
    let active = true;
    setFallbackStatus('loading');
    firestoreService
      .fetchProductBySlugOrId(slug, userProfile.isAdmin)
      .then((found) => {
        if (!active) return;
        setFallbackProduct(found);
        setFallbackStatus('done');
      })
      .catch(() => {
        if (!active) return;
        setFallbackProduct(null);
        setFallbackStatus('done');
      });
    return () => {
      active = false;
    };
  }, [authReady, productsLoading, streamProduct, slug, userProfile.isAdmin]);

  const product = streamProduct || fallbackProduct;
  const isResolvingProduct =
    !product && (!authReady || productsLoading || fallbackStatus === 'loading' || fallbackStatus === 'idle');

  const isDraftPreview = Boolean(
    product &&
      (!product.activeStatus ||
        (typeof product.scheduledPublishAtMs === 'number' &&
          product.scheduledPublishAtMs > Date.now()))
  );

  const safeColors =
    product && Array.isArray(product.colors) && product.colors.length > 0
      ? product.colors
      : [{ name: 'Assorted Set', hex: '#5A1424' }];
  const safeSizes =
    product && Array.isArray(product.sizes) && product.sizes.length > 0
      ? product.sizes
      : ['Full Set'];
  const safeProductImages =
    product && Array.isArray(product.images) ? product.images : [];
  const safeSpecs =
    product && product.specifications && typeof product.specifications === 'object'
      ? product.specifications
      : {
          craftsmanship: 'Wholesale factory-direct finished set',
          care: 'Dry Clean Only',
          deliveryEstimate: 'Pan-India wholesale dispatch in 2–4 business days',
        };

  const [selectedColor, setSelectedColor] = useState<ProductColor>(safeColors[0]);
  const [selectedSize, setSelectedSize] = useState<string>(safeSizes[0]);
  const [quantity, setQuantity] = useState<number>(product ? getProductMoq(product) : 4);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50, active: false });
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // PIN code delivery check
  const [pincode, setPincode] = useState('');
  const [pinResult, setPinResult] = useState<{ valid: boolean; message: string } | null>(null);

  // Optional Custom Size Enquiry (only for customTailoringSupported products)
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState(userProfile.name || '');
  const [customNotes, setCustomNotes] = useState('');
  const [customSubmitting, setCustomSubmitting] = useState(false);
  const [customSubmitted, setCustomSubmitted] = useState(false);

  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!product) return;
    const pColors = Array.isArray(product.colors) ? product.colors : [];
    const pSizes = Array.isArray(product.sizes) ? product.sizes : [];
    const pImages = Array.isArray(product.images) ? product.images : [];
    setSelectedColor(pColors[0] || { name: 'Assorted Set', hex: '#5A1424' });
    setSelectedSize(pSizes[0] || 'Full Set');
    setQuantity(getProductMoq(product));
    setActiveImageIdx(0);
    const hasImages = pImages.some((img) => isSafeMediaUrl(img));
    setShowVideo(!hasImages && isSafeMediaUrl(product.videoUrl));
    setShowSizeGuide(false);
    setShareMenuOpen(false);
    setCopiedShare(false);
    setShowCustomForm(false);
    setCustomSubmitted(false);
    recordProductView(product.id);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const pColors = Array.isArray(product.colors) ? product.colors : [];
    const pSizes = Array.isArray(product.sizes) ? product.sizes : [];
    const pImages = Array.isArray(product.images) ? product.images : [];
    setSelectedColor((prev) => {
      const matched = pColors.find((c) => c.name === prev.name);
      return matched || pColors[0] || { name: 'Assorted Set', hex: '#5A1424' };
    });
    setSelectedSize((prev) => (pSizes.includes(prev) ? prev : pSizes[0] || 'Full Set'));
    setActiveImageIdx((prev) => (prev >= Math.max(1, pImages.length) ? 0 : prev));
  }, [product?.colors, product?.sizes, product?.images]);

  if (isResolvingProduct) {
    return (
      <section className="py-24 bg-[#FAF7F2] text-center">
        <div className="max-w-lg mx-auto px-4 flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#5A1424]" />
          <p className="font-serif text-xl font-semibold text-[#1F1718]">
            Loading wholesale product...
          </p>
        </div>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="py-16 bg-[#FAF7F2] text-center">
        <div className="max-w-lg mx-auto px-4 space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-[#1F1718]">
            Wholesale Lot Not Found
          </h1>
          <p className="text-sm text-[#6B5D5F]">
            This product link may be unpublished, moved, or no longer available.
          </p>
          <button
            type="button"
            onClick={navigateToHome}
            className="min-h-[44px] px-6 py-2.5 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
          >
            {t('backToAllProducts')}
          </button>
        </div>
      </section>
    );
  }

  const isUnstitched = product.productType === 'Unstitched';
  const wishlisted = isWishlisted(product.id);
  const moq = getProductMoq(product);
  const packSize = getProductPackSize(product);
  const setCount = getWholesaleSetCount(quantity, packSize);
  const safeVideoUrl = isSafeMediaUrl(product.videoUrl) ? product.videoUrl : undefined;

  const galleryImages = Array.from(
    new Set([
      ...(selectedColor?.image ? [selectedColor.image] : []),
      ...safeProductImages,
      ...(safeSpecs.frontImage ? [safeSpecs.frontImage] : []),
      ...(safeSpecs.backImage ? [safeSpecs.backImage] : []),
      ...(safeSpecs.dupattaImage ? [safeSpecs.dupattaImage] : []),
    ])
  ).filter((img) => isSafeMediaUrl(img));

  const activeImage = galleryImages[activeImageIdx] || galleryImages[0];
  const variantStock = getVariantStock(product, selectedSize, selectedColor?.name || '');
  const availability = getProductAvailability(product, variantStock);
  const isBlockedOutOfStock = availability.isBlockedOutOfStock;

  const handleColorSelect = (color: ProductColor) => {
    setSelectedColor(color);
    setActiveImageIdx(0);
    if (galleryImages.length > 0) setShowVideo(false);
  };

  const handleCheckPincode = (e: React.FormEvent) => {
    e.preventDefault();
    setPinResult(catalogService.checkDeliveryByPincode(pincode));
  };

  const handleBuyNow = () => {
    if (isBlockedOutOfStock) return;
    addToBag(product, selectedSize, selectedColor, quantity, false);
    navigateToCheckout();
  };

  const shareUrl = buildProductShareUrl(product.slug);
  const whatsappShareUrl = buildWhatsAppShareUrl(product);
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyShareLink = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedShare(true);
      showToast('Shareable product link copied!', 'success');
      window.setTimeout(() => setCopiedShare(false), 2000);
    } else {
      showToast('Unable to copy link. Select and copy the URL manually.', 'error');
    }
  };

  const handleNativeShare = async () => {
    const result = await shareOrCopyProduct(product);
    if (result === 'copied') {
      setCopiedShare(true);
      showToast('Shareable product link copied!', 'success');
      window.setTimeout(() => setCopiedShare(false), 2000);
    } else if (result === 'shared') {
      setShareMenuOpen(false);
    }
  };

  const handleCustomEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile.isSignedIn || !userProfile.uid) {
      await signInWithGoogle();
      return;
    }
    if (!customName.trim() || customNotes.trim().length < 5) {
      showToast('Please enter your name and measurement notes (min 5 characters).', 'error');
      return;
    }
    setCustomSubmitting(true);
    try {
      await firestoreService.submitCustomSizeEnquiry({
        uid: userProfile.uid,
        productId: product.id,
        productName: product.name,
        customerName: customName.trim(),
        measurementsNote: customNotes.trim(),
      });
      setCustomSubmitted(true);
      setCustomNotes('');
      showToast('Custom-size enquiry sent to our Kolkata atelier.', 'success');
    } catch {
      showToast('Unable to submit enquiry right now. Please try again.', 'error');
    } finally {
      setCustomSubmitting(false);
    }
  };

  return (
    <section className="py-5 sm:py-10 lg:py-12 bg-[#FAF7F2] pb-24 lg:pb-16">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10">
        {isDraftPreview && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              <strong>Admin Preview:</strong>{' '}
              {!product.activeStatus
                ? 'This product is currently saved as a Draft and is hidden from public buyers.'
                : `This product is scheduled to go live on ${new Date(
                    product.scheduledPublishAtMs!
                  ).toLocaleDateString('en-IN')}.`}
            </span>
          </div>
        )}
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#6B5D5F] pb-4 sm:pb-6 border-b border-[#E5DACB] overflow-x-auto no-scrollbar whitespace-nowrap">
          <button
            type="button"
            onClick={navigateToHome}
            className="inline-flex items-center gap-1.5 text-[#5A1424] font-medium hover:underline shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => navigateToCategory(product.category)}
            className="hover:text-[#5A1424] transition-colors shrink-0"
          >
            {product.categoryLabel}
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-[#6B5D5F] shrink-0">{product.subcategory}</span>
          <span aria-hidden="true">/</span>
          <span className="text-[#1F1718] font-medium truncate">{product.name}</span>
        </div>

        {/* Main PDP Grid (1-col phone, balanced 5/7 tablet, 6/6 desktop) */}
        <div className="mt-5 sm:mt-8 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 lg:gap-14 items-start">
          {/* Left Sticky Real Photo & Video Gallery */}
          <div className="md:col-span-5 lg:col-span-6 md:sticky md:top-24 lg:top-28 space-y-3 sm:space-y-4">
            {showVideo && safeVideoUrl ? (
              <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#1A090E] border border-[#E5DACB] flex items-center justify-center">
                <video
                  src={safeVideoUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            ) : activeImage ? (
              <div
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current === null || galleryImages.length === 0) return;
                  const diff = e.changedTouches[0].clientX - touchStartX.current;
                  if (Math.abs(diff) > 40) {
                    setActiveImageIdx((prev) =>
                      diff < 0
                        ? (prev + 1) % galleryImages.length
                        : (prev - 1 + galleryImages.length) % galleryImages.length
                    );
                  }
                  touchStartX.current = null;
                }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setZoomOrigin({
                    x: ((e.clientX - rect.left) / rect.width) * 100,
                    y: ((e.clientY - rect.top) / rect.height) * 100,
                    active: true,
                  });
                }}
                onMouseLeave={() => setZoomOrigin((prev) => ({ ...prev, active: false }))}
                className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#F3EDE2] border border-[#E5DACB] cursor-zoom-in"
                onClick={() => setIsZoomOpen(true)}
              >
                <ResilientImage
                  src={activeImage}
                  alt={`${product.name} in ${selectedColor.name}`}
                  fallbackTitle={product.name}
                  style={
                    zoomOrigin.active
                      ? { transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }
                      : undefined
                  }
                  className={`w-full h-full object-cover object-top transition-transform duration-300 ${
                    zoomOrigin.active ? 'lg:scale-125' : 'scale-100'
                  }`}
                />

                {/* Zoom Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsZoomOpen(true);
                  }}
                  aria-label="Zoom product image"
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FAF7F2]/90 border border-[#E5DACB] text-xs font-medium text-[#1F1718] shadow-sm"
                >
                  <ZoomIn className="w-3.5 h-3.5 text-[#5A1424]" />
                  <span>Zoom</span>
                </button>

                {/* Mobile / Multi-photo swipe arrows */}
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous image"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveImageIdx(
                          (prev) => (prev - 1 + galleryImages.length) % galleryImages.length
                        );
                      }}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FAF7F2]/90 border border-[#E5DACB] flex items-center justify-center text-[#1F1718]"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next image"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveImageIdx((prev) => (prev + 1) % galleryImages.length);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FAF7F2]/90 border border-[#E5DACB] flex items-center justify-center text-[#1F1718]"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="aspect-[3/4] w-full rounded-xl bg-[#F3EDE2] border border-[#E5DACB] flex flex-col items-center justify-center p-8 text-center">
                <ImageOff className="w-9 h-9 text-[#8B6B32]/70 mb-3" />
                <p className="font-serif text-xl font-semibold text-[#1F1718]">
                  {t('noPhotoUploaded')}
                </p>
                <p className="text-xs text-[#6B5D5F] mt-1">{t('noPhotoSubtext')}</p>
              </div>
            )}

            {/* Thumbnail Strip (Photos + Real Video Tab) */}
            {(galleryImages.length > 0 || safeVideoUrl) && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {galleryImages.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setShowVideo(false);
                      setActiveImageIdx(idx);
                    }}
                    aria-label={`Preview photo ${idx + 1}`}
                    className={`w-20 h-24 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
                      !showVideo && activeImageIdx === idx
                        ? 'border-[#5A1424] shadow-sm'
                        : 'border-[#E5DACB] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage
                      src={img}
                      alt={`${product.name} angle ${idx + 1}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                ))}
                {safeVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setShowVideo(true)}
                    aria-label="Play uploaded product video"
                    className={`w-20 h-24 rounded-md border-2 shrink-0 flex flex-col items-center justify-center gap-1.5 bg-[#230B12] text-[#E2CCA2] transition-all ${
                      showVideo
                        ? 'border-[#5A1424] ring-2 ring-[#C8A464]'
                        : 'border-[#C8A464]/50 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <Film className="w-5 h-5" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider">
                      {t('realVideoTag')}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="md:col-span-7 lg:col-span-6 space-y-5 sm:space-y-6">
            {/* Header Info */}
            <div className="space-y-2.5 pb-5 border-b border-[#E5DACB]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5D5F]">
                <span className="tracking-[0.12em] uppercase text-[#5A1424] font-medium">
                  {product.categoryLabel} · {product.subcategory}
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-medium tabular-nums">SKU: {product.sku}</span>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1 text-[#5A1424] hover:text-[#440D19] font-semibold"
                    aria-label="Copy shareable product link"
                  >
                    {copiedShare ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#1F5132]" />
                        <span className="text-[#1F5132]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] leading-tight">
                {product.name}
              </h1>
              <p className="text-sm text-[#6B5D5F]">{product.subtitle}</p>

              {/* Rating & Stock Status */}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1F1718] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#C8A464] text-[#C8A464]" />
                  <span>{Number(product.rating || 4.8).toFixed(1)}</span>
                  <span className="text-[#6B5D5F] font-normal">
                    ({product.reviewCount} verified reviews)
                  </span>
                </span>
                <span aria-hidden="true" className="text-[#C8A464]">
                  ·
                </span>
                <span
                  className={`font-semibold ${
                    availability.isPreOrder
                      ? 'text-[#8B5A12]'
                      : isBlockedOutOfStock
                        ? 'text-[#8B1E2B]'
                        : 'text-[#1F5132]'
                  }`}
                >
                  {availability.isPreOrder
                    ? t('noStockPreOrder')
                    : isBlockedOutOfStock
                      ? availability.isStockEnded
                        ? t('stockEndedLabel')
                        : t('outOfStock')
                      : variantStock <= 5
                        ? `Low Stock (${variantStock} left in ${selectedSize})`
                        : `In Stock (${variantStock} available)`}
                </span>
              </div>

              {(availability.launchDateFormatted ||
                availability.stockEndDateFormatted ||
                availability.isPreOrder) && (
                <div className="p-3 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs tabular-nums">
                  {availability.launchDateFormatted && (
                    <span className="font-medium text-[#1F1718]">
                      {t('launchDateLabel', { date: availability.launchDateFormatted })}
                    </span>
                  )}
                  {availability.stockEndDateFormatted && (
                    <span className="font-medium text-[#8B1E2B]">
                      {t('stockEndDateLabel', { date: availability.stockEndDateFormatted })}
                    </span>
                  )}
                  {availability.isPreOrder && (
                    <span className="font-semibold text-[#8B5A12]">
                      {t('preOrderBadge')}
                      {product.preOrderNote ? ` · ${product.preOrderNote}` : ''}
                    </span>
                  )}
                </div>
              )}

              {/* Wholesale Rate & MOQ Callout */}
              <div className="pt-2 space-y-2">
                <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
                  <span className="text-2xl sm:text-3xl font-semibold text-[#1F1718]">
                    {formatInr(product.discountPrice)}
                  </span>
                  <span className="text-xs font-semibold text-[#554749]">{t('perPieceRate')}</span>
                  {product.price > product.discountPrice && (
                    <>
                      <span className="text-base text-[#6B5D5F] line-through">
                        {formatInr(product.price)}
                      </span>
                      <span className="text-xs font-semibold text-[#5A1424]">
                        Save {product.discountPercent}% off Retail MRP
                      </span>
                    </>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-[#230B12] text-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2CCA2]">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{t('wholesaleNoSingleBadge')}</span>
                  </span>
                  <span className="tabular-nums font-medium">
                    {t('minOrderLabel', { moq })} · {t('setPackLabel', { pack: packSize })}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-sm sm:text-[15px] text-[#3B2E30] leading-relaxed">
              {product.description}
            </p>

            {/* Colour Selector */}
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#1F1718]">
                Colour: <span className="text-[#5A1424]">{selectedColor.name}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {product.colors.map((color) => {
                  const active = selectedColor.name === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => handleColorSelect(color)}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium transition-all ${
                        active
                          ? 'border-[#5A1424] bg-[#F3EDE2] text-[#1F1718]'
                          : 'border-[#E5DACB] text-[#554749] hover:border-[#C8A464]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-[#C8A464]/70"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span>{color.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stitched Size Selector OR Unstitched Piece Breakdown */}
            {!isUnstitched ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#1F1718]">
                    Select Size: <span className="text-[#5A1424]">{selectedSize}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A1424] hover:underline"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>{showSizeGuide ? 'Hide Size Chart' : 'View Size Chart'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-h-[44px] min-w-[52px] px-4 py-2 rounded-md border text-xs font-semibold transition-colors ${
                        selectedSize === size
                          ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                          : 'bg-[#FAF7F2] text-[#1F1718] border-[#E5DACB] hover:border-[#5A1424]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                {showSizeGuide && (
                  <div className="p-4 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] text-xs text-[#3B2E30] space-y-2">
                    <p className="font-semibold text-[#5A1424]">
                      Indian Standard Garment Measurements (Inches)
                    </p>
                    <div className="grid grid-cols-5 gap-2 tabular-nums pt-1 border-t border-[#E5DACB]">
                      <span className="font-semibold">Size</span>
                      <span className="font-semibold">Bust</span>
                      <span className="font-semibold">Waist</span>
                      <span className="font-semibold">Hip</span>
                      <span className="font-semibold">Kurta Len</span>
                      <span>XS</span><span>32</span><span>26</span><span>35</span><span>44</span>
                      <span>S</span><span>34</span><span>28</span><span>37</span><span>44</span>
                      <span>M</span><span>36</span><span>30</span><span>39</span><span>45</span>
                      <span>L</span><span>38</span><span>32</span><span>41</span><span>45</span>
                      <span>XL</span><span>40</span><span>34</span><span>43</span><span>46</span>
                      <span>XXL</span><span>42</span><span>36</span><span>45</span><span>46</span>
                    </div>
                  </div>
                )}

                {/* Optional Custom-Size Enquiry ONLY if supported */}
                {product.specifications.customTailoringSupported && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCustomForm((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A1424] hover:underline"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C8A464]" />
                      <span>
                        {showCustomForm
                          ? 'Hide Custom-Size Enquiry'
                          : 'Need Custom Tailoring? Submit Custom-Size Enquiry'}
                      </span>
                    </button>

                    {showCustomForm && (
                      <form
                        onSubmit={handleCustomEnquirySubmit}
                        className="mt-3 p-4 rounded-lg bg-[#F3EDE2]/80 border border-[#C8A464]/50 space-y-3"
                      >
                        {customSubmitted ? (
                          <div className="flex items-center gap-2 text-xs text-[#1F5132] font-medium">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              Enquiry received. Our master tailor will contact you within 24 hours.
                            </span>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs text-[#554749]">
                              This couture piece supports optional bespoke sizing adjustments. Share
                              your chest, waist, and preferred length below.
                            </p>
                            <input
                              type="text"
                              value={customName}
                              onChange={(e) => setCustomName(e.target.value)}
                              placeholder="Your Name"
                              className="w-full min-h-[38px] px-3 py-1.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs"
                            />
                            <textarea
                              rows={2}
                              value={customNotes}
                              onChange={(e) => setCustomNotes(e.target.value)}
                              placeholder="Bust 35 in, Waist 29 in, Kurta length 45 in..."
                              className="w-full p-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs"
                            />
                            <button
                              type="submit"
                              disabled={customSubmitting}
                              className="inline-flex items-center gap-2 px-4 py-2 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold rounded-md"
                            >
                              {customSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>
                                {userProfile.isSignedIn
                                  ? 'Send Custom-Size Enquiry'
                                  : 'Sign In with Google to Submit'}
                              </span>
                            </button>
                          </>
                        )}
                      </form>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Unstitched Suit Dedicated Breakdown */
              <div className="p-5 rounded-xl bg-[#F3EDE2]/70 border border-[#C8A464]/45 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-[#1F1718]">
                    Unstitched Dress Material Breakdown
                  </h2>
                  <span className="text-xs font-semibold text-[#5A1424]">
                    {product.specifications.piecesCount ?? 3}-Piece Set
                  </span>
                </div>

                {/* Clear Included / Not Included Indicators */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#FAF7F2] border border-[#E5DACB]">
                    <span className="text-[#554749]">Bottom Fabric</span>
                    <span
                      className={`font-semibold ${
                        product.specifications.bottomIncluded !== false
                          ? 'text-[#1F5132]'
                          : 'text-[#8B1E2B]'
                      }`}
                    >
                      {product.specifications.bottomIncluded !== false ? 'Included' : 'Not Included'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-md bg-[#FAF7F2] border border-[#E5DACB]">
                    <span className="text-[#554749]">Dupatta</span>
                    <span
                      className={`font-semibold ${
                        product.specifications.dupattaIncluded !== false
                          ? 'text-[#1F5132]'
                          : 'text-[#8B1E2B]'
                      }`}
                    >
                      {product.specifications.dupattaIncluded !== false ? 'Included' : 'Not Included'}
                    </span>
                  </div>
                </div>

                {/* Visual Component Thumbnails: Front, Back, Dupatta */}
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx(0)}
                    className="text-left rounded-md overflow-hidden border border-[#E5DACB] bg-[#FAF7F2]"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <ResilientImage
                        src={product.specifications.frontImage || product.images[0]}
                        alt="Front kurta fabric"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="px-2 py-1 text-[10px] font-medium text-[#1F1718]">Front Fabric</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx(Math.min(1, galleryImages.length - 1))}
                    className="text-left rounded-md overflow-hidden border border-[#E5DACB] bg-[#FAF7F2]"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <ResilientImage
                        src={product.specifications.backImage || product.images[1] || product.images[0]}
                        alt="Back fabric weave"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="px-2 py-1 text-[10px] font-medium text-[#1F1718]">Back & Weave</p>
                  </button>
                  {product.specifications.dupattaIncluded !== false && (
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx(galleryImages.length - 1)}
                      className="text-left rounded-md overflow-hidden border border-[#E5DACB] bg-[#FAF7F2]"
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <ResilientImage
                          src={product.specifications.dupattaImage || product.images[0]}
                          alt="Included dupatta fabric"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="px-2 py-1 text-[10px] font-medium text-[#1F1718]">Dupatta</p>
                    </button>
                  )}
                </div>

                <div className="space-y-2 text-xs text-[#3B2E30] pt-1">
                  {product.specifications.fabricComposition && (
                    <p>
                      <strong className="text-[#1F1718]">Composition:</strong>{' '}
                      {product.specifications.fabricComposition}
                    </p>
                  )}
                  {product.specifications.fabricLength && (
                    <p>
                      <strong className="text-[#1F1718]">Fabric Length:</strong>{' '}
                      {product.specifications.fabricLength}
                    </p>
                  )}
                  {product.specifications.bottomFabric && (
                    <p>
                      <strong className="text-[#1F1718]">Bottom Fabric:</strong>{' '}
                      {product.specifications.bottomFabric}
                    </p>
                  )}
                  {product.specifications.embroideryDetails && (
                    <p>
                      <strong className="text-[#1F1718]">Embroidery:</strong>{' '}
                      {product.specifications.embroideryDetails}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Wholesale Lot Quantity & Primary Purchase Buttons */}
            <div className="space-y-3 pt-1">
              <div className="p-3.5 rounded-lg bg-[#F3EDE2]/75 border border-[#E5DACB] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#1F1718]">
                    Wholesale Lot Quantity ({t('setPackLabel', { pack: packSize })})
                  </p>
                  <p className="text-[11px] text-[#554749] tabular-nums">
                    {t('minOrderLabel', { moq })} · Lot Total:{' '}
                    <strong className="text-[#5A1424]">
                      {formatInr(product.discountPrice * quantity)}
                    </strong>
                  </p>
                </div>

                <div className="inline-flex items-center border border-[#E5DACB] rounded-md bg-white">
                  <button
                    type="button"
                    aria-label={`Decrease by ${packSize} pieces`}
                    onClick={() => setQuantity((q) => Math.max(moq, q - packSize))}
                    className="w-11 h-11 flex items-center justify-center hover:bg-[#F3EDE2] active:bg-[#E9DFD0]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3.5 text-xs font-semibold tabular-nums">
                    {t('bagSetsSummary', { pcs: quantity, sets: setCount })}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase by ${packSize} pieces`}
                    onClick={() => setQuantity((q) => Math.min(1000, q + packSize))}
                    className="w-11 h-11 flex items-center justify-center hover:bg-[#F3EDE2] active:bg-[#E9DFD0]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={isBlockedOutOfStock}
                  onClick={() => addToBag(product, selectedSize, selectedColor, quantity, true)}
                  className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-[#FAF7F2] text-xs font-semibold tracking-[0.14em] uppercase rounded-md shadow-sm transition-colors ${
                    availability.isPreOrder
                      ? 'bg-[#8B5A12] hover:bg-[#6E460C]'
                      : 'bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E]'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {availability.isPreOrder
                      ? t('preOrderSetCta', { moq: quantity })
                      : isBlockedOutOfStock
                        ? availability.isStockEnded
                          ? t('stockEndedLabel')
                          : t('outOfStock')
                        : t('addWholesaleSet', { moq: quantity })}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isBlockedOutOfStock}
                  onClick={handleBuyNow}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 bg-[#C8A464] hover:bg-[#B48E4D] disabled:opacity-50 text-[#1F1718] text-xs font-semibold tracking-[0.14em] uppercase rounded-md shadow-sm transition-colors"
                >
                  <span>
                    {availability.isPreOrder ? 'Pre-Order Lot Now' : 'Order Lot Now'} (
                    {formatInr(product.discountPrice * quantity)})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product)}
                  aria-label="Save to wishlist"
                  className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-md border text-xs font-semibold transition-colors ${
                    wishlisted
                      ? 'bg-[#EBD2D4]/55 border-[#5A1424] text-[#5A1424]'
                      : 'bg-[#FAF7F2] border-[#E5DACB] hover:border-[#5A1424] text-[#1F1718]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => setShareMenuOpen((open) => !open)}
                  aria-label="Share product"
                  aria-expanded={shareMenuOpen}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-3 rounded-md border text-xs font-semibold transition-colors ${
                    shareMenuOpen
                      ? 'bg-[#5A1424] border-[#5A1424] text-[#FAF7F2]'
                      : 'bg-[#FAF7F2] border-[#E5DACB] hover:border-[#5A1424] text-[#1F1718]'
                  }`}
                >
                  <Share2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Share</span>
                </button>
              </div>

              {shareMenuOpen && (
                <div className="p-3.5 rounded-lg bg-white border border-[#C8A464]/60 shadow-sm space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F1718] flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#5A1424]" />
                      <span>Shareable Product Link</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShareMenuOpen(false)}
                      aria-label="Close share options"
                      className="text-[#6B5D5F] hover:text-[#1F1718]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 p-2 rounded-md bg-[#FAF7F2] border border-[#E5DACB]">
                    {activeImage && (
                      <div className="w-12 h-14 rounded overflow-hidden bg-[#F3EDE2] shrink-0">
                        <ResilientImage
                          src={activeImage}
                          alt={product.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#1F1718] truncate">{product.name}</p>
                      <p className="text-[11px] text-[#5A1424] font-medium tabular-nums">
                        {formatInr(product.discountPrice)}/pc · MOQ {moq} pcs
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label="Product share URL"
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-[11px] text-[#3B2E30] truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-[11px] font-semibold shrink-0"
                    >
                      {copiedShare ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md bg-[#1F5132] hover:bg-[#173F26] text-[#FAF7F2] text-[11px] font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Share on WhatsApp</span>
                    </a>
                    {canNativeShare && (
                      <button
                        type="button"
                        onClick={handleNativeShare}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424] text-[#1F1718] text-[11px] font-semibold"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>More Apps</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* PIN Code Delivery Check */}
            <form
              onSubmit={handleCheckPincode}
              className="p-4 rounded-lg bg-[#F3EDE2]/65 border border-[#E5DACB] space-y-2.5"
            >
              <label
                htmlFor="pdp-pincode"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#1F1718]"
              >
                <MapPin className="w-3.5 h-3.5 text-[#5A1424]" />
                <span>Check Delivery & COD Availability by PIN Code</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="pdp-pincode"
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit PIN (e.g. 400001)"
                  className="flex-1 min-h-[40px] px-3 py-1.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs tabular-nums focus:outline-none focus:border-[#5A1424]"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-1.5 bg-[#1F1718] text-[#FAF7F2] text-xs font-semibold rounded-md hover:bg-[#5A1424] transition-colors"
                >
                  Check
                </button>
              </div>
              {pinResult && (
                <p
                  className={`text-xs font-medium ${
                    pinResult.valid ? 'text-[#1F5132]' : 'text-[#8B1E2B]'
                  }`}
                >
                  {pinResult.message}
                </p>
              )}
            </form>

            {/* Specifications */}
            <div className="pt-4 border-t border-[#E5DACB] space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span className="text-xs uppercase tracking-wider text-[#6B5D5F]">Fabric</span>
                <span className="sm:col-span-2 text-[#1F1718]">{product.fabric}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span className="text-xs uppercase tracking-wider text-[#6B5D5F]">Work & Craft</span>
                <span className="sm:col-span-2 text-[#1F1718]">
                  {product.workType} · {safeSpecs.craftsmanship}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span className="text-xs uppercase tracking-wider text-[#6B5D5F]">Occasion</span>
                <span className="sm:col-span-2 text-[#1F1718]">{product.occasion}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <span className="text-xs uppercase tracking-wider text-[#6B5D5F]">Care</span>
                <span className="sm:col-span-2 text-[#1F1718]">{safeSpecs.care}</span>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#F3EDE2]/70 border border-[#E5DACB] space-y-2 text-xs text-[#3B2E30]">
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#5A1424] shrink-0" />
                <span>{safeSpecs.deliveryEstimate}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#5A1424] shrink-0" />
                <span>100% Authentic Handloom & Craft Quality Assured</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#5A1424] shrink-0" />
                <span>Complimentary Insured Shipping on orders above ₹4,999</span>
              </div>
            </div>
          </div>
        </div>

        {/* Product-Specific AEO Quick Answers (Synced with FAQPage JSON-LD) */}
        <AeoFaqSection
          eyebrow="Ensemble Quick Answers"
          heading={`Questions About ${product.name}`}
          intro="Direct fabric, sizing, shipping, Cash on Delivery, and 7-day return details for this ensemble."
          faqs={buildProductAeoFaqs(product, storeSettings)}
          compact
        />

        {/* Recommendations: Related, Similar Designs, Best Sellers, New Arrivals, Recently Viewed */}
        <div className="mt-16 pt-14 border-t border-[#E5DACB]">
          <RecommendationsSection currentProduct={product} showTabs />
        </div>
      </div>

      {/* Sticky Mobile & Tablet Add-to-Bag Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden bg-[#FAF7F2]/96 backdrop-blur-md border-t border-[#E5DACB] shadow-[0_-4px_18px_-8px_rgba(31,23,24,0.14)] px-3.5 sm:px-6 pt-2.5 pb-2.5 pb-safe">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#1F1718] truncate">{product.name}</p>
            <p className="text-xs font-semibold text-[#5A1424] tabular-nums">
              {formatInr(product.discountPrice * quantity)} · {quantity} pcs
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`w-11 h-11 rounded-md border flex items-center justify-center shrink-0 active:scale-95 transition-all ${
              wishlisted
                ? 'bg-[#EBD2D4]/55 border-[#5A1424] text-[#5A1424]'
                : 'bg-white border-[#E5DACB] text-[#1F1718]'
            }`}
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            disabled={isBlockedOutOfStock}
            onClick={() => addToBag(product, selectedSize, selectedColor, quantity, true)}
            className={`min-h-[44px] px-4 sm:px-5 py-2.5 text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md whitespace-nowrap shrink-0 active:scale-[0.98] transition-all ${
              availability.isPreOrder
                ? 'bg-[#8B5A12]'
                : 'bg-[#5A1424] disabled:bg-[#9E8B8E]'
            }`}
          >
            {availability.isPreOrder
              ? t('preOrderSetCta', { moq: quantity })
              : isBlockedOutOfStock
                ? availability.isStockEnded
                  ? t('stockEndedLabel')
                  : t('outOfStock')
                : t('addWholesaleSet', { moq: quantity })}
          </button>
        </div>
      </div>

      {/* Lightbox Image Zoom Modal */}
      {isZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product photography"
          onClick={() => setIsZoomOpen(false)}
          className="fixed inset-0 z-50 bg-[#1F1718]/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setIsZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-[#FAF7F2] text-[#1F1718] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl max-h-[88vh] w-full rounded-xl overflow-hidden bg-[#F3EDE2]"
          >
            <ResilientImage
              src={activeImage}
              alt={`${product.name} zoomed preview`}
              className="w-full h-full max-h-[88vh] object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
};
