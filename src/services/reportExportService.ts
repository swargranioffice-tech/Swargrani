import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { IMAGES } from '../data/seedCatalog';
import { Order, Product, ReturnRequest } from '../types/store';
import { isSafeMediaUrl } from '../utils/wholesale';

const MAX_BULK_FILE_BYTES = 5 * 1024 * 1024;
const MAX_BULK_ROWS = 1000;
const ALLOWED_SPREADSHEET_EXT = /\.(xlsx|xls|csv)$/i;

function readSafeCell(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (
      key !== '__proto__' &&
      key !== 'constructor' &&
      key !== 'prototype' &&
      Object.prototype.hasOwnProperty.call(row, key)
    ) {
      const val = row[key];
      if (val !== undefined && val !== null && val !== '') {
        return val;
      }
    }
  }
  return undefined;
}

function sanitizeSpreadsheetCell(value: string | number): string | number {
  if (typeof value === 'number') return value;
  const text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

export type ReportType =
  | 'daily_sales'
  | 'weekly_sales'
  | 'monthly_revenue'
  | 'annual_revenue'
  | 'product_wise'
  | 'category_wise'
  | 'customer_wise'
  | 'payment_wise'
  | 'gst_tax'
  | 'discount_usage'
  | 'return_refund'
  | 'cod_collection';

export interface ReportTableResult {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  summaryMetrics: Array<{ label: string; value: string }>;
}

const VALID_CATEGORIES = new Set([
  'stitched-suits',
  'unstitched-suits',
  'indo-western',
  'designer-suits',
  'party-wear',
  'festive-collection',
  'casual-wear',
]);

const CATEGORY_LABEL_MAP: Record<Product['category'], string> = {
  'stitched-suits': 'Stitched Suits',
  'unstitched-suits': 'Unstitched Suits',
  'indo-western': 'Indo-Western',
  'designer-suits': 'Designer Suits',
  'party-wear': 'Party Wear',
  'festive-collection': 'Festive Collection',
  'casual-wear': 'Casual Wear',
};

export function downloadSampleProductTemplateXlsx(): void {
  const sampleRows = [
    {
      SKU: 'SWG-ST-501',
      Name: 'Ruhani Chanderi Silk Palazzo Suit',
      Subtitle: 'Hand-embroidered zari kurta with flared palazzo & organza dupatta',
      Category: 'stitched-suits',
      Subcategory: 'Palazzo suits',
      ProductType: 'Stitched',
      MRP_INR: 11990,
      SellingPrice_INR: 8990,
      CostPrice_INR: '',
      StockQty: 20,
      Fabric: 'Chanderi Silk',
      Occasion: 'Festive',
      WorkType: 'Zari',
      Sizes: 'XS,S,M,L,XL',
      Colors: 'Deep Maroon:#5A1424,Champagne Gold:#C8A464',
      Description:
        'Tailored three-piece Chanderi silk suit featuring heritage zardozi neckline motifs and soft mulmul lining.',
      ImageURL: IMAGES.stitchedBlush,
      Featured: 'No',
      BestSeller: 'No',
      Published: 'Yes',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  XLSX.writeFile(wb, 'SWARGRANI-Bulk-Product-Template.xlsx');
}

export async function parseBulkProductFile(file: File): Promise<{
  validProducts: Product[];
  errors: string[];
}> {
  if (!ALLOWED_SPREADSHEET_EXT.test(file.name)) {
    return { validProducts: [], errors: ['Please upload a valid .xlsx, .xls, or .csv spreadsheet file.'] };
  }
  if (file.size > MAX_BULK_FILE_BYTES) {
    return { validProducts: [], errors: ['Uploaded spreadsheet exceeds the 5 MB safety limit.'] };
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellFormula: false, cellHTML: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { validProducts: [], errors: ['Uploaded file contains no worksheets.'] };
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawRows.length === 0) {
    return { validProducts: [], errors: ['No product rows found below the header row.'] };
  }
  if (rawRows.length > MAX_BULK_ROWS) {
    return {
      validProducts: [],
      errors: [`Too many rows (${rawRows.length}). Please import at most ${MAX_BULK_ROWS} products per file.`],
    };
  }

  const validProducts: Product[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, index) => {
    const rowNum = index + 2;
    const sku = String(readSafeCell(row, 'SKU', 'sku') ?? '').trim().toUpperCase().slice(0, 40);
    const name = String(readSafeCell(row, 'Name', 'name') ?? '').trim().slice(0, 140);
    const rawSubtitle = String(readSafeCell(row, 'Subtitle', 'subtitle') ?? '').trim();
    const subtitle = (rawSubtitle.length >= 3 ? rawSubtitle : `${name} Heritage Ensemble`).slice(0, 200);
    const categoryRaw = String(readSafeCell(row, 'Category', 'category') ?? 'stitched-suits').trim().toLowerCase();
    const rawSubcategory = String(readSafeCell(row, 'Subcategory', 'subcategory') ?? '').trim();
    const subcategory = (rawSubcategory.length >= 2 ? rawSubcategory : 'Designer suits').slice(0, 80);
    const productTypeRaw = String(readSafeCell(row, 'ProductType', 'productType') ?? 'Stitched').trim();
    const mrp = Number(readSafeCell(row, 'MRP_INR', 'MRP', 'price') ?? 0);
    const selling = Number(readSafeCell(row, 'SellingPrice_INR', 'SellingPrice', 'discountPrice') ?? mrp);
    const costRaw = readSafeCell(row, 'CostPrice_INR', 'CostPrice', 'costPrice') ?? '';
    const costPrice = costRaw !== '' && Number.isFinite(Number(costRaw)) && Number(costRaw) >= 0 ? Number(costRaw) : undefined;
    const stockQuantity = Math.max(0, Math.min(100000, Math.round(Number(readSafeCell(row, 'StockQty', 'stockQuantity') ?? 0) || 0)));
    const rawFabric = String(readSafeCell(row, 'Fabric', 'fabric') ?? '').trim();
    const fabric = (rawFabric.length >= 2 ? rawFabric : 'Chanderi Silk').slice(0, 140);
    const rawOccasion = String(readSafeCell(row, 'Occasion', 'occasion') ?? '').trim();
    const occasion = (rawOccasion.length >= 2 ? rawOccasion : 'Festive').slice(0, 80);
    const rawWorkType = String(readSafeCell(row, 'WorkType', 'workType') ?? '').trim();
    const workType = (rawWorkType.length >= 2 ? rawWorkType : 'Zari').slice(0, 80);
    const sizesRaw = String(readSafeCell(row, 'Sizes', 'sizes') ?? '').trim();
    const colorsRaw = String(readSafeCell(row, 'Colors', 'colors') ?? '').trim();
    const rawDescription = String(readSafeCell(row, 'Description', 'description') ?? '').trim();
    const description = (
      rawDescription.length >= 10
        ? rawDescription
        : `${name} crafted by SWARGRANI New Market, Kolkata atelier in ${fabric} with ${workType} detailing.`
    ).slice(0, 2500);
    const candidateImageUrl = String(readSafeCell(row, 'ImageURL', 'imageUrl') ?? '').trim();
    const imageUrl =
      candidateImageUrl && isSafeMediaUrl(candidateImageUrl) ? candidateImageUrl : IMAGES.stitchedBlush;

    if (!sku || sku.length < 3 || !/^[A-Z0-9-]+$/.test(sku)) {
      errors.push(`Row ${rowNum}: Invalid SKU "${sku || '(empty)'}". Use 3–40 letters, numbers, or hyphens.`);
      return;
    }
    if (name.length < 3) {
      errors.push(`Row ${rowNum} (${sku}): Product Name must be at least 3 characters.`);
      return;
    }
    if (!VALID_CATEGORIES.has(categoryRaw)) {
      errors.push(`Row ${rowNum} (${sku}): Invalid Category "${categoryRaw}".`);
      return;
    }
    if (!Number.isFinite(mrp) || mrp <= 0 || mrp > 1_000_000 || !Number.isFinite(selling) || selling <= 0 || selling > mrp) {
      errors.push(`Row ${rowNum} (${sku}): Selling price (${selling}) must be > 0 and <= MRP (${mrp}).`);
      return;
    }

    const productType: Product['productType'] =
      productTypeRaw === 'Unstitched' || productTypeRaw === 'Indo-Western' ? productTypeRaw : 'Stitched';

    const sizes = sizesRaw
      ? sizesRaw.split(/[|,]/).map((s) => s.trim().slice(0, 64)).filter(Boolean)
      : productType === 'Unstitched'
        ? ['Unstitched (Free Size)']
        : ['XS', 'S', 'M', 'L', 'XL'];

    const parsedColors = colorsRaw
      ? colorsRaw
          .split(/[|,]/)
          .map((token) => {
            const [cName, cHex] = token.split(':').map((s) => s.trim());
            const cleanColor = (cName || '').slice(0, 64);
            return {
              name: cleanColor.length >= 2 ? cleanColor : 'Signature Maroon',
              hex: cHex && /^#[0-9A-Fa-f]{6}$/.test(cHex) ? cHex : '#5A1424',
              image: imageUrl,
            };
          })
          .slice(0, 6)
      : [];
    const colors =
      parsedColors.length > 0 ? parsedColors : [{ name: 'Deep Maroon', hex: '#5A1424', image: imageUrl }];

    const category = categoryRaw as Product['category'];
    const discountPercent = Math.max(0, Math.min(95, Math.round(((mrp - selling) / mrp) * 100)));
    const slugBase = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-${sku.toLowerCase()}`
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 140);
    const slug = slugBase.length >= 3 ? slugBase : `lot-${sku.toLowerCase().slice(0, 120)}`;
    const id = `swg-${sku.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`.slice(0, 120);

    const featuredStr = String(row.Featured ?? '').trim().toLowerCase();
    const bestSellerStr = String(row.BestSeller ?? '').trim().toLowerCase();
    const publishedStr = String(row.Published ?? 'yes').trim().toLowerCase();

    validProducts.push({
      id,
      sku,
      slug,
      name,
      subtitle,
      category,
      subcategory,
      categoryLabel: CATEGORY_LABEL_MAP[category],
      productType,
      description,
      images: [imageUrl],
      minOrderQty: 4,
      packSize: 4,
      price: mrp,
      discountPrice: selling,
      discountPercent,
      costPrice,
      fabric,
      occasion,
      workType,
      colors,
      sizes: sizes.slice(0, 8),
      stockQuantity,
      specifications: {
        craftsmanship: `${workType} artisanal finishing`,
        care: 'Dry Clean Only',
        deliveryEstimate: 'Dispatches within 3–5 business days',
        customTailoringSupported: productType === 'Stitched',
        piecesCount: 3,
        bottomIncluded: true,
        dupattaIncluded: true,
      },
      rating: 4.8,
      reviewCount: 0,
      salesCount: 0,
      featuredStatus: featuredStr === 'yes' || featuredStr === 'true' || featuredStr === '1',
      bestSeller: bestSellerStr === 'yes' || bestSellerStr === 'true' || bestSellerStr === '1',
      isNewArrival: true,
      activeStatus: publishedStr !== 'no' && publishedStr !== 'false' && publishedStr !== '0',
    });
  });

  return { validProducts, errors };
}

function formatInrPlain(v: number): number {
  return Math.round(v * 100) / 100;
}

export function buildFinancialReport(
  reportType: ReportType,
  orders: Order[],
  products: Product[],
  returnsList: ReturnRequest[],
  startMs: number,
  endMs: number
): ReportTableResult {
  const periodOrders = orders.filter((o) => o.createdAtMs >= startMs && o.createdAtMs <= endMs);
  const activeOrders = periodOrders.filter((o) => o.orderStatus !== 'Cancelled');
  const productLookup = new Map(products.map((p) => [p.id, p]));

  const grossOrderValue = activeOrders.reduce((s, o) => s + o.totalInr, 0);
  const collectedCash = activeOrders
    .filter((o) => o.paymentStatus === 'Paid')
    .reduce((s, o) => s + o.totalInr, 0);
  const totalDiscounts = activeOrders.reduce((s, o) => s + o.discountInr, 0);
  const totalGst = activeOrders.reduce((s, o) => s + o.taxBreakup.totalTaxInr, 0);
  const totalRefunds = returnsList
    .filter((r) => r.refundStatus === 'Processed' && r.updatedAtMs >= startMs && r.updatedAtMs <= endMs)
    .reduce((s, r) => s + r.refundAmountInr, 0);

  const summaryMetrics = [
    { label: 'Active Order Value', value: `INR ${Math.round(grossOrderValue).toLocaleString('en-IN')}` },
    { label: 'Cash Collected (Paid)', value: `INR ${Math.round(collectedCash).toLocaleString('en-IN')}` },
    { label: 'Discounts Granted', value: `INR ${Math.round(totalDiscounts).toLocaleString('en-IN')}` },
    { label: 'GST Included', value: `INR ${Math.round(totalGst).toLocaleString('en-IN')}` },
    { label: 'Processed Refunds', value: `INR ${Math.round(totalRefunds).toLocaleString('en-IN')}` },
  ];

  const rangeLabel = `${new Date(startMs).toLocaleDateString('en-IN')} to ${new Date(endMs).toLocaleDateString('en-IN')}`;

  if (
    reportType === 'daily_sales' ||
    reportType === 'weekly_sales' ||
    reportType === 'monthly_revenue' ||
    reportType === 'annual_revenue'
  ) {
    const bucketMap = new Map<
      string,
      { orders: number; subtotal: number; discount: number; gst: number; total: number; collected: number }
    >();
    for (const o of activeOrders) {
      const d = new Date(o.createdAtMs);
      let key = d.toISOString().slice(0, 10);
      if (reportType === 'weekly_sales') {
        const day = d.getDay();
        const monday = new Date(d);
        monday.setDate(d.getDate() - ((day + 6) % 7));
        key = `Week of ${monday.toISOString().slice(0, 10)}`;
      } else if (reportType === 'monthly_revenue') {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      } else if (reportType === 'annual_revenue') {
        key = `${d.getFullYear()}`;
      }
      const prev = bucketMap.get(key) ?? { orders: 0, subtotal: 0, discount: 0, gst: 0, total: 0, collected: 0 };
      prev.orders += 1;
      prev.subtotal += o.subtotalInr;
      prev.discount += o.discountInr;
      prev.gst += o.taxBreakup.totalTaxInr;
      prev.total += o.totalInr;
      if (o.paymentStatus === 'Paid') prev.collected += o.totalInr;
      bucketMap.set(key, prev);
    }

    const titleMap: Record<string, string> = {
      daily_sales: 'Daily Sales Ledger',
      weekly_sales: 'Weekly Sales Summary',
      monthly_revenue: 'Monthly Revenue Breakdown',
      annual_revenue: 'Annual Revenue Summary',
    };

    const rows = Array.from(bucketMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([period, stats]) => [
        period,
        stats.orders,
        formatInrPlain(stats.subtotal),
        formatInrPlain(stats.discount),
        formatInrPlain(stats.gst),
        formatInrPlain(stats.total),
        formatInrPlain(stats.collected),
      ]);

    return {
      title: titleMap[reportType],
      subtitle: `Period: ${rangeLabel} · Excludes cancelled orders`,
      headers: ['Period', 'Orders', 'Subtotal (INR)', 'Discounts (INR)', 'GST (INR)', 'Order Value (INR)', 'Cash Collected (INR)'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'product_wise') {
    const pMap = new Map<
      string,
      { sku: string; name: string; units: number; gross: number; costPrice?: number }
    >();
    for (const o of activeOrders) {
      for (const item of o.items) {
        const prod = productLookup.get(item.productId);
        const prev = pMap.get(item.productId) ?? {
          sku: item.sku,
          name: item.productName,
          units: 0,
          gross: 0,
          costPrice: prod?.costPrice,
        };
        prev.units += item.quantity;
        prev.gross += item.lineTotalInr;
        pMap.set(item.productId, prev);
      }
    }
    const rows = Array.from(pMap.values())
      .sort((a, b) => b.gross - a.gross)
      .map((item) => {
        const hasCost = typeof item.costPrice === 'number' && item.costPrice > 0;
        const margin = hasCost ? formatInrPlain(item.gross - item.costPrice! * item.units) : 'Cost Not Recorded';
        return [
          item.sku,
          item.name,
          item.units,
          formatInrPlain(item.gross),
          hasCost ? formatInrPlain(item.costPrice!) : 'Not Recorded',
          margin,
        ];
      });

    return {
      title: 'Product-Wise Sales & Recorded Margin',
      subtitle: `Period: ${rangeLabel} · Profit shown only where Cost Price is recorded`,
      headers: ['SKU', 'Product Name', 'Units Sold', 'Gross Sales (INR)', 'Unit Cost (INR)', 'Gross Margin (INR)'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'category_wise') {
    const cMap = new Map<string, { units: number; sales: number }>();
    for (const o of activeOrders) {
      for (const item of o.items) {
        const cat = productLookup.get(item.productId)?.categoryLabel || item.productType;
        const prev = cMap.get(cat) ?? { units: 0, sales: 0 };
        prev.units += item.quantity;
        prev.sales += item.lineTotalInr;
        cMap.set(cat, prev);
      }
    }
    const rows = Array.from(cMap.entries())
      .sort(([, a], [, b]) => b.sales - a.sales)
      .map(([cat, st]) => [
        cat,
        st.units,
        formatInrPlain(st.sales),
        grossOrderValue > 0 ? `${Math.round((st.sales / grossOrderValue) * 100)}%` : '0%',
      ]);
    return {
      title: 'Category-Wise Sales Performance',
      subtitle: `Period: ${rangeLabel}`,
      headers: ['Category', 'Units Sold', 'Sales (INR)', 'Revenue Share'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'customer_wise') {
    const uMap = new Map<string, { name: string; email: string; orders: number; total: number }>();
    for (const o of activeOrders) {
      const prev = uMap.get(o.customerId) ?? {
        name: o.customerName,
        email: o.customerEmail,
        orders: 0,
        total: 0,
      };
      prev.orders += 1;
      prev.total += o.totalInr;
      uMap.set(o.customerId, prev);
    }
    const rows = Array.from(uMap.values())
      .sort((a, b) => b.total - a.total)
      .map((c) => [
        c.name,
        c.email || '—',
        c.orders,
        formatInrPlain(c.total),
        formatInrPlain(c.total / c.orders),
      ]);
    return {
      title: 'Customer Spending & Patron Report',
      subtitle: `Period: ${rangeLabel}`,
      headers: ['Customer Name', 'Email', 'Orders', 'Total Spend (INR)', 'Avg Order Value (INR)'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'payment_wise') {
    const pmMap = new Map<string, { orders: number; total: number; paid: number; pending: number }>();
    for (const o of activeOrders) {
      const key = `${o.paymentMethod}${o.paymentGateway?.gatewayMethod ? ` (${o.paymentGateway.gatewayMethod})` : ''}`;
      const prev = pmMap.get(key) ?? { orders: 0, total: 0, paid: 0, pending: 0 };
      prev.orders += 1;
      prev.total += o.totalInr;
      if (o.paymentStatus === 'Paid') prev.paid += o.totalInr;
      else prev.pending += o.totalInr;
      pmMap.set(key, prev);
    }
    const rows = Array.from(pmMap.entries()).map(([method, st]) => [
      method,
      st.orders,
      formatInrPlain(st.total),
      formatInrPlain(st.paid),
      formatInrPlain(st.pending),
    ]);
    return {
      title: 'Payment Method Breakdown',
      subtitle: `Period: ${rangeLabel}`,
      headers: ['Method', 'Orders', 'Total Value (INR)', 'Collected (INR)', 'Pending/Other (INR)'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'gst_tax') {
    const rows = activeOrders.map((o) => [
      o.invoiceNumber,
      o.orderNumber,
      new Date(o.createdAtMs).toISOString().slice(0, 10),
      o.deliveryAddress.state,
      o.taxBreakup.isIntraState ? 'Intra-State' : 'Inter-State',
      formatInrPlain(o.taxBreakup.taxableValueInr),
      formatInrPlain(o.taxBreakup.cgstInr),
      formatInrPlain(o.taxBreakup.sgstInr),
      formatInrPlain(o.taxBreakup.igstInr),
      formatInrPlain(o.taxBreakup.totalTaxInr),
    ]);
    return {
      title: 'GST Tax Register (CGST / SGST / IGST)',
      subtitle: `Period: ${rangeLabel}`,
      headers: ['Invoice #', 'Order #', 'Date', 'Place of Supply', 'Type', 'Taxable (INR)', 'CGST', 'SGST', 'IGST', 'Total Tax'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'discount_usage') {
    const dMap = new Map<string, { uses: number; discountTotal: number; orderTotal: number }>();
    for (const o of activeOrders) {
      if (!o.couponCode && o.discountInr <= 0) continue;
      const code = o.couponCode || 'MANUAL/OTHER';
      const prev = dMap.get(code) ?? { uses: 0, discountTotal: 0, orderTotal: 0 };
      prev.uses += 1;
      prev.discountTotal += o.discountInr;
      prev.orderTotal += o.totalInr;
      dMap.set(code, prev);
    }
    const rows = Array.from(dMap.entries()).map(([code, st]) => [
      code,
      st.uses,
      formatInrPlain(st.discountTotal),
      formatInrPlain(st.orderTotal),
    ]);
    return {
      title: 'Coupon & Discount Usage Report',
      subtitle: `Period: ${rangeLabel}`,
      headers: ['Coupon Code', 'Orders Used', 'Discount Given (INR)', 'Resulting Order Revenue (INR)'],
      rows,
      summaryMetrics,
    };
  }

  if (reportType === 'return_refund') {
    const filteredReturns = returnsList.filter((r) => r.createdAtMs >= startMs && r.createdAtMs <= endMs);
    const rows = filteredReturns.map((r) => [
      r.returnNumber,
      r.orderNumber,
      r.customerName,
      r.requestType,
      r.status,
      r.refundStatus,
      formatInrPlain(r.refundAmountInr),
      r.reason,
    ]);
    return {
      title: 'Returns, Exchanges & Refund Ledger',
      subtitle: `Period: ${rangeLabel}`,
      headers: ['Return #', 'Order #', 'Customer', 'Type', 'Status', 'Refund Status', 'Refund Amount (INR)', 'Reason'],
      rows,
      summaryMetrics,
    };
  }

  // cod_collection
  const codOrders = activeOrders.filter((o) => o.paymentMethod === 'COD');
  const rows = codOrders.map((o) => [
    o.orderNumber,
    new Date(o.createdAtMs).toISOString().slice(0, 10),
    o.customerName,
    `${o.deliveryAddress.city}, ${o.deliveryAddress.pincode}`,
    o.orderStatus,
    o.paymentStatus,
    formatInrPlain(o.codFeeInr),
    formatInrPlain(o.totalInr),
  ]);
  return {
    title: 'Cash on Delivery (COD) Collection Register',
    subtitle: `Period: ${rangeLabel}`,
    headers: ['Order #', 'Date', 'Customer', 'Destination', 'Order Stage', 'Payment Status', 'COD Fee', 'Collectible Total (INR)'],
    rows,
    summaryMetrics,
  };
}

export function exportReportCsv(report: ReportTableResult, filePrefix: string): void {
  const csv = [report.headers, ...report.rows]
    .map((r) => r.map((c) => `"${String(sanitizeSpreadsheetCell(c)).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SWARGRANI-${filePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportReportExcel(report: ReportTableResult, filePrefix: string): void {
  const sheetData = [
    [sanitizeSpreadsheetCell(report.title)],
    [sanitizeSpreadsheetCell(report.subtitle)],
    [],
    ...report.summaryMetrics.map((m) => [sanitizeSpreadsheetCell(m.label), sanitizeSpreadsheetCell(m.value)]),
    [],
    report.headers.map((h) => sanitizeSpreadsheetCell(h)),
    ...report.rows.map((r) => r.map((c) => sanitizeSpreadsheetCell(c))),
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, `SWARGRANI-${filePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportReportPdf(report: ReportTableResult, filePrefix: string): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 36;
  let y = 40;

  doc.setFillColor(90, 20, 36);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setTextColor(250, 247, 242);
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.text(`SWARGRANI — ${report.title}`, margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(report.subtitle, margin, 48);

  y = 86;
  doc.setTextColor(31, 23, 24);
  doc.setFontSize(8.5);
  const summaryLine = report.summaryMetrics.map((m) => `${m.label}: ${m.value}`).join('   |   ');
  doc.text(summaryLine.slice(0, 150), margin, y);
  y += 22;

  const colCount = Math.max(1, report.headers.length);
  const colWidth = (pageWidth - margin * 2) / colCount;

  const drawHeader = () => {
    doc.setFillColor(243, 237, 226);
    doc.rect(margin, y, pageWidth - margin * 2, 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(90, 20, 36);
    report.headers.forEach((h, i) => {
      doc.text(String(h).slice(0, 22), margin + i * colWidth + 4, y + 14);
    });
    y += 24;
  };

  drawHeader();
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(31, 23, 24);
  doc.setFontSize(8);

  for (const row of report.rows.slice(0, 300)) {
    if (y > 540) {
      doc.addPage();
      y = 40;
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(31, 23, 24);
    }
    row.forEach((cell, i) => {
      doc.text(String(cell).slice(0, 24), margin + i * colWidth + 4, y + 12);
    });
    y += 18;
    doc.setDrawColor(233, 223, 208);
    doc.line(margin, y, pageWidth - margin, y);
  }

  doc.save(`SWARGRANI-${filePrefix}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
