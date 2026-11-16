import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  MapPin,
  Printer,
  RefreshCcw,
  Truck,
} from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { adminService } from '../../services/adminService';
import { downloadPackingSlipPdf } from '../../services/invoiceService';
import {
  ReportType,
  buildFinancialReport,
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
} from '../../services/reportExportService';
import { Order, Product, ReturnRequest, StoreSettings } from '../../types/store';

const REPORT_OPTIONS: Array<{ value: ReportType; label: string }> = [
  { value: 'daily_sales', label: 'Daily Sales Ledger' },
  { value: 'weekly_sales', label: 'Weekly Sales Summary' },
  { value: 'monthly_revenue', label: 'Monthly Revenue Breakdown' },
  { value: 'annual_revenue', label: 'Annual Revenue Summary' },
  { value: 'product_wise', label: 'Product-Wise Sales & Recorded Margin' },
  { value: 'category_wise', label: 'Category-Wise Sales Performance' },
  { value: 'customer_wise', label: 'Customer Spending Report' },
  { value: 'payment_wise', label: 'Payment Method Breakdown' },
  { value: 'gst_tax', label: 'GST Tax Register (CGST / SGST / IGST)' },
  { value: 'discount_usage', label: 'Coupon & Discount Usage Report' },
  { value: 'return_refund', label: 'Returns, Exchanges & Refund Ledger' },
  { value: 'cod_collection', label: 'Cash on Delivery (COD) Register' },
];

