import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  IndianRupee,
  Package,
  Plus,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import {
  AdminSection,
  CustomerDirectoryRecord,
  InventoryVariant,
  Order,
  Product,
  SupportTicket,
} from '../../types/store';
import {
  CategoryAndPaymentCharts,
  RevenueChartGrain,
  RevenueSeriesChart,
} from './AdminCharts';

type DatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'custom';

function computeDateWindow(
  preset: DatePreset,
  customStart: string,
  customEnd: string
): { startMs: number; endMs: number } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfToday = startOfToday + 86400_000 - 1;

  if (preset === 'today') return { startMs: startOfToday, endMs: endOfToday };
  if (preset === 'yesterday') {
    return { startMs: startOfToday - 86400_000, endMs: startOfToday - 1 };
  }
  if (preset === 'last7') {
    return { startMs: startOfToday - 6 * 86400_000, endMs: endOfToday };
  }
  if (preset === 'last30') {
    return { startMs: startOfToday - 29 * 86400_000, endMs: endOfToday };
  }
  if (preset === 'thisMonth') {
    return {
      startMs: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
      endMs: endOfToday,
    };
  }
  if (preset === 'lastMonth') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
    return { startMs: start, endMs: end };
  }
  if (preset === 'custom') {
    const s = customStart ? new Date(`${customStart}T00:00:00`).getTime() : 0;
    const e = customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : Date.now();
    return { startMs: s, endMs: e };
  }
  return { startMs: 0, endMs: Date.now() + 86400_000 };
}

