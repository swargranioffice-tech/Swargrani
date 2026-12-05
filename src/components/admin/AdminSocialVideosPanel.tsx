import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Instagram,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { socialVideoService } from '../../services/socialVideoService';
import { SocialVideoItem, SocialVideoPlatform } from '../../types/store';
import {
  detectSocialPlatformFromUrl,
  parseOfficialMetaVideoUrl,
} from '../../utils/socialVideoEmbed';

interface FormState {
  id?: string;
  platform: SocialVideoPlatform;
  videoUrl: string;
  title: string;
  description: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
}

const EMPTY_FORM: FormState = {
  platform: 'instagram',
  videoUrl: '',
  title: '',
  description: '',
  featured: false,
  published: true,
  sortOrder: 1,
};

export const AdminSocialVideosPanel: React.FC = () => {
  const { showToast, logAdminActivity } = useStore();
  const [videos, setVideos] = useState<SocialVideoItem[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [filterPlatform, setFilterPlatform] = useState<'all' | SocialVideoPlatform>('all');

  useEffect(() => {
    return socialVideoService.subscribeAllVideosAdmin(setVideos);
  }, []);

  const parsedPreview = useMemo(() => {
    if (!form.videoUrl.trim()) return null;
    return parseOfficialMetaVideoUrl(form.videoUrl, form.platform);
  }, [form.videoUrl, form.platform]);

  const stats = useMemo(() => {
    const publishedCount = videos.filter((v) => v.published).length;
    const instagramCount = videos.filter((v) => v.platform === 'instagram').length;
    const facebookCount = videos.filter((v) => v.platform === 'facebook').length;
    const featuredCount = videos.filter((v) => v.featured).length;
    return {
      total: videos.length,
      publishedCount,
      instagramCount,
      facebookCount,
      featuredCount,
    };
  }, [videos]);

  const filteredList = useMemo(() => {
    if (filterPlatform === 'all') return videos;
    return videos.filter((v) => v.platform === filterPlatform);
  }, [videos, filterPlatform]);

  const handleUrlChange = (rawUrl: string) => {
    const detected = detectSocialPlatformFromUrl(rawUrl);
    setForm((prev) => ({
      ...prev,
      videoUrl: rawUrl,
      platform: detected ?? prev.platform,
    }));
  };

  const resetForm = () => {
    setForm({
      ...EMPTY_FORM,
      sortOrder: videos.length + 1,
    });
    setIsEditing(false);
  };

  const handleStartEdit = (video: SocialVideoItem) => {
    setForm({
      id: video.id,
      platform: video.platform,
      videoUrl: video.videoUrl,
      title: video.title,
      description: video.description,
      featured: video.featured,
      published: video.published,
      sortOrder: video.sortOrder,
    });
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = form.title.trim();
    if (trimmedTitle.length < 2) {
      showToast('Please enter a video title (at least 2 characters).', 'error');
      return;
    }

    const validation = parseOfficialMetaVideoUrl(form.videoUrl, form.platform);
    if (!validation.ok || !validation.canonicalUrl || !validation.platform) {
      showToast(validation.error || 'Please enter a valid Instagram or Facebook video URL.', 'error');
      return;
    }

    setSaving(true);
    try {
      const savedId = await socialVideoService.upsertSocialVideo(
        {
          id: form.id,
          title: trimmedTitle,
          description: form.description.trim(),
          platform: validation.platform,
          videoUrl: validation.canonicalUrl,
          embedKind: validation.embedKind || 'video',
          featured: form.featured,
          published: form.published,
          sortOrder: Number(form.sortOrder) || 0,
        },
        !isEditing
      );

      // Keep single featured spotlight if newly marked featured
      if (form.featured) {
        await socialVideoService.setFeaturedVideo(savedId, true, videos);
      }

      await logAdminActivity({
        action: isEditing ? 'Update Social Video' : 'Add Social Video',
        module: 'Social Video Gallery',
        relatedId: savedId,
        relatedLabel: trimmedTitle,
        updatedValue: `${validation.platform} · ${form.published ? 'Published' : 'Draft'}${
          form.featured ? ' · Featured' : ''
        }`,
      });

      showToast(
        isEditing
          ? 'Video updated in Watch Our Latest Videos gallery.'
          : 'Video added to Watch Our Latest Videos gallery.',
        'success'
      );
      resetForm();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save video right now.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (video: SocialVideoItem) => {
    try {
      const nextState = !video.published;
      await socialVideoService.togglePublished(video.id, nextState);
      await logAdminActivity({
        action: nextState ? 'Publish Social Video' : 'Unpublish Social Video',
        module: 'Social Video Gallery',
        relatedId: video.id,
        relatedLabel: video.title,
      });
      showToast(
        nextState ? `"${video.title}" is now live on the homepage.` : `"${video.title}" moved to draft.`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update publish status.', 'error');
    }
  };

  const handleToggleFeatured = async (video: SocialVideoItem) => {
    try {
      const nextFeatured = !video.featured;
      await socialVideoService.setFeaturedVideo(video.id, nextFeatured, videos);
      await logAdminActivity({
        action: nextFeatured ? 'Feature Social Video' : 'Unfeature Social Video',
        module: 'Social Video Gallery',
        relatedId: video.id,
        relatedLabel: video.title,
      });
      showToast(
        nextFeatured
          ? `"${video.title}" is now the Featured Video spotlight.`
          : `"${video.title}" removed from featured spotlight.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update featured state.', 'error');
    }
  };

  const handleDelete = async (video: SocialVideoItem) => {
    try {
      await socialVideoService.deleteSocialVideo(video.id);
      await logAdminActivity({
        action: 'Delete Social Video',
        module: 'Social Video Gallery',
        relatedId: video.id,
        relatedLabel: video.title,
      });
      if (form.id === video.id) resetForm();
      setDeleteConfirmId(null);
      showToast(`Deleted "${video.title}".`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete video.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Live KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Videos', value: stats.total },
          { label: 'Published Live', value: stats.publishedCount },
          { label: 'Instagram Reels', value: stats.instagramCount },
          { label: 'Facebook Videos', value: stats.facebookCount },
          { label: 'Featured Spotlight', value: stats.featuredCount },
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-white border border-[#E5DACB] rounded-xl p-4"
          >
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#6B5D5F]">
              {metric.label}
            </p>
            <p className="font-serif text-2xl font-semibold text-[#1F1718] mt-1 tabular-nums">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Add / Edit Video Form */}
      <div className="bg-white border border-[#E5DACB] rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1F1718] flex items-center gap-2">
              <Film className="w-5 h-5 text-[#5A1424]" />
              <span>{isEditing ? 'Edit Instagram / Facebook Embed' : 'Embed Instagram or Facebook HTML / Link'}</span>
            </h2>
            <p className="text-xs text-[#6B5D5F] mt-0.5">
              Paste the official embed HTML code copied from Instagram or Facebook (&lt;iframe&gt;, &lt;blockquote&gt;, or &lt;div class=&quot;fb-video&quot;&gt;) OR a direct Reel/Post URL. Safe official Meta embeds display live on Page 1.
            </p>
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] text-xs font-medium text-[#6B5D5F] hover:text-[#1F1718]"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3B2E30] mb-1.5">
                  Platform
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'instagram', label: 'Instagram Reel' },
                      { id: 'facebook', label: 'Facebook Video' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, platform: opt.id }))}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                        form.platform === opt.id
                          ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                          : 'bg-[#FAF7F2] text-[#3B2E30] border-[#E5DACB] hover:border-[#C8A464]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="video-sort-order"
                  className="block text-xs font-semibold text-[#3B2E30] mb-1.5"
                >
                  Display Order
                </label>
                <input
                  id="video-sort-order"
                  type="number"
                  min={0}
                  max={9999}
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DACB] bg-[#FAF7F2] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="social-video-url"
                className="block text-xs font-semibold text-[#3B2E30] mb-1.5"
              >
                Instagram / Facebook Embed HTML Code or Direct Link *
              </label>
              <textarea
                id="social-video-url"
                required
                rows={3}
                value={form.videoUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder={
                  form.platform === 'instagram'
                    ? 'Paste <blockquote class="instagram-media" ...> embed HTML OR https://www.instagram.com/reel/CODE/'
                    : 'Paste <iframe src="https://www.facebook.com/plugins/..."> embed HTML OR https://www.facebook.com/reel/ID'
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DACB] bg-[#FAF7F2] text-xs font-mono resize-y"
              />
              {parsedPreview && !parsedPreview.ok && (
                <p className="text-xs text-[#8B1E2B] mt-1.5">{parsedPreview.error}</p>
              )}
              {parsedPreview && parsedPreview.ok && (
                <p className="text-xs text-[#1E6B45] mt-1.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {parsedPreview.extractedFromHtml
                      ? `Embed HTML safely parsed -> Official ${
                          parsedPreview.platform === 'instagram' ? 'Instagram' : 'Facebook'
                        } ${parsedPreview.embedKind === 'post' ? 'Post' : 'Video/Reel'} ready.`
                      : `Valid official ${
                          parsedPreview.platform === 'instagram' ? 'Instagram' : 'Facebook'
                        } ${parsedPreview.embedKind === 'post' ? 'Post' : 'Video/Reel'} link detected.`}
                  </span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="social-video-title"
                className="block text-xs font-semibold text-[#3B2E30] mb-1.5"
              >
                Video Title *
              </label>
              <input
                id="social-video-title"
                type="text"
                required
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Festive Zardozi Anarkali Drape Showcase"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DACB] bg-[#FAF7F2] text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="social-video-desc"
                className="block text-xs font-semibold text-[#3B2E30] mb-1.5"
              >
                Description
              </label>
              <textarea
                id="social-video-desc"
                rows={3}
                maxLength={500}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Describe the outfit, fabric work, or occasion featured in this reel..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DACB] bg-[#FAF7F2] text-sm resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1718] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm((prev) => ({ ...prev, published: e.target.checked }))}
                  className="w-4 h-4 accent-[#5A1424]"
                />
                <span>Publish on Homepage immediately</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1718] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((prev) => ({ ...prev, featured: e.target.checked }))}
                  className="w-4 h-4 accent-[#5A1424]"
                />
                <span>Mark as Featured Spotlight Video</span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-60 text-[#FAF7F2] text-xs font-semibold tracking-[0.04em] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {saving ? 'Saving...' : isEditing ? 'Save Video Changes' : 'Add Video to Gallery'}
                </span>
              </button>
            </div>
          </div>

          {/* Live Official Embed Preview */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-[#3B2E30] mb-1.5">
              Official Meta Embed Preview
            </p>
            <div className="rounded-xl border border-[#E5DACB] bg-[#FAF7F2] overflow-hidden min-h-[300px] flex flex-col justify-center">
              {parsedPreview?.ok && parsedPreview.embedSrc ? (
                <iframe
                  key={parsedPreview.embedSrc}
                  src={parsedPreview.embedSrc}
                  title="Meta video preview"
                  loading="lazy"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-[360px] border-0 bg-[#1A090E]"
                />
              ) : (
                <div className="p-6 text-center space-y-2 text-[#6B5D5F]">
                  <Film className="w-8 h-8 mx-auto text-[#C8A464]" />
                  <p className="text-xs font-medium text-[#1F1718]">
                    Paste a valid Instagram or Facebook video link
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    Supports <code className="text-[#5A1424]">instagram.com/reel/...</code>,{' '}
                    <code className="text-[#5A1424]">instagram.com/p/...</code>,{' '}
                    <code className="text-[#5A1424]">facebook.com/reel/...</code>,{' '}
                    <code className="text-[#5A1424]">facebook.com/watch/?v=...</code>, and{' '}
                    <code className="text-[#5A1424]">fb.watch/...</code>.
                  </p>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* Existing Videos Directory */}
      <div className="bg-white border border-[#E5DACB] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
              Managed Video Library ({filteredList.length})
            </h3>
            <p className="text-xs text-[#6B5D5F]">
              Publish, feature, edit, or delete links displayed in &ldquo;Watch Our Latest Videos&rdquo;.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-[#FAF7F2] border border-[#E5DACB]">
            {(['all', 'instagram', 'facebook'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setFilterPlatform(plat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  filterPlatform === plat
                    ? 'bg-[#5A1424] text-[#FAF7F2]'
                    : 'text-[#6B5D5F] hover:text-[#1F1718]'
                }`}
              >
                {plat === 'all' ? 'All' : plat}
              </button>
            ))}
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#6B5D5F] border border-dashed border-[#E5DACB] rounded-xl">
            No social videos added yet. Use the form above to add your first Instagram Reel or Facebook Video.
          </div>
        ) : (
          <div className="divide-y divide-[#E9DFD0]">
            {filteredList.map((video) => (
              <div
                key={video.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5D5F]">
                    <span className="font-semibold text-[#5A1424] inline-flex items-center gap-1">
                      {video.platform === 'instagram' ? (
                        <>
                          <Instagram className="w-3.5 h-3.5" />
                          <span>Instagram Reel</span>
                        </>
                      ) : (
                        <span>Facebook Video</span>
                      )}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        video.published ? 'text-[#1E6B45]' : 'text-[#8B5E1A]'
                      }`}
                    >
                      {video.published ? 'Published' : 'Draft'}
                    </span>
                    {video.featured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#8B6B32] inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-[#C8A464] text-[#C8A464]" />
                          <span>Featured</span>
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Order #{video.sortOrder}</span>
                  </div>

                  <p className="font-serif text-lg font-semibold text-[#1F1718] truncate">
                    {video.title}
                  </p>
                  {video.description && (
                    <p className="text-xs text-[#6B5D5F] line-clamp-2 max-w-2xl">
                      {video.description}
                    </p>
                  )}
                  <a
                    href={video.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#5A1424] hover:underline break-all"
                  >
                    <span>{video.videoUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(video)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      video.featured
                        ? 'bg-[#F3EDE2] border-[#C8A464] text-[#8B6B32]'
                        : 'border-[#E5DACB] text-[#3B2E30] hover:border-[#C8A464]'
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        video.featured ? 'fill-[#C8A464] text-[#C8A464]' : ''
                      }`}
                    />
                    <span>{video.featured ? 'Featured' : 'Set Featured'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTogglePublished(video)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-xs font-medium text-[#3B2E30]"
                  >
                    {video.published ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Unpublish</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#1E6B45]" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartEdit(video)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-xs font-medium text-[#3B2E30]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  {deleteConfirmId === video.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(video)}
                        className="px-3 py-1.5 rounded-lg bg-[#8B1E2B] text-white text-xs font-semibold"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E5DACB] text-xs text-[#6B5D5F]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(video.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] hover:border-[#8B1E2B] hover:text-[#8B1E2B] text-xs font-medium text-[#6B5D5F]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
