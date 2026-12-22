import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  Heart,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Package,
  RefreshCcw,
  ShoppingBag,
  Truck,
  User,
  X,
} from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { adminService } from '../../services/adminService';
import { firestoreService } from '../../services/firestoreService';
import { downloadInvoicePdf } from '../../services/invoiceService';
import { mediaUploadService } from '../../services/mediaUploadService';
import { DashboardTab, Order, OrderStage } from '../../types/store';
import { AddressManager } from '../common/AddressManager';
import { ResilientImage } from '../ui/ResilientImage';

const TRACKING_STAGES: OrderStage[] = [
  'Order Placed',
  'Payment Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

const RETURN_WINDOW_DAYS = 7;

interface CustomerDashboardViewProps {
  initialTab?: DashboardTab;
  focusOrderId?: string;
}

export const CustomerDashboardView: React.FC<CustomerDashboardViewProps> = ({
  initialTab = 'orders',
  focusOrderId,
}) => {
  const {
    userProfile,
    isUserVerified,
    orders,
    returnsList,
    notifications,
    userSupportTickets,
    wishlist,
    bag,
    bagSubtotalInr,
    saveUserProfile,
    changeUserPassword,
    signOutUser,
    toggleWishlist,
    addToBag,
    googleAuthLoading,
    signInWithGoogle,
    navigateToCheckout,
    navigateToHome,
    navigateToProduct,
    navigateToAdmin,
    navigateToContact,
    storeSettings,
    sendOrderNotification,
    showToast,
  } = useStore();

  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [trackedOrderId, setTrackedOrderId] = useState<string>(focusOrderId || '');
  const [ticketReplyText, setTicketReplyText] = useState<Record<string, string>>({});

  // Profile Form State
  const [profileName, setProfileName] = useState(userProfile.name);
  const [profilePhone, setProfilePhone] = useState(userProfile.phone);
  const [profileCity, setProfileCity] = useState(userProfile.city);
  const [profileSaving, setProfileSaving] = useState(false);

  // Change Password Form State
  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  // Return / Exchange Request Form State
  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnItemSku, setReturnItemSku] = useState('');
  const [returnType, setReturnType] = useState<'Return' | 'Exchange'>('Return');
  const [returnReason, setReturnReason] = useState('Size fit mismatch');
  const [returnComments, setReturnComments] = useState('');
  const [returnPhotos, setReturnPhotos] = useState<string[]>([]);
  const [uploadingReturnPhotos, setUploadingReturnPhotos] = useState(false);
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  const selectedTrackOrder = useMemo(() => {
    if (orders.length === 0) return null;
    return orders.find((o) => o.id === trackedOrderId) ?? orders[0];
  }, [orders, trackedOrderId]);

  const eligibleReturnOrders = useMemo(() => {
    const now = Date.now();
    const maxAgeMs = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    return orders.filter((o) => {
      if (o.orderStatus !== 'Delivered') return false;
      const deliveredTs = o.deliveredAtMs ?? o.updatedAtMs;
      return now - deliveredTs <= maxAgeMs;
    });
  }, [orders]);

  const activeReturnOrder = useMemo(
    () => eligibleReturnOrders.find((o) => o.id === returnOrderId) ?? eligibleReturnOrders[0],
    [eligibleReturnOrders, returnOrderId]
  );

  if (!userProfile.isSignedIn || !isUserVerified) {
    return (
      <section className="py-14 sm:py-24 bg-[#FAF7F2] min-h-[70vh]">
        <div className="max-w-lg mx-auto px-4 text-center space-y-5 bg-white border border-[#C8A464]/50 rounded-xl p-7 sm:p-8 shadow-xs">
          <User className="w-9 h-9 mx-auto text-[#5A1424]" />
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
            Patron Account Dashboard
          </h1>
          <p className="text-sm text-[#554749]">
            Sign in with your Google account to view your orders, track deliveries, download GST
            invoices, manage saved addresses, and request returns or exchanges.
          </p>
          {authError && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-[#8B1E2B]/30 bg-[#F6EAEC] text-[#8B1E2B] text-xs text-left"
            >
              {authError}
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
            <span>{googleAuthLoading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>
        </div>
      </section>
    );
  }

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    await saveUserProfile({
      name: profileName.trim() || userProfile.name,
      phone: profilePhone.trim(),
      city: profileCity.trim(),
    });
    setProfileSaving(false);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 8) {
      setPwFeedback({ ok: false, text: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPw !== confirmNewPw) {
      setPwFeedback({ ok: false, text: 'New passwords do not match.' });
      return;
    }
    setPwLoading(true);
    const res = await changeUserPassword(currPw, newPw);
    setPwLoading(false);
    setPwFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCurrPw('');
      setNewPw('');
      setConfirmNewPw('');
    }
  };

  const handleCancelOrder = async (order: Order) => {
    try {
      await firestoreService.cancelOrderCustomer(order, 'Cancelled by patron before dispatch.');
      await sendOrderNotification({
        uid: userProfile.uid,
        recipientEmail: order.customerEmail,
        recipientPhone: order.customerPhone,
        orderNumber: order.orderNumber,
        event: 'order_cancelled',
        subject: `Order Cancelled — ${order.orderNumber}`,
        message: `Your order ${order.orderNumber} has been cancelled as requested.`,
      });
      showToast(`Order ${order.orderNumber} cancelled.`, 'info');
    } catch {
      showToast('This order can no longer be cancelled online. Contact concierge.', 'error');
    }
  };

  const handleUploadReturnPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (!rawFiles.length) return;
    const remaining = Math.max(0, 4 - returnPhotos.length);
    if (remaining === 0) {
      showToast('Maximum 4 return photos allowed.', 'info');
      return;
    }
    const files = rawFiles.slice(0, remaining);
    setUploadingReturnPhotos(true);
    try {
      const next: string[] = [];
      let firstError = '';
      for (const f of files) {
        const res = await mediaUploadService.uploadPersistentImage(f, {
          maxWidth: 720,
          maxHeight: 720,
          maxDataUrlChars: 95_000,
        });
        if (res.ok && res.url) {
          next.push(res.url);
        } else if (!firstError) {
          firstError = res.message || `Could not process "${f.name}".`;
        }
      }
      if (next.length > 0) {
        setReturnPhotos((prev) => [...prev, ...next].slice(0, 4));
        showToast(`Attached ${next.length} photo(s).`, 'success');
      }
      if (firstError) {
        showToast(firstError, 'error');
      }
    } catch {
      showToast('Could not read one of the selected photos.', 'error');
    } finally {
      setUploadingReturnPhotos(false);
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReturnOrder) return;
    const item =
      activeReturnOrder.items.find((i) => i.sku === returnItemSku) ?? activeReturnOrder.items[0];
    if (!item) return;

    setReturnSubmitting(true);
    try {
      const req = await firestoreService.submitReturnRequest({
        orderId: activeReturnOrder.id,
        orderNumber: activeReturnOrder.orderNumber,
        customerId: userProfile.uid,
        customerName: userProfile.name,
        customerEmail: userProfile.email,
        items: [
          {
            productId: item.productId,
            sku: item.sku,
            productName: item.productName,
            selectedSize: item.selectedSize,
            selectedColorName: item.selectedColorName,
            quantity: item.quantity,
            refundValueInr: item.lineTotalInr,
          },
        ],
        requestType: returnType,
        reason: returnReason,
        comments: returnComments.trim() || undefined,
        photos: returnPhotos,
        refundAmountInr: returnType === 'Return' ? item.lineTotalInr : 0,
      });

      await sendOrderNotification({
        uid: userProfile.uid,
        recipientEmail: userProfile.email,
        recipientPhone: userProfile.phone,
        orderNumber: activeReturnOrder.orderNumber,
        event: 'return_requested',
        subject: `${returnType} Request Received (${req.returnNumber})`,
        message: `Your ${returnType.toLowerCase()} request for ${item.productName} (${activeReturnOrder.orderNumber}) is under review.`,
      });

      setReturnComments('');
      setReturnPhotos([]);
      showToast(`${returnType} request ${req.returnNumber} submitted.`, 'success');
    } catch {
      showToast('Unable to submit return request. Please try again.', 'error');
    } finally {
      setReturnSubmitting(false);
    }
  };

  const navButtons: Array<{ id: DashboardTab; label: string; icon: React.ReactNode }> = [
    { id: 'orders', label: `My Orders (${orders.length})`, icon: <Package className="w-4 h-4" /> },
    { id: 'tracking', label: 'Order Tracking', icon: <Truck className="w-4 h-4" /> },
    { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
    { id: 'addresses', label: 'My Addresses', icon: <MapPin className="w-4 h-4" /> },
    { id: 'wishlist', label: `My Wishlist (${wishlist.length})`, icon: <Heart className="w-4 h-4" /> },
    { id: 'cart', label: `Saved Cart (${bag.length})`, icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'payments', label: 'Payment History', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'returns', label: `Returns & Exchanges (${returnsList.length})`, icon: <RefreshCcw className="w-4 h-4" /> },
    { id: 'security', label: 'Change Password', icon: <KeyRound className="w-4 h-4" /> },
  ];

  return (
    <section className="py-10 sm:py-14 bg-[#FAF7F2] min-h-[80vh]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
        {/* Top Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E5DACB]">
          <div>
            <button
              type="button"
              onClick={navigateToHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A1424] hover:underline mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Storefront</span>
            </button>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718]">
              Welcome, {userProfile.name}
            </h1>
            <p className="text-xs text-[#6B5D5F] mt-1">
              {userProfile.email || userProfile.phone} · SWARGRANI Patron Dashboard
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {userProfile.isAdmin && (
              <button
                type="button"
                onClick={() => navigateToAdmin()}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#C8A464] text-[#1F1718] text-xs font-semibold rounded-md"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Admin Portal</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                navigateToHome();
              }}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold text-[#5A1424] rounded-md"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 bg-[#F3EDE2]/65 border border-[#E5DACB] rounded-xl p-3 space-y-1">
            {navButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveTab(btn.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors text-left ${
                  activeTab === btn.id
                    ? 'bg-[#5A1424] text-[#FAF7F2]'
                    : 'text-[#3B2E30] hover:bg-[#FAF7F2]'
                }`}
              >
                {btn.icon}
                <span>{btn.label}</span>
              </button>
            ))}
          </aside>

          {/* Active Section Panel */}
          <div className="lg:col-span-9 space-y-6">
            {/* 1. MY ORDERS */}
            {activeTab === 'orders' && (
              <div className="space-y-5">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
                  My Orders &amp; Invoices
                </h2>
                {orders.length === 0 ? (
                  <div className="p-8 rounded-xl border border-[#E5DACB] bg-[#F3EDE2]/50 text-center space-y-3">
                    <Package className="w-8 h-8 mx-auto text-[#C8A464]" />
                    <p className="text-sm text-[#554749]">You have not placed any orders yet.</p>
                    <button
                      type="button"
                      onClick={navigateToHome}
                      className="min-h-[42px] px-5 py-2 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                    >
                      Explore Collection
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => {
                      const canCancel = ['Order Placed', 'Payment Confirmed', 'Processing'].includes(
                        order.orderStatus
                      );
                      return (
                        <div
                          key={order.id}
                          className="p-5 sm:p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E9DFD0] text-xs">
                            <div className="space-y-0.5">
                              <p className="font-semibold text-sm text-[#1F1718] tabular-nums">
                                Order {order.orderNumber}
                              </p>
                              <p className="text-[#6B5D5F] tabular-nums">
                                Placed on{' '}
                                {new Date(order.createdAtMs).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}{' '}
                                · {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay Online'} (
                                {order.paymentStatus})
                              </p>
                            </div>
                            <div className="text-right tabular-nums">
                              <p className="font-semibold text-base text-[#5A1424]">
                                {formatInr(order.totalInr)}
                              </p>
                              <p className="font-semibold text-[#1F5132]">{order.orderStatus}</p>
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            {order.items.map((item, idx) => (
                              <div
                                key={`${item.sku}-${idx}`}
                                className="flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-12 h-14 rounded overflow-hidden bg-[#F3EDE2] shrink-0">
                                    <ResilientImage
                                      src={item.productImage}
                                      alt={item.productName}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div>
                                    <button
                                      type="button"
                                      onClick={() => navigateToProduct(item.productSlug)}
                                      className="font-semibold text-[#1F1718] hover:text-[#5A1424] text-left"
                                    >
                                      {item.productName}
                                    </button>
                                    <p className="text-[#6B5D5F]">
                                      {item.selectedSize} · {item.selectedColorName} · Qty {item.quantity}
                                    </p>
                                  </div>
                                </div>
                                <span className="font-semibold tabular-nums">
                                  {formatInr(item.lineTotalInr)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E9DFD0] text-xs">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setTrackedOrderId(order.id);
                                  setActiveTab('tracking');
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#F3EDE2] hover:bg-[#EBD2D4]/60 font-semibold text-[#5A1424]"
                              >
                                <Truck className="w-3.5 h-3.5" />
                                <span>Track Order</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadInvoicePdf(order, storeSettings)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#E5DACB] hover:border-[#5A1424] font-semibold text-[#1F1718]"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download Invoice</span>
                              </button>
                            </div>

                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(order)}
                                className="px-3.5 py-2 rounded-md border border-[#8B1E2B]/30 text-[#8B1E2B] font-semibold hover:bg-[#F6EAEC]"
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 2. ORDER TRACKING (7 VISUAL STAGES) */}
            {activeTab === 'tracking' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
                    Live Order Tracking
                  </h2>
                  {orders.length > 0 && (
                    <select
                      value={selectedTrackOrder?.id || ''}
                      onChange={(e) => setTrackedOrderId(e.target.value)}
                      className="min-h-[40px] px-3 py-1.5 bg-[#F3EDE2] border border-[#E5DACB] rounded-md text-xs font-semibold tabular-nums"
                    >
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.orderNumber} — {o.orderStatus}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {!selectedTrackOrder ? (
                  <p className="text-sm text-[#6B5D5F]">No orders available to track yet.</p>
                ) : (
                  <div className="p-6 rounded-xl border border-[#C8A464]/50 bg-[#FAF7F2] space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#E5DACB] text-xs">
                      <div>
                        <p className="text-[#6B5D5F]">Order Number</p>
                        <p className="font-semibold text-[#1F1718] tabular-nums">
                          {selectedTrackOrder.orderNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#6B5D5F]">Current Status</p>
                        <p className="font-semibold text-[#5A1424]">
                          {selectedTrackOrder.orderStatus}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#6B5D5F]">Courier &amp; Tracking ID</p>
                        <p className="font-semibold text-[#1F1718]">
                          {selectedTrackOrder.courierName && selectedTrackOrder.trackingNumber
                            ? `${selectedTrackOrder.courierName} · ${selectedTrackOrder.trackingNumber}`
                            : 'Awaiting courier dispatch'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#6B5D5F]">Estimated Delivery</p>
                        <p className="font-semibold text-[#1F1718]">
                          {selectedTrackOrder.estimatedDelivery || 'Updating on dispatch'}
                        </p>
                      </div>
                    </div>

                    {/* 7-Stage Visual Progress */}
                    {selectedTrackOrder.orderStatus === 'Cancelled' ? (
                      <div className="p-4 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-xs text-[#8B1E2B] font-semibold">
                        This order was cancelled.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {TRACKING_STAGES.map((stage, idx) => {
                          const currentIdx = TRACKING_STAGES.indexOf(
                            selectedTrackOrder.orderStatus
                          );
                          const isCompleted =
                            currentIdx >= idx ||
                            (stage === 'Payment Confirmed' &&
                              selectedTrackOrder.paymentMethod === 'COD' &&
                              currentIdx >= 0);
                          const stageLabel =
                            stage === 'Payment Confirmed' &&
                            selectedTrackOrder.paymentMethod === 'COD'
                              ? 'COD Confirmed (Pay at Delivery)'
                              : stage;

                          const matchedEvent = selectedTrackOrder.trackingEvents.find(
                            (ev) => ev.stage === stage
                          );

                          return (
                            <div key={stage} className="flex items-start gap-3.5">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 ${
                                  isCompleted
                                    ? 'bg-[#5A1424] text-[#FAF7F2]'
                                    : 'bg-[#F3EDE2] text-[#6B5D5F] border border-[#E5DACB]'
                                }`}
                              >
                                {isCompleted ? '✓' : idx + 1}
                              </div>
                              <div className="flex-1 pb-3 border-b border-[#E9DFD0]/70">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span
                                    className={`font-semibold ${
                                      isCompleted ? 'text-[#1F1718]' : 'text-[#6B5D5F]'
                                    }`}
                                  >
                                    {stageLabel}
                                  </span>
                                  {matchedEvent && (
                                    <span className="text-[11px] text-[#6B5D5F] tabular-nums">
                                      {new Date(matchedEvent.timestampMs).toLocaleString('en-IN')}
                                    </span>
                                  )}
                                </div>
                                {matchedEvent && (
                                  <p className="text-[11px] text-[#554749] mt-0.5">
                                    {matchedEvent.note}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 3. MY PROFILE + NOTIFICATIONS */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleProfileSave}
                  className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4 text-xs"
                >
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">My Profile</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-[#1F1718]">Full Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] rounded-md text-sm"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Email Address</label>
                      <input
                        type="email"
                        disabled
                        value={userProfile.email}
                        className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2] border border-[#E5DACB] rounded-md text-sm text-[#6B5D5F]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Mobile Number</label>
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="+91 9876543210"
                        className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] rounded-md text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Primary City</label>
                      <input
                        type="text"
                        value={profileCity}
                        onChange={(e) => setProfileCity(e.target.value)}
                        placeholder="Jaipur / Mumbai"
                        className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2]/50 border border-[#E5DACB] rounded-md text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                  >
                    {profileSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Save Profile Changes</span>
                  </button>
                </form>

                {/* Notification History */}
                <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-3">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#5A1424]" />
                    <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                      Account &amp; Order Notifications
                    </h3>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#6B5D5F]">
                      Order confirmations and shipment updates will appear here.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E9DFD0] text-xs">
                      {notifications.slice(0, 8).map((n) => (
                        <div key={n.id} className="py-2.5 space-y-1">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-[#1F1718]">{n.subject}</span>
                            <span className="text-[11px] text-[#6B5D5F] tabular-nums">
                              {new Date(n.createdAtMs).toLocaleDateString('en-IN')}
                            </span>
                          </div>
                          <p className="text-[#554749]">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Support Tickets Thread */}
                <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                      My Support Concierge Tickets ({userSupportTickets.length})
                    </h3>
                    <button
                      type="button"
                      onClick={navigateToContact}
                      className="text-xs font-semibold text-[#5A1424] hover:underline"
                    >
                      + Raise New Ticket
                    </button>
                  </div>
                  {userSupportTickets.length === 0 ? (
                    <p className="text-xs text-[#6B5D5F]">
                      Any contact inquiries, order complaints, or refund tickets you submit appear here with concierge replies.
                    </p>
                  ) : (
                    <div className="space-y-3 text-xs">
                      {userSupportTickets.map((tkt) => (
                        <div key={tkt.id} className="p-4 rounded-lg border border-[#E5DACB] bg-[#F3EDE2]/40 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#1F1718] tabular-nums">
                              {tkt.ticketNumber} · {tkt.subject}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#C8A464]/40 font-semibold text-[#5A1424]">
                              {tkt.status}
                            </span>
                          </div>
                          <p className="text-[#554749]">{tkt.message}</p>
                          {tkt.responses.length > 0 && (
                            <div className="pl-3 border-l-2 border-[#C8A464] space-y-1.5 pt-1">
                              {tkt.responses.map((r, idx) => (
                                <p key={idx} className="text-[#3B2E30]">
                                  <strong>{r.senderRole}:</strong> {r.message}
                                </p>
                              ))}
                            </div>
                          )}
                          {tkt.status !== 'Closed' && (
                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                value={ticketReplyText[tkt.id] || ''}
                                onChange={(e) =>
                                  setTicketReplyText((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                                }
                                placeholder="Add follow-up message..."
                                className="flex-1 min-h-[34px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const msg = (ticketReplyText[tkt.id] || '').trim();
                                  if (!msg) return;
                                  await adminService.addCustomerTicketReply(tkt, userProfile.name, msg);
                                  setTicketReplyText((prev) => ({ ...prev, [tkt.id]: '' }));
                                  showToast('Reply sent to concierge.', 'success');
                                }}
                                className="px-3 py-1 bg-[#5A1424] text-[#FAF7F2] font-semibold rounded-md"
                              >
                                Send
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. MY ADDRESSES */}
            {activeTab === 'addresses' && (
              <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2]">
                <AddressManager />
              </div>
            )}

            {/* 5. MY WISHLIST */}
            {activeTab === 'wishlist' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  My Saved Wishlist
                </h2>
                {wishlist.length === 0 ? (
                  <p className="text-sm text-[#6B5D5F]">Your wishlist is currently empty.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {wishlist.map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-3"
                      >
                        <div
                          onClick={() => navigateToProduct(p.slug)}
                          className="aspect-[3/4] rounded-lg overflow-hidden bg-[#F3EDE2] cursor-pointer"
                        >
                          <ResilientImage
                            src={p.images[0]}
                            alt={p.name}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="space-y-1">
                          <p className="font-serif text-lg font-semibold text-[#1F1718] truncate">
                            {p.name}
                          </p>
                          <p className="text-xs font-semibold text-[#5A1424] tabular-nums">
                            {formatInr(p.discountPrice)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => addToBag(p, p.sizes[0], p.colors[0], 1, true)}
                            className="flex-1 min-h-[38px] px-3 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold rounded"
                          >
                            Add to Bag
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(p)}
                            className="px-3 min-h-[38px] border border-[#E5DACB] rounded text-xs text-[#6B5D5F]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 6. SAVED CART */}
            {activeTab === 'cart' && (
              <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    Saved Shopping Bag
                  </h2>
                  {bag.length > 0 && (
                    <button
                      type="button"
                      onClick={navigateToCheckout}
                      className="min-h-[40px] px-5 py-2 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
                    >
                      Proceed to Checkout ({formatInr(bagSubtotalInr)})
                    </button>
                  )}
                </div>
                {bag.length === 0 ? (
                  <p className="text-sm text-[#6B5D5F]">No items saved in your shopping bag.</p>
                ) : (
                  <div className="divide-y divide-[#E9DFD0]">
                    {bag.map((item) => (
                      <div key={item.cartItemId} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3">
                          <div className="w-14 h-16 rounded overflow-hidden bg-[#F3EDE2] shrink-0">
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
                        <span className="font-semibold tabular-nums">
                          {formatInr(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 7. PAYMENT HISTORY */}
            {activeTab === 'payments' && (
              <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  Payment History
                </h2>
                {orders.length === 0 ? (
                  <p className="text-sm text-[#6B5D5F]">No payment transactions recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F3EDE2] text-[#5A1424] uppercase tracking-wider text-[11px]">
                          <th className="py-3 px-3">Date</th>
                          <th className="py-3 px-3">Order</th>
                          <th className="py-3 px-3">Method &amp; Ref</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3 text-right">Amount</th>
                          <th className="py-3 px-3 text-right">Invoice</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E9DFD0] tabular-nums">
                        {orders.map((o) => (
                          <tr key={o.id}>
                            <td className="py-3 px-3">
                              {new Date(o.createdAtMs).toLocaleDateString('en-IN')}
                            </td>
                            <td className="py-3 px-3 font-semibold">{o.orderNumber}</td>
                            <td className="py-3 px-3">
                              {o.paymentMethod === 'COD'
                                ? 'Cash on Delivery'
                                : `Razorpay (${o.paymentGateway.razorpayPaymentId || 'Order Created'})`}
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#5A1424]">
                              {o.paymentStatus}
                            </td>
                            <td className="py-3 px-3 text-right font-semibold">
                              {formatInr(o.totalInr)}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => downloadInvoicePdf(o)}
                                className="text-[#5A1424] font-semibold underline"
                              >
                                PDF
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 8. RETURNS & EXCHANGES */}
            {activeTab === 'returns' && (
              <div className="space-y-6">
                <div className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4">
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    Request Return or Exchange
                  </h2>
                  <p className="text-xs text-[#6B5D5F]">
                    Delivered orders are eligible for return or size exchange within{' '}
                    <strong>{RETURN_WINDOW_DAYS} days</strong> of delivery with unworn tags intact.
                  </p>

                  {eligibleReturnOrders.length === 0 ? (
                    <div className="p-4 rounded-lg bg-[#F3EDE2]/60 border border-[#E5DACB] text-xs text-[#554749]">
                      No delivered orders within the {RETURN_WINDOW_DAYS}-day return window are
                      available right now. Once an order is marked Delivered, you can initiate a
                      return or exchange here.
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitReturn} className="space-y-4 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="font-semibold text-[#1F1718]">Select Delivered Order</label>
                          <select
                            value={activeReturnOrder?.id || ''}
                            onChange={(e) => setReturnOrderId(e.target.value)}
                            className="mt-1 w-full min-h-[40px] px-3 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md"
                          >
                            {eligibleReturnOrders.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.orderNumber} ({formatInr(o.totalInr)})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-[#1F1718]">Select Product</label>
                          <select
                            value={returnItemSku || activeReturnOrder?.items[0]?.sku || ''}
                            onChange={(e) => setReturnItemSku(e.target.value)}
                            className="mt-1 w-full min-h-[40px] px-3 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md"
                          >
                            {activeReturnOrder?.items.map((item) => (
                              <option key={item.sku} value={item.sku}>
                                {item.productName} ({item.selectedSize})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-[#1F1718]">Request Type</label>
                          <select
                            value={returnType}
                            onChange={(e) => setReturnType(e.target.value as 'Return' | 'Exchange')}
                            className="mt-1 w-full min-h-[40px] px-3 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md"
                          >
                            <option value="Return">Return for Refund</option>
                            <option value="Exchange">Exchange Size / Variant</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="font-semibold text-[#1F1718]">Reason</label>
                          <select
                            value={returnReason}
                            onChange={(e) => setReturnReason(e.target.value)}
                            className="mt-1 w-full min-h-[40px] px-3 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md"
                          >
                            <option value="Size fit mismatch">Size / Fit mismatch</option>
                            <option value="Fabric or colour differed">Colour or fabric differed</option>
                            <option value="Damaged on arrival">Damaged or defective piece</option>
                            <option value="Wrong item delivered">Wrong item delivered</option>
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-[#1F1718]">
                            Upload Product Photos ({returnPhotos.length}/4)
                          </label>
                          <label
                            className={`mt-1 flex items-center justify-center gap-2 min-h-[40px] px-3 bg-[#F3EDE2] border border-dashed border-[#C8A464] rounded-md font-semibold text-[#5A1424] ${
                              uploadingReturnPhotos || returnPhotos.length >= 4
                                ? 'opacity-60 cursor-not-allowed'
                                : 'cursor-pointer'
                            }`}
                          >
                            {uploadingReturnPhotos ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <ImagePlus className="w-4 h-4" />
                            )}
                            <span>
                              {uploadingReturnPhotos
                                ? 'Optimizing...'
                                : returnPhotos.length >= 4
                                  ? 'Max 4 Photos Attached'
                                  : 'Attach Tag & Outfit Photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              disabled={uploadingReturnPhotos || returnPhotos.length >= 4}
                              onChange={handleUploadReturnPhoto}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      </div>

                      {returnPhotos.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {returnPhotos.map((src, idx) => (
                            <div
                              key={idx}
                              className="relative w-16 h-20 rounded overflow-hidden border border-[#E5DACB]"
                            >
                              <img src={src} alt="Return upload" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() =>
                                  setReturnPhotos((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-[#1F1718]/80 text-white flex items-center justify-center"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <textarea
                        rows={2}
                        value={returnComments}
                        onChange={(e) => setReturnComments(e.target.value)}
                        placeholder="Optional notes (e.g. exchange M for L, or pickup preferred timing)..."
                        className="w-full p-3 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md"
                      />

                      <button
                        type="submit"
                        disabled={returnSubmitting}
                        className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 bg-[#5A1424] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                      >
                        {returnSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Submit {returnType} Request</span>
                      </button>
                    </form>
                  )}
                </div>

                {/* Existing Return Requests */}
                {returnsList.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                      My Return &amp; Exchange Requests
                    </h3>
                    {returnsList.map((ret) => (
                      <div
                        key={ret.id}
                        className="p-4 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] text-xs space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#1F1718] tabular-nums">
                            {ret.returnNumber} · Order {ret.orderNumber}
                          </span>
                          <span className="font-semibold text-[#5A1424]">{ret.status}</span>
                        </div>
                        <p className="text-[#554749]">
                          {ret.requestType}: {ret.items[0]?.productName} ({ret.reason})
                        </p>
                        {ret.refundStatus !== 'None' && (
                          <p className="text-[#1F5132] font-medium tabular-nums">
                            Refund: {formatInr(ret.refundAmountInr)} ({ret.refundStatus}
                            {ret.refundReference ? ` · Ref ${ret.refundReference}` : ''})
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 9. CHANGE PASSWORD */}
            {activeTab === 'security' && (
              <form
                onSubmit={handlePasswordSubmit}
                className="p-6 rounded-xl border border-[#E5DACB] bg-[#FAF7F2] space-y-4 text-xs max-w-lg"
              >
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  Change Account Password
                </h2>
                <p className="text-[#6B5D5F]">
                  Update your Email/Password login credentials. (Google and Mobile OTP logins use
                  provider authentication directly.)
                </p>

                <div>
                  <label className="font-semibold text-[#1F1718]">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currPw}
                    onChange={(e) => setCurrPw(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">New Password (min 8 chars)</label>
                  <input
                    type="password"
                    required
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={confirmNewPw}
                    onChange={(e) => setConfirmNewPw(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3 py-2 bg-[#F3EDE2]/45 border border-[#E5DACB] rounded-md text-sm"
                  />
                </div>

                {pwFeedback && (
                  <p
                    className={`flex items-center gap-1.5 font-medium ${
                      pwFeedback.ok ? 'text-[#1F5132]' : 'text-[#8B1E2B]'
                    }`}
                  >
                    {pwFeedback.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{pwFeedback.text}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pwLoading}
                  className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 bg-[#5A1424] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                >
                  {pwLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