export const AdminOverviewPanel: React.FC<{
  orders: Order[];
  products: Product[];
  variants: InventoryVariant[];
  customers: CustomerDirectoryRecord[];
  tickets: SupportTicket[];
  onNavigateSection: (section: AdminSection) => void;
  onQuickAddProduct: () => void;
}> = ({
  orders,
  products,
  variants,
  customers,
  tickets,
  onNavigateSection,
  onQuickAddProduct,
}) => {
  const [datePreset, setDatePreset] = useState<DatePreset>('last30');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [chartGrain, setChartGrain] = useState<RevenueChartGrain>('daily');

  const windowRange = useMemo(
    () => computeDateWindow(datePreset, customStart, customEnd),
    [datePreset, customStart, customEnd]
  );

  const filteredOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.createdAtMs >= windowRange.startMs && o.createdAtMs <= windowRange.endMs
      ),
    [orders, windowRange]
  );

  const metrics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const activeInWindow = filteredOrders.filter((o) => o.orderStatus !== 'Cancelled');
    const totalRevenue = activeInWindow.reduce((sum, o) => sum + o.totalInr, 0);

    const activeAll = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const todaysSales = activeAll
      .filter((o) => o.createdAtMs >= todayStart)
      .reduce((sum, o) => sum + o.totalInr, 0);
    const monthlySales = activeAll
      .filter((o) => o.createdAtMs >= monthStart)
      .reduce((sum, o) => sum + o.totalInr, 0);

    const pendingOrders = filteredOrders.filter(
      (o) => o.orderStatus === 'Order Placed' || o.orderStatus === 'Payment Confirmed'
    ).length;
    const processingOrders = filteredOrders.filter(
      (o) =>
        o.orderStatus === 'Processing' ||
        o.orderStatus === 'Packed' ||
        o.orderStatus === 'Shipped' ||
        o.orderStatus === 'Out for Delivery'
    ).length;
    const deliveredOrders = filteredOrders.filter((o) => o.orderStatus === 'Delivered').length;
    const cancelledOrders = filteredOrders.filter((o) => o.orderStatus === 'Cancelled').length;

    const lowStockProducts = products.filter(
      (p) => p.stockQuantity > 0 && p.stockQuantity <= 5
    ).length;
    const outOfStockProducts = products.filter((p) => p.stockQuantity === 0).length;

    return {
      totalRevenue,
      todaysSales,
      monthlySales,
      totalOrders: filteredOrders.length,
      pendingOrders,
      processingOrders,
      deliveredOrders,
      cancelledOrders,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockProducts,
    };
  }, [filteredOrders, orders, products, customers]);

  const lowStockAlerts = useMemo(() => {
    const varAlerts = variants
      .filter((v) => v.stockQuantity <= (v.lowStockThreshold ?? 5))
      .sort((a, b) => a.stockQuantity - b.stockQuantity)
      .slice(0, 6);
    if (varAlerts.length > 0) return varAlerts;
    return [];
  }, [variants]);

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
    [tickets]
  );

  return (
    <div className="space-y-6">
      {/* Date Filter & Quick Actions Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#5A1424] mr-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Range:</span>
          </span>
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'last7', label: 'Last 7 Days' },
              { id: 'last30', label: 'Last 30 Days' },
              { id: 'thisMonth', label: 'This Month' },
              { id: 'lastMonth', label: 'Last Month' },
              { id: 'all', label: 'All Time' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDatePreset(p.id)}
              className={`px-3 py-1.5 rounded-md border text-[11px] font-semibold transition-colors ${
                datePreset === p.id
                  ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                  : 'bg-[#FAF7F2] text-[#3B2E30] border-[#E5DACB] hover:border-[#5A1424]'
              }`}
            >
              {p.label}
            </button>
          ))}
          {datePreset === 'custom' && (
            <div className="flex items-center gap-2 ml-1">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1 border border-[#E5DACB] rounded text-[11px]"
              />
              <span className="text-[#6B5D5F]">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1 border border-[#E5DACB] rounded text-[11px]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onQuickAddProduct}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold hover:bg-[#440D19]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('orders')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#E5DACB] hover:border-[#5A1424] font-semibold"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#5A1424]" />
            <span>Manage Orders</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('support')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#E5DACB] hover:border-[#5A1424] font-semibold"
          >
            <span>Tickets ({openTicketsCount})</span>
          </button>
        </div>
      </div>

      {/* 12 Real-Time KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Revenue (Range)', value: formatInr(metrics.totalRevenue), accent: 'text-[#5A1424]', icon: <IndianRupee className="w-4 h-4 text-[#C8A464]" /> },
          { label: "Today's Sales", value: formatInr(metrics.todaysSales), accent: 'text-[#1F1718]', icon: <IndianRupee className="w-4 h-4 text-[#C8A464]" /> },
          { label: 'Monthly Sales', value: formatInr(metrics.monthlySales), accent: 'text-[#1F1718]', icon: <IndianRupee className="w-4 h-4 text-[#C8A464]" /> },
          { label: 'Total Orders', value: String(metrics.totalOrders), accent: 'text-[#1F1718]', icon: <ShoppingBag className="w-4 h-4 text-[#5A1424]" /> },
          { label: 'Pending Orders', value: String(metrics.pendingOrders), accent: 'text-[#92400E]' },
          { label: 'Processing / Shipped', value: String(metrics.processingOrders), accent: 'text-[#1F1718]' },
          { label: 'Delivered Orders', value: String(metrics.deliveredOrders), accent: 'text-[#1F5132]' },
          { label: 'Cancelled Orders', value: String(metrics.cancelledOrders), accent: 'text-[#8B1E2B]' },
          { label: 'Total Customers', value: String(metrics.totalCustomers), accent: 'text-[#1F1718]', icon: <Users className="w-4 h-4 text-[#5A1424]" /> },
          { label: 'Total Products', value: String(metrics.totalProducts), accent: 'text-[#1F1718]', icon: <Package className="w-4 h-4 text-[#5A1424]" /> },
          { label: 'Low Stock Products', value: String(metrics.lowStockProducts), accent: metrics.lowStockProducts > 0 ? 'text-[#92400E]' : 'text-[#1F1718]' },
          { label: 'Out of Stock', value: String(metrics.outOfStockProducts), accent: metrics.outOfStockProducts > 0 ? 'text-[#8B1E2B]' : 'text-[#1F1718]' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-4 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#6B5D5F]">{kpi.label}</span>
              {kpi.icon}
            </div>
            <p className={`font-serif text-2xl font-semibold tabular-nums ${kpi.accent}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Main Revenue Chart */}
      <RevenueSeriesChart
        orders={filteredOrders}
        grain={chartGrain}
        onGrainChange={setChartGrain}
      />

      {/* Secondary Analytics Grid */}
      <CategoryAndPaymentCharts orders={filteredOrders} products={products} />

      {/* Bottom Tables: Recent Orders + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[#1F1718]">Recent Orders</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A1424] hover:underline"
            >
              <span>All Orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="text-xs text-[#6B5D5F] py-6 text-center">No orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E9DFD0] text-[11px] uppercase tracking-wider text-[#6B5D5F]">
                    <th className="py-2 pr-3">Order</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DFD0]">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-semibold tabular-nums">{o.orderNumber}</td>
                      <td className="py-2.5 px-3 text-[#3B2E30]">{o.customerName}</td>
                      <td className="py-2.5 px-3 font-medium text-[#5A1424]">{o.orderStatus}</td>
                      <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">
                        {formatInr(o.totalInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#92400E]" />
              <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                Low &amp; Out of Stock Variants
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('inventory')}
              className="text-xs font-semibold text-[#5A1424] hover:underline"
            >
              Adjust Stock
            </button>
          </div>

          {lowStockAlerts.length === 0 ? (
            <p className="text-xs text-[#6B5D5F] py-6 text-center">
              All tracked inventory variants are above their threshold.
            </p>
          ) : (
            <div className="divide-y divide-[#E9DFD0] text-xs">
              {lowStockAlerts.map((v) => {
                const prod = products.find((p) => p.id === v.productId);
                return (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1F1718] truncate">
                        {prod?.name || v.sku}
                      </p>
                      <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                        {v.sku} · {v.size} · {v.colorName}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold tabular-nums shrink-0 ${
                        v.stockQuantity === 0
                          ? 'bg-[#F6EAEC] text-[#8B1E2B]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {v.stockQuantity === 0 ? 'Out of Stock' : `${v.stockQuantity} left`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
