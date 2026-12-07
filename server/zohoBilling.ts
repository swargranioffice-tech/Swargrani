import crypto from 'node:crypto';
import { Express, Request, Response } from 'express';

export type ZohoDc = 'in' | 'com' | 'eu' | 'com.au' | 'jp';

const ZOHO_DC_ENDPOINTS: Record<ZohoDc, { accounts: string; billingApi: string; label: string }> = {
  in: {
    accounts: 'https://accounts.zoho.in',
    billingApi: 'https://www.zohoapis.in/billing/v1',
    label: 'India (.in)',
  },
  com: {
    accounts: 'https://accounts.zoho.com',
    billingApi: 'https://www.zohoapis.com/billing/v1',
    label: 'United States (.com)',
  },
  eu: {
    accounts: 'https://accounts.zoho.eu',
    billingApi: 'https://www.zohoapis.eu/billing/v1',
    label: 'Europe (.eu)',
  },
  'com.au': {
    accounts: 'https://accounts.zoho.com.au',
    billingApi: 'https://www.zohoapis.com.au/billing/v1',
    label: 'Australia (.com.au)',
  },
  jp: {
    accounts: 'https://accounts.zoho.jp',
    billingApi: 'https://www.zohoapis.jp/billing/v1',
    label: 'Japan (.jp)',
  },
};

const INDIA_STATE_TO_ZOHO_CODE: Record<string, string> = {
  'andhra pradesh': 'AP',
  'arunachal pradesh': 'AR',
  assam: 'AS',
  bihar: 'BR',
  chhattisgarh: 'CG',
  delhi: 'DL',
  goa: 'GA',
  gujarat: 'GJ',
  haryana: 'HR',
  'himachal pradesh': 'HP',
  'jammu and kashmir': 'JK',
  jharkhand: 'JH',
  karnataka: 'KA',
  kerala: 'KL',
  ladakh: 'LA',
  'madhya pradesh': 'MP',
  maharashtra: 'MH',
  manipur: 'MN',
  meghalaya: 'ML',
  mizoram: 'MZ',
  nagaland: 'NL',
  odisha: 'OD',
  puducherry: 'PY',
  punjab: 'PB',
  rajasthan: 'RJ',
  sikkim: 'SK',
  'tamil nadu': 'TN',
  telangana: 'TS',
  tripura: 'TR',
  'uttar pradesh': 'UP',
  uttarakhand: 'UK',
  'west bengal': 'WB',
  chandigarh: 'CH',
  'andaman and nicobar islands': 'AN',
  lakshadweep: 'LD',
};

const ORG_ID_PATTERN = /^[a-zA-Z0-9_-]{3,40}$/;

function normalizeDc(raw?: unknown): ZohoDc {
  const val = String(raw || process.env.ZOHO_DATA_CENTER || 'in').trim().toLowerCase();
  if (val in ZOHO_DC_ENDPOINTS) return val as ZohoDc;
  return 'in';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveCallbackUrl(req: Request): string {
  const envOrigin = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envOrigin && /^https?:\/\//i.test(envOrigin)) {
    try {
      return `${new URL(envOrigin).origin}/api/zoho-billing/callback`;
    } catch {
      // fall through to validated request headers
    }
  }
  const rawProto = (req.header('x-forwarded-proto') || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = rawProto === 'http' ? 'http' : 'https';
  const candidateHost = (req.header('x-forwarded-host') || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim();
  const safeHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(candidateHost)
    ? candidateHost
    : 'localhost:3000';
  return `${proto}://${safeHost}/api/zoho-billing/callback`;
}

function getZohoEnvCredentials() {
  const clientId = (process.env.ZOHO_CLIENT_ID || '').trim();
  const clientSecret = (process.env.ZOHO_CLIENT_SECRET || '').trim();
  const envRefreshToken = (process.env.ZOHO_REFRESH_TOKEN || '').trim();
  const envOrgId = (process.env.ZOHO_ORGANIZATION_ID || '').trim();
  const envDc = normalizeDc(process.env.ZOHO_DATA_CENTER);
  return {
    clientId,
    clientSecret,
    envRefreshToken,
    envOrgId,
    envDc,
    oauthConfigured: Boolean(clientId && clientSecret),
  };
}

interface ZohoTokenCache {
  accessToken: string;
  refreshToken?: string;
  dc: ZohoDc;
  expiresAtMs: number;
  connectedAtMs: number;
  source: 'oauth_popup' | 'env_refresh_token';
}

let zohoTokenState: ZohoTokenCache | null = null;
const pendingOAuthStates = new Map<string, { dc: ZohoDc; createdAtMs: number }>();

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [k, v] of pendingOAuthStates.entries()) {
    if (now - v.createdAtMs > 10 * 60_000) {
      pendingOAuthStates.delete(k);
    }
  }
}

