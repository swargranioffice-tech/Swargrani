import { jsPDF } from 'jspdf';
import { Order, StoreSettings } from '../types/store';

function formatPdfCurrency(amount: number): string {
  return `INR ${Math.round(amount).toLocaleString('en-IN')}.00`;
}

export function downloadInvoicePdf(order: Order, settings?: StoreSettings): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  let y = 46;

  const brandName = (settings?.brandName || 'SWARGRANI').trim();
  const tagline = (settings?.tagline || 'ELEGANCE IN EVERY THREAD').toUpperCase();
  const storeGstin = (settings?.gstin || import.meta.env.VITE_STORE_GSTIN || '').trim();
  const storeState = (settings?.originState || import.meta.env.VITE_STORE_STATE || 'West Bengal').trim();
  const rawAddress = (settings?.businessAddress || '').trim();
  const lowerAddr = rawAddress.toLowerCase();
  const storeAddress =
    !rawAddress ||
    lowerAddr === 'new market, kolkata - 700087' ||
    lowerAddr === '2nd floor, globe shopping mall, near khadya bhawan, kolkata - 700087'
      ? 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087'
      : rawAddress;
  const storeContact = `${settings?.supportEmail || 'order@swargrani.com'} · ${
    settings?.supportPhone || '+91 8479006624'
  } · www.swargrani.com`;

  doc.setFillColor(90, 20, 36);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setDrawColor(200, 164, 100);
  doc.setLineWidth(1.5);
  doc.circle(margin + 18, 44, 16, 'S');
  doc.setTextColor(250, 247, 242);
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.text(brandName.slice(0, 1), margin + 13, 49);

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text(brandName, margin + 44, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(235, 210, 212);
  doc.text(`${tagline} · LUXURY INDO-WESTERN ATELIER`, margin + 44, 58);

  doc.setTextColor(250, 247, 242);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('TAX INVOICE', pageWidth - margin, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Invoice No: ${order.invoiceNumber}`, pageWidth - margin, 58, { align: 'right' });

  y = 112;

  doc.setTextColor(31, 23, 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('SOLD & DISPATCHED BY', margin, y);
  doc.text('ORDER & PAYMENT SUMMARY', pageWidth / 2 + 20, y);

  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(85, 71, 73);
  doc.text(`${brandName} Couture Atelier`, margin, y);
  doc.text(`Order Number: ${order.orderNumber}`, pageWidth / 2 + 20, y);

  y += 13;
  doc.text(`${storeAddress} (${storeState})`, margin, y);
  doc.text(
    `Order Date: ${new Date(order.createdAtMs).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
    pageWidth / 2 + 20,
    y
  );

  y += 13;
  doc.text(
    storeGstin ? `GSTIN: ${storeGstin}` : 'GSTIN: Configurable in Store Settings',
    margin,
    y
  );
  doc.text(
    `Payment: ${order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : 'Razorpay Online'} (${order.paymentStatus})`,
    pageWidth / 2 + 20,
    y
  );

  y += 13;
  doc.text(storeContact, margin, y);
  if (order.paymentGateway?.razorpayPaymentId) {
    doc.text(`Payment Ref: ${order.paymentGateway.razorpayPaymentId}`, pageWidth / 2 + 20, y);
  }

  y += 24;
  doc.setDrawColor(229, 218, 203);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(31, 23, 24);
  doc.text('BILLING & SHIPPING ADDRESS', margin, y);
  if (order.businessName || order.gstin) {
    doc.text('BUYER GST DETAILS', pageWidth / 2 + 20, y);
  }

  const blockStartY = y + 14;
  y = blockStartY;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(order.deliveryAddress.fullName || order.customerName, margin, y);
  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(85, 71, 73);
  const addressLine1 = `${order.deliveryAddress.houseNo}, ${order.deliveryAddress.street}${
    order.deliveryAddress.landmark ? `, Near ${order.deliveryAddress.landmark}` : ''
  }`;
  const addressLine2 = `${order.deliveryAddress.city}, ${order.deliveryAddress.state} - ${order.deliveryAddress.pincode}`;
  doc.text(addressLine1.slice(0, 56), margin, y);
  y += 13;
  doc.text(addressLine2, margin, y);
  y += 13;
  doc.text(
    `Phone: ${order.deliveryAddress.mobile || order.customerPhone}${
      order.customerEmail ? `  |  ${order.customerEmail}` : ''
    }`,
    margin,
    y
  );

  let rightY = blockStartY;
  if (order.businessName || order.gstin) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(90, 20, 36);
    if (order.businessName) {
      doc.text(order.businessName.slice(0, 44), pageWidth / 2 + 20, rightY);
      rightY += 13;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(85, 71, 73);
    if (order.gstin) {
      doc.text(`Buyer GSTIN: ${order.gstin}`, pageWidth / 2 + 20, rightY);
      rightY += 13;
    }
    doc.text(
      `Place of Supply: ${order.gstState || order.deliveryAddress.state}`,
      pageWidth / 2 + 20,
      rightY
    );
    rightY += 13;
    if (order.gstBillingAddress) {
      doc.text(`GST Addr: ${order.gstBillingAddress.slice(0, 46)}`, pageWidth / 2 + 20, rightY);
      rightY += 13;
    }
  }

  y = Math.max(y, rightY) + 20;

  doc.setFillColor(243, 237, 226);
  doc.rect(margin, y, contentWidth, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 20, 36);
  doc.text('ITEM & VARIANT', margin + 8, y + 15);
  doc.text('HSN', margin + 245, y + 15);
  doc.text('QTY', margin + 305, y + 15, { align: 'right' });
  doc.text('UNIT', margin + 390, y + 15, { align: 'right' });
  doc.text('TOTAL', pageWidth - margin - 8, y + 15, { align: 'right' });

  y += 24;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(31, 23, 24);
  for (const item of order.items) {
    if (y > 680) {
      doc.addPage();
      y = 48;
    }
    const rowTop = y + 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(item.productName.slice(0, 42), margin + 8, rowTop);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 93, 95);
    doc.text(
      `SKU: ${item.sku} · ${item.selectedSize} · ${item.selectedColorName}`,
      margin + 8,
      rowTop + 12
    );

    doc.setTextColor(31, 23, 24);
    doc.setFontSize(8.5);
    doc.text(item.hsnCode || '6204', margin + 245, rowTop);
    doc.text(String(item.quantity), margin + 305, rowTop, { align: 'right' });
    doc.text(formatPdfCurrency(item.unitPriceInr), margin + 390, rowTop, { align: 'right' });
    doc.text(formatPdfCurrency(item.lineTotalInr), pageWidth - margin - 8, rowTop, {
      align: 'right',
    });

    y += 36;
    doc.setDrawColor(233, 223, 208);
    doc.line(margin, y, pageWidth - margin, y);
  }

  y += 18;

  const summaryX = pageWidth - margin - 230;
  const labelX = summaryX;
  const valueX = pageWidth - margin - 8;

  const drawSummaryRow = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 9);
    doc.setTextColor(bold ? 90 : 59, bold ? 20 : 46, bold ? 36 : 48);
    doc.text(label, labelX, y);
    doc.text(val, valueX, y, { align: 'right' });
    y += 16;
  };

  drawSummaryRow('Product Subtotal (Incl. Taxes)', formatPdfCurrency(order.subtotalInr));
  if (order.discountInr > 0) {
    drawSummaryRow(
      `Coupon Discount${order.couponCode ? ` (${order.couponCode})` : ''}`,
      `- ${formatPdfCurrency(order.discountInr)}`
    );
  }
  drawSummaryRow('Taxable Value', formatPdfCurrency(order.taxBreakup.taxableValueInr));
  if (order.taxBreakup.isIntraState) {
    drawSummaryRow(`CGST (${order.taxBreakup.taxRateLabel})`, formatPdfCurrency(order.taxBreakup.cgstInr));
    drawSummaryRow(`SGST (${order.taxBreakup.taxRateLabel})`, formatPdfCurrency(order.taxBreakup.sgstInr));
  } else {
    drawSummaryRow(`IGST (${order.taxBreakup.taxRateLabel})`, formatPdfCurrency(order.taxBreakup.igstInr));
  }
  drawSummaryRow(
    'Insured Shipping',
    order.shippingFeeInr === 0 ? 'Complimentary' : formatPdfCurrency(order.shippingFeeInr)
  );
  if (order.codFeeInr > 0) {
    drawSummaryRow('Cash on Delivery Handling Fee', formatPdfCurrency(order.codFeeInr));
  }

  doc.setDrawColor(200, 164, 100);
  doc.line(summaryX, y - 4, pageWidth - margin, y - 4);
  y += 8;
  drawSummaryRow('GRAND TOTAL PAYABLE', formatPdfCurrency(order.totalInr), true);

  y = Math.max(y + 28, 760);
  doc.setDrawColor(229, 218, 203);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 93, 95);
  doc.text(
    `Thank you for patronizing ${brandName}. This is a computer-generated invoice issued at order placement.`,
    margin,
    y
  );
  doc.text(
    `Returns & Exchanges eligible within 7 days of delivery with unworn tags intact · ${settings?.supportEmail || 'order@swargrani.com'} · ${settings?.supportPhone || '+91 8479006624'}`,
    margin,
    y + 12
  );

  doc.save(`${brandName}-Invoice-${order.orderNumber}.pdf`);
}

