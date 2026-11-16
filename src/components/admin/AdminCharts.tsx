import React, { useMemo, useState } from 'react';
import { formatInr } from '../../data/seedCatalog';
import { Order, Product } from '../../types/store';

export type RevenueChartGrain = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface RevenuePoint {
  label: string;
  revenue: number;
  orderCount: number;
}

export const RevenueSeriesChart: React.FC<{
  orders: Order[];
  grain: RevenueChartGrain;
  onGrainChange: (g: RevenueChartGrain) => void;
}> = ({ orders, grain, onGrainChange }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo<RevenuePoint[]>(() => {
    const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const bucket = new Map<string, { revenue: number; count: number; sortKey: string }>();

    for (const o of activeOrders) {
      const d = new Date(o.createdAtMs);
      let key = '';
      let label = '';
      if (grain === 'daily') {
        key = d.toISOString().slice(0, 10);
        label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      } else if (grain === 'weekly') {
        const day = d.getDay();
        const monday = new Date(d);
        monday.setDate(d.getDate() - ((day + 6) % 7));
        key = monday.toISOString().slice(0, 10);
        label = `Wk ${monday.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
      } else if (grain === 'monthly') {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      } else {
        key = `${d.getFullYear()}`;
        label = key;
      }
      const prev = bucket.get(key) ?? { revenue: 0, count: 0, sortKey: key };
      prev.revenue += o.totalInr;
      prev.count += 1;
      bucket.set(key, prev);
    }

    return Array.from(bucket.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-14)
      .map((item) => ({
        label:
          grain === 'daily'
            ? new Date(item.sortKey).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
            : grain === 'weekly'
              ? `Wk ${new Date(item.sortKey).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
              : grain === 'monthly'
                ? new Date(`${item.sortKey}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
                : item.sortKey,
        revenue: Math.round(item.revenue),
        orderCount: item.count,
      }));
  }, [orders, grain]);

  const maxVal = Math.max(1, ...series.map((s) => s.revenue));
  const width = 620;
  const height = 210;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  return (
    <div className="bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
            Sales &amp; Revenue Trend
          </h3>
          <p className="text-[11px] text-[#6B5D5F]">
            Calculated directly from active Firestore orders (excludes cancelled orders)
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#E5DACB] bg-[#FAF7F2] p-0.5 text-[11px] font-semibold">
          {(
            [
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
            ] as const
          ).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onGrainChange(g.id)}
              className={`px-3 py-1 rounded-md transition-colors ${
                grain === g.id ? 'bg-[#5A1424] text-[#FAF7F2]' : 'text-[#554749] hover:text-[#1F1718]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="h-[210px] flex items-center justify-center text-xs text-[#6B5D5F] border border-dashed border-[#E5DACB] rounded-lg">
          No active orders in the selected date window yet.
        </div>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-[220px] overflow-visible"
            role="img"
            aria-label="Sales revenue chart"
          >
            {/* Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + chartH * (1 - t);
              return (
                <line
                  key={t}
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E9DFD0"
                  strokeDasharray="3 3"
                />
              );
            })}

            {series.map((pt, idx) => {
              const stepW = chartW / series.length;
              const barW = Math.min(34, Math.max(12, stepW * 0.58));
              const x = padLeft + idx * stepW + (stepW - barW) / 2;
              const barH = Math.max(4, (pt.revenue / maxVal) * chartH);
              const y = padTop + chartH - barH;
              const isHover = hoveredIdx === idx;

              return (
                <g
                  key={pt.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={4}
                    fill={isHover ? '#C8A464' : '#5A1424'}
                  />
                  <text
                    x={x + barW / 2}
                    y={height - 12}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#6B5D5F"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredIdx !== null && series[hoveredIdx] && (
            <div className="mt-2 flex items-center justify-between text-xs px-3 py-2 rounded-md bg-[#F3EDE2] border border-[#C8A464]/50 tabular-nums">
              <span className="font-semibold text-[#1F1718]">{series[hoveredIdx].label}</span>
              <span className="text-[#5A1424] font-semibold">
                {formatInr(series[hoveredIdx].revenue)} · {series[hoveredIdx].orderCount} order(s)
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const CategoryAndPaymentCharts: React.FC<{
  orders: Order[];
  products: Product[];
}> = ({ orders, products }) => {
  const activeOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'Cancelled'),
    [orders]
  );

  const productLookup = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { revenue: number; units: number }>();
    for (const o of activeOrders) {
      for (const item of o.items) {
        const cat = productLookup.get(item.productId)?.categoryLabel || item.productType;
        const prev = map.get(cat) ?? { revenue: 0, units: 0 };
        prev.revenue += item.lineTotalInr;
        prev.units += item.quantity;
        map.set(cat, prev);
      }
    }
    const list = Array.from(map.entries())
      .map(([category, st]) => ({ category, ...st }))
      .sort((a, b) => b.revenue - a.revenue);
    const total = list.reduce((s, x) => s + x.revenue, 0);
    return { list, total };
  }, [activeOrders, productLookup]);

  const bestSellers = useMemo(() => {
    const map = new Map<string, { name: string; sku: string; units: number; revenue: number }>();
    for (const o of activeOrders) {
      for (const item of o.items) {
        const prev = map.get(item.productId) ?? {
          name: item.productName,
          sku: item.sku,
          units: 0,
          revenue: 0,
        };
        prev.units += item.quantity;
        prev.revenue += item.lineTotalInr;
        map.set(item.productId, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 5);
  }, [activeOrders]);

  const paymentSplit = useMemo(() => {
    let razorpayCount = 0;
    let razorpayTotal = 0;
    let codCount = 0;
    let codTotal = 0;
    for (const o of activeOrders) {
      if (o.paymentMethod === 'RAZORPAY') {
        razorpayCount += 1;
        razorpayTotal += o.totalInr;
      } else {
        codCount += 1;
        codTotal += o.totalInr;
      }
    }
    const total = razorpayTotal + codTotal;
    return { razorpayCount, razorpayTotal, codCount, codTotal, total };
  }, [activeOrders]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Category-Wise Sales */}
      <div className="bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-5 space-y-4">
        <h3 className="font-serif text-lg font-semibold text-[#1F1718]">Category-Wise Sales</h3>
        {categoryBreakdown.list.length === 0 ? (
          <p className="text-xs text-[#6B5D5F]">No active category sales in range.</p>
        ) : (
          <div className="space-y-3 text-xs">
            {categoryBreakdown.list.slice(0, 5).map((row) => {
              const pct =
                categoryBreakdown.total > 0
                  ? Math.round((row.revenue / categoryBreakdown.total) * 100)
                  : 0;
              return (
                <div key={row.category} className="space-y-1">
                  <div className="flex justify-between gap-2 tabular-nums">
                    <span className="font-medium text-[#1F1718]">{row.category}</span>
                    <span className="font-semibold text-[#5A1424]">
                      {formatInr(row.revenue)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3EDE2] overflow-hidden">
                    <div
                      className="h-full bg-[#5A1424] rounded-full"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Best-Selling Products */}
      <div className="bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-5 space-y-4">
        <h3 className="font-serif text-lg font-semibold text-[#1F1718]">Best-Selling Products</h3>
        {bestSellers.length === 0 ? (
          <p className="text-xs text-[#6B5D5F]">No product sales recorded in this range.</p>
        ) : (
          <div className="divide-y divide-[#E9DFD0] text-xs">
            {bestSellers.map((p, idx) => (
              <div key={p.sku + idx} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1F1718] truncate">{p.name}</p>
                  <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                    {p.sku} · {p.units} unit(s)
                  </p>
                </div>
                <span className="font-semibold text-[#5A1424] shrink-0 tabular-nums">
                  {formatInr(p.revenue)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment Method Breakdown */}
      <div className="bg-[#FFFFFF] border border-[#E5DACB] rounded-xl p-5 space-y-4">
        <h3 className="font-serif text-lg font-semibold text-[#1F1718]">Payment Method Split</h3>
        {paymentSplit.total === 0 ? (
          <p className="text-xs text-[#6B5D5F]">No payments recorded in this range.</p>
        ) : (
          <div className="space-y-4 text-xs">
            {(() => {
              const rzpPct = Math.round((paymentSplit.razorpayTotal / paymentSplit.total) * 100);
              const codPct = 100 - rzpPct;
              return (
                <>
                  <div className="h-3.5 rounded-full overflow-hidden flex bg-[#F3EDE2]">
                    <div className="bg-[#5A1424]" style={{ width: `${rzpPct}%` }} />
                    <div className="bg-[#C8A464]" style={{ width: `${codPct}%` }} />
                  </div>
                  <div className="space-y-2.5 tabular-nums">
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#FAF7F2] border border-[#E9DFD0]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#5A1424]" />
                        <span className="font-semibold">Razorpay Online ({paymentSplit.razorpayCount})</span>
                      </div>
                      <span className="font-semibold text-[#5A1424]">
                        {formatInr(paymentSplit.razorpayTotal)} ({rzpPct}%)
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#FAF7F2] border border-[#E9DFD0]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#C8A464]" />
                        <span className="font-semibold">Cash on Delivery ({paymentSplit.codCount})</span>
                      </div>
                      <span className="font-semibold text-[#1F1718]">
                        {formatInr(paymentSplit.codTotal)} ({codPct}%)
                      </span>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