export const AdminReportsShippingPanel: React.FC<{
  mode: 'reports' | 'shipping';
  orders: Order[];
  products: Product[];
  returnsList: ReturnRequest[];
}> = ({ mode, orders, products, returnsList }) => {
  const { userProfile, storeSettings, logAdminActivity, showToast } = useStore();
  const isSuperAdmin = userProfile.adminRole === 'Super Admin';

  // --- Financial Reports States ---
  const [reportType, setReportType] = useState<ReportType>('daily_sales');
  const [dateRangePreset, setDateRangePreset] = useState<'30d' | '90d' | 'year' | 'all' | 'custom'>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // --- Shipping Config States ---
  const [shippingForm, setShippingForm] = useState<StoreSettings>(storeSettings);
  const [courierInput, setCourierInput] = useState(storeSettings.courierPartners.join(', '));
  const [blockedPinInput, setBlockedPinInput] = useState(storeSettings.blockedPincodes.join(', '));
  const [savingShipping, setSavingShipping] = useState(false);
  const [pinTestCode, setPinTestCode] = useState('');

  const { startMs, endMs } = useMemo(() => {
    const now = Date.now();
    if (dateRangePreset === '30d') return { startMs: now - 30 * 86400_000, endMs: now + 86400_000 };
    if (dateRangePreset === '90d') return { startMs: now - 90 * 86400_000, endMs: now + 86400_000 };
    if (dateRangePreset === 'year') {
      const jan1 = new Date(new Date().getFullYear(), 0, 1).getTime();
      return { startMs: jan1, endMs: now + 86400_000 };
    }
    if (dateRangePreset === 'custom') {
      return {
        startMs: customStart ? new Date(`${customStart}T00:00:00`).getTime() : 0,
        endMs: customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : now + 86400_000,
      };
    }
    return { startMs: 0, endMs: now + 86400_000 };
  }, [dateRangePreset, customStart, customEnd]);

  const activeReport = useMemo(
    () => buildFinancialReport(reportType, orders, products, returnsList, startMs, endMs),
    [reportType, orders, products, returnsList, startMs, endMs]
  );

  const handleSaveShippingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingShipping(true);
    try {
      const couriers = courierInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const blocked = blockedPinInput
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter((p) => /^\d{6}$/.test(p));

      await adminService.saveStoreSettings(
        {
          ...storeSettings,
          flatShippingFeeInr: shippingForm.flatShippingFeeInr,
          freeShippingThresholdInr: shippingForm.freeShippingThresholdInr,
          codEnabled: shippingForm.codEnabled,
          codFeeInr: shippingForm.codFeeInr,
          codMaxOrderInr: shippingForm.codMaxOrderInr,
          courierPartners: couriers,
          blockedPincodes: blocked,
        },
        userProfile.email
      );
      await logAdminActivity({
        action: 'Updated Shipping Rules',
        module: 'Shipping',
        relatedLabel: `Free >= ₹${shippingForm.freeShippingThresholdInr}, Blocked PINs: ${blocked.length}`,
      });
      showToast('Shipping, COD & PIN code rules updated.', 'success');
    } catch {
      showToast('Failed to update shipping rules.', 'error');
    } finally {
      setSavingShipping(false);
    }
  };

  if (mode === 'reports') {
    return (
      <div className="space-y-5">
        {/* Controls Bar */}
        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="min-h-[40px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg font-semibold text-[#5A1424]"
            >
              {REPORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={dateRangePreset}
              onChange={(e) => setDateRangePreset(e.target.value as typeof dateRangePreset)}
              className="min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-lg"
            >
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="year">This Financial Year</option>
              <option value="all">All Time</option>
              <option value="custom">Custom Range</option>
            </select>

            {dateRangePreset === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="min-h-[40px] px-2.5 bg-white border border-[#E5DACB] rounded-lg"
                />
                <span>to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="min-h-[40px] px-2.5 bg-white border border-[#E5DACB] rounded-lg"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportReportExcel(activeReport, reportType)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-md border border-[#1F5132]/40 bg-[#EAF4EE] text-[#1F5132] font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => exportReportCsv(activeReport, reportType)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-md border border-[#C8A464] bg-[#F3EDE2] text-[#1F1718] font-semibold"
            >
              <Download className="w-4 h-4 text-[#5A1424]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => exportReportPdf(activeReport, reportType)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
            >
              <FileText className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {activeReport.summaryMetrics.map((m) => (
            <div key={m.label} className="bg-white border border-[#E5DACB] rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F] font-semibold">
                {m.label}
              </p>
              <p className="mt-1 font-serif text-xl font-bold text-[#1F1718] tabular-nums">
                {m.value}
              </p>
            </div>
          ))}
        </div>

        {/* Report Table */}
        <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60">
            <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
              {activeReport.title}
            </h3>
            <p className="text-[11px] text-[#6B5D5F]">{activeReport.subtitle}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                  {activeReport.headers.map((h) => (
                    <th key={h} className="py-3 px-4 font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD0]">
                {activeReport.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeReport.headers.length}
                      className="py-10 text-center text-[#6B5D5F]"
                    >
                      No live transaction records match this report period.
                    </td>
                  </tr>
                ) : (
                  activeReport.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#FAF7F2]">
                      {row.map((cell, ci) => (
                        <td key={ci} className="py-3 px-4 tabular-nums whitespace-nowrap">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // --- Shipping Management Mode ---
  const dispatchQueue = orders.filter((o) =>
    ['Order Placed', 'Payment Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery'].includes(
      o.orderStatus
    )
  );
  const failedShipments = orders.filter(
    (o) => o.paymentStatus === 'Failed' || (o.courierName && !o.trackingNumber)
  );
  const activePickups = returnsList.filter((r) =>
    ['Approved', 'Pickup Scheduled'].includes(r.status)
  );

  const testedPinBlocked =
    /^\d{6}$/.test(pinTestCode) &&
    blockedPinInput
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .includes(pinTestCode);

  return (
    <div className="space-y-6">
      {/* Shipping Zones & Courier Rules */}
      <form
        onSubmit={handleSaveShippingSettings}
        className="bg-white border border-[#E5DACB] rounded-xl p-6 space-y-5 text-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5DACB]">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
              Shipping Charges, COD &amp; PIN Serviceability Rules
            </h3>
            {!isSuperAdmin && (
              <p className="text-[11px] text-[#8B5E1A]">
                Read-only for {userProfile.adminRole}. Super Admin permission required to edit rules.
              </p>
            )}
          </div>
          {isSuperAdmin && (
            <button
              type="submit"
              disabled={savingShipping}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
            >
              {savingShipping ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Save Shipping Rules</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="font-semibold">Flat Shipping Fee (₹)</label>
            <input
              type="number"
              min={0}
              disabled={!isSuperAdmin}
              value={shippingForm.flatShippingFeeInr}
              onChange={(e) =>
                setShippingForm({ ...shippingForm, flatShippingFeeInr: Number(e.target.value) })
              }
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
            />
          </div>
          <div>
            <label className="font-semibold">Free Shipping Above (₹)</label>
            <input
              type="number"
              min={0}
              disabled={!isSuperAdmin}
              value={shippingForm.freeShippingThresholdInr}
              onChange={(e) =>
                setShippingForm({
                  ...shippingForm,
                  freeShippingThresholdInr: Number(e.target.value),
                })
              }
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
            />
          </div>
          <div>
            <label className="font-semibold">COD Handling Fee (₹)</label>
            <input
              type="number"
              min={0}
              disabled={!isSuperAdmin}
              value={shippingForm.codFeeInr}
              onChange={(e) =>
                setShippingForm({ ...shippingForm, codFeeInr: Number(e.target.value) })
              }
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
            />
          </div>
          <div>
            <label className="font-semibold">Max COD Order (₹)</label>
            <input
              type="number"
              min={0}
              disabled={!isSuperAdmin}
              value={shippingForm.codMaxOrderInr}
              onChange={(e) =>
                setShippingForm({ ...shippingForm, codMaxOrderInr: Number(e.target.value) })
              }
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-semibold">Approved Courier Partners (comma-separated)</label>
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={courierInput}
              onChange={(e) => setCourierInput(e.target.value)}
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
            />
          </div>
          <div>
            <label className="font-semibold">Blocked Non-Serviceable PIN Codes</label>
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={blockedPinInput}
              onChange={(e) => setBlockedPinInput(e.target.value)}
              placeholder="e.g. 799999, 194101"
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <label className="inline-flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={shippingForm.codEnabled}
              onChange={(e) =>
                setShippingForm({ ...shippingForm, codEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-[#5A1424]"
            />
            <span>Enable Cash on Delivery (COD) on Checkout</span>
          </label>

          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#5A1424]" />
            <input
              type="text"
              maxLength={6}
              value={pinTestCode}
              onChange={(e) => setPinTestCode(e.target.value.replace(/\D/g, ''))}
              placeholder="Test 6-digit PIN"
              className="w-36 min-h-[34px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
            />
            {/^\d{6}$/.test(pinTestCode) && (
              <span
                className={`font-semibold ${testedPinBlocked ? 'text-[#8B1E2B]' : 'text-[#1F5132]'}`}
              >
                {testedPinBlocked ? 'Blocked PIN' : 'Serviceable'}
              </span>
            )}
          </div>
        </div>
      </form>

      {/* Active Dispatch Queue + Packing Slip Generator */}
      <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
          <h3 className="font-serif text-xl font-semibold text-[#1F1718] flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#5A1424]" />
            <span>Dispatch Queue &amp; Packing Slips ({dispatchQueue.length})</span>
          </h3>
          {failedShipments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B1E2B]">
              <AlertCircle className="w-3.5 h-3.5" />
              {failedShipments.length} order(s) need tracking/payment attention
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-3">Destination</th>
                <th className="py-3 px-3">Stage</th>
                <th className="py-3 px-3">Courier &amp; AWB</th>
                <th className="py-3 px-4 text-right">Packing Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9DFD0]">
              {dispatchQueue.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#6B5D5F]">
                    All active orders have been delivered.
                  </td>
                </tr>
              ) : (
                dispatchQueue.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3 px-4 tabular-nums">
                      <p className="font-semibold text-[#1F1718]">{o.orderNumber}</p>
                      <p className="text-[11px] text-[#6B5D5F]">{o.customerName}</p>
                    </td>
                    <td className="py-3 px-3">
                      {o.deliveryAddress.city}, {o.deliveryAddress.state} ({o.deliveryAddress.pincode})
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#5A1424]">{o.orderStatus}</td>
                    <td className="py-3 px-3 text-[11px]">
                      {o.courierName || 'Unassigned'}
                      {o.trackingNumber ? ` · ${o.trackingNumber}` : ''}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => downloadPackingSlipPdf(o, storeSettings)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#C8A464] bg-[#F3EDE2] text-[#1F1718] font-semibold"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#5A1424]" />
                        <span>Packing Slip PDF</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Return Pickup Tracker */}
      {activePickups.length > 0 && (
        <div className="bg-white border border-[#E5DACB] rounded-xl p-5 space-y-3 text-xs">
          <h4 className="font-serif text-lg font-semibold text-[#1F1718] flex items-center gap-2">
            <RefreshCcw className="w-4 h-4 text-[#5A1424]" />
            <span>Scheduled Return &amp; Exchange Pickups ({activePickups.length})</span>
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activePickups.map((ret) => (
              <div
                key={ret.id}
                className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-[#1F1718]">
                    {ret.returnNumber} · {ret.orderNumber}
                  </p>
                  <p className="text-[11px] text-[#6B5D5F]">
                    {ret.customerName} · {ret.items[0]?.productName}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded bg-[#FDF4E7] text-[#8B5E1A] font-semibold">
                  {ret.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
