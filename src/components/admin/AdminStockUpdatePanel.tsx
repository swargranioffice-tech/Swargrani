import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Unlock,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatFirestoreErrorMessage } from '../../lib/firebase';
import { adminService } from '../../services/adminService';
import { Product } from '../../types/store';
import { ResilientImage } from '../ui/ResilientImage';

interface StockDraftRow {
  stockQuantity: number;
  launchDate: string;
  stockEndDate: string;
  allowPreOrder: boolean;
  activeStatus: boolean;
}

type StockFilterMode = 'all' | 'out' | 'low' | 'preorder' | 'draft';

export const AdminStockUpdatePanel: React.FC = () => {
  const {
    products,
    productsError,
    inventoryVariants,
    storeSettings,
    userProfile,
    logAdminActivity,
    triggerSitemapRefresh,
    navigateToHome,
    showToast,
  } = useStore();

  const isLocked = Boolean(storeSettings.stockUpdateMode);
  const canEditLaunchAndActive =
    userProfile.adminRole === 'Super Admin' || userProfile.adminRole === 'Product Manager';

  // Stock Update Page Notice Form
  const [titleInput, setTitleInput] = useState(storeSettings.stockUpdateTitle || '');
  const [messageInput, setMessageInput] = useState(storeSettings.stockUpdateMessage || '');
  const [resumeAtInput, setResumeAtInput] = useState(storeSettings.stockUpdateResumeAt || '');
  const [savingMode, setSavingMode] = useState(false);
  const [savingNotice, setSavingNotice] = useState(false);

  // Sync form when storeSettings updates remotely
  useEffect(() => {
    setTitleInput(storeSettings.stockUpdateTitle || '');
    setMessageInput(storeSettings.stockUpdateMessage || '');
    setResumeAtInput(storeSettings.stockUpdateResumeAt || '');
  }, [
    storeSettings.stockUpdateTitle,
    storeSettings.stockUpdateMessage,
    storeSettings.stockUpdateResumeAt,
  ]);

  // Quick Bulk Stock Editor State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<StockFilterMode>('all');
  const [drafts, setDrafts] = useState<Record<string, StockDraftRow>>({});
  const [savingStock, setSavingStock] = useState(false);
  const [stockError, setStockError] = useState('');

  const getRowValues = (p: Product): StockDraftRow => {
    if (drafts[p.id]) return drafts[p.id];
    return {
      stockQuantity: p.stockQuantity,
      launchDate: p.launchDate || '',
      stockEndDate: p.stockEndDate || '',
      allowPreOrder: Boolean(p.allowPreOrder),
      activeStatus: Boolean(p.activeStatus),
    };
  };

  const isRowDirty = (p: Product): boolean => {
    const d = drafts[p.id];
    if (!d) return false;
    return (
      d.stockQuantity !== p.stockQuantity ||
      d.launchDate !== (p.launchDate || '') ||
      d.stockEndDate !== (p.stockEndDate || '') ||
      d.allowPreOrder !== Boolean(p.allowPreOrder) ||
      d.activeStatus !== Boolean(p.activeStatus)
    );
  };

  const updateRowDraft = (p: Product, patch: Partial<StockDraftRow>) => {
    setDrafts((prev) => ({
      ...prev,
      [p.id]: {
        ...(prev[p.id] || {
          stockQuantity: p.stockQuantity,
          launchDate: p.launchDate || '',
          stockEndDate: p.stockEndDate || '',
          allowPreOrder: Boolean(p.allowPreOrder),
          activeStatus: Boolean(p.activeStatus),
        }),
        ...patch,
      },
    }));
  };

  const dirtyProducts = useMemo(
    () => products.filter((p) => isRowDirty(p)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, drafts]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.categoryLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterMode === 'out') return p.stockQuantity <= 0;
      if (filterMode === 'low') return p.stockQuantity > 0 && p.stockQuantity <= 10;
      if (filterMode === 'preorder') return Boolean(p.allowPreOrder);
      if (filterMode === 'draft') return !p.activeStatus;
      return true;
    });
  }, [products, searchQuery, filterMode]);

  const handleToggleStockUpdateMode = async (nextState: boolean) => {
    setSavingMode(true);
    try {
      await adminService.saveStockUpdateConfig(
        storeSettings,
        {
          stockUpdateMode: nextState,
          stockUpdateTitle: titleInput,
          stockUpdateMessage: messageInput,
          stockUpdateResumeAt: resumeAtInput,
        },
        userProfile.email || 'admin'
      );
      await logAdminActivity({
        action: nextState ? 'Enabled Stock Update Mode (Web Locked)' : 'Disabled Stock Update Mode (Web Live)',
        module: 'Stock Update',
        previousValue: isLocked ? 'ON (Web Locked)' : 'OFF (Storefront Live)',
        updatedValue: nextState ? 'ON (Web Locked)' : 'OFF (Storefront Live)',
      });
      showToast(
        nextState
          ? 'Stock Update Page is now ON — Website modifications are locked for all public visitors.'
          : 'Stock Update Page turned OFF — Storefront is now LIVE for wholesale buyers!',
        'success'
      );
    } catch (err) {
      showToast(
        formatFirestoreErrorMessage(err, 'Failed to toggle Stock Update Mode.'),
        'error'
      );
    } finally {
      setSavingMode(false);
    }
  };

  const handleSaveNoticeOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotice(true);
    try {
      await adminService.saveStockUpdateConfig(
        storeSettings,
        {
          stockUpdateMode: isLocked,
          stockUpdateTitle: titleInput,
          stockUpdateMessage: messageInput,
          stockUpdateResumeAt: resumeAtInput,
        },
        userProfile.email || 'admin'
      );
      await logAdminActivity({
        action: 'Updated Stock Update Page Notice',
        module: 'Stock Update',
        updatedValue: resumeAtInput ? `Resume: ${resumeAtInput}` : 'Custom notice saved',
      });
      showToast('Stock Update Page notice details saved.', 'success');
    } catch (err) {
      showToast(
        formatFirestoreErrorMessage(err, 'Failed to save Stock Update notice.'),
        'error'
      );
    } finally {
      setSavingNotice(false);
    }
  };

  const handleSaveAllStockChanges = async () => {
    if (dirtyProducts.length === 0) return;
    setStockError('');
    for (const product of dirtyProducts) {
      const d = getRowValues(product);
      if (d.launchDate && d.stockEndDate && d.stockEndDate < d.launchDate) {
        const msg = `${product.sku}: Stock Ending Date must be on or after the Launching Date.`;
        setStockError(msg);
        showToast(msg, 'error');
        return;
      }
    }
    setSavingStock(true);
    try {
      const updates = dirtyProducts.map((product) => {
        const d = getRowValues(product);
        return {
          product,
          stockQuantity: d.stockQuantity,
          launchDate: d.launchDate,
          stockEndDate: d.stockEndDate,
          allowPreOrder: d.allowPreOrder,
          activeStatus: d.activeStatus,
        };
      });
      const updatedCount = await adminService.quickUpdateProductsStock(
        updates,
        userProfile.email || 'admin',
        canEditLaunchAndActive,
        inventoryVariants
      );
      setDrafts({});
      await logAdminActivity({
        action: 'Bulk Stock Update Saved',
        module: 'Stock Update',
        updatedValue: `${updatedCount} product(s) updated`,
      });
      await triggerSitemapRefresh(`Stock update saved for ${updatedCount} product(s)`).catch(() => {});
      showToast(`Saved live stock & schedule updates for ${updatedCount} product(s).`, 'success');
    } catch (err) {
      const msg = formatFirestoreErrorMessage(err, 'Failed to save stock updates.');
      setStockError(msg);
      showToast(msg, 'error');
    } finally {
      setSavingStock(false);
    }
  };

  const lastUpdatedText = storeSettings.stockUpdateUpdatedAtMs
    ? new Date(storeSettings.stockUpdateUpdatedAtMs).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Master Website Lock Switch Card */}
      <section
        className={`rounded-2xl border-2 p-5 sm:p-6 transition-colors ${
          isLocked
            ? 'bg-amber-50/70 border-amber-400'
            : 'bg-white border-[#E5DACB]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  isLocked
                    ? 'bg-[#8B1E2B] text-white'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {isLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>STOCK UPDATE PAGE ON · WEB MODIFICATIONS LOCKED</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>STOREFRONT LIVE · NORMAL MODE</span>
                  </>
                )}
              </span>
              {lastUpdatedText && (
                <span className="text-[11px] text-[#6B5D5F]">
                  Last updated {lastUpdatedText}
                  {storeSettings.stockUpdateUpdatedBy
                    ? ` by ${storeSettings.stockUpdateUpdatedBy}`
                    : ''}
                </span>
              )}
            </div>

            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1F1718]">
              Website Stock Update Page & Modification Lock
            </h2>
            <p className="text-xs sm:text-sm text-[#4A3E40] leading-relaxed">
              Turn this option <strong>ON</strong> whenever you are updating website stock, rates,
              or launching dates. While ON, buyers see the branded <strong>Stock Update Page</strong>{' '}
              and <strong>no modifications can be made on the website</strong> (orders, cart edits,
              wishlist changes, and account updates are blocked in both UI and Firestore rules).
              Only signed-in Admins can edit stock and reopen the website.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isLocked && (
              <button
                type="button"
                onClick={navigateToHome}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#C8A464] bg-white hover:bg-[#FAF7F2] text-xs sm:text-sm font-semibold text-[#5A1424] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Preview Stock Update Page</span>
              </button>
            )}
            <button
              type="button"
              disabled={savingMode}
              onClick={() => handleToggleStockUpdateMode(!isLocked)}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold shadow-xs transition-colors disabled:opacity-60 ${
                isLocked
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-[#8B1E2B] hover:bg-[#6E1621] text-white'
              }`}
            >
              <Power className="w-4 h-4" />
              <span>
                {savingMode
                  ? 'Updating...'
                  : isLocked
                  ? 'Turn OFF & Reopen Website'
                  : 'Turn ON Stock Update Page'}
              </span>
            </button>
          </div>
        </div>

        {/* Status Summary Strip */}
        <div className="mt-5 pt-4 border-t border-[#E5DACB]/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/80 border border-[#E5DACB]">
            <Lock className={`w-4 h-4 shrink-0 mt-0.5 ${isLocked ? 'text-[#8B1E2B]' : 'text-[#6B5D5F]'}`} />
            <div>
              <p className="font-semibold text-[#1F1718]">Public Web Modifications</p>
              <p className="text-[#6B5D5F] mt-0.5">
                {isLocked ? 'Blocked (Orders, Bag, Profile, Wishlist locked)' : 'Allowed (Storefront open for wholesale orders)'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/80 border border-[#E5DACB]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            <div>
              <p className="font-semibold text-[#1F1718]">Admin Portal Access</p>
              <p className="text-[#6B5D5F] mt-0.5">
                Always unlocked for updating stock, photos, prices & dates
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/80 border border-[#E5DACB]">
            <RefreshCw className="w-4 h-4 shrink-0 mt-0.5 text-[#5A1424]" />
            <div>
              <p className="font-semibold text-[#1F1718]">Instant Real-Time Sync</p>
              <p className="text-[#6B5D5F] mt-0.5">
                Switching ON/OFF updates all open visitor screens immediately
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Customize Public Stock Update Page Notice */}
      <form
        noValidate
        onSubmit={handleSaveNoticeOnly}
        className="bg-white rounded-2xl border border-[#E5DACB] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1F1718]">
              Stock Update Page Message Settings
            </h3>
            <p className="text-xs text-[#6B5D5F]">
              Leave headline or message blank to automatically display translated notices in all 7
              languages (English, Hindi, Bengali, Gujarati, Nepali, Bhutani & Sri Lankan).
            </p>
          </div>
          <button
            type="submit"
            disabled={savingNotice}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5A1424] hover:bg-[#731B2F] text-[#FAF7F2] text-xs font-semibold disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingNotice ? 'Saving...' : 'Save Page Notice'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold text-[#1F1718]">
              Custom Headline (Optional, max 140 chars)
            </span>
            <input
              type="text"
              maxLength={140}
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Leave blank for automatic 7-language title"
              className="w-full min-h-[40px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg focus:outline-none focus:border-[#5A1424]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-[#1F1718] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#8B5E1A]" />
              <span>Expected Reopening Time (Optional, max 80 chars)</span>
            </span>
            <input
              type="text"
              maxLength={80}
              value={resumeAtInput}
              onChange={(e) => setResumeAtInput(e.target.value)}
              placeholder="e.g. Today at 6:00 PM IST or Tomorrow 10:30 AM"
              className="w-full min-h-[40px] px-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg focus:outline-none focus:border-[#5A1424]"
            />
          </label>

          <label className="space-y-1.5 md:col-span-2">
            <span className="font-semibold text-[#1F1718]">
              Custom Notice Message (Optional, max 600 chars)
            </span>
            <textarea
              rows={2}
              maxLength={600}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Leave blank for automatic 7-language message explaining that stock is updating and web modifications are paused..."
              className="w-full p-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg focus:outline-none focus:border-[#5A1424]"
            />
          </label>
        </div>
      </form>

      {/* Quick Inline Wholesale Stock & Schedule Updater */}
      <section className="bg-white rounded-2xl border border-[#E5DACB] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E5DACB] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1F1718]">
                Fast Stock, Date & Pre-Order Updater
              </h3>
              <p className="text-xs text-[#6B5D5F]">
                Update live stock quantities, Launching Dates, Stock Ending Dates, and No Stock –
                Pre-Order flags directly while Stock Update Mode is ON.
              </p>
            </div>

            {dirtyProducts.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrafts({})}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5DACB] hover:border-[#8B1E2B] text-xs font-semibold text-[#4A3E40]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset ({dirtyProducts.length})</span>
                </button>
                <button
                  type="button"
                  disabled={savingStock}
                  onClick={handleSaveAllStockChanges}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5A1424] hover:bg-[#731B2F] text-[#FAF7F2] text-xs font-bold disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5 text-[#C8A464]" />
                  <span>
                    {savingStock
                      ? 'Saving Stock...'
                      : `Save ${dirtyProducts.length} Modified Product${dirtyProducts.length > 1 ? 's' : ''}`}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by product name, SKU, or category..."
                className="w-full min-h-[38px] pl-9 pr-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg text-xs focus:outline-none focus:border-[#5A1424]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: `All (${products.length})` },
                  {
                    id: 'out',
                    label: `Zero Stock (${products.filter((p) => p.stockQuantity <= 0).length})`,
                  },
                  {
                    id: 'low',
                    label: `Low Stock (${products.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= 10).length})`,
                  },
                  {
                    id: 'preorder',
                    label: `Pre-Order (${products.filter((p) => p.allowPreOrder).length})`,
                  },
                  {
                    id: 'draft',
                    label: `Hidden (${products.filter((p) => !p.activeStatus).length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    filterMode === tab.id
                      ? 'bg-[#5A1424] text-[#FAF7F2]'
                      : 'bg-[#FAF7F2] text-[#4A3E40] hover:bg-[#F0E7DA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {(stockError || productsError) && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-xs text-[#8B1E2B] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{stockError || productsError}</span>
            </div>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <AlertTriangle className="w-7 h-7 text-[#C8A464] mx-auto" />
            <p className="text-sm font-semibold text-[#1F1718]">No matching products found</p>
            <p className="text-xs text-[#6B5D5F]">
              Upload products in Products & Bulk Import or clear your search filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#6B5D5F]">
                  <th className="py-3 px-4 font-semibold">Product / SKU</th>
                  <th className="py-3 px-3 font-semibold">Stock Qty</th>
                  <th className="py-3 px-3 font-semibold">Launching Date</th>
                  <th className="py-3 px-3 font-semibold">Stock Ending Date</th>
                  <th className="py-3 px-3 font-semibold text-center">No Stock · Pre-Order</th>
                  <th className="py-3 px-3 font-semibold text-center">Published</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DB]">
                {filteredProducts.map((p) => {
                  const row = getRowValues(p);
                  const dirty = isRowDirty(p);
                  return (
                    <tr
                      key={p.id}
                      className={dirty ? 'bg-amber-50/60' : 'hover:bg-[#FAF7F2]/60'}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          {p.images[0] ? (
                            <ResilientImage
                              src={p.images[0]}
                              alt={p.name}
                              fallbackTitle={p.sku}
                              className="w-10 h-12 rounded-lg object-cover border border-[#E5DACB] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-12 rounded-lg bg-[#F2ECE2] border border-[#E5DACB] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1F1718] truncate max-w-[220px]">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-[#6B5D5F]">
                              {p.sku} · ₹{p.discountPrice.toLocaleString('en-IN')}/pc
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateRowDraft(p, {
                                stockQuantity: Math.max(0, row.stockQuantity - 10),
                              })
                            }
                            className="px-2 py-1 rounded border border-[#E5DACB] bg-white hover:bg-[#FAF7F2] font-bold"
                            title="-10 pcs"
                          >
                            -10
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={row.stockQuantity}
                            onChange={(e) =>
                              updateRowDraft(p, {
                                stockQuantity: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-20 min-h-[32px] px-2 text-center font-bold bg-white border border-[#D8C9B5] rounded-lg tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateRowDraft(p, {
                                stockQuantity: Math.min(100000, row.stockQuantity + 10),
                              })
                            }
                            className="px-2 py-1 rounded border border-[#E5DACB] bg-white hover:bg-[#FAF7F2] font-bold"
                            title="+10 pcs"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => updateRowDraft(p, { stockQuantity: 0 })}
                            className="px-2 py-1 rounded border border-[#E5DACB] bg-white hover:bg-rose-50 text-[#8B1E2B] font-semibold"
                            title="Set to 0 (No Stock)"
                          >
                            0
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="date"
                          disabled={!canEditLaunchAndActive}
                          value={row.launchDate}
                          onChange={(e) => updateRowDraft(p, { launchDate: e.target.value })}
                          className="min-h-[32px] px-2 bg-white border border-[#D8C9B5] rounded-lg disabled:opacity-50"
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="date"
                          value={row.stockEndDate}
                          onChange={(e) => updateRowDraft(p, { stockEndDate: e.target.value })}
                          className="min-h-[32px] px-2 bg-white border border-[#D8C9B5] rounded-lg"
                        />
                      </td>

                      <td className="py-3 px-3 text-center">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.allowPreOrder}
                            onChange={(e) =>
                              updateRowDraft(p, { allowPreOrder: e.target.checked })
                            }
                            className="w-4 h-4 accent-[#5A1424] rounded"
                          />
                          <span className="text-[11px] font-medium text-[#4A3E40]">
                            {row.allowPreOrder ? 'Pre-Order' : 'Off'}
                          </span>
                        </label>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!canEditLaunchAndActive}
                            checked={row.activeStatus}
                            onChange={(e) =>
                              updateRowDraft(p, { activeStatus: e.target.checked })
                            }
                            className="w-4 h-4 accent-emerald-700 rounded disabled:opacity-50"
                          />
                          <span className="text-[11px] font-medium text-[#4A3E40]">
                            {row.activeStatus ? 'Live' : 'Hidden'}
                          </span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
