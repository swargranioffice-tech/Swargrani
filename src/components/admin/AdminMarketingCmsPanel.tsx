import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { adminService } from '../../services/adminService';
import { mediaUploadService } from '../../services/mediaUploadService';
import {
  BannerItem,
  Coupon,
  CouponCustomerGroup,
  StoreSettings,
} from '../../types/store';
import { isSafeMediaUrl } from '../../utils/wholesale';
import { ResilientImage } from '../ui/ResilientImage';

const CAMPAIGN_TAGS = [
  'Festive Sale',
  'Diwali Collection',
  'Wedding Season',
  'New Customer Offer',
  'First Order Discount',
  'Clearance Sale',
];

const CATEGORY_OPTIONS = [
  { value: 'stitched-suits', label: 'Stitched Suits' },
  { value: 'unstitched-suits', label: 'Unstitched Suits' },
  { value: 'indo-western', label: 'Indo-Western' },
  { value: 'designer-suits', label: 'Designer Suits' },
  { value: 'party-wear', label: 'Party Wear' },
  { value: 'festive-collection', label: 'Festive Collection' },
  { value: 'casual-wear', label: 'Casual Wear' },
];

function toDateInput(ms?: number): string {
  if (!ms) return '';
  return new Date(ms).toISOString().slice(0, 10);
}

