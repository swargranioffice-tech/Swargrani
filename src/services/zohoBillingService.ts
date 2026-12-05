import { auth } from '../lib/firebase';
import {
  Order,
  OrderZohoBillingSync,
  StoreSettings,
  ZohoBillingRegion,
} from '../types/store';
import { firestoreService } from './firestoreService';

export interface ZohoBillingStatusResponse {
  ok: boolean;
  oauthConfigured: boolean;
  connected: boolean;
  connectionSource: 'oauth_popup' | 'env_refresh_token' | 'none';
  connectedAtMs: number | null;
  envRegion: ZohoBillingRegion;
  envOrganizationId: string;
  callbackUrl: string;
  message?: string;
}

export interface ZohoOrganizationSummary {
  organizationId: string;
  name: string;
  currencyCode: string;
  isDefault: boolean;
}

export interface ZohoInvoiceSummary {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  referenceNumber: string;
  status: string;
  total: number;
  currencyCode: string;
  invoiceDate: string;
  invoiceUrl: string;
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export const zohoBillingService = {
  async getStatus(): Promise<ZohoBillingStatusResponse> {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/zoho-billing/status', { headers });
    const data = (await res.json()) as Partial<ZohoBillingStatusResponse>;
    if (!res.ok) {
      return {
        ok: false,
        oauthConfigured: false,
        connected: false,
        connectionSource: 'none',
        connectedAtMs: null,
        envRegion: 'in',
        envOrganizationId: '',
        callbackUrl: `${window.location.origin}/api/zoho-billing/callback`,
        message: data.message || 'Unable to load Zoho Billing status.',
      };
    }
    return {
      ok: true,
      oauthConfigured: Boolean(data.oauthConfigured),
      connected: Boolean(data.connected),
      connectionSource: data.connectionSource || 'none',
      connectedAtMs: data.connectedAtMs ?? null,
      envRegion: data.envRegion || 'in',
      envOrganizationId: data.envOrganizationId || '',
      callbackUrl: data.callbackUrl || `${window.location.origin}/api/zoho-billing/callback`,
    };
  },

  async getAuthUrl(
    dc: ZohoBillingRegion
  ): Promise<{ ok: boolean; url?: string; redirectUri?: string; message?: string }> {
    const headers = await getBearerHeaders();
    const res = await fetch(`/api/zoho-billing/auth-url?dc=${encodeURIComponent(dc)}`, {
      headers,
    });
    return (await res.json()) as {
      ok: boolean;
      url?: string;
      redirectUri?: string;
      message?: string;
    };
  },

  async disconnect(): Promise<{ ok: boolean; message?: string }> {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/zoho-billing/disconnect', {
      method: 'POST',
      headers,
    });
    return (await res.json()) as { ok: boolean; message?: string };
  },

  async testConnection(
    region: ZohoBillingRegion,
    organizationId?: string
  ): Promise<{
    ok: boolean;
    message: string;
    organizations?: ZohoOrganizationSummary[];
    activeOrganizationId?: string;
  }> {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/zoho-billing/test', {
      method: 'POST',
      headers,
      body: JSON.stringify({ region, organizationId: organizationId?.trim() || undefined }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      message?: string;
      organizations?: ZohoOrganizationSummary[];
      activeOrganizationId?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      message: data.message || (res.ok ? 'Connected to Zoho Billing.' : 'Connection test failed.'),
      organizations: data.organizations,
      activeOrganizationId: data.activeOrganizationId,
    };
  },

  async fetchRecentInvoices(
    region: ZohoBillingRegion,
    organizationId: string
  ): Promise<{ ok: boolean; invoices: ZohoInvoiceSummary[]; message?: string }> {
    const headers = await getBearerHeaders();
    const params = new URLSearchParams({
      dc: region,
      organizationId: organizationId.trim(),
    });
    const res = await fetch(`/api/zoho-billing/invoices?${params.toString()}`, { headers });
    const data = (await res.json()) as {
      ok?: boolean;
      invoices?: ZohoInvoiceSummary[];
      message?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      invoices: Array.isArray(data.invoices) ? data.invoices : [],
      message: data.message,
    };
  },

  async syncOrderToZoho(
    order: Order,
    settings: StoreSettings
  ): Promise<{ ok: boolean; syncData?: OrderZohoBillingSync; message: string }> {
    const headers = await getBearerHeaders();
    try {
      const res = await fetch('/api/zoho-billing/sync-order', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orderId: order.id,
          orderNumber: order.orderNumber,
          invoiceNumber: order.invoiceNumber,
          customerId: order.customerId,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          customerPhone: order.customerPhone,
          businessName: order.businessName,
          gstin: order.gstin,
          gstState: order.gstState,
          gstBillingAddress: order.gstBillingAddress,
          deliveryAddress: order.deliveryAddress,
          items: order.items,
          subtotalInr: order.subtotalInr,
          discountInr: order.discountInr,
          shippingFeeInr: order.shippingFeeInr,
          codFeeInr: order.codFeeInr,
          totalInr: order.totalInr,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          region: settings.zohoBillingRegion || 'in',
          organizationId: settings.zohoOrganizationId || undefined,
          defaultGstTreatment: settings.zohoDefaultGstTreatment || 'business_gst',
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        zohoCustomerId?: string;
        zohoInvoiceId?: string;
        zohoInvoiceNumber?: string;
        zohoInvoiceUrl?: string;
        syncedAtMs?: number;
        message?: string;
      };

      if (!res.ok || !data.ok || !data.zohoInvoiceId) {
        const failedSync: OrderZohoBillingSync = {
          status: 'failed',
          syncedAtMs: Date.now(),
          lastError: (data.message || 'Zoho Billing sync failed.').slice(0, 240),
        };
        await firestoreService.updateOrderZohoSync(order.id, failedSync);
        return {
          ok: false,
          syncData: failedSync,
          message: failedSync.lastError || 'Zoho Billing sync failed.',
        };
      }

      const successSync: OrderZohoBillingSync = {
        status: 'synced',
        invoiceId: data.zohoInvoiceId,
        invoiceNumber: data.zohoInvoiceNumber || order.invoiceNumber,
        customerId: data.zohoCustomerId || '',
        invoiceUrl: data.zohoInvoiceUrl || '',
        syncedAtMs: data.syncedAtMs || Date.now(),
      };
      await firestoreService.updateOrderZohoSync(order.id, successSync);
      return {
        ok: true,
        syncData: successSync,
        message: data.message || `Synced ${order.orderNumber} to Zoho Billing.`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Zoho Billing sync service.';
      return { ok: false, message: msg };
    }
  },

  exportOrdersForZohoCsv(orders: Order[]): void {
    const headers = [
      'Invoice Date',
      'Invoice Number',
      'Reference Number',
      'Customer Name',
      'Company Name',
      'GST Treatment',
      'GST Identification Number (GSTIN)',
      'Place of Supply',
      'Customer Email',
      'Customer Phone',
      'Billing Address',
      'Billing City',
      'Billing State',
      'Billing Code',
      'Item Name',
      'SKU',
      'HSN/SAC',
      'Quantity',
      'Item Price',
      'Discount Amount',
      'Shipping Charge',
      'Invoice Total',
      'Currency Code',
      'Payment Mode',
      'Payment Status',
    ];

    const rows: Array<Array<string | number>> = [];
    for (const o of orders) {
      const invoiceDate = new Date(o.createdAtMs).toISOString().slice(0, 10);
      const gstTreatment = o.gstin ? 'business_gst' : 'business_none';
      const supplyState = o.gstState || o.deliveryAddress.state;
      const billingAddr =
        o.gstBillingAddress || `${o.deliveryAddress.houseNo}, ${o.deliveryAddress.street}`;
      const shippingCharge = o.shippingFeeInr + o.codFeeInr;

      for (let i = 0; i < o.items.length; i += 1) {
        const item = o.items[i];
        rows.push([
          invoiceDate,
          o.invoiceNumber,
          o.orderNumber,
          o.businessName || o.customerName,
          o.businessName || '',
          gstTreatment,
          o.gstin || '',
          supplyState,
          o.customerEmail,
          o.customerPhone,
          billingAddr,
          o.deliveryAddress.city,
          supplyState,
          o.deliveryAddress.pincode,
          `${item.productName} (${item.selectedSize} / ${item.selectedColorName})`,
          item.sku,
          item.hsnCode || '6204',
          item.quantity,
          item.unitPriceInr,
          i === 0 ? o.discountInr : 0,
          i === 0 ? shippingCharge : 0,
          o.totalInr,
          'INR',
          o.paymentMethod,
          o.paymentStatus,
        ]);
      }
    }

    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SWARGRANI-Zoho-Billing-Invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  },
};
