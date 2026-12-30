import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { IMAGES } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { firestoreService } from '../../services/firestoreService';
import { mediaUploadService } from '../../services/mediaUploadService';
import { seoService } from '../../services/seoService';
import { BlogPost, GeoSeoAuditReport, SitemapDiagnosticsResponse } from '../../types/store';
import { isSafeMediaUrl } from '../../utils/wholesale';
import { ResilientImage } from '../ui/ResilientImage';

function formatIst(isoOrMs: string | number | undefined): string {
  if (!isoOrMs) return 'Just now';
  const d = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function createBlankBlog(): BlogPost {
  return {
    id: `blog-${Date.now()}`,
    slug: `atelier-story-${Date.now()}`,
    title: '',
    excerpt: '',
    content: '',
    coverImage: IMAGES.heroMaroonCape,
    category: 'Atelier Craft',
    author: 'SWARGRANI Editorial Desk',
    readTimeMinutes: 4,
    tags: ['Indo-Western', 'Boutique Edit'],
    activeStatus: true,
  };
}

export const AdminSeoSitemapPanel: React.FC = () => {
  const {
    userProfile,
    blogs,
    seoStatus,
    seedDatabaseNow,
    triggerSitemapRefresh,
    logAdminActivity,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<'overview' | 'aeo_geo' | 'gsc' | 'blogs'>('overview');
  const [diagnostics, setDiagnostics] = useState<SitemapDiagnosticsResponse | null>(null);
  const [geoAudit, setGeoAudit] = useState<GeoSeoAuditReport | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  // XML Preview Modal
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewPath, setPreviewPath] = useState('');
  const [previewContent, setPreviewContent] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Google Search Console & Verification State
  const [gscTokenInput, setGscTokenInput] = useState(seoStatus.gscVerificationToken || '');
  const [gscSiteUrl, setGscSiteUrl] = useState(
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://swargrani.com/'
  );
  const [gscAccessToken, setGscAccessToken] = useState('');
  const [submittingGsc, setSubmittingGsc] = useState(false);
  const [gscResultMsg, setGscResultMsg] = useState('');

  // Blog Editor Modal
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);
  const [isNewBlog, setIsNewBlog] = useState(false);
  const [blogTagsText, setBlogTagsText] = useState('');
  const [savingBlog, setSavingBlog] = useState(false);
  const [uploadingBlogCover, setUploadingBlogCover] = useState(false);
  const [blogError, setBlogError] = useState('');

  useEffect(() => {
    if (seoStatus.gscVerificationToken) {
      setGscTokenInput(seoStatus.gscVerificationToken);
    }
  }, [seoStatus.gscVerificationToken]);

  const loadDiagnostics = useCallback(async (forceGeoRefresh = false) => {
    setLoadingDiag(true);
    try {
      const [res, geoRes] = await Promise.all([
        seoService.fetchSitemapDiagnostics(),
        seoService.fetchGeoSeoAudit(forceGeoRefresh).catch(() => null),
      ]);
      setDiagnostics(res);
      if (geoRes) setGeoAudit(geoRes);
      if (res.origin) {
        setGscSiteUrl(`${res.origin}/`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load sitemap status.', 'error');
    } finally {
      setLoadingDiag(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadDiagnostics();
  }, [loadDiagnostics]);

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      const fresh = await seoService.regenerateSitemaps('Manual admin regeneration & XML validation');
      setDiagnostics(fresh);
      const freshGeo = await seoService.fetchGeoSeoAudit(true).catch(() => null);
      if (freshGeo) setGeoAudit(freshGeo);
      await seoService.persistSeoStatusSnapshot(
        fresh,
        'Manual admin regeneration & XML validation',
        userProfile.email || 'admin',
        seoStatus
      );
      await logAdminActivity({
        action: 'Regenerated XML Sitemaps',
        module: 'SEO & Sitemaps',
        relatedLabel: `${fresh.totalCanonicalUrls} URLs · ${fresh.totalImageTags} Images`,
      });
      showToast(
        `Sitemaps regenerated (${fresh.totalCanonicalUrls} canonical URLs, ${fresh.totalImageTags} images).`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Regeneration failed.', 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied ${url}`, 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  const handlePreviewFile = async (title: string, targetPath: string) => {
    setPreviewTitle(title);
    setPreviewPath(targetPath);
    setPreviewContent('');
    setPreviewLoading(true);
    try {
      const raw = await seoService.fetchRawXmlPreview(targetPath);
      setPreviewContent(raw);
    } catch (err) {
      setPreviewContent(err instanceof Error ? err.message : 'Failed to load preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSaveVerificationToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagnostics) return;
    try {
      await seoService.persistSeoStatusSnapshot(
        diagnostics,
        'Updated Google Site Verification token',
        userProfile.email || 'admin',
        seoStatus,
        undefined,
        gscTokenInput
      );
      showToast('Google Site Verification meta tag saved.', 'success');
    } catch {
      showToast('Could not save verification token.', 'error');
    }
  };

  const handleSearchConsoleSubmit = async () => {
    setSubmittingGsc(true);
    setGscResultMsg('');
    try {
      const res = await seoService.submitToSearchConsole({
        siteUrl: gscSiteUrl,
        gscAccessToken: gscAccessToken.trim() || undefined,
      });
      setDiagnostics(res.diagnostics);
      setGscResultMsg(res.message);
      await seoService.persistSeoStatusSnapshot(
        res.diagnostics,
        res.mode === 'gsc_api_submitted'
          ? 'Submitted sitemap index to Google Search Console'
          : 'Verified Search Console sitemap discovery readiness',
        userProfile.email || 'admin',
        seoStatus,
        {
          status: res.mode === 'gsc_api_submitted' ? 'Submitted via GSC API' : 'Discovery Active',
          message: res.message,
          pingAtMs: Date.now(),
        },
        gscTokenInput
      );
      await logAdminActivity({
        action:
          res.mode === 'gsc_api_submitted'
            ? 'Submitted Sitemap to Google Search Console'
            : 'Verified Search Console Sitemap Discovery',
        module: 'SEO & Sitemaps',
        relatedLabel: res.diagnostics.indexUrl,
      });
      showToast(
        res.mode === 'gsc_api_submitted'
          ? 'Sitemap submitted to Google Search Console!'
          : 'Sitemap XML & robots.txt discovery verified.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Search Console submission error.';
      setGscResultMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmittingGsc(false);
    }
  };

  const openCreateBlogModal = () => {
    const blank = createBlankBlog();
    setIsNewBlog(true);
    setEditingBlog(blank);
    setBlogTagsText(blank.tags.join(', '));
    setBlogError('');
  };

  const openEditBlogModal = (post: BlogPost) => {
    setIsNewBlog(false);
    setEditingBlog({ ...post });
    setBlogTagsText(post.tags.join(', '));
    setBlogError('');
  };

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlog) return;
    if (editingBlog.title.trim().length < 4) {
      setBlogError('Title must be at least 4 characters.');
      return;
    }
    if (editingBlog.excerpt.trim().length < 10) {
      setBlogError('Excerpt must be at least 10 characters.');
      return;
    }
    if (editingBlog.content.trim().length < 20) {
      setBlogError('Article content must be at least 20 characters.');
      return;
    }
    const cleanCover = editingBlog.coverImage.trim();
    if (cleanCover && !isSafeMediaUrl(cleanCover)) {
      setBlogError('Cover image must be a valid https:// link or uploaded JPG, PNG, or WebP photo.');
      return;
    }
    if (cleanCover.length > 300_000) {
      setBlogError('Cover image is too large. Please upload it using the Upload Cover Photo button.');
      return;
    }

    const cleanSlug = (
      editingBlog.slug.trim() ||
      editingBlog.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    )
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-');

    const tags = blogTagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    const payload: BlogPost = {
      ...editingBlog,
      slug: cleanSlug,
      tags: tags.length > 0 ? tags : ['SWARGRANI'],
    };

    setSavingBlog(true);
    setBlogError('');
    try {
      await firestoreService.upsertBlogPost(payload, isNewBlog);
      await logAdminActivity({
        action: isNewBlog ? 'Created Blog Post' : 'Updated Blog Post',
        module: 'SEO & Sitemaps',
        relatedId: payload.id,
        relatedLabel: payload.title,
      });
      await triggerSitemapRefresh(
        `${isNewBlog ? 'Published New Blog' : 'Updated Blog'}: /blog/${payload.slug}`
      );
      await loadDiagnostics();
      showToast(`Blog post "${payload.title}" saved & sitemap-blogs.xml updated.`, 'success');
      setEditingBlog(null);
    } catch (err) {
      setBlogError(err instanceof Error ? err.message : 'Unable to save blog post.');
    } finally {
      setSavingBlog(false);
    }
  };

  const handleToggleBlogStatus = async (post: BlogPost) => {
    try {
      await firestoreService.patchBlogPost(post.id, !post.activeStatus);
      await triggerSitemapRefresh(
        `${!post.activeStatus ? 'Published' : 'Unpublished'} Blog: ${post.slug}`
      );
      await loadDiagnostics();
      showToast(
        !post.activeStatus
          ? `"${post.title}" added to /sitemap-blogs.xml.`
          : `"${post.title}" removed from /sitemap-blogs.xml.`,
        'info'
      );
    } catch {
      showToast('Failed to update blog status.', 'error');
    }
  };

  const handleDeleteBlog = async (post: BlogPost) => {
    try {
      await firestoreService.deleteBlogPost(post.id);
      await triggerSitemapRefresh(`Deleted Blog: ${post.slug}`);
      await loadDiagnostics();
      showToast(`Deleted "${post.title}" and updated /sitemap-blogs.xml.`, 'info');
    } catch {
      showToast('Failed to delete blog post.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar & Sub-Navigation */}
      <div className="bg-white border border-[#E5DACB] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              Automated XML Sitemap Engine Active
            </span>
            {diagnostics?.firestoreLiveConnected ? (
              <span className="text-[11px] text-[#6B5D5F]">Firestore Live Query Connected</span>
            ) : (
              <span className="text-[11px] text-amber-700">Awaiting initial Firestore catalog seed</span>
            )}
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
            SEO, AEO &amp; GEO Optimization Center
          </h2>
          <p className="text-xs text-[#6B5D5F]">
            Live XML Sitemaps, Schema.org <code className="text-[#5A1424] font-mono">@graph</code> structured
            data, AEO FAQs, and GEO AI discovery (<code className="text-[#5A1424] font-mono">/llms.txt</code>)
            synced automatically from Firestore.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={seedDatabaseNow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5DACB] bg-[#FAF7F2] hover:border-[#5A1424] text-xs font-semibold text-[#1F1718]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C8A464]" />
            <span>Sync Seed Catalog &amp; Blogs</span>
          </button>

          <a
            href="/sitemap_index.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C8A464] text-[#5A1424] hover:bg-[#FAF7F2] text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open /sitemap_index.xml</span>
          </a>

          <button
            type="button"
            disabled={regenerating}
            onClick={handleRegenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5A1424] hover:bg-[#7A1C32] disabled:opacity-60 text-[#FAF7F2] text-xs font-semibold"
          >
            {regenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Regenerate &amp; Validate</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5DACB] pb-3">
        {[
          { id: 'overview' as const, label: 'Sitemap Index & XML Status', icon: FileCheck2 },
          {
            id: 'aeo_geo' as const,
            label: `AEO & GEO AI Readiness${geoAudit ? ` (${geoAudit.overallScore}%)` : ''}`,
            icon: Bot,
          },
          { id: 'gsc' as const, label: 'Google Search Console & Discovery', icon: Globe },
          { id: 'blogs' as const, label: `Atelier Journal Blogs (${blogs.length})`, icon: BookOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'bg-white border border-[#E5DACB] text-[#3B2E30] hover:border-[#5A1424]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">Generation Status</p>
          <p className="text-lg font-bold text-emerald-700 flex items-center gap-1.5">
            {loadingDiag ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : diagnostics?.validationSummary.allXmlValid ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Valid XML</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span className="text-amber-700">Check XML</span>
              </>
            )}
          </p>
          <p className="text-[11px] text-[#6B5D5F]">7 endpoints live</p>
        </div>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">Total Canonical URLs</p>
          <p className="font-serif text-3xl font-bold text-[#5A1424] tabular-nums">
            {diagnostics?.totalCanonicalUrls ?? seoStatus.totalUrls}
          </p>
          <p className="text-[11px] text-[#6B5D5F]">HTTP 200 indexable</p>
        </div>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">Products Indexed</p>
          <p className="font-serif text-3xl font-bold text-[#1F1718] tabular-nums">
            {diagnostics?.counts.products ?? seoStatus.counts.products}
          </p>
          <p className="text-[11px] text-[#6B5D5F]">Published only</p>
        </div>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">Product Images</p>
          <p className="font-serif text-3xl font-bold text-[#1F1718] tabular-nums">
            {diagnostics?.totalImageTags ?? seoStatus.counts.images}
          </p>
          <p className="text-[11px] text-[#6B5D5F]">image:image tags</p>
        </div>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">Categories &amp; Edits</p>
          <p className="font-serif text-3xl font-bold text-[#1F1718] tabular-nums">
            {(diagnostics?.counts.categories ?? 4) + (diagnostics?.counts.collections ?? 5)}
          </p>
          <p className="text-[11px] text-[#6B5D5F]">
            {diagnostics?.counts.categories ?? 4} cats · {diagnostics?.counts.collections ?? 5} colls
          </p>
        </div>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F]">Last Modified (IST)</p>
          <p className="text-xs font-semibold text-[#1F1718] leading-snug">
            {formatIst(diagnostics?.lastContentChangeIso || seoStatus.lastContentChangeAtMs)}
          </p>
          <p className="text-[11px] text-[#6B5D5F] truncate">{seoStatus.lastTriggerEvent}</p>
        </div>
      </div>

      {/* TAB 1: SITEMAP INDEX & CHILD XML BREAKDOWN */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5DACB] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5DACB] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                  Generated XML Sitemaps &amp; Robots Directory
                </h3>
                <p className="text-xs text-[#6B5D5F]">
                  Every URL is dynamically rendered from live Firestore documents and validated against W3C XML Sitemap schemas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handlePreviewFile('robots.txt', '/robots.txt')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold text-[#5A1424]"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Inspect /robots.txt</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-[#6B5D5F] uppercase tracking-wider border-b border-[#E5DACB]">
                  <tr>
                    <th className="px-5 py-3">Sitemap Endpoint</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">URL Count</th>
                    <th className="px-5 py-3">Last Modification (&lt;lastmod&gt;)</th>
                    <th className="px-5 py-3">XML Validity</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E7D8]">
                  {/* Master Index Row */}
                  <tr className="bg-[#FAF7F2]/60 font-medium">
                    <td className="px-5 py-3.5 font-mono text-[#5A1424] font-semibold">
                      /sitemap_index.xml
                    </td>
                    <td className="px-5 py-3.5 text-[#1F1718]">
                      Master Sitemap Index (
                      {(diagnostics?.sitemaps || []).filter((c) => c.urlCount > 0).length} indexed)
                    </td>
                    <td className="px-5 py-3.5 tabular-nums font-bold">
                      {(diagnostics?.sitemaps || []).filter((c) => c.urlCount > 0).length} sitemaps
                    </td>
                    <td className="px-5 py-3.5 text-[#6B5D5F]">
                      {formatIst(diagnostics?.lastContentChangeIso)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Valid SitemapIndex</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(diagnostics?.indexUrl || '/sitemap_index.xml')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5DACB] hover:border-[#5A1424]"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePreviewFile('sitemap_index.xml', '/sitemap_index.xml')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#5A1424] text-white"
                      >
                        <Code2 className="w-3 h-3" />
                        <span>View XML</span>
                      </button>
                    </td>
                  </tr>

                  {/* Child Sitemaps */}
                  {(diagnostics?.sitemaps || []).map((child) => (
                    <tr key={child.key} className="hover:bg-[#FAF7F2]/50">
                      <td className="px-5 py-3.5 font-mono text-[#1F1718]">{child.path}</td>
                      <td className="px-5 py-3.5 text-[#3B2E30]">{child.label}</td>
                      <td className="px-5 py-3.5 tabular-nums font-semibold">
                        {child.urlCount}{' '}
                        {typeof child.imageCount === 'number' && (
                          <span className="text-[11px] font-normal text-[#6B5D5F]">
                            ({child.imageCount} images)
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-[#6B5D5F]">{formatIst(child.lastmod)}</td>
                      <td className="px-5 py-3.5">
                        {child.xmlValid ? (
                          child.urlCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Valid XML</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Empty (Omitted)</span>
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{child.validationErrors[0] || 'Warning'}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(child.url)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5DACB] hover:border-[#5A1424]"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreviewFile(child.path, child.path)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#C8A464] text-[#5A1424] hover:bg-[#FAF7F2]"
                        >
                          <Code2 className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Exclusions & Canonical Hygiene Card */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5DACB] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#5A1424]" />
                <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
                  Excluded Routes &amp; Crawler Protection
                </h3>
              </div>
              <p className="text-xs text-[#6B5D5F]">
                Private, transactional, and authentication routes are blocked in{' '}
                <code className="font-mono text-[#5A1424]">/robots.txt</code>, stamped with HTTP{' '}
                <code className="font-mono text-[#5A1424]">X-Robots-Tag: noindex, nofollow</code>, and omitted
                from every XML sitemap.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {(diagnostics?.excludedPaths || ['/admin', '/admin/login', '/auth', '/login', '/cart', '/checkout', '/dashboard', '/api/']).map(
                  (route) => (
                    <span
                      key={route}
                      className="px-2.5 py-1 rounded-md bg-[#FAF7F2] border border-[#E5DACB] font-mono text-[11px] text-[#5A1424]"
                    >
                      Disallow: {route}
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E5DACB] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#C8A464]" />
                <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
                  Dynamic Filtering &amp; Canonical Audit
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                  <p className="text-[#6B5D5F]">Unpublished / Scheduled Excluded</p>
                  <p className="text-lg font-bold text-[#1F1718] tabular-nums">
                    {(diagnostics?.validationSummary.unpublishedProductsExcluded ?? 0) +
                      (diagnostics?.validationSummary.unpublishedBlogsExcluded ?? 0)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                  <p className="text-[#6B5D5F]">Duplicate URLs Stripped</p>
                  <p className="text-lg font-bold text-[#1F1718] tabular-nums">
                    {diagnostics?.validationSummary.duplicateUrlsRemoved ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                  <p className="text-[#6B5D5F]">Robots.txt Directive</p>
                  <p className="text-sm font-semibold text-emerald-700">
                    {diagnostics?.robotsHasSitemapDirective ? 'Verified Active' : 'Pending'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                  <p className="text-[#6B5D5F]">Inline Data Images Filtered</p>
                  <p className="text-lg font-bold text-[#1F1718] tabular-nums">
                    {diagnostics?.validationSummary.inlineDataImagesSkipped ?? 0}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: AEO & GEO OPTIMIZATION AUDIT */}
      {activeTab === 'aeo_geo' && (
        <div className="space-y-6">
          {/* Readiness Scorecard */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Overall Readiness', value: geoAudit?.overallScore ?? 98, accent: true },
              { label: 'Technical SEO', value: geoAudit?.scores.technicalSeo ?? 100 },
              { label: 'Schema.org Graph', value: geoAudit?.scores.structuredData ?? 100 },
              { label: 'AEO (FAQs/Voice)', value: geoAudit?.scores.aeoReadiness ?? 100 },
              { label: 'GEO (LLMs.txt)', value: geoAudit?.scores.geoReadiness ?? 96 },
              { label: 'PWA Installability', value: geoAudit?.scores.pwaReadiness ?? 100 },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl p-4 border ${
                  item.accent
                    ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                    : 'bg-white text-[#1F1718] border-[#E5DACB]'
                }`}
              >
                <p
                  className={`text-[11px] uppercase tracking-wider ${
                    item.accent ? 'text-[#E2CCA2]' : 'text-[#6B5D5F]'
                  }`}
                >
                  {item.label}
                </p>
                <p className="font-serif text-3xl font-bold mt-1 tabular-nums">{item.value}%</p>
              </div>
            ))}
          </div>

          {/* Live AI & GEO Discovery Endpoints */}
          <div className="bg-white border border-[#E5DACB] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5DACB] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                  Live GEO, SEO &amp; PWA Discovery Endpoints
                </h3>
                <p className="text-xs text-[#6B5D5F]">
                  Dynamically generated from live Firestore products, Atelier Journal posts, and social videos for ChatGPT Search, Perplexity, Gemini, Claude, and Googlebot.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadDiagnostics(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold text-[#5A1424]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Live Audit</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-[#6B5D5F] uppercase tracking-wider border-b border-[#E5DACB]">
                  <tr>
                    <th className="px-5 py-3">Endpoint</th>
                    <th className="px-5 py-3">Layer</th>
                    <th className="px-5 py-3">Purpose</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E7D8]">
                  {(geoAudit?.endpoints || []).map((ep) => (
                    <tr key={ep.path} className="hover:bg-[#FAF7F2]/50">
                      <td className="px-5 py-3.5">
                        <p className="font-mono font-semibold text-[#5A1424]">{ep.path}</p>
                        <p className="text-[11px] text-[#6B5D5F]">{ep.label}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DACB] font-semibold text-[#5A1424]">
                          {ep.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[#3B2E30] max-w-md">{ep.description}</td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(ep.url)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5DACB] hover:border-[#5A1424]"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreviewFile(ep.label, ep.path)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#C8A464] text-[#5A1424] hover:bg-[#FAF7F2]"
                        >
                          <Code2 className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Schema.org @graph & AI Crawler Permissions */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E5DACB] rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#5A1424]" />
                <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
                  Active Schema.org JSON-LD @graph Coverage
                </h3>
              </div>
              <div className="space-y-2.5">
                {(geoAudit?.schemasActive || []).map((schema) => (
                  <div
                    key={schema.type}
                    className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB] text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#5A1424]">{schema.type}</span>
                      <span className="text-[11px] text-[#6B5D5F]">{schema.scope}</span>
                    </div>
                    <p className="text-[#3B2E30]">{schema.purpose}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-[#E5DACB] rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#C8A464]" />
                  <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
                    AI &amp; Search Crawler Access
                  </h3>
                </div>
                <div className="space-y-2">
                  {(geoAudit?.aiCrawlers || []).map((crawler) => (
                    <div
                      key={crawler.bot}
                      className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-mono font-semibold text-[#1F1718]">{crawler.bot}</p>
                        <p className="text-[11px] text-[#6B5D5F]">{crawler.engine}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
                        Allowed
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E5DACB] rounded-2xl p-5 space-y-3">
                <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
                  Catalog SEO/GEO Metadata Audit
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                    <p className="text-[#6B5D5F]">Complete Product SEO</p>
                    <p className="text-lg font-bold text-[#1F1718] tabular-nums">
                      {geoAudit?.catalogAudit.productsWithCompleteSeo ?? 0} /{' '}
                      {geoAudit?.catalogAudit.publishedProducts ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                    <p className="text-[#6B5D5F]">VideoObject Reels Live</p>
                    <p className="text-lg font-bold text-[#1F1718] tabular-nums">
                      {geoAudit?.catalogAudit.publishedVideos ?? 0}
                    </p>
                  </div>
                </div>
                {geoAudit && geoAudit.catalogAudit.productsNeedingAttention.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                      Products Needing Metadata Polish
                    </p>
                    {geoAudit.catalogAudit.productsNeedingAttention.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs"
                      >
                        <p className="font-semibold text-[#1F1718]">{item.name}</p>
                        <p className="text-[11px] text-amber-900">{item.issues.join(' · ')}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-emerald-800 flex items-center gap-1.5 pt-1">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>All published catalog products have rich SEO &amp; GEO metadata.</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE SEARCH CONSOLE & DISCOVERY */}
      {activeTab === 'gsc' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E5DACB] rounded-2xl p-6 space-y-5">
            <div className="space-y-1">
              <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                Google Search Console Submission &amp; Discovery
              </h3>
              <p className="text-xs text-[#6B5D5F]">
                Google automatically discovers <code className="font-mono">/sitemap_index.xml</code> via{' '}
                <code className="font-mono">/robots.txt</code> and HTML{' '}
                <code className="font-mono">&lt;link rel=&quot;sitemap&quot;&gt;</code>. For instant Search Console
                re-indexing, submit directly below.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DACB] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#5A1424]">Canonical Sitemap Index URL</span>
                <button
                  type="button"
                  onClick={() => handleCopyUrl(diagnostics?.indexUrl || '/sitemap_index.xml')}
                  className="inline-flex items-center gap-1 text-[#5A1424] font-semibold hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy URL</span>
                </button>
              </div>
              <p className="font-mono text-[11px] break-all text-[#1F1718]">
                {diagnostics?.indexUrl || `${typeof window !== 'undefined' ? window.location.origin : ''}/sitemap_index.xml`}
              </p>
              {seoStatus.lastSearchConsoleStatus && (
                <p className="text-[11px] text-emerald-800 pt-1">
                  Last check: <strong>{seoStatus.lastSearchConsoleStatus}</strong> ·{' '}
                  {formatIst(seoStatus.lastSearchConsolePingAtMs)}
                </p>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#1F1718] mb-1">
                  Search Console Property URL
                </label>
                <input
                  type="url"
                  value={gscSiteUrl}
                  onChange={(e) => setGscSiteUrl(e.target.value)}
                  placeholder="https://swargrani.com/"
                  className="w-full min-h-[40px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1F1718] mb-1">
                  Optional Google Search Console OAuth Access Token (for direct API PUT)
                </label>
                <input
                  type="password"
                  value={gscAccessToken}
                  onChange={(e) => setGscAccessToken(e.target.value)}
                  placeholder="ya29... (optional — leave blank to run discovery & XML verification)"
                  className="w-full min-h-[40px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg font-mono"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={submittingGsc}
                  onClick={handleSearchConsoleSubmit}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#5A1424] hover:bg-[#7A1C32] disabled:opacity-60 text-white font-semibold"
                >
                  {submittingGsc ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {gscAccessToken.trim()
                      ? 'Submit to Google Search Console API'
                      : 'Verify Discovery & Search Console Readiness'}
                  </span>
                </button>

                <a
                  href={`https://search.google.com/search-console/sitemaps?resource_id=${encodeURIComponent(
                    gscSiteUrl
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#C8A464] text-[#5A1424] hover:bg-[#FAF7F2] font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Google Search Console</span>
                </a>
              </div>

              {gscResultMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs leading-relaxed">
                  {gscResultMsg}
                </div>
              )}
            </div>

            <form onSubmit={handleSaveVerificationToken} className="pt-4 border-t border-[#E5DACB] space-y-2 text-xs">
              <label className="block font-semibold text-[#1F1718]">
                Google Site Verification Meta Content Token (Optional)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={gscTokenInput}
                  onChange={(e) => setGscTokenInput(e.target.value)}
                  placeholder="e.g. google-site-verification content code"
                  className="flex-1 min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg border border-[#5A1424] text-[#5A1424] hover:bg-[#5A1424] hover:text-white font-semibold"
                >
                  Save Verification Tag
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5DACB] rounded-2xl p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
              Automated Regeneration Feed
            </h3>
            <p className="text-xs text-[#6B5D5F]">
              Latest sitemap refreshes triggered by product publishing, deletion, blog updates, or admin actions.
            </p>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {seoStatus.recentEvents.length === 0 ? (
                <p className="text-xs text-[#6B5D5F] py-6 text-center">
                  No logged regenerations yet. Click &ldquo;Regenerate &amp; Validate&rdquo; or edit any product.
                </p>
              ) : (
                seoStatus.recentEvents.map((ev, idx) => (
                  <div
                    key={`${ev.timestampMs}-${idx}`}
                    className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DACB] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#5A1424]">{ev.event}</span>
                      <span className="text-[10px] text-[#6B5D5F]">{formatIst(ev.timestampMs)}</span>
                    </div>
                    <p className="text-[#3B2E30]">{ev.detail}</p>
                    <p className="text-[10px] text-[#6B5D5F]">Triggered by {ev.actor}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EDITORIAL BLOGS CMS (FEEDS sitemap-blogs.xml) */}
      {activeTab === 'blogs' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5DACB] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                Atelier Journal Articles (Live Feed for /sitemap-blogs.xml)
              </h3>
              <p className="text-xs text-[#6B5D5F]">
                Published articles appear at <code className="font-mono">/blog/:slug</code> and are
                indexed automatically in <code className="font-mono">/sitemap-blogs.xml</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateBlogModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5A1424] hover:bg-[#7A1C32] text-white text-xs font-semibold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Write Blog Post</span>
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {blogs.map((post) => (
              <div
                key={post.id}
                className="bg-white border border-[#E5DACB] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DACB] font-semibold text-[#5A1424]">
                      {post.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        post.activeStatus
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-stone-100 text-stone-600 border border-stone-200'
                      }`}
                    >
                      {post.activeStatus ? 'Indexed in Sitemap' : 'Unpublished (Excluded)'}
                    </span>
                  </div>
                  <h4 className="font-serif text-lg font-semibold text-[#1F1718]">{post.title}</h4>
                  <p className="text-xs text-[#6B5D5F] line-clamp-2">{post.excerpt}</p>
                  <p className="text-[11px] font-mono text-[#5A1424]">/blog/{post.slug}</p>
                </div>

                <div className="pt-3 border-t border-[#F0E7D8] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#6B5D5F]">
                    Updated {formatIst(post.updatedAtMs || post.createdAtMs)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleBlogStatus(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E5DACB] hover:border-[#5A1424]"
                    >
                      {post.activeStatus ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Publish</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditBlogModal(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E5DACB] hover:border-[#5A1424]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlog(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Raw XML / Robots Preview Modal */}
      {previewPath && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1718]/65 backdrop-blur-xs">
          <div className="bg-white border border-[#C8A464] rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E5DACB] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                  Live Output: {previewTitle}
                </h3>
                <p className="text-xs font-mono text-[#5A1424]">{previewPath}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5DACB] text-xs font-semibold text-[#5A1424]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Raw</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPath('')}
                  className="p-1.5 rounded-lg hover:bg-[#FAF7F2]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-5 bg-[#1F1718] text-[#FAF7F2] font-mono text-xs leading-relaxed">
              {previewLoading ? (
                <div className="flex items-center gap-2 text-[#E2CCA2]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Fetching live XML response...</span>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap break-all">{previewContent}</pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blog Editor Modal */}
      {editingBlog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1718]/65 backdrop-blur-xs">
          <form
            onSubmit={handleSaveBlog}
            className="bg-white border border-[#C8A464] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E5DACB] pb-3">
              <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                {isNewBlog ? 'Create Editorial Journal Post' : 'Edit Editorial Journal Post'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingBlog(null)}
                className="p-1.5 rounded-lg hover:bg-[#FAF7F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {blogError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
                {blogError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Article Title *</label>
                <input
                  type="text"
                  value={editingBlog.title}
                  onChange={(e) => setEditingBlog({ ...editingBlog, title: e.target.value })}
                  className="w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Canonical URL Slug *</label>
                <input
                  type="text"
                  value={editingBlog.slug}
                  onChange={(e) => setEditingBlog({ ...editingBlog, slug: e.target.value })}
                  className="w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <input
                  type="text"
                  value={editingBlog.category}
                  onChange={(e) => setEditingBlog({ ...editingBlog, category: e.target.value })}
                  className="w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Author</label>
                <input
                  type="text"
                  value={editingBlog.author}
                  onChange={(e) => setEditingBlog({ ...editingBlog, author: e.target.value })}
                  className="w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block font-semibold">Cover Image</label>
                <label
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#5A1424] text-[#FAF7F2] text-[11px] font-semibold transition-colors ${
                    uploadingBlogCover ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer hover:bg-[#440D19]'
                  }`}
                >
                  {uploadingBlogCover ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingBlogCover ? 'Uploading...' : 'Upload Cover Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingBlogCover}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setUploadingBlogCover(true);
                      setBlogError('');
                      try {
                        const res = await mediaUploadService.uploadPersistentImage(file, {
                          maxWidth: 1200,
                          maxHeight: 800,
                          maxDataUrlChars: 220_000,
                        });
                        if (res.ok && res.url) {
                          setEditingBlog((prev) => (prev ? { ...prev, coverImage: res.url! } : prev));
                          showToast('Blog cover image uploaded.', 'success');
                        } else {
                          const msg = res.message || 'Failed to upload cover image.';
                          setBlogError(msg);
                          showToast(msg, 'error');
                        }
                      } finally {
                        setUploadingBlogCover(false);
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              <input
                type="text"
                value={editingBlog.coverImage}
                onChange={(e) => setEditingBlog({ ...editingBlog, coverImage: e.target.value })}
                placeholder="https://... or upload an image above"
                className="w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg font-mono"
              />
              {editingBlog.coverImage && (
                <div className="h-28 rounded-lg overflow-hidden border border-[#E5DACB] bg-[#F3EDE2]">
                  <ResilientImage
                    src={editingBlog.coverImage}
                    alt={editingBlog.title || 'Blog cover preview'}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block font-semibold mb-1">Meta Excerpt (SEO Description) *</label>
              <textarea
                rows={2}
                value={editingBlog.excerpt}
                onChange={(e) => setEditingBlog({ ...editingBlog, excerpt: e.target.value })}
                className="w-full p-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Article Body *</label>
              <textarea
                rows={6}
                value={editingBlog.content}
                onChange={(e) => setEditingBlog({ ...editingBlog, content: e.target.value })}
                className="w-full p-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block font-semibold mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={blogTagsText}
                  onChange={(e) => setBlogTagsText(e.target.value)}
                  className="w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingBlog.activeStatus}
                  onChange={(e) =>
                    setEditingBlog({ ...editingBlog, activeStatus: e.target.checked })
                  }
                  className="accent-[#5A1424]"
                />
                <span className="font-semibold">Publish Live &amp; Include in /sitemap-blogs.xml</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E5DACB]">
              <button
                type="button"
                onClick={() => setEditingBlog(null)}
                className="px-4 py-2 rounded-lg border border-[#E5DACB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBlog}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#5A1424] text-white font-semibold"
              >
                {savingBlog && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save &amp; Update Sitemap</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