export const AdminMarketingCmsPanel: React.FC<{
  mode: 'coupons' | 'banners';
  coupons: Coupon[];
  banners: BannerItem[];
}> = ({ mode, coupons, banners }) => {
  const { userProfile, storeSettings, logAdminActivity, showToast } = useStore();
  const isSuperAdmin = userProfile.adminRole === 'Super Admin';

  // --- Coupon Editor States ---
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [savingCoupon, setSavingCoupon] = useState(false);

  // --- Banner Editor States ---
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [uploadingBanners, setUploadingBanners] = useState(false);
  const [uploadingSingleBanner, setUploadingSingleBanner] = useState(false);

  // --- Storefront Homepage Section Toggle States ---
  const [cmsSettings, setCmsSettings] = useState<StoreSettings>(storeSettings);
  const [savingCms, setSavingCms] = useState(false);

  const openBlankCoupon = () => {
    setEditingCoupon({
      code: '',
      discountType: 'percent',
      value: 15,
      minOrderInr: 4999,
      maxDiscountInr: 3000,
      eligibleCustomerGroup: 'all',
      campaignTag: 'Festive Sale',
      description: 'Festive atelier savings on handcrafted ensembles.',
      active: true,
      usedCount: 0,
    });
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon || !editingCoupon.code.trim()) return;
    setSavingCoupon(true);
    try {
      await adminService.upsertCouponAdmin(editingCoupon);
      await logAdminActivity({
        action: 'Saved Coupon',
        module: 'Coupons',
        relatedId: editingCoupon.code.toUpperCase(),
        relatedLabel: `${editingCoupon.code.toUpperCase()} (${editingCoupon.campaignTag || 'Promo'})`,
        updatedValue: `${editingCoupon.discountType} ${editingCoupon.value}, Active: ${editingCoupon.active}`,
      });
      showToast(`Coupon ${editingCoupon.code.toUpperCase()} saved live.`, 'success');
      setEditingCoupon(null);
    } catch {
      showToast('Failed to save coupon.', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      await adminService.deleteCouponAdmin(code);
      await logAdminActivity({
        action: 'Deleted Coupon',
        module: 'Coupons',
        relatedId: code,
        relatedLabel: code,
      });
      showToast(`Deleted coupon ${code}.`, 'info');
    } catch {
      showToast('Unable to delete coupon.', 'error');
    }
  };

  const openBlankBanner = () => {
    setEditingBanner({
      id: `bnr_${Date.now()}`,
      title: `Marketing Slide ${banners.length + 1}`,
      subtitle: '',
      ctaText: 'View',
      destinationType: 'category',
      destinationValue: '',
      imageUrl: '',
      placement: 'hero',
      sortOrder: banners.length + 1,
      active: true,
    });
  };

  const handleMultiBannerUpload = async (selectedFiles: File[]) => {
    if (!selectedFiles || selectedFiles.length === 0) return;
    setUploadingBanners(true);
    let uploadedCount = 0;
    const failedFiles: string[] = [];
    try {
      const startOrder =
        banners.length > 0 ? Math.max(...banners.map((b) => b.sortOrder || 0)) + 1 : 1;
      for (let idx = 0; idx < selectedFiles.length; idx++) {
        const file = selectedFiles[idx];
        const uploadRes = await mediaUploadService.uploadPersistentImage(file, {
          maxWidth: 1600,
          maxHeight: 900,
          maxDataUrlChars: 240_000,
        });
        if (!uploadRes.ok || !uploadRes.url) {
          failedFiles.push(`${file.name} (${uploadRes.message || 'upload failed'})`);
          continue;
        }
        const cleanTitle =
          file.name
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .trim()
            .slice(0, 120) || `Marketing Slide ${startOrder + idx}`;
        const safeTitle =
          cleanTitle.length >= 2 ? cleanTitle : `Marketing Slide ${startOrder + idx}`;
        const bannerItem: BannerItem = {
          id: `bnr_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          title: safeTitle,
          subtitle: '',
          ctaText: 'View',
          destinationType: 'category',
          destinationValue: '',
          imageUrl: uploadRes.url,
          placement: 'hero',
          sortOrder: Math.min(999, startOrder + idx),
          active: true,
        };
        await adminService.upsertBanner(bannerItem);
        uploadedCount += 1;
      }
      if (uploadedCount > 0) {
        await logAdminActivity({
          action: 'Uploaded Marketing Banners',
          module: 'Banners & CMS',
          relatedLabel: `${uploadedCount} marketing image(s) added to auto-slider`,
        });
        showToast(
          `${uploadedCount} marketing image${uploadedCount > 1 ? 's' : ''} uploaded and live in the auto-slider!`,
          'success'
        );
      }
      if (failedFiles.length > 0) {
        showToast(`Could not upload: ${failedFiles[0]}`, 'error');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to upload marketing image(s).',
        'error'
      );
    } finally {
      setUploadingBanners(false);
    }
  };

  const handleSingleBannerFileUpload = async (file: File | undefined) => {
    if (!file || !editingBanner) return;
    setUploadingSingleBanner(true);
    try {
      const uploadRes = await mediaUploadService.uploadPersistentImage(file, {
        maxWidth: 1600,
        maxHeight: 900,
        maxDataUrlChars: 240_000,
      });
      if (!uploadRes.ok || !uploadRes.url) {
        throw new Error(uploadRes.message || 'Failed to upload image.');
      }
      setEditingBanner((prev) => (prev ? { ...prev, imageUrl: uploadRes.url! } : prev));
      showToast('Marketing banner image ready. Click Save Banner to publish.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to upload image.',
        'error'
      );
    } finally {
      setUploadingSingleBanner(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBanner || !editingBanner.title.trim()) return;
    const cleanUrl = editingBanner.imageUrl.trim();
    if (!cleanUrl) {
      showToast('Please upload a real marketing image first.', 'error');
      return;
    }
    if (!isSafeMediaUrl(cleanUrl)) {
      showToast('Banner image must be a valid https:// URL or an uploaded JPG/PNG/WebP photo.', 'error');
      return;
    }
    if (cleanUrl.length > 300_000) {
      showToast('Banner image is too large. Please re-upload using Choose Image File.', 'error');
      return;
    }
    setSavingBanner(true);
    try {
      await adminService.upsertBanner(editingBanner);
      await logAdminActivity({
        action: 'Saved Marketing Banner',
        module: 'Banners & CMS',
        relatedId: editingBanner.id,
        relatedLabel: editingBanner.title,
        updatedValue: `${editingBanner.placement} · Active: ${editingBanner.active}`,
      });
      showToast('Marketing banner saved to auto-slider.', 'success');
      setEditingBanner(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save banner.', 'error');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSaveHomepageToggles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingCms(true);
    try {
      await adminService.saveStoreSettings(
        {
          ...storeSettings,
          announcementEnabled: cmsSettings.announcementEnabled,
          announcementText: cmsSettings.announcementText,
          featuredSectionTitle: cmsSettings.featuredSectionTitle,
          featuredLimit: cmsSettings.featuredLimit,
          showStitchedSection: cmsSettings.showStitchedSection,
          showUnstitchedSection: cmsSettings.showUnstitchedSection,
        },
        userProfile.email
      );
      await logAdminActivity({
        action: 'Updated Homepage Sections',
        module: 'Banners & CMS',
        relatedLabel: 'Homepage Configuration',
      });
      showToast('Homepage layout & announcement bar updated.', 'success');
    } catch {
      showToast('Failed to save homepage layout toggles.', 'error');
    } finally {
      setSavingCms(false);
    }
  };

  if (mode === 'coupons') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#6B5D5F]">
            Configure promotional codes, festive campaigns, category rules, and per-customer usage limits.
          </p>
          <button
            type="button"
            onClick={openBlankCoupon}
            className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
          >
            <Plus className="w-4 h-4" />
            <span>Create Coupon</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {coupons.map((c) => (
            <div
              key={c.code}
              className="bg-white border border-[#E5DACB] rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#5A1424] bg-[#F3EDE2] px-2.5 py-1 rounded">
                      <Tag className="w-3.5 h-3.5" />
                      {c.code}
                    </span>
                    {c.campaignTag && (
                      <p className="mt-1.5 text-[11px] font-semibold text-[#8B5E1A]">
                        {c.campaignTag}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      c.active ? 'bg-[#EAF4EE] text-[#1F5132]' : 'bg-[#F6EAEC] text-[#8B1E2B]'
                    }`}
                  >
                    {c.active ? 'Active' : 'Paused'}
                  </span>
                </div>

                <p className="font-serif text-xl font-bold text-[#1F1718]">
                  {c.discountType === 'percent' ? `${c.value}% Off` : `${formatInr(c.value)} Flat Off`}
                </p>
                <p className="text-xs text-[#554749]">{c.description}</p>

                <div className="text-[11px] text-[#6B5D5F] space-y-0.5 tabular-nums pt-1">
                  <p>
                    Min Order: {formatInr(c.minOrderInr)}
                    {c.maxDiscountInr ? ` · Max Discount: ${formatInr(c.maxDiscountInr)}` : ''}
                  </p>
                  <p>
                    Uses: {c.usedCount ?? 0}
                    {c.usageLimit ? ` / ${c.usageLimit}` : ' (Unlimited)'}
                    {c.perCustomerLimit ? ` · ${c.perCustomerLimit}/patron` : ''}
                  </p>
                  <p>
                    Group: {c.eligibleCustomerGroup || 'all'}
                    {c.expiresAtMs ? ` · Ends ${new Date(c.expiresAtMs).toLocaleDateString('en-IN')}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9DFD0]">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(c)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCoupon(c.code)}
                  className="p-1.5 rounded-md border border-[#E5DACB] hover:border-[#8B1E2B] text-[#8B1E2B]"
                  aria-label={`Delete ${c.code}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Coupon Modal */}
        {editingCoupon && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              onClick={() => setEditingCoupon(null)}
              className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
            />
            <form
              onSubmit={handleSaveCoupon}
              className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs"
            >
              <div className="px-6 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
                <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  Configure Promotional Coupon
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="p-2 rounded-full hover:bg-[#E5DACB]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold">Coupon Code *</label>
                    <input
                      type="text"
                      required
                      value={editingCoupon.code}
                      onChange={(e) =>
                        setEditingCoupon({ ...editingCoupon, code: e.target.value.toUpperCase() })
                      }
                      placeholder="DIWALI20"
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md uppercase font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Campaign Tag</label>
                    <select
                      value={editingCoupon.campaignTag || ''}
                      onChange={(e) =>
                        setEditingCoupon({ ...editingCoupon, campaignTag: e.target.value })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                    >
                      <option value="">None</option>
                      {CAMPAIGN_TAGS.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold">Customer Group</label>
                    <select
                      value={editingCoupon.eligibleCustomerGroup || 'all'}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          eligibleCustomerGroup: e.target.value as CouponCustomerGroup,
                        })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                    >
                      <option value="all">All Customers</option>
                      <option value="first_order">First Order Only</option>
                      <option value="new_customer">New Registered Patron</option>
                      <option value="vip">VIP Patrons</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold">Discount Type</label>
                    <select
                      value={editingCoupon.discountType}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          discountType: e.target.value as 'percent' | 'flat',
                        })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                    >
                      <option value="percent">Percentage (%)</option>
                      <option value="flat">Flat Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold">Value</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={editingCoupon.value}
                      onChange={(e) =>
                        setEditingCoupon({ ...editingCoupon, value: Number(e.target.value) })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Min Order (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingCoupon.minOrderInr}
                      onChange={(e) =>
                        setEditingCoupon({ ...editingCoupon, minOrderInr: Number(e.target.value) })
                      }
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Max Discount Cap (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={editingCoupon.maxDiscountInr ?? ''}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          maxDiscountInr: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      placeholder="Optional"
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold">Start Date</label>
                    <input
                      type="date"
                      value={toDateInput(editingCoupon.startAtMs)}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          startAtMs: e.target.value
                            ? new Date(`${e.target.value}T00:00:00`).getTime()
                            : undefined,
                        })
                      }
                      className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Expiry Date</label>
                    <input
                      type="date"
                      value={toDateInput(editingCoupon.expiresAtMs)}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          expiresAtMs: e.target.value
                            ? new Date(`${e.target.value}T23:59:59`).getTime()
                            : undefined,
                        })
                      }
                      className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Total Usage Limit</label>
                    <input
                      type="number"
                      min={0}
                      value={editingCoupon.usageLimit ?? ''}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          usageLimit: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      placeholder="Unlimited"
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Per-Customer Limit</label>
                    <input
                      type="number"
                      min={0}
                      value={editingCoupon.perCustomerLimit ?? ''}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          perCustomerLimit: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      placeholder="Unlimited"
                      className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1.5">
                    Eligible Categories (leave all unchecked for store-wide)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_OPTIONS.map((cat) => {
                      const checked = editingCoupon.eligibleCategories?.includes(cat.value) ?? false;
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => {
                            const curr = editingCoupon.eligibleCategories ?? [];
                            const next = checked
                              ? curr.filter((c) => c !== cat.value)
                              : [...curr, cat.value];
                            setEditingCoupon({
                              ...editingCoupon,
                              eligibleCategories: next.length > 0 ? next : undefined,
                            });
                          }}
                          className={`px-3 py-1 rounded border text-[11px] font-semibold ${
                            checked
                              ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                              : 'bg-white border-[#E5DACB]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="font-semibold">Customer-Facing Description *</label>
                  <input
                    type="text"
                    required
                    value={editingCoupon.description}
                    onChange={(e) =>
                      setEditingCoupon({ ...editingCoupon, description: e.target.value })
                    }
                    className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>

                <label className="inline-flex items-center gap-2 font-semibold text-[#1F1718]">
                  <input
                    type="checkbox"
                    checked={editingCoupon.active}
                    onChange={(e) =>
                      setEditingCoupon({ ...editingCoupon, active: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#5A1424]"
                  />
                  <span>Coupon Active on Checkout</span>
                </label>
              </div>

              <div className="px-6 py-4 border-t border-[#E5DACB] bg-[#F3EDE2]/60 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="px-4 py-2 rounded-md border border-[#E5DACB] bg-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
                >
                  {savingCoupon && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Coupon</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- Banners & Homepage CMS Mode ---
  return (
    <div className="space-y-8">
      {/* Banners Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
              Page 1 Auto-Slide Marketing Banners
            </h3>
            <p className="text-xs text-[#6B5D5F]">
              Upload multiple marketing images at once — they automatically slide at the top of Page 1.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md cursor-pointer transition-colors">
              {uploadingBanners ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>
                {uploadingBanners ? 'Uploading Images...' : 'Upload Multiple Images'}
              </span>
              <input
                type="file"
                multiple
                accept="image/*"
                disabled={uploadingBanners}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = '';
                  void handleMultiBannerUpload(files);
                }}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              onClick={openBlankBanner}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 border border-[#5A1424] text-[#5A1424] hover:bg-[#F3EDE2] text-xs font-semibold uppercase tracking-wider rounded-md"
            >
              <Plus className="w-4 h-4" />
              <span>Add Custom Slide</span>
            </button>
          </div>
        </div>

        {banners.length === 0 ? (
          <div className="bg-white border border-dashed border-[#C8A464] rounded-xl p-8 text-center text-xs text-[#6B5D5F] space-y-2">
            <ImageIcon className="w-8 h-8 mx-auto text-[#C8A464]" />
            <p className="font-semibold text-[#1F1718]">
              No marketing banner images uploaded yet
            </p>
            <p>
              Click &ldquo;Upload Multiple Images&rdquo; above to add 2 or more banners — they will
              auto-slide smoothly on Page 1.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {banners.map((b) => (
              <div
                key={b.id}
                className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs flex flex-col sm:flex-row"
              >
                <div className="sm:w-40 h-40 sm:h-auto bg-[#F3EDE2] shrink-0">
                  <ResilientImage
                    src={b.imageUrl}
                    alt={b.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between text-xs space-y-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#F3EDE2] text-[#5A1424] font-semibold uppercase text-[10px]">
                        {b.placement === 'hero' ? 'Hero Banner' : 'Promo Strip'} · #{b.sortOrder}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold text-[11px] ${
                          b.active ? 'text-[#1F5132]' : 'text-[#8B1E2B]'
                        }`}
                      >
                        {b.active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {b.active ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <h4 className="mt-2 font-serif text-lg font-semibold text-[#1F1718]">
                      {b.title}
                    </h4>
                    <p className="text-[#554749] line-clamp-2">{b.subtitle}</p>
                    <p className="mt-1 text-[11px] text-[#6B5D5F]">
                      CTA: <strong>{b.ctaText}</strong> &rarr; {b.destinationType}:{' '}
                      {b.destinationValue}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E9DFD0]">
                    <button
                      type="button"
                      onClick={() => setEditingBanner(b)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded border border-[#E5DACB] font-semibold"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminService.deleteBanner(b.id);
                        showToast('Banner deleted.', 'info');
                      }}
                      className="p-1.5 rounded border border-[#E5DACB] text-[#8B1E2B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Homepage Section Toggles */}
      <form
        onSubmit={handleSaveHomepageToggles}
        className="bg-white border border-[#E5DACB] rounded-xl p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5DACB]">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1F1718] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C8A464]" />
              <span>Homepage Announcement &amp; Collection Sections</span>
            </h3>
            {!isSuperAdmin && (
              <p className="text-[11px] text-[#8B5E1A] mt-0.5">
                Only Super Admin can save global Storefront Settings toggles.
              </p>
            )}
          </div>
          {isSuperAdmin && (
            <button
              type="submit"
              disabled={savingCms}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
            >
              {savingCms ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Save Homepage Layout</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-semibold">Announcement Bar Copy</label>
            <input
              type="text"
              value={cmsSettings.announcementText}
              onChange={(e) =>
                setCmsSettings({ ...cmsSettings, announcementText: e.target.value })
              }
              className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold">Featured Section Title</label>
              <input
                type="text"
                value={cmsSettings.featuredSectionTitle}
                onChange={(e) =>
                  setCmsSettings({ ...cmsSettings, featuredSectionTitle: e.target.value })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
              />
            </div>
            <div>
              <label className="font-semibold">Featured Count</label>
              <input
                type="number"
                min={2}
                max={12}
                value={cmsSettings.featuredLimit}
                onChange={(e) =>
                  setCmsSettings({ ...cmsSettings, featuredLimit: Number(e.target.value) })
                }
                className="mt-1 w-full min-h-[38px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={cmsSettings.announcementEnabled}
              onChange={(e) =>
                setCmsSettings({ ...cmsSettings, announcementEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-[#5A1424]"
            />
            <span>Show Top Announcement Bar</span>
          </label>
          <label className="inline-flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={cmsSettings.showStitchedSection}
              onChange={(e) =>
                setCmsSettings({ ...cmsSettings, showStitchedSection: e.target.checked })
              }
              className="w-4 h-4 accent-[#5A1424]"
            />
            <span>Show Stitched Collection Showcase</span>
          </label>
          <label className="inline-flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={cmsSettings.showUnstitchedSection}
              onChange={(e) =>
                setCmsSettings({ ...cmsSettings, showUnstitchedSection: e.target.checked })
              }
              className="w-4 h-4 accent-[#5A1424]"
            />
            <span>Show Unstitched Collection Showcase</span>
          </label>
        </div>
      </form>

      {/* Banner Modal */}
      {editingBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingBanner(null)}
            className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSaveBanner}
            className="relative z-10 w-full max-w-xl max-h-[90vh] bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs"
          >
            <div className="px-6 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                Edit Homepage Banner
              </h3>
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                className="p-2 rounded-full hover:bg-[#E5DACB]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold">Placement</label>
                  <select
                    value={editingBanner.placement}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        placement: e.target.value as 'hero' | 'promo_strip',
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                  >
                    <option value="hero">Hero Banner</option>
                    <option value="promo_strip">Festive Promo Strip</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold">Sort Priority</label>
                  <input
                    type="number"
                    min={1}
                    value={editingBanner.sortOrder}
                    onChange={(e) =>
                      setEditingBanner({ ...editingBanner, sortOrder: Number(e.target.value) })
                    }
                    className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold">Banner Headline *</label>
                <input
                  type="text"
                  required
                  value={editingBanner.title}
                  onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
                  className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                />
              </div>

              <div>
                <label className="font-semibold">Subtitle</label>
                <textarea
                  rows={2}
                  value={editingBanner.subtitle}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, subtitle: e.target.value })
                  }
                  className="mt-1 w-full p-2.5 bg-white border border-[#E5DACB] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold">CTA Button Label</label>
                  <input
                    type="text"
                    value={editingBanner.ctaText}
                    onChange={(e) =>
                      setEditingBanner({ ...editingBanner, ctaText: e.target.value })
                    }
                    className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>
                <div>
                  <label className="font-semibold">Destination Type</label>
                  <select
                    value={editingBanner.destinationType}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        destinationType: e.target.value as BannerItem['destinationType'],
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                  >
                    <option value="category">Category Page</option>
                    <option value="product">Product Slug</option>
                    <option value="contact">Contact Atelier</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold">Target Slug</label>
                  <input
                    type="text"
                    value={editingBanner.destinationValue}
                    onChange={(e) =>
                      setEditingBanner({ ...editingBanner, destinationValue: e.target.value })
                    }
                    placeholder="festive-collection"
                    className="mt-1 w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-semibold">Upload Real Marketing Image (JPG / PNG / WebP) *</label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold cursor-pointer">
                    {uploadingSingleBanner ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingSingleBanner ? 'Uploading...' : 'Choose Image File'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingSingleBanner}
                      onChange={(e) => {
                        const selected = e.target.files?.[0];
                        e.target.value = '';
                        void handleSingleBannerFileUpload(selected);
                      }}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-[#6B5D5F]">
                    Recommended wide banner (e.g. 1600×520 px)
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={editingBanner.imageUrl}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, imageUrl: e.target.value })
                  }
                  placeholder="Uploaded automatically or paste https://..."
                  className="w-full min-h-[38px] px-3 bg-white border border-[#E5DACB] rounded-md"
                />
                {editingBanner.imageUrl && (
                  <div className="h-28 rounded-md overflow-hidden border border-[#E5DACB] bg-[#F3EDE2]">
                    <ResilientImage
                      src={editingBanner.imageUrl}
                      alt={editingBanner.title || 'Banner preview'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Schedule Start
                  </label>
                  <input
                    type="date"
                    value={toDateInput(editingBanner.scheduledStartMs)}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        scheduledStartMs: e.target.value
                          ? new Date(`${e.target.value}T00:00:00`).getTime()
                          : undefined,
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Schedule End
                  </label>
                  <input
                    type="date"
                    value={toDateInput(editingBanner.scheduledEndMs)}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        scheduledEndMs: e.target.value
                          ? new Date(`${e.target.value}T23:59:59`).getTime()
                          : undefined,
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={editingBanner.active}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, active: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#5A1424]"
                />
                <span>Banner Published Live</span>
              </label>
            </div>

            <div className="px-6 py-4 border-t border-[#E5DACB] bg-[#F3EDE2]/60 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                className="px-4 py-2 rounded-md border border-[#E5DACB] bg-white font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBanner}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
              >
                {savingBanner && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Banner</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
