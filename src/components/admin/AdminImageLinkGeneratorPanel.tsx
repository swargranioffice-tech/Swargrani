import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  PackagePlus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatInr } from '../../data/seedCatalog';
import { formatFirestoreErrorMessage } from '../../lib/firebase';
import { firestoreService } from '../../services/firestoreService';
import { ImageLinkQuality, mediaLinkService } from '../../services/mediaLinkService';
import { MediaLinkFolder, MediaLinkRecord, Product } from '../../types/store';

const FOLDERS: MediaLinkFolder[] = ['Products', 'Banners', 'Catalogues', 'Blogs', 'General'];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminImageLinkGeneratorPanel: React.FC<{
  onUseInNewProduct?: (imageUrl: string) => void;
}> = ({ onUseInNewProduct }) => {
  const { userProfile, products, logAdminActivity, showToast } = useStore();

  const [links, setLinks] = useState<MediaLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedFolder, setSelectedFolder] = useState<MediaLinkFolder>('Products');
  const [quality, setQuality] = useState<ImageLinkQuality>('standard');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [uploadError, setUploadError] = useState('');

  const [recentGenerated, setRecentGenerated] = useState<MediaLinkRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFolder, setFilterFolder] = useState<MediaLinkFolder | 'All'>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [assigningLink, setAssigningLink] = useState<MediaLinkRecord | null>(null);
  const [productPickerQuery, setProductPickerQuery] = useState('');
  const [setAsCover, setSetAsCover] = useState(true);
  const [attachingProductId, setAttachingProductId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = mediaLinkService.subscribeMediaLinks(
      (items) => {
        setLinks(items);
        setLoadError(null);
        setLoading(false);
      },
      (err) => {
        setLoadError(
          formatFirestoreErrorMessage(err, 'Unable to load generated image links right now.')
        );
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return links.filter((item) => {
      if (filterFolder !== 'All' && item.folder !== filterFolder) return false;
      if (!q) return true;
      return (
        item.fileName.toLowerCase().includes(q) ||
        item.fullUrl.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q)
      );
    });
  }, [links, searchQuery, filterFolder]);

  const pickerProducts = useMemo(() => {
    const q = productPickerQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
  }, [products, productPickerQuery]);

  const handleAttachToProduct = async (product: Product) => {
    if (!assigningLink) return;
    setAttachingProductId(product.id);
    try {
      await firestoreService.attachImageToProduct(
        product.id,
        assigningLink.fullUrl,
        setAsCover
      );
      showToast(
        `Added image to "${product.name}"${setAsCover ? ' as Cover photo' : ''} instantly!`,
        'success'
      );
      try {
        await logAdminActivity({
          action: 'Updated Product Image',
          module: 'Products',
          relatedId: product.id,
          relatedLabel: `${product.sku} · ${product.name}`,
          updatedValue: assigningLink.fullUrl,
        });
      } catch {
        // Non-fatal
      }
      setAssigningLink(null);
      setProductPickerQuery('');
    } catch (err) {
      showToast(
        formatFirestoreErrorMessage(err, 'Could not update product image right now.'),
        'error'
      );
    } finally {
      setAttachingProductId(null);
    }
  };

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(key);
    showToast(`${label} copied!`, 'success');
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleUploadFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0) return;
    setUploading(true);
    setUploadError('');
    const created: MediaLinkRecord[] = [];
    const errors: string[] = [];

    try {
      for (let i = 0; i < rawFiles.length; i++) {
        const file = rawFiles[i];
        setUploadProgressText(`Generating link ${i + 1} of ${rawFiles.length}…`);
        try {
          const rec = await mediaLinkService.uploadAndGenerateLink(
            file,
            selectedFolder,
            userProfile.email || 'admin@swargrani.com',
            quality
          );
          created.push(rec);
        } catch (err) {
          errors.push(
            formatFirestoreErrorMessage(err, `Failed to generate link for "${file.name}".`)
          );
        }
      }

      if (created.length > 0) {
        setRecentGenerated((prev) => [...created, ...prev].slice(0, 25));
        showToast(
          `Generated ${created.length} shareable image link${created.length > 1 ? 's' : ''}!`,
          'success'
        );
        try {
          await logAdminActivity({
            action: 'Generated Image Links',
            module: 'Media Links',
            relatedLabel: `${created.length} image(s) in ${selectedFolder}`,
          });
        } catch {
          // Non-fatal
        }
      }
      if (errors.length > 0) {
        setUploadError(errors.slice(0, 3).join(' '));
      }
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    void handleUploadFiles(files);
  };

  const handleDelete = async (item: MediaLinkRecord) => {
    setDeletingId(item.id);
    try {
      await mediaLinkService.deleteMediaLink(item.id);
      setRecentGenerated((prev) => prev.filter((x) => x.id !== item.id));
      setConfirmDeleteId(null);
      showToast(`Deleted link for "${item.fileName}".`, 'info');
    } catch (err) {
      showToast(formatFirestoreErrorMessage(err, 'Unable to delete image link.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadCsv = (items: MediaLinkRecord[]) => {
    const rows = [
      ['File Name', 'Folder', 'Image URL', 'Width', 'Height', 'Size (KB)'],
      ...items.map((it) => [
        `"${it.fileName.replace(/"/g, '""')}"`,
        it.folder,
        `"${it.fullUrl}"`,
        String(it.width),
        String(it.height),
        String(Math.round(it.sizeBytes / 1024)),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swargrani-image-links-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E5DACB] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#5A1424]">
            <Link2 className="w-5 h-5" />
            <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
              Image Link Generator
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6B5D5F]">
            Upload product, banner, or catalogue photos to generate permanent shareable HTTPS links
            you can paste into Add Product, Bulk Excel/CSV imports, Blogs, or WhatsApp.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] text-xs font-semibold text-[#5A1424] tabular-nums">
            {links.length} Saved {links.length === 1 ? 'Link' : 'Links'}
          </span>
          {links.length > 0 && (
            <button
              type="button"
              onClick={() => handleDownloadCsv(filteredLinks)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C8A464] bg-[#F3EDE2] hover:bg-[#E9DFD0] text-[#5A1424] text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Upload & Options Card */}
      <div className="bg-white border border-[#E5DACB] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F1718] mb-1.5">
              Save Under Folder / Tag
            </label>
            <div className="flex flex-wrap gap-1.5">
              {FOLDERS.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(folder)}
                  className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                    selectedFolder === folder
                      ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                      : 'bg-[#FAF7F2] text-[#3B2E30] border-[#E5DACB] hover:border-[#5A1424]'
                  }`}
                >
                  {folder}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1F1718] mb-1.5">
              Image Quality Preset
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuality('standard')}
                className={`px-3 py-2 rounded-md border text-left transition-colors ${
                  quality === 'standard'
                    ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                    : 'bg-[#FAF7F2] text-[#3B2E30] border-[#E5DACB] hover:border-[#5A1424]'
                }`}
              >
                <span className="block text-xs font-semibold">Standard Web</span>
                <span
                  className={`block text-[10px] ${
                    quality === 'standard' ? 'text-[#FAF7F2]/80' : 'text-[#6B5D5F]'
                  }`}
                >
                  Fast load · up to 1200px
                </span>
              </button>
              <button
                type="button"
                onClick={() => setQuality('hd')}
                className={`px-3 py-2 rounded-md border text-left transition-colors ${
                  quality === 'hd'
                    ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                    : 'bg-[#FAF7F2] text-[#3B2E30] border-[#E5DACB] hover:border-[#5A1424]'
                }`}
              >
                <span className="block text-xs font-semibold">High Detail HD</span>
                <span
                  className={`block text-[10px] ${
                    quality === 'hd' ? 'text-[#FAF7F2]/80' : 'text-[#6B5D5F]'
                  }`}
                >
                  Sharp zoom · up to 1600px
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Dropzone */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = Array.from(e.dataTransfer.files || []).filter(
              (f) =>
                f.type.startsWith('image/') ||
                /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(f.name)
            );
            if (dropped.length > 0) {
              void handleUploadFiles(dropped);
            } else {
              setUploadError('Please drop JPG, PNG, WebP, or GIF image files.');
            }
          }}
          className={`flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed text-center transition-colors cursor-pointer ${
            uploading
              ? 'bg-[#F3EDE2]/60 border-[#C8A464] cursor-wait'
              : isDragging
                ? 'bg-[#EBD2D4]/40 border-[#5A1424]'
                : 'bg-[#FAF7F2] border-[#C8A464] hover:bg-[#F3EDE2]/60'
          }`}
        >
          {uploading ? (
            <Loader2 className="w-8 h-8 animate-spin text-[#5A1424] mb-2" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#5A1424]/10 flex items-center justify-center mb-3">
              <ImagePlus className="w-6 h-6 text-[#5A1424]" />
            </div>
          )}
          <span className="text-sm font-semibold text-[#1F1718]">
            {uploading
              ? uploadProgressText || 'Generating image link…'
              : 'Click to Select Images or Drag & Drop Here'}
          </span>
          <span className="text-xs text-[#6B5D5F] mt-1">
            Supports multiple JPG, PNG, WebP, or GIF photos (up to 20MB each)
          </span>
          <span className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading…' : 'Generate Image Links'}</span>
          </span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/*"
            disabled={uploading}
            onChange={handleFileInput}
            className="sr-only"
          />
        </label>

        {uploadError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-[#8B1E2B] text-xs font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>

      {/* Just-Generated Quick Copy Output */}
      {recentGenerated.length > 0 && (
        <div className="bg-[#EAF4EE] border border-[#1F5132]/25 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#1F5132]">
                Ready to Copy ({recentGenerated.length} New{' '}
                {recentGenerated.length === 1 ? 'Link' : 'Links'})
              </h3>
              <p className="text-[11px] text-[#355A44]">
                Copy any link individually or copy all at once for your Excel/CSV product sheet.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'all-newline',
                    recentGenerated.map((r) => r.fullUrl).join('\n'),
                    'All links (one per line)'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1F5132] text-white text-xs font-semibold hover:bg-[#173E26]"
              >
                {copiedId === 'all-newline' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy All Links</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    'all-csv',
                    recentGenerated.map((r) => r.fullUrl).join(', '),
                    'Comma-separated links'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#1F5132]/30 text-[#1F5132] text-xs font-semibold hover:bg-[#F3F8F5]"
              >
                {copiedId === 'all-csv' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy for Excel (Comma)</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {recentGenerated.map((item) => (
              <div
                key={`recent-${item.id}`}
                className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-lg bg-white border border-[#1F5132]/15"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <img
                    src={item.dataUrl}
                    alt={item.fileName}
                    className="w-10 h-10 rounded object-cover border border-[#E5DACB] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[#1F1718] truncate">
                      {item.fileName}
                    </p>
                    <input
                      type="text"
                      readOnly
                      value={item.fullUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full text-xs text-[#5A1424] bg-transparent focus:outline-none truncate font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAssigningLink(item);
                      setProductPickerQuery('');
                      setSetAsCover(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-[#5A1424] text-[#5A1424] text-xs font-semibold hover:bg-[#5A1424] hover:text-[#FAF7F2] transition-colors"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    <span>Use in Product</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(`recent-${item.id}`, item.fullUrl, 'Image link')
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold hover:bg-[#440D19]"
                  >
                    {copiedId === `recent-${item.id}` ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === `recent-${item.id}` ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={item.fullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${item.fileName}`}
                    className="p-1.5 rounded-md border border-[#E5DACB] text-[#3B2E30] hover:border-[#5A1424] hover:text-[#5A1424]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Library */}
      <div className="bg-white border border-[#E5DACB] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
            Generated Image Link Library
          </h3>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search filename or link..."
                className="w-full sm:w-56 min-h-[36px] pl-8 pr-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E5DACB] rounded-md focus:outline-none focus:border-[#5A1424]"
              />
            </div>
            <select
              aria-label="Filter by folder"
              value={filterFolder}
              onChange={(e) => setFilterFolder(e.target.value as MediaLinkFolder | 'All')}
              className="min-h-[36px] px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E5DACB] rounded-md font-semibold text-[#1F1718]"
            >
              <option value="All">All Folders</option>
              {FOLDERS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-[#8B1E2B] text-xs font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{loadError}</span>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#6B5D5F]">
            <Loader2 className="w-4 h-4 animate-spin text-[#5A1424]" />
            <span>Loading saved image links…</span>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-[#E5DACB] rounded-xl bg-[#FAF7F2]/60">
            <Link2 className="w-7 h-7 text-[#C8A464] mx-auto" />
            <p className="text-sm font-semibold text-[#1F1718]">
              {links.length === 0
                ? 'No image links generated yet'
                : 'No matching image links found'}
            </p>
            <p className="text-xs text-[#6B5D5F]">
              {links.length === 0
                ? 'Upload one or more photos above to get instant copy-ready HTTPS links.'
                : 'Try clearing your search or switching folders.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredLinks.map((item) => (
              <div
                key={item.id}
                className="flex flex-col border border-[#E5DACB] rounded-xl overflow-hidden bg-[#FAF7F2]/50 hover:border-[#C8A464] transition-colors"
              >
                <div className="relative h-44 bg-[#F3EDE2] overflow-hidden">
                  <img
                    src={item.dataUrl}
                    alt={item.fileName}
                    loading="lazy"
                    className="w-full h-full object-contain"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#1F1718]/80 text-[#FAF7F2] text-[10px] font-semibold">
                    {item.folder}
                  </span>
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-white/90 text-[#1F1718] text-[10px] font-semibold tabular-nums border border-[#E5DACB]">
                    {item.width}×{item.height} · {formatFileSize(item.sizeBytes)}
                  </span>
                </div>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#1F1718] truncate" title={item.fileName}>
                      {item.fileName}
                    </p>
                    <input
                      type="text"
                      readOnly
                      value={item.fullUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full px-2.5 py-1.5 text-[11px] font-mono text-[#5A1424] bg-white border border-[#E5DACB] rounded-md"
                    />
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAssigningLink(item);
                        setProductPickerQuery('');
                        setSetAsCover(true);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md border border-[#5A1424] bg-white text-[#5A1424] text-[11px] font-semibold hover:bg-[#5A1424] hover:text-[#FAF7F2] transition-colors"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>Use in Product</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy(item.id, item.fullUrl, 'Image link')}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-[#5A1424] text-[#FAF7F2] text-[11px] font-semibold hover:bg-[#440D19]"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      title="Copy HTML <img> tag"
                      onClick={() =>
                        void handleCopy(
                          `html-${item.id}`,
                          `<img src="${item.fullUrl}" alt="${item.fileName.replace(/"/g, '')}" />`,
                          'HTML image tag'
                        )
                      }
                      className="p-1.5 rounded-md border border-[#E5DACB] bg-white text-[#3B2E30] hover:border-[#5A1424] hover:text-[#5A1424]"
                    >
                      {copiedId === `html-${item.id}` ? (
                        <Check className="w-3.5 h-3.5 text-[#1F5132]" />
                      ) : (
                        <Code2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <a
                      href={item.fullUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open image link"
                      className="p-1.5 rounded-md border border-[#E5DACB] bg-white text-[#3B2E30] hover:border-[#5A1424] hover:text-[#5A1424]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    {confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => void handleDelete(item)}
                          className="px-2 py-1 rounded bg-[#8B1E2B] text-white text-[10px] font-semibold"
                        >
                          {deletingId === item.id ? '…' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 rounded border border-[#E5DACB] bg-white text-[10px]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title="Delete image link"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="p-1.5 rounded-md border border-[#E5DACB] bg-white text-[#8B1E2B] hover:bg-[#F6EAEC]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Instant Use in Product Modal */}
      {assigningLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setAssigningLink(null)}
            className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Use image in product"
            className="relative z-10 w-full max-w-lg max-h-[85vh] bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#E5DACB] flex items-center justify-between bg-[#F3EDE2]/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={assigningLink.dataUrl}
                  alt={assigningLink.fileName}
                  className="w-10 h-10 rounded object-cover border border-[#C8A464]/50 shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-serif text-lg font-semibold text-[#1F1718] leading-tight">
                    Use Image in Product
                  </h3>
                  <p className="text-[11px] text-[#6B5D5F] truncate">{assigningLink.fileName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssigningLink(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#E5DACB]/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
              {onUseInNewProduct && (
                <button
                  type="button"
                  onClick={() => {
                    const url = assigningLink.fullUrl;
                    setAssigningLink(null);
                    onUseInNewProduct(url);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] font-semibold transition-colors"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>Create New Product With This Image</span>
                </button>
              )}

              <div className="pt-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#1F1718]">Or Update Existing Product Instantly</p>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5A1424] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={setAsCover}
                      onChange={(e) => setSetAsCover(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#5A1424]"
                    />
                    <Star className="w-3 h-3" />
                    <span>Set as Cover Photo</span>
                  </label>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productPickerQuery}
                    onChange={(e) => setProductPickerQuery(e.target.value)}
                    placeholder="Search product by name or SKU..."
                    className="w-full min-h-[36px] pl-8 pr-3 py-1.5 bg-white border border-[#E5DACB] rounded-md focus:outline-none focus:border-[#5A1424]"
                  />
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1.5">
                  {pickerProducts.length === 0 ? (
                    <p className="text-center py-6 text-[#6B5D5F] italic">
                      No products found. Click “Create New Product” above.
                    </p>
                  ) : (
                    pickerProducts.map((p) => {
                      const alreadyLinked = p.images.includes(assigningLink.fullUrl);
                      const isBusy = attachingProductId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={Boolean(attachingProductId)}
                          onClick={() => void handleAttachToProduct(p)}
                          className="w-full flex items-center gap-3 p-2 rounded-lg bg-white border border-[#E5DACB] hover:border-[#5A1424] text-left transition-colors disabled:opacity-60"
                        >
                          {p.images[0] ? (
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              className="w-10 h-12 rounded object-cover border border-[#E5DACB] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-12 rounded bg-[#F3EDE2] shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#1F1718] truncate">{p.name}</p>
                            <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                              {p.sku} · {formatInr(p.discountPrice)} · {p.images.length}/8 photos
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded text-[10px] font-semibold shrink-0 ${
                              isBusy
                                ? 'bg-[#F3EDE2] text-[#5A1424]'
                                : alreadyLinked
                                  ? 'bg-[#EAF4EE] text-[#1F5132]'
                                  : 'bg-[#5A1424]/10 text-[#5A1424]'
                            }`}
                          >
                            {isBusy ? 'Saving…' : alreadyLinked ? (setAsCover ? 'Make Cover' : 'Added') : 'Attach'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
