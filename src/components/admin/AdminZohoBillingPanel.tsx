import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Receipt,
  RefreshCw,
  Save,
  Unlink,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../data/seedCatalog';
import { adminService } from '../../services/adminService';
import {
  ZohoBillingStatusResponse,
  zohoBillingService,
  ZohoInvoiceSummary,
  ZohoOrganizationSummary,
} from '../../services/zohoBillingService';
import { Order, ZohoBillingRegion, ZohoGstTreatment } from '../../types/store';

interface AdminZohoBillingPanelProps {
  orders: Order[];
}

const REGION_OPTIONS: Array<{ value: ZohoBillingRegion; label: string; consoleUrl: string }> = [
  { value: 'in', label: 'India (zohoapis.in — Recommended for GST)', consoleUrl: 'https://api-console.zoho.in/' },
  { value: 'com', label: 'United States (zohoapis.com)', consoleUrl: 'https://api-console.zoho.com/' },
  { value: 'eu', label: 'Europe (zohoapis.eu)', consoleUrl: 'https://api-console.zoho.eu/' },
  { value: 'com.au', label: 'Australia (zohoapis.com.au)', consoleUrl: 'https://api-console.zoho.com.au/' },
  { value: 'jp', label: 'Japan (zohoapis.jp)', consoleUrl: 'https://api-console.zoho.jp/' },
];