async function getValidAccessToken(requestedDc?: ZohoDc): Promise<{
  ok: boolean;
  accessToken?: string;
  dc: ZohoDc;
  message?: string;
}> {
  const env = getZohoEnvCredentials();
  const dc = requestedDc || zohoTokenState?.dc || env.envDc;

  if (
    zohoTokenState &&
    zohoTokenState.accessToken &&
    zohoTokenState.dc === dc &&
    Date.now() < zohoTokenState.expiresAtMs - 60_000
  ) {
    return { ok: true, accessToken: zohoTokenState.accessToken, dc };
  }

  const refreshToken = zohoTokenState?.refreshToken || env.envRefreshToken;
  if (!env.oauthConfigured || !refreshToken) {
    return {
      ok: false,
      dc,
      message: !env.oauthConfigured
        ? 'Zoho OAuth credentials (ZOHO_CLIENT_ID and ZOHO_CLIENT_SECRET) are not configured in server secrets yet.'
        : 'Zoho Billing is not connected yet. Click "Connect Zoho Billing" in Admin or configure ZOHO_REFRESH_TOKEN in server secrets.',
    };
  }

  try {
    const endpoints = ZOHO_DC_ENDPOINTS[dc];
    const form = new URLSearchParams({
      refresh_token: refreshToken,
      client_id: env.clientId,
      client_secret: env.clientSecret,
      grant_type: 'refresh_token',
    });

    const tokenRes = await fetch(`${endpoints.accounts}/oauth/v2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return {
        ok: false,
        dc,
        message: `Zoho token refresh failed: ${tokenJson.error || `HTTP ${tokenRes.status}`}`,
      };
    }

    const expiresSec = Number(tokenJson.expires_in || 3600);
    zohoTokenState = {
      accessToken: tokenJson.access_token,
      refreshToken,
      dc,
      expiresAtMs: Date.now() + expiresSec * 1000,
      connectedAtMs: zohoTokenState?.connectedAtMs || Date.now(),
      source: zohoTokenState?.source || 'env_refresh_token',
    };

    return { ok: true, accessToken: tokenJson.access_token, dc };
  } catch (err) {
    return {
      ok: false,
      dc,
      message: err instanceof Error ? err.message : 'Unable to reach Zoho OAuth server.',
    };
  }
}

async function zohoApiRequest(params: {
  dc: ZohoDc;
  accessToken: string;
  organizationId?: string;
  method: 'GET' | 'POST';
  endpointPath: string;
  body?: Record<string, unknown>;
}): Promise<{ ok: boolean; status: number; data: Record<string, unknown>; message?: string }> {
  const base = ZOHO_DC_ENDPOINTS[params.dc].billingApi;
  const headers: Record<string, string> = {
    Authorization: `Zoho-oauthtoken ${params.accessToken}`,
    'Content-Type': 'application/json',
  };
  if (params.organizationId) {
    if (!ORG_ID_PATTERN.test(params.organizationId)) {
      return {
        ok: false,
        status: 400,
        data: {},
        message: 'Invalid Zoho Organization ID format.',
      };
    }
    headers['X-com-zoho-subscriptions-organizationid'] = params.organizationId;
  }

  const res = await fetch(`${base}${params.endpointPath}`, {
    method: params.method,
    headers,
    body: params.body ? JSON.stringify(params.body) : undefined,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  const zohoCode = typeof data.code === 'number' ? data.code : 0;
  const ok = res.ok && zohoCode === 0;
  return {
    ok,
    status: res.status,
    data,
    message: typeof data.message === 'string' ? data.message : undefined,
  };
}

export interface ZohoSyncOrderPayload {
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  businessName?: string;
  gstin?: string;
  gstState?: string;
  gstBillingAddress?: string;
  deliveryAddress: {
    fullName: string;
    mobile: string;
    pincode: string;
    houseNo: string;
    street: string;
    landmark?: string;
    city: string;
    state: string;
  };
  items: Array<{
    sku: string;
    productName: string;
    hsnCode?: string;
    selectedSize: string;
    selectedColorName: string;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
  }>;
  subtotalInr: number;
  discountInr: number;
  shippingFeeInr: number;
  codFeeInr: number;
  totalInr: number;
  paymentMethod: 'RAZORPAY' | 'COD';
  paymentStatus: string;
  region?: ZohoDc;
  organizationId?: string;
  defaultGstTreatment?: 'business_gst' | 'business_none' | 'consumer';
}

export function registerZohoBillingRoutes(
  app: Express,
  helpers: {
    verifyFirebaseAdminFromToken: (
      authHeader?: string,
      allowedRoles?: string[]
    ) => Promise<{ ok: boolean; uid?: string; email?: string; role?: string }>;
    verifyFirebaseUserFromToken: (
      authHeader?: string
    ) => Promise<{ ok: boolean; uid?: string; email?: string }>;
  }
) {
  // 1. Safe Zoho Billing Status (Admin only — never leaks tokens or secrets)
  app.get('/api/zoho-billing/status', async (req: Request, res: Response) => {
    const admin = await helpers.verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Order Manager',
    ]);
    if (!admin.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required.' });
      return;
    }

    const env = getZohoEnvCredentials();
    const hasRefreshToken = Boolean(zohoTokenState?.refreshToken || env.envRefreshToken);
    const hasActiveAccess = Boolean(
      zohoTokenState?.accessToken && Date.now() < zohoTokenState.expiresAtMs - 60_000
    );

    res.json({
      ok: true,
      oauthConfigured: env.oauthConfigured,
      connected: Boolean(env.oauthConfigured && (hasActiveAccess || hasRefreshToken)),
      connectionSource: zohoTokenState?.source || (env.envRefreshToken ? 'env_refresh_token' : 'none'),
      connectedAtMs: zohoTokenState?.connectedAtMs || null,
      envRegion: env.envDc,
      envOrganizationId: env.envOrgId || '',
      callbackUrl: resolveCallbackUrl(req),
    });
  });

  // 2. Construct Zoho OAuth 2.0 Authorization URL (Admin only)
  app.get('/api/zoho-billing/auth-url', async (req: Request, res: Response) => {
    const admin = await helpers.verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Order Manager',
    ]);
    if (!admin.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required.' });
      return;
    }

    const env = getZohoEnvCredentials();
    if (!env.oauthConfigured) {
      res.status(503).json({
        ok: false,
        message:
          'Configure ZOHO_CLIENT_ID and ZOHO_CLIENT_SECRET in AI Studio Secrets first, then click Connect Zoho Billing.',
      });
      return;
    }

    cleanupExpiredStates();
    const dc = normalizeDc(req.query.dc);
    const state = crypto.randomBytes(24).toString('hex');
    pendingOAuthStates.set(state, { dc, createdAtMs: Date.now() });

    const redirectUri = resolveCallbackUrl(req);
    const params = new URLSearchParams({
      scope: 'ZohoSubscriptions.fullaccess.all',
      client_id: env.clientId,
      state,
      response_type: 'code',
      redirect_uri: redirectUri,
      access_type: 'offline',
      prompt: 'consent',
    });

    const authUrl = `${ZOHO_DC_ENDPOINTS[dc].accounts}/oauth/v2/auth?${params.toString()}`;
    res.json({ ok: true, url: authUrl, redirectUri, dc });
  });

  // 3. Zoho OAuth 2.0 Callback Handler (Handles both with and without trailing slash)
  const handleZohoCallback = async (req: Request, res: Response) => {
    const sendPopupResult = (ok: boolean, message: string) => {
      const safeMsg = escapeHtml(message);
      const payload = JSON.stringify({
        type: ok ? 'ZOHO_OAUTH_SUCCESS' : 'ZOHO_OAUTH_ERROR',
        message,
      }).replace(/</g, '\\u003c');
      let targetOrigin = '';
      try {
        targetOrigin = new URL(resolveCallbackUrl(req)).origin;
      } catch {
        targetOrigin = 'https://swargrani.com';
      }
      const safeTargetOrigin = JSON.stringify(targetOrigin).replace(/</g, '\\u003c');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(`<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Zoho Billing Authorization</title></head>
  <body style="font-family:system-ui,sans-serif;padding:32px;background:#FAF7F2;color:#1F1718;text-align:center;">
    <h2 style="color:#5A1424;margin-bottom:8px;">${ok ? 'Zoho Billing Connected' : 'Zoho Authorization Error'}</h2>
    <p style="font-size:14px;color:#554749;">${safeMsg}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${payload}, ${safeTargetOrigin});
        setTimeout(function() { window.close(); }, 600);
      }
    </script>
  </body>
</html>`);
    };

    const errorParam = String(req.query.error || '').trim();
    if (errorParam) {
      sendPopupResult(false, `Zoho returned an authorization error: ${errorParam}`);
      return;
    }

    const code = String(req.query.code || '').trim();
    const state = String(req.query.state || '').trim();
    if (!code || !state) {
      sendPopupResult(false, 'Missing authorization code or state parameter.');
      return;
    }

    cleanupExpiredStates();
    const savedState = pendingOAuthStates.get(state);
    if (!savedState) {
      sendPopupResult(false, 'Authorization session expired or invalid state token. Please try connecting again.');
      return;
    }
    pendingOAuthStates.delete(state);

    const env = getZohoEnvCredentials();
    if (!env.oauthConfigured) {
      sendPopupResult(false, 'Zoho Client ID and Secret are not configured on the server.');
      return;
    }

    try {
      const endpoints = ZOHO_DC_ENDPOINTS[savedState.dc];
      const redirectUri = resolveCallbackUrl(req);
      const form = new URLSearchParams({
        code,
        client_id: env.clientId,
        client_secret: env.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });

      const tokenRes = await fetch(`${endpoints.accounts}/oauth/v2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error?: string;
      };

      if (!tokenRes.ok || !tokenJson.access_token) {
        sendPopupResult(
          false,
          `Failed to exchange Zoho authorization code: ${tokenJson.error || `HTTP ${tokenRes.status}`}`
        );
        return;
      }

      const expiresSec = Number(tokenJson.expires_in || 3600);
      zohoTokenState = {
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token || zohoTokenState?.refreshToken || env.envRefreshToken || undefined,
        dc: savedState.dc,
        expiresAtMs: Date.now() + expiresSec * 1000,
        connectedAtMs: Date.now(),
        source: 'oauth_popup',
      };

      sendPopupResult(true, 'Zoho Billing connected successfully. This window will close automatically.');
    } catch (err) {
      sendPopupResult(
        false,
        err instanceof Error ? err.message : 'Network error completing Zoho OAuth exchange.'
      );
    }
  };

  app.get(['/api/zoho-billing/callback', '/api/zoho-billing/callback/'], handleZohoCallback);

  // 4. Disconnect Zoho OAuth Session (Admin only)
  app.post('/api/zoho-billing/disconnect', async (req: Request, res: Response) => {
    const admin = await helpers.verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Order Manager',
    ]);
    if (!admin.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required.' });
      return;
    }
    zohoTokenState = null;
    res.json({ ok: true, message: 'Disconnected active Zoho Billing OAuth session.' });
  });

  // 5. Test Connection & Fetch Zoho Billing Organizations (Admin only)
  app.post('/api/zoho-billing/test', async (req: Request, res: Response) => {
    const admin = await helpers.verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Order Manager',
    ]);
    if (!admin.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required.' });
      return;
    }

    const { region, organizationId } = req.body as { region?: ZohoDc; organizationId?: string };
    const dc = normalizeDc(region);
    const tokenRes = await getValidAccessToken(dc);
    if (!tokenRes.ok || !tokenRes.accessToken) {
      res.status(400).json({ ok: false, message: tokenRes.message || 'Not connected to Zoho Billing.' });
      return;
    }

    try {
      const orgResp = await zohoApiRequest({
        dc: tokenRes.dc,
        accessToken: tokenRes.accessToken,
        method: 'GET',
        endpointPath: '/organizations',
      });

      const orgList = Array.isArray(orgResp.data.organizations)
        ? (orgResp.data.organizations as Array<Record<string, unknown>>).map((o) => ({
            organizationId: String(o.organization_id || ''),
            name: String(o.name || ''),
            currencyCode: String(o.currency_code || 'INR'),
            isDefault: Boolean(o.is_default_org),
          }))
        : [];

      const effectiveOrgId = (organizationId || getZohoEnvCredentials().envOrgId || orgList[0]?.organizationId || '').trim();

      if (!orgResp.ok && effectiveOrgId) {
        // Fallback test with specified Organization ID on /customers
        const custResp = await zohoApiRequest({
          dc: tokenRes.dc,
          accessToken: tokenRes.accessToken,
          organizationId: effectiveOrgId,
          method: 'GET',
          endpointPath: '/customers?per_page=1',
        });
        if (custResp.ok) {
          res.json({
            ok: true,
            message: `Connected to Zoho Billing (${ZOHO_DC_ENDPOINTS[tokenRes.dc].label}) — Organization ${effectiveOrgId} verified.`,
            organizations: orgList,
            activeOrganizationId: effectiveOrgId,
          });
          return;
        }
        res.status(502).json({
          ok: false,
          message: custResp.message || `Zoho Billing API returned HTTP ${custResp.status}.`,
        });
        return;
      }

      if (!orgResp.ok) {
        res.status(502).json({
          ok: false,
          message: orgResp.message || `Zoho Billing API returned HTTP ${orgResp.status}.`,
        });
        return;
      }

      res.json({
        ok: true,
        message: `Connected to Zoho Billing (${ZOHO_DC_ENDPOINTS[tokenRes.dc].label}). Found ${orgList.length} organization(s).`,
        organizations: orgList,
        activeOrganizationId: effectiveOrgId,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to connect to Zoho Billing API.',
      });
    }
  });

  // 6. List Recent Zoho Billing Invoices (Admin only)
  app.get('/api/zoho-billing/invoices', async (req: Request, res: Response) => {
    const admin = await helpers.verifyFirebaseAdminFromToken(req.header('authorization'), [
      'Super Admin',
      'Order Manager',
    ]);
    if (!admin.ok) {
      res.status(403).json({ ok: false, message: 'Admin authorization required.' });
      return;
    }

    const dc = normalizeDc(req.query.dc);
    const orgId = String(req.query.organizationId || getZohoEnvCredentials().envOrgId || '').trim();
    if (!orgId || !ORG_ID_PATTERN.test(orgId)) {
      res.status(400).json({ ok: false, message: 'Valid Zoho Organization ID is required.' });
      return;
    }

    const tokenRes = await getValidAccessToken(dc);
    if (!tokenRes.ok || !tokenRes.accessToken) {
      res.status(400).json({ ok: false, message: tokenRes.message || 'Not connected to Zoho Billing.' });
      return;
    }

    try {
      const invResp = await zohoApiRequest({
        dc: tokenRes.dc,
        accessToken: tokenRes.accessToken,
        organizationId: orgId,
        method: 'GET',
        endpointPath: '/invoices?per_page=15',
      });
      if (!invResp.ok) {
        res.status(502).json({
          ok: false,
          message: invResp.message || `Zoho Billing returned HTTP ${invResp.status}.`,
        });
        return;
      }
      const invoices = Array.isArray(invResp.data.invoices)
        ? (invResp.data.invoices as Array<Record<string, unknown>>).map((inv) => ({
            invoiceId: String(inv.invoice_id || ''),
            invoiceNumber: String(inv.number || inv.invoice_number || ''),
            customerName: String(inv.customer_name || ''),
            referenceNumber: String(inv.reference_number || ''),
            status: String(inv.status || ''),
            total: Number(inv.total || 0),
            currencyCode: String(inv.currency_code || 'INR'),
            invoiceDate: String(inv.invoice_date || ''),
            invoiceUrl: typeof inv.invoice_url === 'string' ? inv.invoice_url : '',
          }))
        : [];
      res.json({ ok: true, invoices });
    } catch (err) {
      res.status(502).json({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to fetch Zoho Billing invoices.',
      });
    }
  });

  // 7. Sync Wholesale Order to Zoho Billing (Create/Match Customer + Create GST Invoice)
  app.post('/api/zoho-billing/sync-order', async (req: Request, res: Response) => {
    const authHeader = req.header('authorization');
    const adminCheck = await helpers.verifyFirebaseAdminFromToken(authHeader, [
      'Super Admin',
      'Order Manager',
    ]);
    const userCheck = adminCheck.ok ? null : await helpers.verifyFirebaseUserFromToken(authHeader);

    const payload = req.body as Partial<ZohoSyncOrderPayload>;
    if (!adminCheck.ok) {
      if (!userCheck?.ok || !payload.customerId || userCheck.uid !== payload.customerId) {
        res.status(403).json({
          ok: false,
          message: 'Authorized admin or order owner token required to sync with Zoho Billing.',
        });
        return;
      }
    }

    if (!payload.orderNumber || !Array.isArray(payload.items) || payload.items.length === 0) {
      res.status(400).json({ ok: false, message: 'Valid order number and line items are required.' });
      return;
    }

    const dc = normalizeDc(payload.region);
    const orgId = String(payload.organizationId || getZohoEnvCredentials().envOrgId || '').trim();
    if (!orgId || !ORG_ID_PATTERN.test(orgId)) {
      res.status(400).json({
        ok: false,
        message: 'Set your Zoho Billing Organization ID in Admin → Zoho Billing before syncing orders.',
      });
      return;
    }

    const tokenRes = await getValidAccessToken(dc);
    if (!tokenRes.ok || !tokenRes.accessToken) {
      res.status(400).json({ ok: false, message: tokenRes.message || 'Zoho Billing is not connected.' });
      return;
    }

    try {
      const displayName = (payload.businessName || payload.customerName || 'Wholesale Buyer').trim().slice(0, 140);
      const customerEmail = (payload.customerEmail || '').trim().slice(0, 160);
      const gstin = (payload.gstin || '').trim().toUpperCase().slice(0, 15);
      const supplyStateRaw = (payload.gstState || payload.deliveryAddress?.state || 'West Bengal').trim();
      const placeOfContact = INDIA_STATE_TO_ZOHO_CODE[supplyStateRaw.toLowerCase()] || 'WB';

      // Step A: Find existing Zoho customer by email or create one
      let zohoCustomerId = '';
      if (customerEmail) {
        const searchResp = await zohoApiRequest({
          dc: tokenRes.dc,
          accessToken: tokenRes.accessToken,
          organizationId: orgId,
          method: 'GET',
          endpointPath: `/customers?email=${encodeURIComponent(customerEmail)}`,
        });
        if (searchResp.ok && Array.isArray(searchResp.data.customers) && searchResp.data.customers.length > 0) {
          const first = searchResp.data.customers[0] as Record<string, unknown>;
          zohoCustomerId = String(first.customer_id || '');
        }
      }

      if (!zohoCustomerId) {
        const billingStreet =
          payload.gstBillingAddress ||
          `${payload.deliveryAddress?.houseNo || ''}, ${payload.deliveryAddress?.street || ''}`.replace(/^,\s*/, '');
        const customerBody: Record<string, unknown> = {
          display_name: displayName,
          company_name: (payload.businessName || displayName).slice(0, 140),
          email: customerEmail || undefined,
          phone: (payload.customerPhone || payload.deliveryAddress?.mobile || '').slice(0, 24),
          currency_code: 'INR',
          billing_address: {
            attention: payload.customerName || displayName,
            street: billingStreet.slice(0, 200),
            city: (payload.deliveryAddress?.city || '').slice(0, 80),
            state: supplyStateRaw.slice(0, 80),
            zip: (payload.deliveryAddress?.pincode || '').slice(0, 12),
            country: 'India',
          },
          shipping_address: {
            attention: payload.deliveryAddress?.fullName || payload.customerName || displayName,
            street: `${payload.deliveryAddress?.houseNo || ''}, ${payload.deliveryAddress?.street || ''}`
              .replace(/^,\s*/, '')
              .slice(0, 200),
            city: (payload.deliveryAddress?.city || '').slice(0, 80),
            state: (payload.deliveryAddress?.state || '').slice(0, 80),
            zip: (payload.deliveryAddress?.pincode || '').slice(0, 12),
            country: 'India',
          },
        };

        if (tokenRes.dc === 'in') {
          if (gstin) {
            customerBody.gst_treatment = 'business_gst';
            customerBody.gst_no = gstin;
          } else {
            customerBody.gst_treatment = payload.defaultGstTreatment || 'business_none';
          }
          customerBody.place_of_contact = placeOfContact;
        }

        const createCustResp = await zohoApiRequest({
          dc: tokenRes.dc,
          accessToken: tokenRes.accessToken,
          organizationId: orgId,
          method: 'POST',
          endpointPath: '/customers',
          body: customerBody,
        });

        const createdCust = createCustResp.data.customer as Record<string, unknown> | undefined;
        if (!createCustResp.ok || !createdCust?.customer_id) {
          res.status(502).json({
            ok: false,
            message: createCustResp.message || 'Unable to create customer in Zoho Billing.',
          });
          return;
        }
        zohoCustomerId = String(createdCust.customer_id);
      }

      // Step B: Create Zoho Billing Invoice for the wholesale order
      const invoiceItems = payload.items.slice(0, 25).map((item) => ({
        name: `${item.productName} (${item.selectedSize} / ${item.selectedColorName})`.slice(0, 140),
        description: `SKU: ${item.sku}${item.hsnCode ? ` · HSN: ${item.hsnCode}` : ''}`,
        price: Number(item.unitPriceInr || 0),
        quantity: Number(item.quantity || 1),
        ...(tokenRes.dc === 'in' && item.hsnCode ? { hsn_or_sac: String(item.hsnCode).slice(0, 12) } : {}),
      }));

      const extraShipping = Number(payload.shippingFeeInr || 0) + Number(payload.codFeeInr || 0);
      const invoiceBody: Record<string, unknown> = {
        customer_id: zohoCustomerId,
        reference_number: payload.orderNumber,
        date: new Date().toISOString().slice(0, 10),
        invoice_items: invoiceItems,
        is_inclusive_tax: true,
        ...(extraShipping > 0 ? { shipping_charge: extraShipping } : {}),
        ...(Number(payload.discountInr || 0) > 0
          ? { discount: Number(payload.discountInr), discount_type: 'entity_level' }
          : {}),
        notes: `SWARGRANI Wholesale Order ${payload.orderNumber} (${payload.paymentMethod} · ${payload.paymentStatus})${
          gstin ? ` · Buyer GSTIN: ${gstin}` : ''
        }`,
      };

      if (tokenRes.dc === 'in') {
        invoiceBody.place_of_supply = placeOfContact;
      }

      const invResp = await zohoApiRequest({
        dc: tokenRes.dc,
        accessToken: tokenRes.accessToken,
        organizationId: orgId,
        method: 'POST',
        endpointPath: '/invoices',
        body: invoiceBody,
      });

      const createdInv = invResp.data.invoice as Record<string, unknown> | undefined;
      if (!invResp.ok || !createdInv?.invoice_id) {
        res.status(502).json({
          ok: false,
          message: invResp.message || 'Unable to create invoice in Zoho Billing.',
        });
        return;
      }

      res.json({
        ok: true,
        zohoCustomerId,
        zohoInvoiceId: String(createdInv.invoice_id),
        zohoInvoiceNumber: String(createdInv.number || createdInv.invoice_number || payload.invoiceNumber || ''),
        zohoInvoiceUrl: typeof createdInv.invoice_url === 'string' ? createdInv.invoice_url : '',
        syncedAtMs: Date.now(),
        message: `Synced ${payload.orderNumber} to Zoho Billing Invoice ${String(
          createdInv.number || createdInv.invoice_id
        )}.`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        message: err instanceof Error ? err.message : 'Zoho Billing invoice sync error.',
      });
    }
  });
}
