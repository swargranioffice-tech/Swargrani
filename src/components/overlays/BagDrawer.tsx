import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../data/seedCatalog';
import {
  getCartItemMoq,
  getCartItemPackSize,
  getWholesaleSetCount,
} from '../../utils/wholesale';
import { ResilientImage } from '../ui/ResilientImage';

export const BagDrawer: React.FC = () => {
  const {
    isBagOpen,
    setBagOpen,
    bag,
    bagSubtotalInr,
    bagProductSavingsInr,
    appliedCoupon,
    couponDiscountInr,
    shippingFeeInr,
    finalTotalInr,
    applyCouponCode,
    removeCoupon,
    updateBagQuantity,
    updateBagVariant,
    removeFromBag,
    navigateToHome,
    navigateToProduct,
    navigateToCheckout,
  } = useStore();
  const { t } = useLanguage();

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const freeShippingThreshold = 4999;
  const hasUnderMoqItem = bag.some((item) => item.quantity < getCartItemMoq(item));

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponLoading(true);
    setCouponFeedback(null);
    const res = await applyCouponCode(couponInput);
    setCouponLoading(false);
    setCouponFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setCouponInput('');
  };

  return (
    <AnimatePresence>
      {isBagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setBagOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/45 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label={t('bagTitle')}
            className="relative z-10 w-full max-w-md h-[100dvh] bg-[#FAF7F2] border-l border-[#E5DACB] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#E5DACB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#5A1424]" />
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  {t('bagTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                aria-label="Close wholesale bag"
                className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {bag.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <ShoppingBag className="w-10 h-10 mx-auto text-[#C8A464]" />
                  <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    {t('bagEmptyTitle')}
                  </h3>
                  <p className="text-sm text-[#6B5D5F]">{t('bagEmptyDesc')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setBagOpen(false);
                      navigateToHome();
                    }}
                    className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md"
                  >
                    {t('bagExploreCta')}
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Wholesale-Only Policy Banner */}
                  <div className="p-3 rounded-lg bg-[#230B12] text-[#FAF7F2] text-xs flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                    <span>{t('wholesaleNoSingleBadge')}</span>
                  </div>

                  {/* Free Shipping Progress */}
                  <div className="p-3 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] text-xs text-[#3B2E30]">
                    {bagSubtotalInr - couponDiscountInr >= freeShippingThreshold ? (
                      <span>Complimentary insured pan-India dispatch unlocked.</span>
                    ) : (
                      <span>
                        Add{' '}
                        <strong className="text-[#5A1424] tabular-nums">
                          {formatInr(
                            freeShippingThreshold - Math.max(0, bagSubtotalInr - couponDiscountInr)
                          )}
                        </strong>{' '}
                        more for complimentary insured wholesale dispatch.
                      </span>
                    )}
                  </div>

                  {/* Line Items with Wholesale Set Stepping */}
                  <div className="space-y-4">
                    {bag.map((item) => {
                      const moq = getCartItemMoq(item);
                      const packSize = getCartItemPackSize(item);
                      const setCount = getWholesaleSetCount(item.quantity, packSize);
                      const belowMoq = item.quantity < moq;
                      const currentColorObj =
                        item.availableColors.find((c) => c.name === item.selectedColorName) ?? {
                          name: item.selectedColorName,
                          hex: item.selectedColorHex,
                          image: item.productImage,
                        };

                      return (
                        <div
                          key={item.cartItemId}
                          className="flex gap-3.5 pb-4 border-b border-[#E9DFD0]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setBagOpen(false);
                              navigateToProduct(item.productSlug);
                            }}
                            className="w-20 h-24 rounded-md overflow-hidden bg-[#F3EDE2] shrink-0"
                          >
                            <ResilientImage
                              src={item.productImage}
                              alt={item.productName}
                              className="w-full h-full object-cover object-top"
                            />
                          </button>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBagOpen(false);
                                    navigateToProduct(item.productSlug);
                                  }}
                                  className="text-left font-serif text-base font-semibold text-[#1F1718] hover:text-[#5A1424] leading-snug"
                                >
                                  {item.productName}
                                </button>
                                <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                                  {formatInr(item.unitPrice)} {t('perPieceRate')} ·{' '}
                                  {t('minOrderLabel', { moq })}
                                </p>
                                {item.isPreOrder && (
                                  <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#8B5A12]/15 text-[#8B5A12] text-[10px] font-semibold">
                                    {t('noStockPreOrder')}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromBag(item.cartItemId)}
                                aria-label={`Remove ${item.productName}`}
                                className="text-[#6B5D5F] hover:text-[#8B1E2B] p-1"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Editable Size & Colour selectors directly in Cart */}
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              {item.availableSizes.length > 1 ? (
                                <select
                                  aria-label={`Change size for ${item.productName}`}
                                  value={item.selectedSize}
                                  onChange={(e) =>
                                    updateBagVariant(
                                      item.cartItemId,
                                      e.target.value,
                                      currentColorObj
                                    )
                                  }
                                  className="px-2 py-1 rounded border border-[#E5DACB] bg-[#FAF7F2] text-[#1F1718]"
                                >
                                  {item.availableSizes.map((sz) => (
                                    <option key={sz} value={sz}>
                                      Size: {sz}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-[#6B5D5F]">{item.selectedSize}</span>
                              )}

                              {item.availableColors.length > 1 ? (
                                <select
                                  aria-label={`Change colour for ${item.productName}`}
                                  value={item.selectedColorName}
                                  onChange={(e) => {
                                    const nextColor =
                                      item.availableColors.find(
                                        (c) => c.name === e.target.value
                                      ) || currentColorObj;
                                    updateBagVariant(
                                      item.cartItemId,
                                      item.selectedSize,
                                      nextColor
                                    );
                                  }}
                                  className="px-2 py-1 rounded border border-[#E5DACB] bg-[#FAF7F2] text-[#1F1718]"
                                >
                                  {item.availableColors.map((c) => (
                                    <option key={c.name} value={c.name}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-[#6B5D5F]">{item.selectedColorName}</span>
                              )}
                            </div>

                            {belowMoq && (
                              <p className="text-[11px] font-semibold text-[#8B1E2B]">
                                {t('bagMinimumNotice', { moq, pack: packSize })}
                              </p>
                            )}

                            <div className="flex items-center justify-between pt-1 gap-2">
                              <div className="inline-flex items-center border border-[#E5DACB] rounded-md bg-white">
                                <button
                                  type="button"
                                  aria-label={`Remove ${packSize} pieces`}
                                  onClick={() => updateBagQuantity(item.cartItemId, -1)}
                                  className="w-8 h-8 flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-2.5 text-[11px] font-semibold tabular-nums">
                                  {t('bagSetsSummary', { pcs: item.quantity, sets: setCount })}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Add ${packSize} pieces`}
                                  onClick={() => updateBagQuantity(item.cartItemId, 1)}
                                  className="w-8 h-8 flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <span className="text-sm font-semibold text-[#1F1718] tabular-nums">
                                {formatInr(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Coupon Section */}
                  <div className="p-3.5 rounded-lg bg-[#F3EDE2]/65 border border-[#E5DACB] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1718]">
                        <Tag className="w-3.5 h-3.5 text-[#5A1424]" />
                        <span>Trade / Promo Code</span>
                      </span>
                      <span className="text-[11px] text-[#6B5D5F]">SWARGRANI10</span>
                    </div>

                    {appliedCoupon ? (
                      <div className="flex items-center justify-between p-2.5 rounded-md bg-[#EAF4EE] border border-[#1F5132]/25 text-xs text-[#1F5132]">
                        <span className="font-semibold">
                          {appliedCoupon.code} applied (−{formatInr(couponDiscountInr)})
                        </span>
                        <button
                          type="button"
                          onClick={removeCoupon}
                          className="text-[11px] underline font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleApplyCoupon} className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Enter trade code"
                          aria-label="Coupon code"
                          className="flex-1 min-h-[38px] px-3 py-1.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs uppercase focus:outline-none focus:border-[#5A1424]"
                        />
                        <button
                          type="submit"
                          disabled={couponLoading}
                          className="min-h-[38px] px-4 py-1.5 bg-[#1F1718] hover:bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold rounded-md transition-colors"
                        >
                          {couponLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            'Apply'
                          )}
                        </button>
                      </form>
                    )}

                    {couponFeedback && (
                      <p
                        className={`flex items-center gap-1.5 text-[11px] font-medium ${
                          couponFeedback.ok ? 'text-[#1F5132]' : 'text-[#8B1E2B]'
                        }`}
                      >
                        {couponFeedback.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{couponFeedback.text}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Totals & Checkout Navigation */}
            {bag.length > 0 && (
              <div className="p-4 sm:p-6 pb-safe bg-[#F3EDE2]/75 border-t border-[#E5DACB] space-y-3.5 sm:space-y-4">
                {hasUnderMoqItem && (
                  <p className="text-xs font-semibold text-[#8B1E2B]">
                    {t('bagSingleSaleBlocked')}
                  </p>
                )}

                <div className="space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-[#554749]">
                    <span>{t('subtotalLabel')}</span>
                    <span>{formatInr(bagSubtotalInr)}</span>
                  </div>
                  {bagProductSavingsInr > 0 && (
                    <div className="flex justify-between text-[#5A1424]">
                      <span>Wholesale Savings (off MRP)</span>
                      <span>−{formatInr(bagProductSavingsInr)}</span>
                    </div>
                  )}
                  {couponDiscountInr > 0 && (
                    <div className="flex justify-between text-[#1F5132] font-medium">
                      <span>Code ({appliedCoupon?.code})</span>
                      <span>−{formatInr(couponDiscountInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#554749]">
                    <span>{t('shippingLabel')}</span>
                    <span>
                      {shippingFeeInr === 0 ? t('freeShipping') : formatInr(shippingFeeInr)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E5DACB] text-sm font-semibold text-[#1F1718]">
                    <span>{t('totalPayable')}</span>
                    <span>{formatInr(finalTotalInr)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={hasUnderMoqItem}
                  onClick={() => {
                    setBagOpen(false);
                    navigateToCheckout();
                  }}
                  className="w-full min-h-[46px] px-6 py-3 bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E] text-[#FAF7F2] text-xs font-semibold tracking-[0.14em] uppercase rounded-md transition-colors"
                >
                  {t('proceedCheckout')}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
