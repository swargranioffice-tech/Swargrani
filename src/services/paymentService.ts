import { auth } from '../lib/firebase';
import { PaymentGatewayConfig } from '../types/store';

async function buildAuthHeaders(explicitToken?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = explicitToken || (await auth.currentUser?.getIdToken().catch(() => undefined));
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface RazorpayOrderCreateResponse {
  ok: boolean;
  configured?: boolean;
  reused?: boolean;
  keyId?: string;
  orderId?: string;
  amountPaise?: number;
  currency?: string;
  receipt?: string;
  mode?: 'test' | 'live' | 'unconfigured';
  message?: string;
}

export interface RazorpayVerifyResponse {
  ok: boolean;
  verified?: boolean;
  duplicate?: boolean;
  paymentStatus: 'Paid' | 'Pending' | 'Failed';
  gatewayStatus?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  method?: string;
  amountInr?: number;
  message?: string;
}

interface RazorpayWindowInstance {
  open: () => void;
  on: (event: string, cb: (res: unknown) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayWindowInstance;
  }
}

async function ensureRazorpayScriptLoaded(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      setTimeout(() => resolve(Boolean(window.Razorpay)), 2500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export const paymentService = {
  async fetchConfig(): Promise<PaymentGatewayConfig> {
    try {
      const res = await fetch('/api/payments/config');
      if (!res.ok) throw new Error('Failed to load payment gateway configuration.');
      return (await res.json()) as PaymentGatewayConfig;
    } catch {
      return {
        razorpayConfigured: false,
        razorpayKeyId: '',
        mode: 'unconfigured',
        smtpConfigured: false,
        smsConfigured: false,
        codFeeInr: 99,
        codMaxOrderInr: 50000,
      };
    }
  },

  async createRazorpayOrder(payload: {
    amountInr: number;
    receipt: string;
    idempotencyKey: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrderCreateResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/payments/razorpay/create-order', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return (await res.json()) as RazorpayOrderCreateResponse;
  },

  async verifyRazorpayPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<RazorpayVerifyResponse> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/payments/razorpay/verify', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return (await res.json()) as RazorpayVerifyResponse;
  },

  async initiateRazorpayRefund(
    idToken: string,
    payload: { paymentId: string; amountInr: number; reason: string }
  ): Promise<{ ok: boolean; refundId?: string; status?: string; message?: string }> {
    const res = await fetch('/api/payments/razorpay/refund', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as {
      ok: boolean;
      refundId?: string;
      status?: string;
      message?: string;
    };
  },

  async dispatchNotification(payload: {
    event: string;
    recipientEmail?: string;
    recipientPhone?: string;
    orderNumber?: string;
    subject: string;
    message: string;
  }): Promise<{
    ok: boolean;
    emailStatus: 'sent' | 'not_configured' | 'failed';
    smsStatus: 'sent' | 'not_configured' | 'failed';
  }> {
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return { ok: false, emailStatus: 'failed', smsStatus: 'failed' };
      }
      return (await res.json()) as {
        ok: boolean;
        emailStatus: 'sent' | 'not_configured' | 'failed';
        smsStatus: 'sent' | 'not_configured' | 'failed';
      };
    } catch {
      return { ok: false, emailStatus: 'failed', smsStatus: 'failed' };
    }
  },

  async validateCouponOnServer(
    payload: {
      code: string;
      subtotalInr: number;
      cartCategories: string[];
      customerOrderCount: number;
    },
    idToken?: string
  ): Promise<{
    ok: boolean;
    message: string;
    coupon?: import('../types/store').Coupon;
    discountInr?: number;
  }> {
    try {
      const headers = await buildAuthHeaders(idToken);
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      return (await res.json()) as {
        ok: boolean;
        message: string;
        coupon?: import('../types/store').Coupon;
        discountInr?: number;
      };
    } catch {
      return { ok: false, message: 'Unable to validate coupon with server right now.' };
    }
  },

  async openRazorpayModal(params: {
    keyId: string;
    orderId: string;
    amountPaise: number;
    currency: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    description: string;
  }): Promise<
    | {
        status: 'success';
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }
    | { status: 'cancelled'; reason: string }
    | { status: 'failed'; reason: string }
  > {
    const loaded = await ensureRazorpayScriptLoaded();
    if (!loaded || !window.Razorpay) {
      return {
        status: 'failed',
        reason: 'Razorpay Checkout SDK could not be loaded. Please check your network connection.',
      };
    }

    return new Promise((resolve) => {
      let settled = false;
      const instance = new window.Razorpay!({
        key: params.keyId,
        amount: params.amountPaise,
        currency: params.currency,
        name: 'SWARGRANI',
        description: params.description,
        order_id: params.orderId,
        prefill: {
          name: params.customerName,
          email: params.customerEmail,
          contact: params.customerPhone,
        },
        theme: {
          color: '#5A1424',
        },
        handler: (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          if (settled) return;
          settled = true;
          resolve({
            status: 'success',
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => {
            if (settled) return;
            settled = true;
            resolve({
              status: 'cancelled',
              reason: 'Payment window closed before completing authorization.',
            });
          },
        },
      });

      instance.on('payment.failed', (failureResp: unknown) => {
        if (settled) return;
        settled = true;
        const errObj = failureResp as { error?: { description?: string } };
        resolve({
          status: 'failed',
          reason: errObj?.error?.description || 'Payment authorization was declined by the bank.',
        });
      });

      instance.open();
    });
  },
};
