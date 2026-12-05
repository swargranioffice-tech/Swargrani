import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Loader2,
  Package,
  Printer,
  Receipt,
  RefreshCcw,
  Truck,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { adminService } from '../../services/adminService';
import { firestoreService } from '../../services/firestoreService';
import { downloadInvoicePdf, downloadPackingSlipPdf } from '../../services/invoiceService';
import { paymentService } from '../../services/paymentService';
import { zohoBillingService } from '../../services/zohoBillingService';
import {
  Order,
  OrderStage,
  PaymentStatus,
  ReturnRequest,
  ReturnStatus,
} from '../../types/store';

const ORDER_STAGES: OrderStage[] = [
  'Order Placed',
  'Payment Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUS_LIST: PaymentStatus[] = [
  'Pending',
  'Paid',
  'Failed',
  'Cancelled',
  'Refunded',
  'Partially Refunded',
];

const RETURN_STATUS_LIST: ReturnStatus[] = [
  'Requested',
  'Under Review',
  'Approved',
  'Rejected',
  'Pickup Scheduled',
  'Received',
  'Refund Processing',
  'Completed',
];

export const AdminOrdersPanel: React.FC<{
  mode?: 'orders' | 'returns';
  orders?: Order[];
  returnsList?: ReturnRequest[];
}> = ({ mode: initialMode = 'orders', orders: externalOrders, returnsList: externalReturns }) => {
  const { userProfile, storeSettings, logAdminActivity, sendOrderNotification, showToast } =
    useStore();

  const [subMode, setSubMode] = useState<'orders' | 'returns'>(initialMode);
  const [localOrders, setLocalOrders] = useState<Order[]>([]);
  const [localReturns, setLocalReturns] = useState<ReturnRequest[]>([]);

  useEffect(() => {
    setSubMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (externalOrders && externalReturns) return undefined;
    const unsubOrders = externalOrders ? () => {} : firestoreService.subscribeAllOrdersAdmin(setLocalOrders);
    const unsubReturns = externalReturns
      ? () => {}
      : firestoreService.subscribeAllReturnsAdmin(setLocalReturns);
    return () => {
      unsubOrders();
      unsubReturns();
    };
  }, [externalOrders, externalReturns]);

  const orders = externalOrders ?? localOrders;
  const returnsList = externalReturns ?? localReturns;

  // Order filters
  const [searchId, setSearchId] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');
  const [dateRangeFilter, setDateRangeFilter] = useState<'all' | '7d' | '30d'>('all');

  // Expanded editor states
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [editStatus, setEditStatus] = useState<OrderStage>('Order Placed');
  const [editPayStatus, setEditPayStatus] = useState<PaymentStatus>('Pending');
  const [editCourier, setEditCourier] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [editEta, setEditEta] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [syncingZohoOrderId, setSyncingZohoOrderId] = useState<string | null>(null);

  const handleSyncOrderToZoho = async (order: Order) => {
    setSyncingZohoOrderId(order.id);
    try {
      const res = await zohoBillingService.syncOrderToZoho(order, storeSettings);
      showToast(res.message, res.ok ? 'success' : 'error');
    } finally {
      setSyncingZohoOrderId(null);
    }
  };

  // Return editor states
  const [selectedReturn, setSelectedReturn] = useState<ReturnRequest | null>(null);
  const [retStatus, setRetStatus] = useState<ReturnStatus>('Requested');
  const [retRefundStatus, setRetRefundStatus] = useState<ReturnRequest['refundStatus']>('None');
  const [retRefundAmount, setRetRefundAmount] = useState<number>(0);
  const [retRefundRef, setRetRefundRef] = useState('');
  const [retAdminNotes, setRetAdminNotes] = useState('');
  const [retRestockItems, setRetRestockItems] = useState(true);
  const [savingReturn, setSavingReturn] = useState(false);

  const filteredOrders = useMemo(() => {
    const q = searchId.trim().toLowerCase();
    const now = Date.now();
    return orders.filter((o) => {
      if (q) {
        const match =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter !== 'All' && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'All' && o.paymentStatus !== paymentFilter) return false;
      if (dateRangeFilter === '7d' && now - o.createdAtMs > 7 * 86400_000) return false;
      if (dateRangeFilter === '30d' && now - o.createdAtMs > 30 * 86400_000) return false;
      return true;
    });
  }, [orders, searchId, statusFilter, paymentFilter, dateRangeFilter]);

  const openOrderEditor = (order: Order) => {
    setSelectedOrder(order);
    setEditStatus(order.orderStatus);
    setEditPayStatus(order.paymentStatus);
    setEditCourier(order.courierName || '');
    setEditTracking(order.trackingNumber || '');
    setEditEta(order.estimatedDelivery || '');
    setEditNote('');
  };

  const handleSaveOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      const noteText =
        editNote.trim() ||
        `Order updated to ${editStatus}${editTracking ? ` (Tracking: ${editTracking})` : ''}.`;
      await firestoreService.updateOrderAdmin(
        selectedOrder,
        {
          orderStatus: editStatus,
          paymentStatus: editPayStatus,
          courierName: editCourier.trim(),
          trackingNumber: editTracking.trim(),
          estimatedDelivery: editEta.trim(),
        },
        userProfile.email,
        noteText
      );

      await logAdminActivity({
        action: 'Updated Order Status',
        module: 'Orders',
        relatedId: selectedOrder.id,
        relatedLabel: selectedOrder.orderNumber,
        previousValue: `${selectedOrder.orderStatus} / ${selectedOrder.paymentStatus}`,
        updatedValue: `${editStatus} / ${editPayStatus}`,
      });

      let subj = `Order ${selectedOrder.orderNumber} Update: ${editStatus}`;
      let msg = `${noteText}${
        editCourier && editTracking ? ` Courier: ${editCourier}, Tracking: ${editTracking}.` : ''
      }`;
      let shouldNotify = true;

      if (editStatus === 'Shipped') {
        const tpl = adminService.renderNotificationTemplate(storeSettings, 'order_shipped', {
          orderNumber: selectedOrder.orderNumber,
          courier: editCourier || 'Atelier Courier',
          trackingNumber: editTracking || 'Assigned shortly',
          eta: editEta || '3–5 business days',
        });
        shouldNotify = tpl.enabled;
        if (tpl.subject) subj = tpl.subject;
        if (tpl.body) msg = tpl.body;
      } else if (editStatus === 'Delivered') {
        const tpl = adminService.renderNotificationTemplate(storeSettings, 'order_delivered', {
          orderNumber: selectedOrder.orderNumber,
        });
        shouldNotify = tpl.enabled;
        if (tpl.subject) subj = tpl.subject;
        if (tpl.body) msg = tpl.body;
      }

      if (shouldNotify) {
        await sendOrderNotification({
          uid: selectedOrder.customerId,
          recipientEmail: selectedOrder.customerEmail,
          recipientPhone: selectedOrder.customerPhone,
          orderNumber: selectedOrder.orderNumber,
          event: `order_${editStatus.toLowerCase().replace(/\s+/g, '_')}`,
          subject: subj,
          message: msg,
        });
      }

      showToast(`Order ${selectedOrder.orderNumber} updated.`, 'success');
      setSelectedOrder(null);
    } catch {
      showToast('Failed to update order in Firestore.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleInitiateGatewayRefund = async (order: Order, amountInr: number, reason: string) => {
    const paymentId = order.paymentGateway?.razorpayPaymentId;
    if (!paymentId) {
      showToast('No Razorpay payment ID linked to this order (COD/unpaid). Record manual refund instead.', 'info');
      return null;
    }
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      showToast('Unable to verify admin auth token.', 'error');
      return null;
    }
    const res = await paymentService.initiateRazorpayRefund(token, {
      paymentId,
      amountInr,
      reason,
    });
    if (!res.ok) {
      showToast(res.message || 'Gateway refund call failed.', 'error');
      return null;
    }
    showToast(`Razorpay refund initiated: ${res.refundId}`, 'success');
    return res.refundId || 'RZP-REFUND';
  };

  const handleExportCsv = () => {
    const headers = [
      'Order Number',
      'Date',
      'Customer',
      'Business Name',
      'GSTIN',
      'GST State',
      'Email',
      'Phone',
      'City',
      'State',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Subtotal INR',
      'Discount INR',
      'Tax INR',
      'Total INR',
      'Courier',
      'Tracking ID',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      new Date(o.createdAtMs).toISOString().slice(0, 10),
      o.customerName,
      o.businessName || '',
      o.gstin || '',
      o.gstState || '',
      o.customerEmail,
      o.customerPhone,
      o.deliveryAddress.city,
      o.deliveryAddress.state,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
      o.subtotalInr,
      o.discountInr,
      o.taxBreakup.totalTaxInr,
      o.totalInr,
      o.courierName || '',
      o.trackingNumber || '',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SWARGRANI-Orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const openReturnEditor = (ret: ReturnRequest) => {
    setSelectedReturn(ret);
    setRetStatus(ret.status);
    setRetRefundStatus(ret.refundStatus);
    setRetRefundAmount(ret.refundAmountInr);
    setRetRefundRef(ret.refundReference || '');
    setRetAdminNotes(ret.adminNotes || '');
    setRetRestockItems(ret.status !== 'Received' && ret.status !== 'Completed');
  };

  const handleSaveReturnUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReturn) return;
    setSavingReturn(true);
    try {
      const parentOrder = orders.find((o) => o.id === selectedReturn.orderId);

      await firestoreService.updateReturnAdmin(
        selectedReturn.id,
        {
          status: retStatus,
          refundAmountInr: retRefundAmount,
          refundStatus: retRefundStatus,
          refundReference: retRefundRef.trim() || undefined,
          adminNotes: retAdminNotes.trim() || undefined,
        },
        {
          returnReq: selectedReturn,
          parentOrder,
          actorEmail: userProfile.email,
          shouldRestock: retRestockItems,
        }
      );

      if (parentOrder && retRefundStatus === 'Processed' && parentOrder.paymentStatus !== 'Refunded') {
        await firestoreService.updateOrderAdmin(
          parentOrder,
          { paymentStatus: 'Refunded' },
          userProfile.email,
          `Refund processed for ${selectedReturn.returnNumber} (${formatInr(retRefundAmount)})`
        );
      }

      await logAdminActivity({
        action: 'Updated Return / Refund',
        module: 'Returns',
        relatedId: selectedReturn.id,
        relatedLabel: selectedReturn.returnNumber,
        previousValue: `${selectedReturn.status} / ${selectedReturn.refundStatus}`,
        updatedValue: `${retStatus} / ${retRefundStatus}${retRestockItems ? ' (Restock Checked)' : ''}`,
      });

      const tpl = adminService.renderNotificationTemplate(storeSettings, 'return_refund_alert', {
        returnNumber: selectedReturn.returnNumber,
        status: retStatus,
      });

      if (tpl.enabled) {
        await sendOrderNotification({
          uid: selectedReturn.customerId,
          recipientEmail: selectedReturn.customerEmail,
          orderNumber: selectedReturn.orderNumber,
          event: `return_${retStatus.toLowerCase().replace(/\s+/g, '_')}`,
          subject: tpl.subject || `Return Update (${selectedReturn.returnNumber}): ${retStatus}`,
          message:
            tpl.body ||
            `Your ${selectedReturn.requestType.toLowerCase()} request for order ${selectedReturn.orderNumber} is now "${retStatus}".`,
        });
      }

      showToast(`Return ${selectedReturn.returnNumber} updated.`, 'success');
      setSelectedReturn(null);
    } catch {
      showToast('Failed to update return request.', 'error');
    } finally {
      setSavingReturn(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-view Switcher: Orders vs Returns & Exchanges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DACB] pb-3 text-xs font-semibold">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubMode('orders')}
            className={`px-4 py-2 rounded-lg border transition-colors ${
              subMode === 'orders'
                ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                : 'bg-white text-[#3B2E30] border-[#E5DACB]'
            }`}
          >
            All Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode('returns')}
            className={`px-4 py-2 rounded-lg border transition-colors ${
              subMode === 'returns'
                ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                : 'bg-white text-[#3B2E30] border-[#E5DACB]'
            }`}
          >
            Returns, Exchanges &amp; Refunds ({returnsList.length})
          </button>
        </div>
      </div>

      {subMode === 'returns' ? (
        <div className="space-y-5">
          <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3EDE2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                    <th className="py-3.5 px-4">Return / Order</th>
                    <th className="py-3.5 px-3">Customer</th>
                    <th className="py-3.5 px-3">Item &amp; Reason</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-3">Refund</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DFD0]">
                  {returnsList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#6B5D5F]">
                        No return or exchange requests yet.
                      </td>
                    </tr>
                  ) : (
                    returnsList.map((ret) => (
                      <tr key={ret.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3.5 px-4 tabular-nums">
                          <p className="font-semibold text-[#1F1718]">{ret.returnNumber}</p>
                          <p className="text-[11px] text-[#6B5D5F]">{ret.orderNumber}</p>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-medium text-[#1F1718]">{ret.customerName}</p>
                          <p className="text-[11px] text-[#6B5D5F]">{ret.customerEmail}</p>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-medium text-[#1F1718]">
                            {ret.requestType}: {ret.items[0]?.productName}
                          </p>
                          <p className="text-[11px] text-[#6B5D5F]">{ret.reason}</p>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-[#5A1424]">{ret.status}</td>
                        <td className="py-3.5 px-3 tabular-nums">
                          {ret.refundAmountInr > 0
                            ? `${formatInr(ret.refundAmountInr)} (${ret.refundStatus})`
                            : 'Exchange'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openReturnEditor(ret)}
                            className="px-3 py-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424] font-semibold"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Return Review Modal */}
          {selectedReturn && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div
                onClick={() => setSelectedReturn(null)}
                className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
              />
              <form
                onSubmit={handleSaveReturnUpdate}
                className="relative z-10 w-full max-w-xl bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl p-6 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#E5DACB]">
                  <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    Review {selectedReturn.returnNumber}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedReturn(null)}
                    className="text-[#6B5D5F] font-semibold"
                  >
                    Close
                  </button>
                </div>

                <div className="space-y-1">
                  <p>
                    <strong>Order:</strong> {selectedReturn.orderNumber} ·{' '}
                    <strong>{selectedReturn.requestType}</strong>
                  </p>
                  <p>
                    <strong>Reason:</strong> {selectedReturn.reason}
                  </p>
                  {selectedReturn.comments && (
                    <p>
                      <strong>Customer Note:</strong> {selectedReturn.comments}
                    </p>
                  )}
                </div>

                {selectedReturn.photos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedReturn.photos.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt="Uploaded return evidence"
                        className="w-20 h-24 object-cover rounded border border-[#E5DACB]"
                      />
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold">Return Status</label>
                    <select
                      value={retStatus}
                      onChange={(e) => setRetStatus(e.target.value as ReturnStatus)}
                      className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                    >
                      {RETURN_STATUS_LIST.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold">Refund Status</label>
                    <select
                      value={retRefundStatus}
                      onChange={(e) =>
                        setRetRefundStatus(e.target.value as ReturnRequest['refundStatus'])
                      }
                      className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                    >
                      <option value="None">None</option>
                      <option value="Pending">Pending</option>
                      <option value="Processed">Processed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold">Refund Amount (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={retRefundAmount}
                      onChange={(e) => setRetRefundAmount(Number(e.target.value))}
                      className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Refund Reference / Transaction ID</label>
                    <input
                      type="text"
                      value={retRefundRef}
                      onChange={(e) => setRetRefundRef(e.target.value)}
                      placeholder="rfnd_..."
                      className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                    />
                  </div>
                </div>

                {(retStatus === 'Received' || retStatus === 'Completed') &&
                  selectedReturn.status !== 'Received' && (
                    <label className="flex items-center gap-2 p-3 rounded-lg bg-[#EAF4EE] border border-[#1F5132]/30 text-[#1F5132] font-semibold">
                      <input
                        type="checkbox"
                        checked={retRestockItems}
                        onChange={(e) => setRetRestockItems(e.target.checked)}
                        className="w-4 h-4 accent-[#1F5132]"
                      />
                      <span>
                        Restock returned item(s) back into available variant inventory automatically
                      </span>
                    </label>
                  )}

                {(() => {
                  const parentOrder = orders.find((o) => o.id === selectedReturn.orderId);
                  if (
                    parentOrder?.paymentMethod === 'RAZORPAY' &&
                    parentOrder.paymentGateway?.razorpayPaymentId &&
                    retRefundAmount > 0
                  ) {
                    return (
                      <button
                        type="button"
                        onClick={async () => {
                          const refId = await handleInitiateGatewayRefund(
                            parentOrder,
                            retRefundAmount,
                            selectedReturn.reason
                          );
                          if (refId) {
                            setRetRefundRef(refId);
                            setRetRefundStatus('Processed');
                            setRetStatus('Completed');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#C8A464] text-[#1F1718] font-semibold"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" />
                        <span>Initiate Refund via Razorpay API</span>
                      </button>
                    );
                  }
                  return null;
                })()}

                <div>
                  <label className="font-semibold">Admin Review Notes</label>
                  <textarea
                    rows={2}
                    value={retAdminNotes}
                    onChange={(e) => setRetAdminNotes(e.target.value)}
                    className="mt-1 w-full p-2.5 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingReturn}
                    className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 bg-[#5A1424] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                  >
                    {savingReturn && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Save Return Status</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Filters & CSV Export Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Search order # (SWG-...) or customer..."
                className="w-full sm:w-64 min-h-[40px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-lg text-xs"
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[40px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-lg text-xs"
              >
                <option value="All">All Order Statuses</option>
                {ORDER_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="min-h-[40px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-lg text-xs"
              >
                <option value="All">All Payment Statuses</option>
                {PAYMENT_STATUS_LIST.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>

              <select
                value={dateRangeFilter}
                onChange={(e) => setDateRangeFilter(e.target.value as 'all' | '7d' | '30d')}
                className="min-h-[40px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-lg text-xs"
              >
                <option value="all">All Dates</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 border border-[#C8A464] bg-[#F3EDE2]/70 hover:bg-[#F3EDE2] text-[#1F1718] text-xs font-semibold rounded-md"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#5A1424]" />
              <span>Export CSV ({filteredOrders.length})</span>
            </button>
          </div>

          {/* Orders Table */}
          <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F3EDE2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                    <th className="py-3.5 px-4">Order &amp; Date</th>
                    <th className="py-3.5 px-3">Customer</th>
                    <th className="py-3.5 px-3">Payment</th>
                    <th className="py-3.5 px-3">Order Status</th>
                    <th className="py-3.5 px-3">Total (INR)</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DFD0]">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#6B5D5F]">
                        No orders match your current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3.5 px-4 tabular-nums">
                          <p className="font-semibold text-[#1F1718]">{order.orderNumber}</p>
                          <p className="text-[11px] text-[#6B5D5F]">
                            {new Date(order.createdAtMs).toLocaleDateString('en-IN')} ·{' '}
                            {order.items.length} item(s)
                          </p>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-medium text-[#1F1718]">{order.customerName}</p>
                          {(order.businessName || order.gstin) && (
                            <p className="text-[11px] font-semibold text-[#5A1424]">
                              {order.businessName}
                              {order.gstin ? ` · GSTIN: ${order.gstin}` : ''}
                            </p>
                          )}
                          <p className="text-[11px] text-[#6B5D5F]">
                            {order.deliveryAddress.city}, {order.deliveryAddress.pincode}
                          </p>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-semibold text-[#1F1718]">{order.paymentMethod}</p>
                          <p className="text-[11px] text-[#5A1424]">{order.paymentStatus}</p>
                          {order.zohoBilling?.status === 'synced' && (
                            <p className="text-[10px] font-semibold text-[#1F5132]">
                              Zoho: {order.zohoBilling.invoiceNumber || 'Synced'}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-semibold text-[#1F1718]">{order.orderStatus}</span>
                          {order.trackingNumber && (
                            <p className="text-[11px] text-[#6B5D5F]">
                              {order.courierName}: {order.trackingNumber}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-semibold tabular-nums">
                          {formatInr(order.totalInr)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openOrderEditor(order)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>Manage</span>
                            </button>
                            {storeSettings.zohoBillingEnabled && (
                              <button
                                type="button"
                                disabled={
                                  syncingZohoOrderId === order.id ||
                                  order.orderStatus === 'Cancelled'
                                }
                                onClick={() => handleSyncOrderToZoho(order)}
                                title={
                                  order.zohoBilling?.status === 'synced'
                                    ? `Synced to Zoho (${order.zohoBilling.invoiceNumber || order.zohoBilling.invoiceId}) — Click to re-sync`
                                    : 'Sync Invoice to Zoho Billing'
                                }
                                aria-label={`Sync ${order.orderNumber} to Zoho Billing`}
                                className={`p-1.5 rounded-md border ${
                                  order.zohoBilling?.status === 'synced'
                                    ? 'border-[#1F5132]/40 text-[#1F5132] bg-[#EAF4EE]'
                                    : 'border-[#E5DACB] hover:border-[#5A1424] text-[#5A1424]'
                                } disabled:opacity-40`}
                              >
                                {syncingZohoOrderId === order.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Receipt className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadInvoicePdf(order, storeSettings)}
                              title="Download GST Tax Invoice PDF"
                              aria-label={`Download invoice ${order.orderNumber}`}
                              className="p-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424]"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadPackingSlipPdf(order, storeSettings)}
                              title="Download Dispatch Packing Slip PDF"
                              aria-label={`Download packing slip ${order.orderNumber}`}
                              className="p-1.5 rounded-md border border-[#E5DACB] hover:border-[#C8A464] text-[#5A1424]"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Manage Order Modal */}
          {selectedOrder && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div
                onClick={() => setSelectedOrder(null)}
                className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
              />
              <div className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs">
                <div className="px-6 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#5A1424]" />
                    <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                      Manage {selectedOrder.orderNumber}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => downloadPackingSlipPdf(selectedOrder, storeSettings)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#C8A464] bg-white font-semibold text-[#5A1424]"
                    >
                      <Printer className="w-3.5 h-3.5" /> Packing Slip
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="font-semibold text-[#6B5D5F]"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={handleSaveOrderUpdate}
                  className="flex-1 overflow-y-auto p-6 space-y-5"
                >
                  {(selectedOrder.businessName || selectedOrder.gstin) && (
                    <div className="p-3.5 rounded-lg bg-[#F3EDE2]/75 border border-[#C8A464]/50 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A1424]">
                        Buyer GST Details
                      </p>
                      <p className="font-semibold text-[#1F1718]">
                        {selectedOrder.businessName || 'Wholesale Buyer'}
                        {selectedOrder.gstin ? ` · GSTIN: ${selectedOrder.gstin}` : ''}
                      </p>
                      <p className="text-[11px] text-[#554749]">
                        Place of Supply: {selectedOrder.gstState || selectedOrder.deliveryAddress.state}
                        {selectedOrder.gstBillingAddress
                          ? ` · GST Billing Address: ${selectedOrder.gstBillingAddress}`
                          : ''}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="font-semibold text-[#1F1718]">Order Status</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as OrderStage)}
                        className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                      >
                        {ORDER_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-[#1F1718]">Payment Status</label>
                      <select
                        value={editPayStatus}
                        onChange={(e) => setEditPayStatus(e.target.value as PaymentStatus)}
                        className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                      >
                        {PAYMENT_STATUS_LIST.map((ps) => (
                          <option key={ps} value={ps}>
                            {ps}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="font-semibold text-[#1F1718]">Courier Partner</label>
                      <input
                        type="text"
                        list="swg-courier-list"
                        value={editCourier}
                        onChange={(e) => setEditCourier(e.target.value)}
                        placeholder="BlueDart / Delhivery"
                        className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                      />
                      <datalist id="swg-courier-list">
                        {storeSettings.courierPartners.map((cp) => (
                          <option key={cp} value={cp} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Tracking Number</label>
                      <input
                        type="text"
                        value={editTracking}
                        onChange={(e) => setEditTracking(e.target.value)}
                        placeholder="AWB123456789"
                        className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Estimated Delivery</label>
                      <input
                        type="text"
                        value={editEta}
                        onChange={(e) => setEditEta(e.target.value)}
                        placeholder="2–3 Business Days"
                        className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-[#1F1718]">Customer Update Note</label>
                    <input
                      type="text"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder={`Dispatched from ${storeSettings.businessAddress}...`}
                      className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                    />
                  </div>

                  {selectedOrder.paymentMethod === 'RAZORPAY' &&
                    selectedOrder.paymentStatus === 'Paid' &&
                    selectedOrder.paymentGateway?.razorpayPaymentId && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ref = await handleInitiateGatewayRefund(
                            selectedOrder,
                            selectedOrder.totalInr,
                            'Order cancelled/refunded by admin'
                          );
                          if (ref) {
                            setEditPayStatus('Refunded');
                            setEditStatus('Cancelled');
                            setEditNote(`Razorpay refund initiated (${ref})`);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#C8A464] text-[#1F1718] font-semibold"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" />
                        <span>Issue Full Razorpay Refund ({formatInr(selectedOrder.totalInr)})</span>
                      </button>
                    )}

                  <div className="p-4 rounded-lg bg-[#F3EDE2]/60 border border-[#E5DACB] space-y-2">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-[#5A1424]">
                      <History className="w-3.5 h-3.5" />
                      <span>Order Activity Log</span>
                    </p>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {selectedOrder.activityLog.map((log, i) => (
                        <div key={i} className="flex justify-between gap-2 text-[11px] text-[#3B2E30]">
                          <span>
                            <strong>{log.action}</strong> ({log.actor}) — {log.detail}
                          </span>
                          <span className="text-[#6B5D5F] shrink-0 tabular-nums">
                            {new Date(log.timestampMs).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={savingOrder}
                      className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 bg-[#5A1424] text-[#FAF7F2] font-semibold uppercase tracking-wider rounded-md"
                    >
                      {savingOrder ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>Save &amp; Notify Customer</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
