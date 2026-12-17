import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { adminService } from '../../services/adminService';
import { catalogService } from '../../services/catalogService';
import { calculateGstBreakup, firestoreService } from '../../services/firestoreService';
import { downloadInvoicePdf } from '../../services/invoiceService';
import { paymentService } from '../../services/paymentService';
import { zohoBillingService } from '../../services/zohoBillingService';
import {
  CustomerAddress,
  Order,
  OrderLineItem,
  PaymentGatewayConfig,
  PaymentMethod,
} from '../../types/store';
import {
  getCartItemMoq,
  getCartItemPackSize,
  getWholesaleSetCount,
} from '../../utils/wholesale';
import { AddressManager } from '../common/AddressManager';
import { ResilientImage } from '../ui/ResilientImage';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Andaman and Nicobar Islands',
  'Lakshadweep',
];

export const CheckoutView: React.FC = () => {
  const {
    userProfile,
    isUserVerified,
    bag,
    bagSubtotalInr,
    appliedCoupon,
    couponDiscountInr,
    shippingFeeInr,
    applyCouponCode,
    removeCoupon,
    updateBagQuantity,
    clearBag,
    addresses,
    googleAuthLoading,
    signInWithGoogle,
    navigateToCategory,
    navigateToDashboard,
    sendOrderNotification,
    storeSettings,
    showToast,
  } = useStore();

  const [authError, setAuthError] = useState<string | null>(null);

  const { t } = useLanguage();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedAddress, setSelectedAddress] = useState<CustomerAddress | null>(null);
  const [wantGstInvoice, setWantGstInvoice] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [gstin, setGstin] = useState('');
  const [gstState, setGstState] = useState('');
  const [sameAsDeliveryForGst, setSameAsDeliveryForGst] = useState(true);
  const [gstBillingAddress, setGstBillingAddress] = useState('');
  const [gstFormError, setGstFormError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [idempotencyKey] = useState(() => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  const hasUnderMoqItem = useMemo(
    () => bag.some((item) => item.quantity < getCartItemMoq(item)),
    [bag]
  );

  useEffect(() => {
    paymentService.fetchConfig().then((cfg) => {
      setGatewayConfig(cfg);
      if (cfg.razorpayConfigured || !storeSettings.codEnabled) {
        setPaymentMethod('RAZORPAY');
      }
    });
  }, [storeSettings.codEnabled]);

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddress) {
      const def = addresses.find((a) => a.isDefault) ?? addresses[0];
      setSelectedAddress(def);
    }
  }, [addresses, selectedAddress]);

  useEffect(() => {
    if (selectedAddress?.state && !gstState) {
      setGstState(selectedAddress.state);
    }
  }, [selectedAddress?.state, gstState]);

  const pinStatus = useMemo(() => {
    if (!selectedAddress) return null;
    if (storeSettings.blockedPincodes.includes(selectedAddress.pincode.trim())) {
      return {
        valid: false,
        zone: 'Blocked',
        etaDays: '',
        codEligible: false,
        message: `Delivery to PIN ${selectedAddress.pincode} is currently blocked in store shipping settings.`,
      };
    }
    return catalogService.checkDeliveryByPincode(selectedAddress.pincode);
  }, [selectedAddress, storeSettings.blockedPincodes]);

  const codFeeInr = useMemo(() => {
    if (paymentMethod !== 'COD') return 0;
    return storeSettings.codFeeInr ?? gatewayConfig?.codFeeInr ?? 99;
  }, [paymentMethod, storeSettings.codFeeInr, gatewayConfig]);

  const codEligible = useMemo(() => {
    if (!storeSettings.codEnabled) return false;
    if (!selectedAddress || !pinStatus?.valid) return false;
    const maxCod = storeSettings.codMaxOrderInr || gatewayConfig?.codMaxOrderInr || 50000;
    return bagSubtotalInr - couponDiscountInr + shippingFeeInr <= maxCod;
  }, [
    storeSettings.codEnabled,
    storeSettings.codMaxOrderInr,
    selectedAddress,
    pinStatus,
    gatewayConfig,
    bagSubtotalInr,
    couponDiscountInr,
    shippingFeeInr,
  ]);

  const effectiveSupplyState =
    (wantGstInvoice && gstState.trim()) ||
    selectedAddress?.state ||
    storeSettings.originState ||
    'West Bengal';

  const taxBreakup = useMemo(
    () =>
      calculateGstBreakup(
        bagSubtotalInr,
        couponDiscountInr,
        effectiveSupplyState,
        storeSettings.originState,
        storeSettings.gstRateBelow1000,
        storeSettings.gstRateAbove1000
      ),
    [
      bagSubtotalInr,
      couponDiscountInr,
      effectiveSupplyState,
      storeSettings.originState,
      storeSettings.gstRateBelow1000,
      storeSettings.gstRateAbove1000,
    ]
  );

  const isGstinValid = gstin.trim().length === 15 && GSTIN_REGEX.test(gstin.trim().toUpperCase());

  const finalPayableInr = Math.max(
    0,
    bagSubtotalInr - couponDiscountInr + shippingFeeInr + codFeeInr
  );

  // Guard 0: Suspended customer account
  if (userProfile.accountStatus === 'suspended') {
    return (
      <section className="py-16 sm:py-24 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4 text-center space-y-4 bg-[#F6EAEC] border border-[#8B1E2B]/30 rounded-xl p-8">
          <AlertCircle className="w-9 h-9 mx-auto text-[#8B1E2B]" />
          <h1 className="font-serif text-3xl font-semibold text-[#1F1718]">
            Account Temporarily Restricted
          </h1>
          <p className="text-sm text-[#554749]">
            {userProfile.suspensionReason ||
              `Checkout is currently paused for this account. Please contact ${storeSettings.supportEmail} for assistance.`}
          </p>
        </div>
      </section>
    );
  }

  // Guard 1: User must sign in with Google before checkout
  if (!userProfile.isSignedIn || !isUserVerified) {
    return (
      <section className="py-14 sm:py-24 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4 text-center space-y-5 bg-white border border-[#C8A464]/50 rounded-xl p-7 sm:p-8 shadow-xs">
          <Lock className="w-9 h-9 mx-auto text-[#5A1424]" />
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
            Sign In to Complete Checkout
          </h1>
          <p className="text-sm text-[#554749]">
            Sign in with your Google account to select your delivery address, enter GST billing
            details, and place your wholesale order.
          </p>
          {authError && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-[#8B1E2B]/30 bg-[#F6EAEC] text-[#8B1E2B] text-xs flex items-start gap-2 text-left"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}
          <button
            type="button"
            disabled={googleAuthLoading}
            onClick={async () => {
              setAuthError(null);
              const res = await signInWithGoogle();
              if (!res.ok) setAuthError(res.message);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 min-h-[48px] px-7 py-3 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-65 text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md transition-colors"
          >
            {googleAuthLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#FAF7F2]" />
            ) : (
              <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29A7.12 7.12 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
              </span>
            )}
            <span>{googleAuthLoading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>
        </div>
      </section>
    );
  }

  // Completed Order Receipt View
  if (completedOrder) {
    return (
      <section className="py-12 sm:py-16 bg-[#FAF7F2] min-h-[75vh]">
        <div className="max-w-3xl mx-auto px-4 space-y-8">
          <div className="p-7 sm:p-10 rounded-xl bg-[#F3EDE2]/70 border border-[#C8A464]/55 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 mx-auto text-[#1F5132]" />
            <p className="text-xs uppercase tracking-[0.18em] text-[#5A1424] font-semibold">
              {completedOrder.paymentStatus === 'Paid'
                ? 'Payment Verified & Order Confirmed'
                : completedOrder.paymentMethod === 'COD'
                  ? 'Cash on Delivery Order Confirmed'
                  : 'Order Recorded'}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718]">
              Thank You, {completedOrder.customerName}
            </h1>
            <p className="text-sm text-[#3B2E30]">
              Order Number:{' '}
              <strong className="text-[#5A1424] tabular-nums">{completedOrder.orderNumber}</strong> ·
              Invoice: <span className="tabular-nums">{completedOrder.invoiceNumber}</span>
            </p>

            <div className="flex flex-wrap justify-center gap-3 pt-3">
              <button
                type="button"
                onClick={() => downloadInvoicePdf(completedOrder, storeSettings)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
              >
                <Download className="w-4 h-4" />
                <span>Download Tax Invoice (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => navigateToDashboard('tracking', completedOrder.id)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#C8A464] hover:bg-[#B48E4D] text-[#1F1718] text-xs font-semibold uppercase tracking-wider rounded-md"
              >
                <Truck className="w-4 h-4" />
                <span>Track Order</span>
              </button>
            </div>
          </div>

          <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4 text-xs">
            <div className="flex flex-wrap justify-between gap-2 pb-3 border-b border-[#E9DFD0]">
              <div className="space-y-1">
                <p className="font-semibold text-[#1F1718]">Wholesale Buyer &amp; Delivery Address</p>
                {(completedOrder.businessName || completedOrder.gstin) && (
                  <div className="space-y-0.5 text-[#5A1424]">
                    <p className="font-semibold">
                      {completedOrder.businessName}
                      {completedOrder.gstin ? ` · GSTIN: ${completedOrder.gstin}` : ''}
                    </p>
                    {completedOrder.gstState && (
                      <p className="text-[11px] text-[#554749]">
                        Place of Supply: {completedOrder.gstState}
                        {completedOrder.gstBillingAddress
                          ? ` · GST Billing: ${completedOrder.gstBillingAddress}`
                          : ''}
                      </p>
                    )}
                  </div>
                )}
                <p className="text-[#554749]">
                  {completedOrder.deliveryAddress.fullName}, {completedOrder.deliveryAddress.houseNo},{' '}
                  {completedOrder.deliveryAddress.street}, {completedOrder.deliveryAddress.city},{' '}
                  {completedOrder.deliveryAddress.state} - {completedOrder.deliveryAddress.pincode}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold text-[#1F1718]">
                  Total Payable: {formatInr(completedOrder.totalInr)}
                </p>
                <p className="text-[#554749]">
                  {completedOrder.paymentMethod === 'COD'
                    ? 'Cash on Delivery (Pay on Delivery)'
                    : `Razorpay Verified (${completedOrder.paymentGateway.razorpayPaymentId || 'Online'})`}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {completedOrder.items.map((item, idx) => (
                <div key={`${item.sku}-${idx}`} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-14 rounded overflow-hidden bg-[#F3EDE2] shrink-0">
                      <ResilientImage
                        src={item.productImage}
                        alt={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-[#1F1718]">{item.productName}</p>
                      <p className="text-[#6B5D5F]">
                        {item.selectedSize} · {item.selectedColorName} · Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="font-semibold tabular-nums">{formatInr(item.lineTotalInr)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Empty cart state
  if (bag.length === 0) {
    return (
      <section className="py-16 sm:py-24 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4 text-center space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-[#1F1718]">
            Your Shopping Bag is Empty
          </h1>
          <p className="text-sm text-[#6B5D5F]">
            Add stitched suits, unstitched silk sets, or Indo-Western silhouettes before checking out.
          </p>
          <button
            type="button"
            onClick={() => navigateToCategory('stitched-suits')}
            className="min-h-[44px] px-6 py-2.5 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
          >
            Browse Ensembles
          </button>
        </div>
      </section>
    );
  }

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponLoading(true);
    const res = await applyCouponCode(couponInput);
    setCouponLoading(false);
    setCouponFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setCouponInput('');
  };

  const buildOrderLineItems = (): OrderLineItem[] =>
    bag.map((item) => ({
      productId: item.productId,
      sku: item.sku,
      productName: item.productName,
      productSlug: item.productSlug,
      productImage: item.productImage,
      productType: item.productType,
      hsnCode: item.productType === 'Unstitched' ? '5407' : '6204',
      selectedSize: item.selectedSize,
      selectedColorName: item.selectedColorName,
      quantity: item.quantity,
      unitPriceInr: item.unitPrice,
      originalPriceInr: item.originalPrice,
      lineTotalInr: item.unitPrice * item.quantity,
      isPreOrder: Boolean(item.isPreOrder),
    }));

  const handleConfirmOrder = async () => {
    if (hasUnderMoqItem) {
      setCheckoutError(t('bagSingleSaleBlocked'));
      setStep(1);
      return;
    }
    if (!selectedAddress) {
      setCheckoutError('Please select or add a delivery address before confirming.');
      setStep(2);
      return;
    }
    if (!pinStatus?.valid) {
      setCheckoutError(pinStatus?.message || 'Delivery is unavailable or invalid PIN code.');
      return;
    }
    if (paymentMethod === 'COD' && !codEligible) {
      setCheckoutError('Cash on Delivery is unavailable for this order total, store setting, or PIN code.');
      return;
    }

    setPlacingOrder(true);
    setCheckoutError('');

    try {
      const orderNumber = await firestoreService.generateNextOrderNumber();
      const invoiceNumber = `INV-${orderNumber.replace('SWG-', '')}`;
      const lineItems = buildOrderLineItems();
      const addrPayload = {
        fullName: selectedAddress.fullName,
        mobile: selectedAddress.mobile,
        pincode: selectedAddress.pincode,
        houseNo: selectedAddress.houseNo,
        street: selectedAddress.street,
        ...(selectedAddress.landmark ? { landmark: selectedAddress.landmark } : {}),
        city: selectedAddress.city,
        state: selectedAddress.state,
        addressType: selectedAddress.addressType,
      };
      const nowMs = Date.now();

      const normalizedGstin = wantGstInvoice ? gstin.trim().toUpperCase() : '';
      const normalizedBusinessName = wantGstInvoice ? businessName.trim() : '';
      const normalizedGstState = wantGstInvoice
        ? (gstState.trim() || selectedAddress.state)
        : '';
      const normalizedGstBillingAddress =
        wantGstInvoice && !sameAsDeliveryForGst ? gstBillingAddress.trim() : '';

      if (wantGstInvoice && (!normalizedBusinessName || !GSTIN_REGEX.test(normalizedGstin))) {
        setCheckoutError(t('gstInvalidError'));
        setStep(3);
        setPlacingOrder(false);
        return;
      }

      if (paymentMethod === 'COD') {
        const order = await firestoreService.createOrder({
          orderNumber,
          invoiceNumber,
          customerId: userProfile.uid,
          customerName: userProfile.name || selectedAddress.fullName,
          customerEmail: userProfile.email,
          customerPhone: selectedAddress.mobile,
          ...(normalizedBusinessName ? { businessName: normalizedBusinessName } : {}),
          ...(normalizedGstin ? { gstin: normalizedGstin } : {}),
          ...(normalizedGstState ? { gstState: normalizedGstState } : {}),
          ...(normalizedGstBillingAddress
            ? { gstBillingAddress: normalizedGstBillingAddress }
            : {}),
          deliveryAddress: addrPayload,
          items: lineItems,
          subtotalInr: bagSubtotalInr,
          discountInr: couponDiscountInr,
          couponCode: appliedCoupon?.code,
          shippingFeeInr,
          codFeeInr,
          taxBreakup,
          totalInr: finalPayableInr,
          paymentMethod: 'COD',
          paymentStatus: 'Pending',
          paymentGateway: { verifiedOnServer: true },
          orderStatus: 'Order Placed',
          estimatedDelivery: pinStatus.etaDays || '3–5 Business Days',
          trackingEvents: [
            {
              stage: 'Order Placed',
              note: 'Cash on Delivery order confirmed. Payment pending collection upon delivery.',
              timestampMs: nowMs,
              location: storeSettings.businessAddress || 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087',
            },
          ],
          activityLog: [
            {
              action: 'COD Order Placed',
              actor: userProfile.email || selectedAddress.mobile,
              timestampMs: nowMs,
              detail: `COD Payable: ${formatInr(finalPayableInr)}`,
            },
          ],
        });

        const tpl = adminService.renderNotificationTemplate(storeSettings, 'order_confirmation', {
          orderNumber,
          total: formatInr(finalPayableInr),
        });
        if (tpl.enabled) {
          await sendOrderNotification({
            uid: userProfile.uid,
            recipientEmail: userProfile.email,
            recipientPhone: selectedAddress.mobile,
            orderNumber,
            event: 'order_confirmed_cod',
            subject: tpl.subject || `SWARGRANI Order Confirmed (${orderNumber})`,
            message: tpl.body || `Your COD order ${orderNumber} for ${formatInr(finalPayableInr)} is confirmed.`,
          });
        }

        if (storeSettings.zohoBillingEnabled && storeSettings.zohoAutoSyncOrders) {
          void zohoBillingService.syncOrderToZoho(order, storeSettings);
        }

        clearBag();
        if (appliedCoupon) removeCoupon();
        setCompletedOrder(order);
        showToast(`Order ${orderNumber} confirmed!`, 'success');
        return;
      }

      // RAZORPAY SERVER-SIDE ORDER CREATION + VERIFICATION
      const createRes = await paymentService.createRazorpayOrder({
        amountInr: finalPayableInr,
        receipt: orderNumber,
        idempotencyKey,
        notes: {
          orderNumber,
          customerEmail: userProfile.email,
        },
      });

      if (!createRes.ok || !createRes.orderId || !createRes.keyId) {
        setCheckoutError(
          createRes.message ||
            'Razorpay gateway is not configured on this server yet. Please switch to Cash on Delivery or configure Razorpay Test keys.'
        );
        return;
      }

      const modalRes = await paymentService.openRazorpayModal({
        keyId: createRes.keyId,
        orderId: createRes.orderId,
        amountPaise: createRes.amountPaise || Math.round(finalPayableInr * 100),
        currency: createRes.currency || 'INR',
        customerName: selectedAddress.fullName,
        customerEmail: userProfile.email,
        customerPhone: selectedAddress.mobile,
        description: `SWARGRANI Couture Order ${orderNumber}`,
      });

      if (modalRes.status === 'cancelled') {
        setCheckoutError(
          'Payment window was closed before completion. You can retry payment or select Cash on Delivery.'
        );
        return;
      }

      if (modalRes.status === 'failed') {
        setCheckoutError(`Payment failed: ${modalRes.reason}. Your bag items remain saved.`);
        await sendOrderNotification({
          uid: userProfile.uid,
          recipientEmail: userProfile.email,
          recipientPhone: selectedAddress.mobile,
          orderNumber,
          event: 'payment_failed',
          subject: `Payment Unsuccessful for ${orderNumber}`,
          message: `Payment attempt failed: ${modalRes.reason}. You may retry from Checkout.`,
        });
        return;
      }

      // Verify payment signature & gateway status strictly on the server
      const verifyRes = await paymentService.verifyRazorpayPayment({
        razorpay_order_id: modalRes.razorpay_order_id,
        razorpay_payment_id: modalRes.razorpay_payment_id,
        razorpay_signature: modalRes.razorpay_signature,
      });

      if (!verifyRes.ok && verifyRes.paymentStatus === 'Failed') {
        setCheckoutError(
          verifyRes.message || 'Server payment verification failed. Order was not confirmed.'
        );
        return;
      }

      const isPaid = verifyRes.paymentStatus === 'Paid';
      const order = await firestoreService.createOrder({
        orderNumber,
        invoiceNumber,
        customerId: userProfile.uid,
        customerName: userProfile.name || selectedAddress.fullName,
        customerEmail: userProfile.email,
        customerPhone: selectedAddress.mobile,
        ...(normalizedBusinessName ? { businessName: normalizedBusinessName } : {}),
        ...(normalizedGstin ? { gstin: normalizedGstin } : {}),
        ...(normalizedGstState ? { gstState: normalizedGstState } : {}),
        ...(normalizedGstBillingAddress
          ? { gstBillingAddress: normalizedGstBillingAddress }
          : {}),
        deliveryAddress: addrPayload,
        items: lineItems,
        subtotalInr: bagSubtotalInr,
        discountInr: couponDiscountInr,
        couponCode: appliedCoupon?.code,
        shippingFeeInr,
        codFeeInr: 0,
        taxBreakup,
        totalInr: finalPayableInr,
        paymentMethod: 'RAZORPAY',
        paymentStatus: verifyRes.paymentStatus,
        paymentGateway: {
          razorpayOrderId: modalRes.razorpay_order_id,
          razorpayPaymentId: modalRes.razorpay_payment_id,
          gatewayMethod: verifyRes.method || 'online',
          verifiedOnServer: Boolean(verifyRes.verified),
        },
        orderStatus: isPaid ? 'Payment Confirmed' : 'Order Placed',
        estimatedDelivery: pinStatus.etaDays || '3–5 Business Days',
        trackingEvents: [
          {
            stage: 'Order Placed',
            note: 'Order initiated online via Razorpay Checkout.',
            timestampMs: nowMs,
          },
          ...(isPaid
            ? [
                {
                  stage: 'Payment Confirmed' as const,
                  note: `Razorpay payment ${modalRes.razorpay_payment_id} verified on server.`,
                  timestampMs: nowMs + 10,
                },
              ]
            : []),
        ],
        activityLog: [
          {
            action: isPaid ? 'Razorpay Payment Verified' : 'Razorpay Payment Pending',
            actor: 'Server HMAC Verification',
            timestampMs: nowMs,
            detail: `Order ${modalRes.razorpay_order_id} / Payment ${modalRes.razorpay_payment_id}`,
          },
        ],
      });

      await sendOrderNotification({
        uid: userProfile.uid,
        recipientEmail: userProfile.email,
        recipientPhone: selectedAddress.mobile,
        orderNumber,
        event: isPaid ? 'payment_success' : 'payment_pending',
        subject: isPaid
          ? `Order Confirmed & Paid — ${orderNumber}`
          : `Order Placed (Payment Pending) — ${orderNumber}`,
        message: `Thank you for shopping with SWARGRANI. Order ${orderNumber} total ${formatInr(finalPayableInr)}.`,
      });

      if (storeSettings.zohoBillingEnabled && storeSettings.zohoAutoSyncOrders) {
        void zohoBillingService.syncOrderToZoho(order, storeSettings);
      }

      clearBag();
      if (appliedCoupon) removeCoupon();
      setCompletedOrder(order);
      showToast(`Order ${orderNumber} placed successfully!`, 'success');
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Unable to complete checkout right now.'
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <section className="py-6 sm:py-10 lg:py-14 bg-[#FAF7F2] min-h-[80vh] pb-safe">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-10 space-y-6 sm:space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-[#E5DACB]">
          <div>
            <button
              type="button"
              onClick={() => navigateToCategory('stitched-suits')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A1424] hover:underline mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Continue Shopping</span>
            </button>
            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#1F1718]">
              SWARGRANI Secure Checkout
            </h1>
          </div>

          {/* Swipeable Single-Row Stepper Indicator */}
          <div className="flex items-center gap-2 text-xs font-semibold overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 1, label: '1. Cart' },
              { id: 2, label: '2. Address' },
              { id: 3, label: '3. Payment & GST' },
              { id: 4, label: '4. Confirm' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(item.id as 1 | 2 | 3 | 4)}
                className={`min-h-[40px] px-3 py-1.5 rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  step === item.id
                    ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                    : step > item.id
                      ? 'bg-[#EAF4EE] text-[#1F5132] border-[#1F5132]/30'
                      : 'bg-[#F3EDE2]/60 text-[#6B5D5F] border-[#E5DACB]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Multi-Step Flow */}
          <div className="lg:col-span-8 space-y-6">
            {/* STEP 1: Review Wholesale Lots & Quantities */}
            {step === 1 && (
              <div className="p-4 sm:p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    Step 1: Review Wholesale Lots &amp; Quantities
                  </h2>
                  <span className="text-xs text-[#6B5D5F] tabular-nums">
                    {bag.reduce((s, i) => s + i.quantity, 0)} pieces total
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-[#230B12] text-[#FAF7F2] text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#C8A464] shrink-0" />
                  <span>{t('wholesaleNoSingleBadge')}</span>
                </div>

                {hasUnderMoqItem && (
                  <p className="text-xs font-semibold text-[#8B1E2B]">{t('bagSingleSaleBlocked')}</p>
                )}

                <div className="divide-y divide-[#E9DFD0]">
                  {bag.map((item) => {
                    const moq = getCartItemMoq(item);
                    const packSize = getCartItemPackSize(item);
                    const setCount = getWholesaleSetCount(item.quantity, packSize);
                    return (
                      <div key={item.cartItemId} className="py-4 flex flex-wrap sm:flex-nowrap gap-3 sm:gap-4 items-start sm:items-center">
                        <div className="w-16 h-20 rounded-md overflow-hidden bg-[#F3EDE2] shrink-0">
                          <ResilientImage
                            src={item.productImage}
                            alt={item.productName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-serif text-base sm:text-lg font-semibold text-[#1F1718] leading-snug">
                            {item.productName}
                          </p>
                          <p className="text-xs text-[#6B5D5F] mt-0.5">
                            SKU: {item.sku} · Size: {item.selectedSize} · Colour:{' '}
                            {item.selectedColorName} · {t('minOrderLabel', { moq })}
                          </p>
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center border border-[#E5DACB] rounded-md bg-white">
                              <button
                                type="button"
                                aria-label={`Remove ${packSize} pieces`}
                                onClick={() => updateBagQuantity(item.cartItemId, -1)}
                                className="w-10 h-10 flex items-center justify-center hover:bg-[#F3EDE2] active:bg-[#E9DFD0]"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-xs font-semibold tabular-nums">
                                {t('bagSetsSummary', { pcs: item.quantity, sets: setCount })}
                              </span>
                              <button
                                type="button"
                                aria-label={`Add ${packSize} pieces`}
                                onClick={() => updateBagQuantity(item.cartItemId, 1)}
                                className="w-10 h-10 flex items-center justify-center hover:bg-[#F3EDE2] active:bg-[#E9DFD0]"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="sm:hidden text-right tabular-nums">
                              <p className="text-sm font-semibold text-[#1F1718]">
                                {formatInr(item.unitPrice * item.quantity)}
                              </p>
                              <p className="text-[11px] text-[#6B5D5F]">
                                {formatInr(item.unitPrice)} {t('perPieceRate')}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="hidden sm:block text-right tabular-nums shrink-0">
                          <p className="font-semibold text-[#1F1718]">
                            {formatInr(item.unitPrice * item.quantity)}
                          </p>
                          <p className="text-[11px] text-[#6B5D5F]">
                            {formatInr(item.unitPrice)} {t('perPieceRate')}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={hasUnderMoqItem}
                    onClick={() => setStep(2)}
                    className="min-h-[44px] px-7 py-2.5 bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                  >
                    Continue to Delivery Address
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Delivery Address */}
            {step === 2 && (
              <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-6">
                <AddressManager
                  selectable
                  selectedAddressId={selectedAddress?.id}
                  onSelectAddress={(addr) => {
                    setSelectedAddress(addr);
                    if (!gstState) setGstState(addr.state);
                  }}
                />

                {selectedAddress && pinStatus && (
                  <div className="p-3.5 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] flex items-center gap-2.5 text-xs text-[#1F5132]">
                    <MapPin className="w-4 h-4 shrink-0 text-[#5A1424]" />
                    <span>{pinStatus.message}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[42px] px-5 py-2 border border-[#E5DACB] rounded-md text-xs font-semibold"
                  >
                    Back to Cart
                  </button>
                  <button
                    type="button"
                    disabled={!selectedAddress}
                    onClick={() => {
                      setGstFormError('');
                      setStep(3);
                    }}
                    className="min-h-[44px] px-7 py-2.5 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-50 text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                  >
                    {t('proceedToPayment')}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Payment Method & GST Details */}
            {step === 3 && (
              <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-6">
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  Step 3: Payment Method &amp; GST Details
                </h2>

                <div className="space-y-3.5">
                  {/* Razorpay Option */}
                  <div
                    onClick={() => setPaymentMethod('RAZORPAY')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all space-y-2 ${
                      paymentMethod === 'RAZORPAY'
                        ? 'border-[#5A1424] bg-[#F3EDE2] ring-1 ring-[#5A1424]'
                        : 'border-[#E5DACB] bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CreditCard className="w-5 h-5 text-[#5A1424]" />
                        <div>
                          <p className="text-sm font-semibold text-[#1F1718]">
                            Online Payment via Razorpay
                          </p>
                          <p className="text-xs text-[#6B5D5F]">
                            UPI (GPay / PhonePe / Paytm), Credit/Debit Cards, Net Banking &amp; Wallets
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#1F5132]">No extra fee</span>
                    </div>
                  </div>

                  {/* Cash on Delivery Option */}
                  <div
                    onClick={() => codEligible && setPaymentMethod('COD')}
                    className={`p-4 rounded-xl border transition-all space-y-1.5 ${
                      !codEligible
                        ? 'opacity-60 cursor-not-allowed border-[#E5DACB] bg-[#F3EDE2]/30'
                        : paymentMethod === 'COD'
                          ? 'cursor-pointer border-[#5A1424] bg-[#F3EDE2] ring-1 ring-[#5A1424]'
                          : 'cursor-pointer border-[#E5DACB] bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Banknote className="w-5 h-5 text-[#5A1424]" />
                        <div>
                          <p className="text-sm font-semibold text-[#1F1718]">
                            Cash on Delivery (COD)
                          </p>
                          <p className="text-xs text-[#6B5D5F]">
                            Pay by cash or UPI QR to our courier partner upon delivery (orders up to ₹
                            {(gatewayConfig?.codMaxOrderInr ?? 50000).toLocaleString('en-IN')})
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#5A1424] tabular-nums">
                        +{formatInr(gatewayConfig?.codFeeInr ?? 99)} COD fee
                      </span>
                    </div>
                  </div>
                </div>

                {/* GST Details Option (after Proceed to Payment) */}
                <div className="p-5 rounded-xl bg-[#F3EDE2]/75 border border-[#C8A464]/55 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#5A1424] text-[#FAF7F2] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-[#C8A464]" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#1F1718]">
                          {t('gstDetailsTitle')}
                        </p>
                        <p className="text-xs text-[#554749]">{t('gstDetailsToggle')}</p>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={wantGstInvoice}
                        onChange={(e) => {
                          setWantGstInvoice(e.target.checked);
                          setGstFormError('');
                          if (e.target.checked && !gstState && selectedAddress?.state) {
                            setGstState(selectedAddress.state);
                          }
                        }}
                        className="w-4 h-4 accent-[#5A1424] rounded cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-[#5A1424]">
                        {wantGstInvoice ? 'GST Invoice Enabled' : 'Add GST Details'}
                      </span>
                    </label>
                  </div>

                  {wantGstInvoice && (
                    <div className="pt-3 border-t border-[#E5DACB] space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <label className="space-y-1 text-xs">
                          <span className="flex items-center justify-between font-medium text-[#3B2E30]">
                            <span>{t('gstinLabel')} *</span>
                            {gstin.length > 0 && (
                              <span
                                className={`text-[11px] font-semibold tabular-nums ${
                                  isGstinValid ? 'text-[#1F5132]' : 'text-[#8B1E2B]'
                                }`}
                              >
                                {isGstinValid ? 'Valid GSTIN' : `${gstin.length}/15`}
                              </span>
                            )}
                          </span>
                          <input
                            type="text"
                            maxLength={15}
                            value={gstin}
                            onChange={(e) => {
                              setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''));
                              setGstFormError('');
                            }}
                            placeholder={t('gstinPlaceholder')}
                            className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#E5DACB] rounded-md text-xs uppercase tracking-wide tabular-nums text-[#1F1718] focus:outline-none focus:border-[#5A1424]"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-[#3B2E30]">
                            {t('businessNameLabel')} *
                          </span>
                          <input
                            type="text"
                            maxLength={140}
                            value={businessName}
                            onChange={(e) => {
                              setBusinessName(e.target.value);
                              setGstFormError('');
                            }}
                            placeholder={t('businessNamePlaceholder')}
                            className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#E5DACB] rounded-md text-xs text-[#1F1718] focus:outline-none focus:border-[#5A1424]"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-[#3B2E30]">{t('gstStateLabel')}</span>
                          <select
                            value={gstState || selectedAddress?.state || 'West Bengal'}
                            onChange={(e) => setGstState(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#E5DACB] rounded-md text-xs text-[#1F1718] focus:outline-none focus:border-[#5A1424]"
                          >
                            {INDIAN_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="min-h-[42px] px-3.5 py-2 rounded-md bg-white border border-[#E5DACB] flex items-center justify-between text-xs">
                          <span className="text-[#554749]">Applicable GST Type</span>
                          <span className="font-semibold text-[#5A1424]">
                            {taxBreakup.isIntraState ? 'CGST + SGST (Intra-State)' : 'IGST (Inter-State)'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#3B2E30] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sameAsDeliveryForGst}
                            onChange={(e) => setSameAsDeliveryForGst(e.target.checked)}
                            className="w-3.5 h-3.5 accent-[#5A1424] rounded cursor-pointer"
                          />
                          <span>{t('gstSameAsDelivery')}</span>
                        </label>

                        {!sameAsDeliveryForGst && (
                          <label className="block space-y-1 text-xs">
                            <span className="font-medium text-[#3B2E30]">
                              {t('gstBillingAddressLabel')}
                            </span>
                            <input
                              type="text"
                              maxLength={280}
                              value={gstBillingAddress}
                              onChange={(e) => setGstBillingAddress(e.target.value)}
                              placeholder="Shop / Building, Street, Market Area, City, PIN"
                              className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#E5DACB] rounded-md text-xs text-[#1F1718] focus:outline-none focus:border-[#5A1424]"
                            />
                          </label>
                        )}
                      </div>

                      {gstFormError && (
                        <div
                          role="alert"
                          className="p-3 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-xs text-[#8B1E2B] flex items-center gap-2 font-medium"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{gstFormError}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[42px] px-5 py-2 border border-[#E5DACB] rounded-md text-xs font-semibold"
                  >
                    Back to Address
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (wantGstInvoice && (!businessName.trim() || !isGstinValid)) {
                        setGstFormError(t('gstInvalidError'));
                        return;
                      }
                      setGstFormError('');
                      setStep(4);
                    }}
                    className="min-h-[44px] px-7 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                  >
                    Review Final Order Summary
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Final Summary & Confirm Order */}
            {step === 4 && (
              <div className="p-6 rounded-xl border border-[#C8A464]/60 bg-[#FAF7F2] space-y-5">
                <div className="flex items-center gap-2.5">
                  <PackageCheck className="w-5 h-5 text-[#5A1424]" />
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    Final Order Confirmation
                  </h2>
                </div>

                {selectedAddress && (
                  <div className="p-4 rounded-lg bg-[#F3EDE2]/70 border border-[#E5DACB] text-xs space-y-1">
                    <p className="font-semibold text-[#5A1424] uppercase tracking-wider">
                      Delivering To ({selectedAddress.addressType})
                    </p>
                    <p className="font-semibold text-sm text-[#1F1718]">
                      {selectedAddress.fullName} · {selectedAddress.mobile}
                    </p>
                    <p className="text-[#3B2E30]">
                      {selectedAddress.houseNo}, {selectedAddress.street}
                      {selectedAddress.landmark ? `, Near ${selectedAddress.landmark}` : ''},{' '}
                      {selectedAddress.city}, {selectedAddress.state} — {selectedAddress.pincode}
                    </p>
                  </div>
                )}

                <div className="p-4 rounded-lg bg-[#F3EDE2]/70 border border-[#E5DACB] text-xs flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#5A1424] uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{t('gstDetailsTitle')}</span>
                    </p>
                    {wantGstInvoice && (businessName.trim() || gstin.trim()) ? (
                      <>
                        <p className="text-sm font-semibold text-[#1F1718]">
                          {businessName.trim()}
                          {gstin.trim() ? ` · GSTIN: ${gstin.trim()}` : ''}
                        </p>
                        <p className="text-[#554749]">
                          Place of Supply: {gstState || selectedAddress?.state || storeSettings.originState}
                          {!sameAsDeliveryForGst && gstBillingAddress.trim()
                            ? ` · Billing Address: ${gstBillingAddress.trim()}`
                            : ' · Billing Address: Same as delivery address'}
                        </p>
                      </>
                    ) : (
                      <p className="text-[#554749]">No GSTIN added — standard tax invoice will be issued.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!wantGstInvoice) setWantGstInvoice(true);
                      setStep(3);
                    }}
                    className="font-semibold text-[#5A1424] underline shrink-0"
                  >
                    {wantGstInvoice ? 'Edit' : '+ Add GST Details'}
                  </button>
                </div>

                <div className="p-4 rounded-lg bg-[#F3EDE2]/70 border border-[#E5DACB] text-xs flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[#5A1424] uppercase tracking-wider">
                      Selected Payment Mode
                    </p>
                    <p className="text-sm font-semibold text-[#1F1718] mt-0.5">
                      {paymentMethod === 'COD'
                        ? 'Cash on Delivery (Pay upon delivery)'
                        : 'Razorpay Secure Online Payment (UPI / Cards / Net Banking)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="font-semibold text-[#5A1424] underline"
                  >
                    Change
                  </button>
                </div>

                {checkoutError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-xs text-[#8B1E2B] flex items-start gap-2 font-medium"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="min-h-[42px] px-5 py-2 border border-[#E5DACB] rounded-md text-xs font-semibold"
                  >
                    Back to Payment
                  </button>
                  <button
                    type="button"
                    disabled={placingOrder}
                    onClick={handleConfirmOrder}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-3 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-60 text-[#FAF7F2] text-xs font-semibold uppercase tracking-[0.14em] rounded-md shadow-sm"
                  >
                    {placingOrder ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {paymentMethod === 'RAZORPAY'
                            ? 'Authorizing & Verifying...'
                            : 'Confirming COD Order...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-[#C8A464]" />
                        <span>
                          {paymentMethod === 'RAZORPAY'
                            ? `Pay ${formatInr(finalPayableInr)} & Place Order`
                            : `Confirm COD Order (${formatInr(finalPayableInr)})`}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Order Financial Summary & Coupon Box (Steps 4 & 5 always visible) */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-28">
            <div className="p-6 rounded-xl bg-[#F3EDE2]/75 border border-[#C8A464]/50 space-y-4">
              <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">Order Summary</h3>

              {/* Coupon Application */}
              <div className="p-3.5 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1718]">
                  <Tag className="w-3.5 h-3.5 text-[#5A1424]" />
                  <span>Apply Coupon Code</span>
                </p>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between text-xs text-[#1F5132] font-semibold">
                    <span>
                      {appliedCoupon.code} (−{formatInr(couponDiscountInr)})
                    </span>
                    <button type="button" onClick={removeCoupon} className="underline">
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="SWARGRANI10"
                      className="flex-1 min-h-[36px] px-2.5 bg-[#F3EDE2]/60 border border-[#E5DACB] rounded text-xs uppercase"
                    />
                    <button
                      type="submit"
                      disabled={couponLoading}
                      className="px-3.5 min-h-[36px] bg-[#1F1718] text-[#FAF7F2] text-xs font-semibold rounded"
                    >
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  </form>
                )}
                {couponFeedback && (
                  <p className={`text-[11px] ${couponFeedback.ok ? 'text-[#1F5132]' : 'text-[#8B1E2B]'}`}>
                    {couponFeedback.text}
                  </p>
                )}
              </div>

              {/* Financial & GST Breakdown */}
              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between text-[#554749]">
                  <span>Product Subtotal</span>
                  <span>{formatInr(bagSubtotalInr)}</span>
                </div>
                {couponDiscountInr > 0 && (
                  <div className="flex justify-between text-[#1F5132] font-medium">
                    <span>Coupon Discount</span>
                    <span>−{formatInr(couponDiscountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#554749]">
                  <span>Taxable Value</span>
                  <span>{formatInr(taxBreakup.taxableValueInr)}</span>
                </div>
                {taxBreakup.isIntraState ? (
                  <>
                    <div className="flex justify-between text-[#6B5D5F]">
                      <span>CGST ({taxBreakup.taxRateLabel}, incl.)</span>
                      <span>{formatInr(taxBreakup.cgstInr)}</span>
                    </div>
                    <div className="flex justify-between text-[#6B5D5F]">
                      <span>SGST ({taxBreakup.taxRateLabel}, incl.)</span>
                      <span>{formatInr(taxBreakup.sgstInr)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-[#6B5D5F]">
                    <span>IGST ({taxBreakup.taxRateLabel}, incl.)</span>
                    <span>{formatInr(taxBreakup.igstInr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#554749]">
                  <span>Insured Shipping</span>
                  <span>{shippingFeeInr === 0 ? 'Complimentary' : formatInr(shippingFeeInr)}</span>
                </div>
                {codFeeInr > 0 && (
                  <div className="flex justify-between text-[#5A1424]">
                    <span>COD Handling Fee</span>
                    <span>{formatInr(codFeeInr)}</span>
                  </div>
                )}

                <div className="flex justify-between pt-3 border-t border-[#E5DACB] text-base font-semibold text-[#1F1718]">
                  <span>Final Payable</span>
                  <span>{formatInr(finalPayableInr)}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