export const AdminZohoBillingPanel: React.FC<AdminZohoBillingPanelProps> = ({ orders }) => {
  const { storeSettings, userProfile, showToast } = useStore();

  const [enabled, setEnabled] = useState(Boolean(storeSettings.zohoBillingEnabled));
  const [region, setRegion] = useState<ZohoBillingRegion>(storeSettings.zohoBillingRegion || 'in');
  const [organizationId, setOrganizationId] = useState(storeSettings.zohoOrganizationId || '');
  const [autoSync, setAutoSync] = useState(Boolean(storeSettings.zohoAutoSyncOrders));
  const [gstTreatment, setGstTreatment] = useState<ZohoGstTreatment>(
    storeSettings.zohoDefaultGstTreatment || 'business_gst'
  );

  const [status, setStatus] = useState<ZohoBillingStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [organizations, setOrganizations] = useState<ZohoOrganizationSummary[]>([]);

  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [liveInvoices, setLiveInvoices] = useState<ZohoInvoiceSummary[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  useEffect(() => {
    setEnabled(Boolean(storeSettings.zohoBillingEnabled));
    setRegion(storeSettings.zohoBillingRegion || 'in');
    setOrganizationId(storeSettings.zohoOrganizationId || '');
    setAutoSync(Boolean(storeSettings.zohoAutoSyncOrders));
    setGstTreatment(storeSettings.zohoDefaultGstTreatment || 'business_gst');
  }, [
    storeSettings.zohoBillingEnabled,
    storeSettings.zohoBillingRegion,
    storeSettings.zohoOrganizationId,
    storeSettings.zohoAutoSyncOrders,
    storeSettings.zohoDefaultGstTreatment,
  ]);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await zohoBillingService.getStatus();
      setStatus(res);
      if (res.envOrganizationId && !storeSettings.zohoOrganizationId) {
        setOrganizationId((prev) => prev || res.envOrganizationId);
      }
    } catch {
      setStatus(null);
    } finally {
      setStatusLoading(false);
    }
  }, [storeSettings.zohoOrganizationId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // Listen for Zoho OAuth popup postMessage completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      const data = event.data as { type?: string; message?: string } | null;
      if (data?.type === 'ZOHO_OAUTH_SUCCESS') {
        setConnecting(false);
        showToast('Zoho Billing connected successfully!', 'success');
        void loadStatus();
      } else if (data?.type === 'ZOHO_OAUTH_ERROR') {
        setConnecting(false);
        showToast(data.message || 'Zoho Billing authorization failed.', 'error');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [loadStatus, showToast]);

  const syncedOrdersCount = useMemo(
    () => orders.filter((o) => o.zohoBilling?.status === 'synced').length,
    [orders]
  );
  const unsyncedOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'Cancelled' && o.zohoBilling?.status !== 'synced'),
    [orders]
  );

  const selectedRegionInfo =
    REGION_OPTIONS.find((r) => r.value === region) || REGION_OPTIONS[0];

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminService.saveZohoBillingConfig(
        storeSettings,
        {
          zohoBillingEnabled: enabled,
          zohoBillingRegion: region,
          zohoOrganizationId: organizationId.trim(),
          zohoAutoSyncOrders: autoSync,
          zohoDefaultGstTreatment: gstTreatment,
        },
        userProfile.email
      );
      await adminService.logAdminAction({
        adminUid: userProfile.uid,
        adminEmail: userProfile.email,
        adminRole: userProfile.adminRole || 'Admin',
        action: 'Updated Zoho Billing Settings',
        module: 'zohoBilling',
        relatedId: 'storeSettings/main',
        relatedLabel: `Zoho Billing (${enabled ? 'Enabled' : 'Disabled'}, Region: ${region})`,
        updatedValue: `orgId=${organizationId.trim() || 'env'}, autoSync=${autoSync}`,
      });
      showToast('Zoho Billing integration settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save Zoho Billing settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConnectOAuth = async () => {
    setConnecting(true);
    setTestResult(null);
    try {
      const res = await zohoBillingService.getAuthUrl(region);
      if (!res.ok || !res.url) {
        setConnecting(false);
        setTestResult({
          ok: false,
          text: res.message || 'Unable to generate Zoho OAuth URL.',
        });
        return;
      }
      const popup = window.open(res.url, 'zoho_billing_oauth', 'width=620,height=720');
      if (!popup) {
        setConnecting(false);
        setTestResult({
          ok: false,
          text: 'Browser blocked the authorization popup. Please allow popups for this site and click Connect again.',
        });
      }
    } catch (err) {
      setConnecting(false);
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to initiate Zoho OAuth flow.',
      });
    }
  };

  const handleDisconnect = async () => {
    const res = await zohoBillingService.disconnect();
    if (res.ok) {
      showToast('Disconnected Zoho Billing session.', 'info');
      setOrganizations([]);
      setLiveInvoices([]);
      setTestResult(null);
      await loadStatus();
    } else {
      showToast(res.message || 'Unable to disconnect.', 'error');
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await zohoBillingService.testConnection(region, organizationId);
      setTestResult({ ok: res.ok, text: res.message });
      if (res.organizations && res.organizations.length > 0) {
        setOrganizations(res.organizations);
        if (!organizationId.trim() && res.activeOrganizationId) {
          setOrganizationId(res.activeOrganizationId);
        }
      }
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSyncSingleOrder = async (order: Order) => {
    setSyncingOrderId(order.id);
    try {
      const effectiveSettings = {
        ...storeSettings,
        zohoBillingEnabled: enabled,
        zohoBillingRegion: region,
        zohoOrganizationId: organizationId.trim() || status?.envOrganizationId || '',
        zohoDefaultGstTreatment: gstTreatment,
      };
      const res = await zohoBillingService.syncOrderToZoho(order, effectiveSettings);
      showToast(res.message, res.ok ? 'success' : 'error');
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handleBulkSyncUnsynced = async () => {
    if (unsyncedOrders.length === 0) {
      showToast('All active orders are already synced to Zoho Billing.', 'info');
      return;
    }
    setBulkSyncing(true);
    let okCount = 0;
    let failCount = 0;
    const effectiveSettings = {
      ...storeSettings,
      zohoBillingEnabled: enabled,
      zohoBillingRegion: region,
      zohoOrganizationId: organizationId.trim() || status?.envOrganizationId || '',
      zohoDefaultGstTreatment: gstTreatment,
    };
    try {
      for (const order of unsyncedOrders.slice(0, 15)) {
        const res = await zohoBillingService.syncOrderToZoho(order, effectiveSettings);
        if (res.ok) okCount += 1;
        else failCount += 1;
      }
      showToast(
        `Zoho sync complete: ${okCount} synced${failCount > 0 ? `, ${failCount} failed` : ''}.`,
        failCount > 0 && okCount === 0 ? 'error' : 'success'
      );
    } finally {
      setBulkSyncing(false);
    }
  };

  const handleLoadLiveInvoices = async () => {
    const orgId = organizationId.trim() || status?.envOrganizationId || '';
    if (!orgId) {
      showToast('Enter your Zoho Organization ID first.', 'error');
      return;
    }
    setLoadingInvoices(true);
    try {
      const res = await zohoBillingService.fetchRecentInvoices(region, orgId);
      if (res.ok) {
        setLiveInvoices(res.invoices);
        showToast(`Loaded ${res.invoices.length} recent invoice(s) from Zoho Billing.`, 'success');
      } else {
        showToast(res.message || 'Unable to load invoices from Zoho Billing.', 'error');
      }
    } finally {
      setLoadingInvoices(false);
    }
  };

  const handleCopyCallback = async () => {
    const url = status?.callbackUrl || `${window.location.origin}/api/zoho-billing/callback`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('OAuth callback URL copied to clipboard.', 'success');
    } catch {
      showToast('Copy the callback URL from the box.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white border border-[#E5DACB] space-y-1">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[#6B5D5F]">
            Integration Status
          </p>
          <p className="text-lg font-serif font-semibold text-[#1F1718] flex items-center gap-2">
            {statusLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#5A1424]" />
            ) : status?.connected ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#1F5132]" />
                <span className="text-[#1F5132]">Connected</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-[#8B5E1A]" />
                <span className="text-[#8B5E1A]">Awaiting OAuth Setup</span>
              </>
            )}
          </p>
          <p className="text-xs text-[#6B5D5F]">
            {enabled ? 'Storefront sync enabled' : 'Integration currently paused'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#E5DACB] space-y-1">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[#6B5D5F]">
            Synced Wholesale Orders
          </p>
          <p className="text-2xl font-serif font-semibold text-[#5A1424] tabular-nums">
            {syncedOrdersCount} <span className="text-sm font-sans text-[#6B5D5F]">/ {orders.length}</span>
          </p>
          <p className="text-xs text-[#6B5D5F]">
            {unsyncedOrders.length} active order(s) ready to sync
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#E5DACB] space-y-1">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[#6B5D5F]">
            Auto-Sync Mode
          </p>
          <p className="text-lg font-serif font-semibold text-[#1F1718]">
            {enabled && autoSync ? 'Automatic on Checkout' : 'Manual Admin Sync'}
          </p>
          <p className="text-xs text-[#6B5D5F]">
            Includes buyer GSTIN, HSN codes &amp; Place of Supply
          </p>
        </div>
      </div>

      {/* Main 2-Column Config & OAuth Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Zoho Billing Configuration Form */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 p-6 rounded-xl bg-white border border-[#E5DACB] space-y-5"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E9DFD0]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#5A1424] text-[#C8A464] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1F1718]">
                  Zoho Billing Configuration
                </h2>
                <p className="text-xs text-[#6B5D5F]">
                  Push wholesale GST invoices &amp; B2B customers directly to Zoho Billing
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#5A1424] rounded"
              />
              <span className="text-xs font-semibold text-[#5A1424]">
                {enabled ? 'Enabled' : 'Disabled'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <span className="font-semibold text-[#3B2E30]">Zoho Data Center / Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as ZohoBillingRegion)}
                className="w-full min-h-[42px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs text-[#1F1718]"
              >
                {REGION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="font-semibold text-[#3B2E30]">Zoho Organization ID</span>
              <input
                type="text"
                maxLength={64}
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                placeholder="e.g. 60012345678"
                className="w-full min-h-[42px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs tabular-nums text-[#1F1718]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="font-semibold text-[#3B2E30]">
                Default GST Treatment (when buyer omits GSTIN)
              </span>
              <select
                value={gstTreatment}
                onChange={(e) => setGstTreatment(e.target.value as ZohoGstTreatment)}
                className="w-full min-h-[42px] px-3 py-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-xs text-[#1F1718]"
              >
                <option value="business_gst">Registered Business — Regular (GSTIN)</option>
                <option value="business_none">Unregistered Wholesale Business</option>
                <option value="consumer">Consumer (B2C)</option>
              </select>
            </label>

            <div className="p-3.5 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-[#1F1718]">Auto-Sync New Orders</p>
                <p className="text-[11px] text-[#6B5D5F]">
                  Create Zoho invoice immediately after checkout
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="w-4 h-4 accent-[#5A1424] rounded cursor-pointer"
              />
            </div>
          </div>

          {organizations.length > 0 && (
            <div className="p-3.5 rounded-lg bg-[#EAF4EE] border border-[#1F5132]/25 space-y-2 text-xs">
              <p className="font-semibold text-[#1F5132] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>Detected Zoho Billing Organizations (click to select)</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {organizations.map((org) => (
                  <button
                    key={org.organizationId}
                    type="button"
                    onClick={() => setOrganizationId(org.organizationId)}
                    className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                      organizationId === org.organizationId
                        ? 'bg-[#1F5132] text-white border-[#1F5132]'
                        : 'bg-white text-[#1F1718] border-[#1F5132]/30 hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {org.name} ({org.organizationId})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E9DFD0]">
            <button
              type="button"
              onClick={() => zohoBillingService.exportOrdersForZohoCsv(orders)}
              disabled={orders.length === 0}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-md border border-[#C8A464] bg-[#FAF7F2] hover:bg-[#F3EDE2] disabled:opacity-50 text-xs font-semibold text-[#5A1424]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Zoho Billing CSV ({orders.length})</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 rounded-md bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-60 text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'Saving...' : 'Save Zoho Settings'}</span>
            </button>
          </div>
        </form>

        {/* Right: OAuth 2.0 Authorization & Connection Controls */}
        <div className="lg:col-span-5 p-6 rounded-xl bg-[#F3EDE2]/65 border border-[#C8A464]/50 space-y-4 text-xs">
          <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
            Zoho OAuth 2.0 Connection
          </h3>

          <div className="p-3.5 rounded-lg bg-white border border-[#E5DACB] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#3B2E30]">Server OAuth Secrets</span>
              <span
                className={`font-semibold ${
                  status?.oauthConfigured ? 'text-[#1F5132]' : 'text-[#8B5E1A]'
                }`}
              >
                {status?.oauthConfigured ? 'Configured' : 'Not Configured'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#3B2E30]">Live Token Status</span>
              <span
                className={`font-semibold ${
                  status?.connected ? 'text-[#1F5132]' : 'text-[#6B5D5F]'
                }`}
              >
                {status?.connected
                  ? status.connectionSource === 'oauth_popup'
                    ? 'Connected (OAuth)'
                    : 'Connected (Refresh Token)'
                  : 'Disconnected'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-[#3B2E30]">Authorized Redirect URI (Zoho API Console)</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={status?.callbackUrl || `${window.location.origin}/api/zoho-billing/callback`}
                className="flex-1 min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md text-[11px] font-mono text-[#1F1718]"
              />
              <button
                type="button"
                onClick={handleCopyCallback}
                className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-md bg-white border border-[#E5DACB] hover:border-[#5A1424] font-semibold text-[#5A1424]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
            <a
              href={selectedRegionInfo.consoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A1424] hover:underline pt-0.5"
            >
              <span>Open Zoho API Console ({region.toUpperCase()})</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleConnectOAuth}
              disabled={connecting}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-md bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-60 text-[#FAF7F2] font-semibold"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              <span>{status?.connected ? 'Reconnect Zoho' : 'Connect Zoho Billing'}</span>
            </button>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-md bg-white border border-[#5A1424] text-[#5A1424] hover:bg-[#FAF7F2] font-semibold"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Test Connection</span>
            </button>

            {status?.connected && status.connectionSource === 'oauth_popup' && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-md border border-[#8B1E2B]/40 text-[#8B1E2B] hover:bg-[#F6EAEC] font-semibold"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            )}
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                testResult.ok
                  ? 'bg-[#EAF4EE] border-[#1F5132]/30 text-[#1F5132]'
                  : 'bg-[#F6EAEC] border-[#8B1E2B]/30 text-[#8B1E2B]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{testResult.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Wholesale Order Sync Table */}
      <div className="rounded-xl bg-white border border-[#E5DACB] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5DACB] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
              Wholesale Orders → Zoho Billing Sync
            </h3>
            <p className="text-xs text-[#6B5D5F]">
              Push individual orders or batch-sync unsynced orders with GSTIN, HSN codes &amp; Place of Supply
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadLiveInvoices}
              disabled={loadingInvoices}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-md border border-[#E5DACB] bg-white hover:border-[#5A1424] text-xs font-semibold text-[#1F1718]"
            >
              {loadingInvoices ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#5A1424]" />
              )}
              <span>Fetch Live Zoho Invoices</span>
            </button>
            <button
              type="button"
              onClick={handleBulkSyncUnsynced}
              disabled={bulkSyncing || unsyncedOrders.length === 0}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-md bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-50 text-[#FAF7F2] text-xs font-semibold"
            >
              {bulkSyncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Receipt className="w-3.5 h-3.5 text-[#C8A464]" />
              )}
              <span>Sync All Unsynced ({unsyncedOrders.length})</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F3EDE2]/60 text-[#554749] uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-3">Buyer &amp; GSTIN</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-3">Zoho Billing Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9DFD0]">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6B5D5F]">
                    No wholesale orders recorded yet.
                  </td>
                </tr>
              ) : (
                orders.slice(0, 30).map((order) => {
                  const zb = order.zohoBilling;
                  const isSyncing = syncingOrderId === order.id;
                  return (
                    <tr key={order.id} className="hover:bg-[#FAF7F2]">
                      <td className="py-3 px-4 tabular-nums">
                        <p className="font-semibold text-[#1F1718]">{order.orderNumber}</p>
                        <p className="text-[11px] text-[#6B5D5F]">
                          {new Date(order.createdAtMs).toLocaleDateString('en-IN')} · {order.paymentMethod}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-[#1F1718]">
                          {order.businessName || order.customerName}
                        </p>
                        <p className="text-[11px] text-[#6B5D5F]">
                          {order.gstin ? `GSTIN: ${order.gstin}` : 'Standard Invoice'} ·{' '}
                          {order.gstState || order.deliveryAddress.state}
                        </p>
                      </td>
                      <td className="py-3 px-3 font-semibold tabular-nums">
                        {formatInr(order.totalInr)}
                      </td>
                      <td className="py-3 px-3">
                        {zb?.status === 'synced' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#1F5132]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Synced ({zb.invoiceNumber || zb.invoiceId})
                            </span>
                            {zb.invoiceUrl && /^https:\/\//i.test(zb.invoiceUrl) && (
                              <a
                                href={zb.invoiceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block text-[11px] text-[#5A1424] hover:underline"
                              >
                                View in Zoho ↗
                              </a>
                            )}
                          </div>
                        ) : zb?.status === 'failed' ? (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-[#8B1E2B]">Sync Failed</span>
                            {zb.lastError && (
                              <p className="text-[11px] text-[#8B1E2B] max-w-[240px] truncate" title={zb.lastError}>
                                {zb.lastError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#6B5D5F]">Not synced</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={isSyncing || order.orderStatus === 'Cancelled'}
                          onClick={() => handleSyncSingleOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#5A1424] text-[#5A1424] hover:bg-[#5A1424] hover:text-[#FAF7F2] disabled:opacity-40 font-semibold transition-colors"
                        >
                          {isSyncing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          <span>{zb?.status === 'synced' ? 'Re-Sync' : 'Sync to Zoho'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Zoho Billing Invoices List (when fetched) */}
      {liveInvoices.length > 0 && (
        <div className="rounded-xl bg-white border border-[#E5DACB] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5DACB] bg-[#F3EDE2]/60">
            <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
              Recent Live Invoices in Zoho Billing
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] text-[#554749] uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-2.5 px-4">Zoho Invoice #</th>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD0]">
                {liveInvoices.map((inv) => (
                  <tr key={inv.invoiceId}>
                    <td className="py-2.5 px-4 font-semibold text-[#5A1424] tabular-nums">
                      {inv.invoiceUrl && /^https:\/\//i.test(inv.invoiceUrl) ? (
                        <a
                          href={inv.invoiceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline inline-flex items-center gap-1"
                        >
                          {inv.invoiceNumber || inv.invoiceId}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        inv.invoiceNumber || inv.invoiceId
                      )}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">{inv.referenceNumber || '—'}</td>
                    <td className="py-2.5 px-3">{inv.customerName}</td>
                    <td className="py-2.5 px-3 tabular-nums">{inv.invoiceDate}</td>
                    <td className="py-2.5 px-3 capitalize font-medium">{inv.status}</td>
                    <td className="py-2.5 px-4 text-right font-semibold tabular-nums">
                      {inv.currencyCode} {inv.total.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