export function downloadPackingSlipPdf(order: Order, settings?: StoreSettings): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 40;

  const brandName = (settings?.brandName || 'SWARGRANI').trim();
  const rawAddress = (settings?.businessAddress || '').trim();
  const lowerAddr = rawAddress.toLowerCase();
  const storeAddress =
    !rawAddress ||
    lowerAddr === 'new market, kolkata - 700087' ||
    lowerAddr === '2nd floor, globe shopping mall, near khadya bhawan, kolkata - 700087'
      ? 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087'
      : rawAddress;

  doc.setDrawColor(90, 20, 36);
  doc.setLineWidth(1.5);
  doc.rect(margin, y, pageWidth - margin * 2, 740);

  doc.setFillColor(90, 20, 36);
  doc.rect(margin, y, pageWidth - margin * 2, 68, 'F');
  doc.setTextColor(250, 247, 242);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text(`${brandName} — DISPATCH & PACKING SLIP`, margin + 18, y + 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Origin: ${storeAddress} · ${settings?.supportPhone || '+91 8479006624'}`, margin + 18, y + 50);

  y += 92;

  doc.setTextColor(31, 23, 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`SHIP TO: ${order.deliveryAddress.fullName || order.customerName}`, margin + 18, y);
  doc.text(`ORDER: ${order.orderNumber}`, pageWidth - margin - 18, y, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `${order.deliveryAddress.houseNo}, ${order.deliveryAddress.street}${
      order.deliveryAddress.landmark ? ` (Near ${order.deliveryAddress.landmark})` : ''
    }`,
    margin + 18,
    y
  );
  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.text(
    `${order.deliveryAddress.city}, ${order.deliveryAddress.state} - PIN ${order.deliveryAddress.pincode}`,
    margin + 18,
    y
  );
  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.text(`Mobile: ${order.deliveryAddress.mobile || order.customerPhone}`, margin + 18, y);

  y += 28;
  doc.setFillColor(243, 237, 226);
  doc.rect(margin + 16, y, pageWidth - margin * 2 - 32, 42, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(90, 20, 36);
  doc.text(`Courier: ${order.courierName || 'To Be Assigned'}`, margin + 26, y + 17);
  doc.text(`AWB / Tracking: ${order.trackingNumber || 'Pending Generation'}`, margin + 26, y + 33);
  doc.text(
    order.paymentMethod === 'COD' && order.paymentStatus === 'Pending'
      ? `COD COLLECTIBLE: ${formatPdfCurrency(order.totalInr)}`
      : `PREPAID (${order.paymentStatus.toUpperCase()})`,
    pageWidth - margin - 26,
    y + 24,
    { align: 'right' }
  );

  y += 62;
  doc.setTextColor(31, 23, 24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PACKED GARMENTS CHECKLIST', margin + 18, y);
  y += 14;

  doc.setFillColor(243, 237, 226);
  doc.rect(margin + 18, y, pageWidth - margin * 2 - 36, 22, 'F');
  doc.setFontSize(8.5);
  doc.text('SKU', margin + 26, y + 14);
  doc.text('GARMENT & VARIANT', margin + 120, y + 14);
  doc.text('QTY', pageWidth - margin - 70, y + 14, { align: 'right' });
  doc.text('QC', pageWidth - margin - 28, y + 14, { align: 'right' });
  y += 26;

  doc.setFont('helvetica', 'normal');
  for (const item of order.items) {
    doc.text(item.sku, margin + 26, y + 12);
    doc.text(
      `${item.productName.slice(0, 36)} (${item.selectedSize} · ${item.selectedColorName})`,
      margin + 120,
      y + 12
    );
    doc.text(String(item.quantity), pageWidth - margin - 70, y + 12, { align: 'right' });
    doc.rect(pageWidth - margin - 38, y + 2, 10, 10);
    y += 24;
    doc.setDrawColor(233, 223, 208);
    doc.line(margin + 18, y, pageWidth - margin - 18, y);
  }

  y += 30;
  doc.setFontSize(8.5);
  doc.setTextColor(107, 93, 95);
  doc.text(
    `Packed By: Atelier Fulfilment Team (${storeAddress}) · Date: ${new Date().toLocaleDateString('en-IN')}`,
    margin + 18,
    y
  );

  doc.save(`${brandName}-PackingSlip-${order.orderNumber}.pdf`);
}
