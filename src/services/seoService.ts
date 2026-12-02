import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  GeoSeoAuditReport,
  SeoEventEntry,
  SeoStatusRecord,
  SitemapDiagnosticsResponse,
} from '../types/store';

function toMs(val: unknown): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return typeof val === 'number' ? val : Date.now();
}

export const DEFAULT_SEO_STATUS: SeoStatusRecord = {
  lastGeneratedAtMs: Date.now(),
  lastContentChangeAtMs: Date.now(),
  lastTriggerEvent: 'Initial dynamic sitemap configuration',
  totalUrls: 0,
  counts: {
    pages: 4,
    products: 0,
    categories: 4,
    collections: 5,
    blogs: 0,
    images: 0,
  },
  recentEvents: [],
  updatedBy: 'system',
};

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // skip token if unavailable
  }
  return headers;
}

export const seoService = {
  subscribeSeoStatus(onData: (status: SeoStatusRecord) => void) {
    const ref = doc(db, 'seoStatus', 'main');
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          onData(DEFAULT_SEO_STATUS);
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        const rawCounts = (d.counts as Record<string, unknown>) || {};
        onData({
          lastGeneratedAtMs: Number(d.lastGeneratedAtMs ?? Date.now()),
          lastContentChangeAtMs: Number(d.lastContentChangeAtMs ?? Date.now()),
          lastTriggerEvent: String(d.lastTriggerEvent ?? 'Automated sync'),
          totalUrls: Number(d.totalUrls ?? 0),
          counts: {
            pages: Number(rawCounts.pages ?? 0),
            products: Number(rawCounts.products ?? 0),
            categories: Number(rawCounts.categories ?? 0),
            collections: Number(rawCounts.collections ?? 0),
            blogs: Number(rawCounts.blogs ?? 0),
            images: Number(rawCounts.images ?? 0),
          },
          lastSearchConsolePingAtMs:
            typeof d.lastSearchConsolePingAtMs === 'number'
              ? d.lastSearchConsolePingAtMs
              : undefined,
          lastSearchConsoleStatus: d.lastSearchConsoleStatus
            ? String(d.lastSearchConsoleStatus)
            : undefined,
          lastSearchConsoleMessage: d.lastSearchConsoleMessage
            ? String(d.lastSearchConsoleMessage)
            : undefined,
          gscVerificationToken: d.gscVerificationToken
            ? String(d.gscVerificationToken)
            : undefined,
          recentEvents: Array.isArray(d.recentEvents)
            ? (d.recentEvents as SeoEventEntry[])
            : [],
          updatedBy: String(d.updatedBy ?? 'admin'),
          updatedAtMs: toMs(d.updatedAt),
        });
      },
      () => onData(DEFAULT_SEO_STATUS)
    );
  },

  async fetchSitemapDiagnostics(): Promise<SitemapDiagnosticsResponse> {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/seo/status', { headers });
    if (!res.ok) {
      throw new Error(`Unable to fetch sitemap diagnostics (HTTP ${res.status})`);
    }
    return (await res.json()) as SitemapDiagnosticsResponse;
  },

  async regenerateSitemaps(triggerEvent = 'Manual admin regeneration'): Promise<SitemapDiagnosticsResponse> {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/seo/regenerate', {
      method: 'POST',
      headers,
      body: JSON.stringify({ triggerEvent }),
    });
    if (!res.ok) {
      throw new Error(`Sitemap regeneration failed (HTTP ${res.status})`);
    }
    return (await res.json()) as SitemapDiagnosticsResponse;
  },

  async notifyContentMutation(
    triggerEvent: string,
    actorEmail: string,
    previousStatus?: SeoStatusRecord
  ): Promise<SitemapDiagnosticsResponse | null> {
    try {
      const diagnostics = await this.regenerateSitemaps(triggerEvent);
      await this.persistSeoStatusSnapshot(
        diagnostics,
        triggerEvent,
        actorEmail,
        previousStatus
      );
      return diagnostics;
    } catch {
      return null;
    }
  },

  async persistSeoStatusSnapshot(
    diagnostics: SitemapDiagnosticsResponse,
    triggerEvent: string,
    actorEmail: string,
    previousStatus?: SeoStatusRecord,
    searchConsolePatch?: {
      status: string;
      message: string;
      pingAtMs: number;
    },
    gscVerificationToken?: string
  ): Promise<void> {
    try {
      const nowMs = Date.now();
      const prevEvents = previousStatus?.recentEvents ?? [];
      const nextEvents: SeoEventEntry[] = [
        {
          event: triggerEvent.slice(0, 80),
          detail: `${diagnostics.totalCanonicalUrls} canonical URLs · ${diagnostics.totalImageTags} images`,
          timestampMs: nowMs,
          actor: actorEmail.slice(0, 80),
        },
        ...prevEvents,
      ].slice(0, 15);

      const payload: Record<string, unknown> = {
        lastGeneratedAtMs: nowMs,
        lastContentChangeAtMs: Date.parse(diagnostics.lastContentChangeIso) || nowMs,
        lastTriggerEvent: triggerEvent.slice(0, 160),
        totalUrls: diagnostics.totalCanonicalUrls,
        counts: { ...diagnostics.counts },
        recentEvents: nextEvents,
        updatedBy: (actorEmail || 'admin').slice(0, 160),
        updatedAt: serverTimestamp(),
      };

      const gscStatus = searchConsolePatch?.status ?? previousStatus?.lastSearchConsoleStatus;
      const gscMessage = searchConsolePatch?.message ?? previousStatus?.lastSearchConsoleMessage;
      const gscPingAtMs = searchConsolePatch?.pingAtMs ?? previousStatus?.lastSearchConsolePingAtMs;
      const tokenVal =
        gscVerificationToken !== undefined
          ? gscVerificationToken.trim()
          : previousStatus?.gscVerificationToken;

      if (typeof gscPingAtMs === 'number') payload.lastSearchConsolePingAtMs = gscPingAtMs;
      if (gscStatus) payload.lastSearchConsoleStatus = gscStatus.slice(0, 64);
      if (gscMessage) payload.lastSearchConsoleMessage = gscMessage.slice(0, 320);
      if (tokenVal) payload.gscVerificationToken = tokenVal.slice(0, 120);

      await setDoc(doc(db, 'seoStatus', 'main'), payload);
    } catch (err) {
      console.warn('Skipped persisting seoStatus snapshot:', err);
    }
  },

  async submitToSearchConsole(params: {
    siteUrl?: string;
    gscAccessToken?: string;
  }): Promise<{
    ok: boolean;
    mode: 'gsc_api_submitted' | 'discovery_verified';
    message: string;
    diagnostics: SitemapDiagnosticsResponse;
  }> {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/seo/submit-gsc', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as {
      ok: boolean;
      mode?: 'gsc_api_submitted' | 'discovery_verified';
      message: string;
      diagnostics: SitemapDiagnosticsResponse;
    };
    if (!res.ok) {
      throw new Error(data.message || `Search Console request failed (HTTP ${res.status})`);
    }
    return {
      ok: data.ok,
      mode: data.mode || 'discovery_verified',
      message: data.message,
      diagnostics: data.diagnostics,
    };
  },

  async fetchGeoSeoAudit(forceRefresh = false): Promise<GeoSeoAuditReport> {
    const headers = await getAdminAuthHeaders();
    const res = await fetch(`/api/seo/geo-audit${forceRefresh ? '?refresh=1' : ''}`, { headers });
    if (!res.ok) {
      throw new Error(`Unable to load SEO/AEO/GEO audit (HTTP ${res.status})`);
    }
    return (await res.json()) as GeoSeoAuditReport;
  },

  async fetchRawXmlPreview(sitemapPath: string): Promise<string> {
    const res = await fetch(sitemapPath);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${sitemapPath}`);
    }
    return await res.text();
  },
};
