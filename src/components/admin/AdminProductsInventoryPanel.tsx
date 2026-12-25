import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  ImagePlus,
  Link2,
  Loader2,
  MessageCircle,
  PackageCheck,
  Plus,
  Search,
  Share2,
  Star,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { CATEGORY_TAXONOMY, formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { formatFirestoreErrorMessage } from '../../lib/firebase';
import { adminService } from '../../services/adminService';
import { firestoreService } from '../../services/firestoreService';
import { mediaLinkService } from '../../services/mediaLinkService';
import { mediaUploadService } from '../../services/mediaUploadService';
import {
  downloadSampleProductTemplateXlsx,
  parseBulkProductFile,
} from '../../services/reportExportService';
import {
  InventoryVariant,
  MediaLinkRecord,
  Product,
  ProductColor,
  ProductType,
  StockHistoryEntry,
} from '../../types/store';
import {
  formatShortDate,
  isSafeMediaUrl,
  isSampleSeedProduct,
  isValidIsoDate,
} from '../../utils/wholesale';
import {
  buildProductShareUrl,
  buildWhatsAppShareUrl,
  copyTextToClipboard,
} from '../../utils/shareProduct';
import { ResilientImage } from '../ui/ResilientImage';

const STITCHED_SIZE_PRESETS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const PAGE_SIZE = 12;
const MAX_PRODUCT_IMAGES = 8;
const MAX_TOTAL_PRODUCT_IMAGES_CHARS = 740_000;
const MAX_SINGLE_PRODUCT_IMAGE_CHARS = 190_000;

function createBlankProduct(): Product {
  const randomCode = Math.floor(200 + Math.random() * 799);
  return {
    id: `swg-${Date.now()}`,
    sku: `SWG-WHL-${randomCode}`,
    slug: `wholesale-lot-${Date.now()}`,
    name: '',
    subtitle: '',
    category: 'stitched-suits',
    subcategory: 'Ready-made suits',
    categoryLabel: 'Stitched Suits',
    productType: 'Stitched',
    description: '',
    images: [],
    videoUrl: '',
    minOrderQty: 4,
    packSize: 4,
    price: 2490,
    discountPrice: 1490,
    discountPercent: 40,
    fabric: 'Chanderi Silk',
    occasion: 'Festive',
    workType: 'Zari',
    colors: [{ name: 'Assorted Set', hex: '#5A1424' }],
    sizes: ['M', 'L', 'XL', 'XXL'],
    stockQuantity: 40,
    specifications: {
      craftsmanship: 'Wholesale factory-direct finished set',
      care: 'Dry Clean Only',
      deliveryEstimate: 'Pan-India wholesale dispatch in 2–4 business days',
      customTailoringSupported: false,
      piecesCount: 3,
      bottomIncluded: true,
      dupattaIncluded: true,
      fabricComposition: 'Pure Silk / Cotton Blend',
      fabricLength: 'Kurta: 2.5m · Bottom: 2.5m · Dupatta: 2.25m',
      embroideryDetails: 'Zari & thread work',
    },
    rating: 4.8,
    reviewCount: 0,
    salesCount: 0,
    featuredStatus: false,
    bestSeller: false,
    isNewArrival: true,
    activeStatus: true,
    launchDate: '',
    stockEndDate: '',
    allowPreOrder: false,
    preOrderNote: '',
  };
}

function toLocalDatetimeInput(ms?: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const AdminProductsInventoryPanel: React.FC<{
  mode: 'products' | 'inventory';
  openCreateSignal?: number;
  initialImageUrl?: string | null;
  onConsumeInitialImage?: () => void;
}> = ({ mode, openCreateSignal = 0, initialImageUrl, onConsumeInitialImage }) => {
  const {
    userProfile,
    products,
    productsLoading,
    productsError,
    inventoryVariants,
    storeSettings,
    navigateToProduct,
    logAdminActivity,
    triggerSitemapRefresh,
    sendOrderNotification,
    showToast,
  } = useStore();

  const canFullProductCrud =
    userProfile.adminRole === 'Super Admin' || userProfile.adminRole === 'Product Manager';

  // --- Product Catalogue States ---
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [originalProductSnapshot, setOriginalProductSnapshot] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [showGeneratedPicker, setShowGeneratedPicker] = useState(false);
  const [generatedLinks, setGeneratedLinks] = useState<MediaLinkRecord[]>([]);
  const [generatedSearch, setGeneratedSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [clearingSamples, setClearingSamples] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#5A1424');
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  // --- Bulk Import Modal States ---
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkParsing, setBulkParsing] = useState(false);
  const [bulkCommitting, setBulkCommitting] = useState(false);
  const [bulkValidProducts, setBulkValidProducts] = useState<Product[]>([]);
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);

  // --- Inventory & Ledger States ---
  const [stockHistory, setStockHistory] = useState<StockHistoryEntry[]>([]);
  const [invSearch, setInvSearch] = useState('');
  const [invFilter, setInvFilter] = useState<'all' | 'low' | 'out'>('all');
  const [adjustingVariant, setAdjustingVariant] = useState<InventoryVariant | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(0);
  const [adjustThreshold, setAdjustThreshold] = useState<number>(5);
  const [adjustReason, setAdjustReason] = useState('');
  const [savingAdjust, setSavingAdjust] = useState(false);

  useEffect(() => {
    const unsub = adminService.subscribeStockHistory(setStockHistory);
    return () => unsub();
  }, []);

  const handledCreateSignalRef = useRef<number>(0);

  useEffect(() => {
    if (
      openCreateSignal > 0 &&
      openCreateSignal !== handledCreateSignalRef.current &&
      canFullProductCrud
    ) {
      handledCreateSignalRef.current = openCreateSignal;
      const blank = createBlankProduct();
      if (initialImageUrl && isSafeMediaUrl(initialImageUrl)) {
        blank.images = [initialImageUrl.trim()];
      }
      setIsNewProduct(true);
      setOriginalProductSnapshot(null);
      setEditingProduct(blank);
      setShowMoreDetails(false);
      setShowGeneratedPicker(false);
      setGeneratedSearch('');
      setNewImageUrl('');
      setNewColorName('');
      setUploadError('');
      setFormError('');
      onConsumeInitialImage?.();
    }
    if (openCreateSignal === 0) {
      handledCreateSignalRef.current = 0;
    }
  }, [openCreateSignal, canFullProductCrud, initialImageUrl, onConsumeInitialImage]);

  const isProductModalOpen = Boolean(editingProduct);

  useEffect(() => {
    if (!isProductModalOpen) return;
    const unsub = mediaLinkService.subscribeMediaLinks(
      (items) => setGeneratedLinks(items),
      () => {
        // Non-fatal inside product modal
      }
    );
    return () => unsub();
  }, [isProductModalOpen]);

  const filteredGeneratedLinks = useMemo(() => {
    const q = generatedSearch.trim().toLowerCase();
    if (!q) return generatedLinks;
    return generatedLinks.filter(
      (item) =>
        item.fileName.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q)
    );
  }, [generatedLinks, generatedSearch]);

  const productLookup = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (stockStatusFilter === 'in_stock' && p.stockQuantity <= 0) return false;
      if (stockStatusFilter === 'low_stock' && (p.stockQuantity <= 0 || p.stockQuantity > 10)) return false;
      if (stockStatusFilter === 'out_of_stock' && p.stockQuantity > 0) return false;
      return true;
    });
  }, [products, searchTerm, categoryFilter, stockStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const paginatedProducts = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, currentPage, totalPages]);

  const filteredVariants = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return inventoryVariants.filter((v) => {
      const parent = productLookup.get(v.productId);
      if (q) {
        const match =
          v.sku.toLowerCase().includes(q) ||
          v.size.toLowerCase().includes(q) ||
          v.colorName.toLowerCase().includes(q) ||
          (parent?.name.toLowerCase().includes(q) ?? false);
        if (!match) return false;
      }
      const threshold = v.lowStockThreshold ?? 5;
      if (invFilter === 'low' && (v.stockQuantity <= 0 || v.stockQuantity > threshold)) return false;
      if (invFilter === 'out' && v.stockQuantity > 0) return false;
      return true;
    });
  }, [inventoryVariants, productLookup, invSearch, invFilter]);

  const openCreateModal = () => {
    setIsNewProduct(true);
    setOriginalProductSnapshot(null);
    setEditingProduct(createBlankProduct());
    setShowMoreDetails(false);
    setShowGeneratedPicker(false);
    setGeneratedSearch('');
    setNewImageUrl('');
    setNewColorName('');
    setUploadError('');
    setFormError('');
  };

  const openEditModal = (product: Product) => {
    setIsNewProduct(false);
    const clone = JSON.parse(JSON.stringify(product)) as Product;
    // Normalize optional/legacy fields so editing older records never fails validation
    clone.subtitle = clone.subtitle ?? '';
    clone.description = clone.description ?? '';
    clone.fabric = clone.fabric ?? '';
    clone.occasion = clone.occasion ?? 'Festive';
    clone.workType = clone.workType ?? 'Zari';
    clone.images = Array.isArray(clone.images) ? clone.images : [];
    clone.colors =
      Array.isArray(clone.colors) && clone.colors.length > 0
        ? clone.colors
        : [{ name: 'Assorted Set', hex: '#5A1424' }];
    clone.sizes =
      Array.isArray(clone.sizes) && clone.sizes.length > 0
        ? clone.sizes
        : clone.productType === 'Unstitched'
          ? ['Unstitched (Free Size)']
          : ['M', 'L', 'XL'];
    clone.specifications =
      clone.specifications && typeof clone.specifications === 'object'
        ? clone.specifications
        : {
            craftsmanship: 'Wholesale factory-direct finished set',
            care: 'Dry Clean Only',
            deliveryEstimate: 'Pan-India wholesale dispatch in 2–4 business days',
          };
    clone.minOrderQty = Math.max(2, Number(clone.minOrderQty || 4));
    clone.packSize = Math.max(2, Number(clone.packSize || clone.minOrderQty || 4));
    clone.rating = Number.isFinite(Number(clone.rating)) ? Number(clone.rating) : 4.8;
    clone.reviewCount = Number.isFinite(Number(clone.reviewCount)) ? Number(clone.reviewCount) : 0;
    clone.salesCount = Number.isFinite(Number(clone.salesCount)) ? Number(clone.salesCount) : 0;
    clone.activeStatus = clone.activeStatus !== false;
    setOriginalProductSnapshot(product);
    setEditingProduct(clone);
    setShowMoreDetails(false);
    setShowGeneratedPicker(false);
    setGeneratedSearch('');
    setNewImageUrl('');
    setNewColorName('');
    setUploadError('');
    setFormError('');
  };

  const handleDuplicateProduct = (product: Product) => {
    const clone = JSON.parse(JSON.stringify(product)) as Product;
    const copySuffix = Math.floor(100 + Math.random() * 899);
    const baseSku = (product.sku || 'SWG-WHL').replace(/[^A-Za-z0-9-]/g, '-').slice(0, 30);
    const baseSlug = (product.slug || product.id).replace(/[^a-z0-9-]/gi, '-').toLowerCase().slice(0, 128);
    clone.id = `swg-${Date.now()}`;
    clone.sku = `${baseSku}-COPY-${copySuffix}`.slice(0, 40);
    clone.slug = `${baseSlug}-copy-${copySuffix}`.slice(0, 140);
    clone.name = `${product.name} (Copy)`.slice(0, 140);
    clone.salesCount = 0;
    clone.soldQuantity = 0;
    clone.reservedQuantity = 0;
    clone.activeStatus = false;
    setIsNewProduct(true);
    setOriginalProductSnapshot(null);
    setEditingProduct(clone);
    setShowMoreDetails(false);
    setShowGeneratedPicker(false);
    setGeneratedSearch('');
    setNewImageUrl('');
    setNewColorName('');
    setUploadError('');
    setFormError('');
  };

  const processProductImageFiles = async (rawFiles: File[]) => {
    if (!editingProduct || rawFiles.length === 0) return;

    const existingImages = editingProduct.images.filter((img) => Boolean(img && img.trim()));
    const remainingSlots = Math.max(0, MAX_PRODUCT_IMAGES - existingImages.length);
    if (remainingSlots === 0) {
      const msg = `Maximum ${MAX_PRODUCT_IMAGES} product photos reached. Remove one to upload another.`;
      setUploadError(msg);
      setFormError(msg);
      return;
    }

    const existingChars = existingImages.reduce((sum, img) => sum + img.length, 0);
    let remainingBudget = MAX_TOTAL_PRODUCT_IMAGES_CHARS - existingChars;
    if (remainingBudget < 35_000) {
      const msg = 'Storage limit for this product’s photos is full. Remove a photo before uploading more.';
      setUploadError(msg);
      setFormError(msg);
      return;
    }

    const selectedFiles = rawFiles.slice(0, remainingSlots);
    const skippedForSlotLimit = rawFiles.length - selectedFiles.length;

    setUploadingImages(true);
    setUploadError('');
    setFormError('');
    try {
      const uploadedUrls: string[] = [];
      const failureMessages: string[] = [];

      for (let idx = 0; idx < selectedFiles.length; idx++) {
        const file = selectedFiles[idx];
        const filesLeft = selectedFiles.length - idx;
        const perImageBudget = Math.max(
          30_000,
          Math.min(MAX_SINGLE_PRODUCT_IMAGE_CHARS, Math.floor(remainingBudget / filesLeft))
        );
        if (remainingBudget < 28_000) {
          failureMessages.push(`${file.name}: product photo storage limit reached`);
          continue;
        }
        const highDetail = perImageBudget >= 120_000;
        const res = await mediaUploadService.uploadPersistentImage(file, {
          maxWidth: highDetail ? 1080 : 900,
          maxHeight: highDetail ? 1440 : 1200,
          maxDataUrlChars: perImageBudget,
        });
        if (res.ok && res.url) {
          uploadedUrls.push(res.url);
          remainingBudget -= res.url.length;
        } else {
          failureMessages.push(res.message || `Could not process "${file.name}".`);
        }
      }

      if (uploadedUrls.length > 0) {
        setEditingProduct((prev) =>
          prev
            ? {
                ...prev,
                images: [...prev.images, ...uploadedUrls].slice(0, MAX_PRODUCT_IMAGES),
              }
            : prev
        );
        showToast(
          `Uploaded ${uploadedUrls.length} product photo${uploadedUrls.length > 1 ? 's' : ''}${
            skippedForSlotLimit > 0 ? ` (${skippedForSlotLimit} skipped — max ${MAX_PRODUCT_IMAGES} photos)` : ''
          }.`,
          'success'
        );
      }
      if (failureMessages.length > 0) {
        const combined = failureMessages.slice(0, 2).join(' ');
        setUploadError(combined);
        setFormError(combined);
      }
    } catch {
      const msg = 'Could not process one or more selected image files.';
      setUploadError(msg);
      setFormError(msg);
    } finally {
      setUploadingImages(false);
    }
  };

  const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    await processProductImageFiles(rawFiles);
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!editingProduct || !file) return;
    setUploadingVideo(true);
    setUploadError('');
    setFormError('');
    try {
      const res = await mediaUploadService.uploadRealMediaFile(file);
      if (!res.ok || !res.url) {
        const msg = res.message || 'Video upload failed. Use MP4, WebM, or MOV under 50MB.';
        setUploadError(msg);
        setFormError(msg);
        return;
      }
      setEditingProduct((prev) => (prev ? { ...prev, videoUrl: res.url } : prev));
      showToast('Real product video uploaded successfully!', 'success');
    } catch {
      const msg = 'Unable to upload video file right now.';
      setUploadError(msg);
      setFormError(msg);
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const sampleSeedProducts = useMemo(
    () => products.filter((p) => isSampleSeedProduct(p)),
    [products]
  );

  const handlePurgeSampleProducts = async () => {
    if (sampleSeedProducts.length === 0) return;
    setClearingSamples(true);
    try {
      const removed = await firestoreService.deleteSampleSeedProducts(
        sampleSeedProducts.map((p) => p.id)
      );
      await logAdminActivity({
        action: 'Cleared Sample Products',
        module: 'Products',
        relatedLabel: `${removed} demo products removed`,
      });
      void triggerSitemapRefresh(`Removed ${removed} demo products`);
      showToast(
        `Removed ${removed} sample demo product(s). Your storefront now shows only your real uploaded catalogue.`,
        'success'
      );
    } catch {
      showToast('Could not remove sample products. Check admin role permissions.', 'error');
    } finally {
      setClearingSamples(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const p = editingProduct;

    const categoryLabelMapQuick: Record<Product['category'], string> = {
      'stitched-suits': 'Stitched Suits',
      'unstitched-suits': 'Unstitched Suits',
      'indo-western': 'Indo-Western',
      'designer-suits': 'Designer Suits',
      'party-wear': 'Party Wear',
      'festive-collection': 'Festive Collection',
      'casual-wear': 'Casual Wear',
    };
    const safeMoqQuick = Math.max(2, Math.min(1000, Math.round(Number(p.minOrderQty || 4))));
    const safePackQuick = Math.max(2, Math.min(200, Math.round(Number(p.packSize || safeMoqQuick))));
    const trimmedName = p.name.trim();
    const trimmedSku = p.sku.trim().toUpperCase().replace(/[\s_]+/g, '-');
    const trimmedSubtitle =
      p.subtitle.trim() ||
      `${p.productType} ${categoryLabelMapQuick[p.category]} Wholesale Set`.slice(0, 200);
    const trimmedDescription =
      p.description.trim() ||
      `${trimmedName} — Wholesale ${safePackQuick}-piece ${p.productType.toLowerCase()} set (MOQ ${safeMoqQuick} pcs). Supplied direct from SWARGRANI, Kolkata.`.slice(
        0,
        2500
      );
    const trimmedFabric = p.fabric.trim() || 'Assorted Blend';
    const trimmedOccasion = p.occasion.trim() || 'Festive';
    const trimmedWorkType = p.workType.trim() || 'Embroidered';
    const trimmedVideo = p.videoUrl?.trim() || '';

    if (trimmedName.length < 3 || trimmedName.length > 140) {
      setFormError('Product name must be between 3 and 140 characters.');
      return;
    }
    if (!/^[A-Za-z0-9-]+$/.test(trimmedSku) || trimmedSku.length < 3 || trimmedSku.length > 40) {
      setFormError('SKU must be 3–40 characters using only letters, numbers, and hyphens (e.g. SWG-WHL-201).');
      return;
    }
    if (trimmedSubtitle.length < 3 || trimmedSubtitle.length > 200) {
      setFormError('Subtitle must be between 3 and 200 characters.');
      return;
    }
    if (trimmedDescription.length < 10 || trimmedDescription.length > 2500) {
      setFormError('Description must be between 10 and 2500 characters.');
      return;
    }
    if (trimmedFabric.length < 2 || trimmedOccasion.length < 2 || trimmedWorkType.length < 2) {
      setFormError('Fabric, Occasion, and Work Type must each be at least 2 characters.');
      return;
    }
    if (
      !Number.isFinite(p.price) ||
      !Number.isFinite(p.discountPrice) ||
      p.price <= 0 ||
      p.price > 1_000_000 ||
      p.discountPrice <= 0 ||
      p.discountPrice > p.price
    ) {
      setFormError('Wholesale rate must be greater than ₹0 and less than or equal to Retail MRP.');
      return;
    }

    const safeImages = p.images
      .map((img) => img.trim())
      .filter((img) => isSafeMediaUrl(img))
      .slice(0, MAX_PRODUCT_IMAGES);
    const totalImageChars = safeImages.reduce((sum, img) => sum + img.length, 0);
    if (totalImageChars > 820_000) {
      setFormError('Combined photo size is too large to save in one product. Remove a photo or re-upload smaller JPG/WebP files.');
      return;
    }

    if (trimmedVideo && (!isSafeMediaUrl(trimmedVideo) || trimmedVideo.length < 5 || trimmedVideo.length > 500)) {
      setFormError('Video URL must be a valid link between 5 and 500 characters.');
      return;
    }

    if (safeImages.length === 0 && !trimmedVideo) {
      setFormError('Please upload at least 1 real product photo or 1 real product video.');
      return;
    }

    const safeColors = p.colors
      .map((c) => ({ ...c, name: c.name.trim().slice(0, 64) }))
      .filter((c) => c.name.length >= 2)
      .slice(0, 6);
    const safeSizes = p.sizes.map((s) => s.trim()).filter(Boolean).slice(0, 8);
    if (safeSizes.length === 0 || safeColors.length === 0) {
      setFormError('Please select at least 1 size/yardage option and 1 colour (name 2+ characters).');
      return;
    }

    const safeMoq = Math.max(2, Math.min(1000, Math.round(Number(p.minOrderQty || 4))));
    const safePack = Math.max(2, Math.min(200, Math.round(Number(p.packSize || safeMoq))));
    const discountPercent = Math.max(
      0,
      Math.min(95, Math.round(((p.price - p.discountPrice) / p.price) * 100))
    );
    const generatedSlug = (
      p.slug.trim() ||
      trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    )
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 140);
    const cleanSlug = generatedSlug.length >= 3 ? generatedSlug : p.id.toLowerCase().slice(0, 140);

    const categoryLabelMap: Record<Product['category'], string> = {
      'stitched-suits': 'Stitched Suits',
      'unstitched-suits': 'Unstitched Suits',
      'indo-western': 'Indo-Western',
      'designer-suits': 'Designer Suits',
      'party-wear': 'Party Wear',
      'festive-collection': 'Festive Collection',
      'casual-wear': 'Casual Wear',
    };

    const safeLaunchDate = isValidIsoDate(p.launchDate) ? p.launchDate!.trim() : undefined;
    const safeStockEndDate = isValidIsoDate(p.stockEndDate) ? p.stockEndDate!.trim() : undefined;
    if (safeLaunchDate && safeStockEndDate && safeStockEndDate < safeLaunchDate) {
      setFormError('Stock Ending Date must be on or after the Launching Date.');
      return;
    }

    const payload: Product = {
      ...p,
      sku: trimmedSku,
      slug: cleanSlug,
      name: trimmedName,
      subtitle: trimmedSubtitle,
      description: trimmedDescription,
      fabric: trimmedFabric,
      occasion: trimmedOccasion,
      workType: trimmedWorkType,
      images: safeImages,
      categoryLabel: categoryLabelMap[p.category],
      discountPercent,
      minOrderQty: safeMoq,
      packSize: safePack,
      sizes: safeSizes,
      videoUrl: trimmedVideo || undefined,
      costPrice:
        typeof p.costPrice === 'number' && Number.isFinite(p.costPrice) && p.costPrice > 0
          ? p.costPrice
          : undefined,
      scheduledPublishAtMs:
        typeof p.scheduledPublishAtMs === 'number' && p.scheduledPublishAtMs > 0
          ? p.scheduledPublishAtMs
          : undefined,
      launchDate: safeLaunchDate,
      stockEndDate: safeStockEndDate,
      allowPreOrder: Boolean(p.allowPreOrder),
      preOrderNote: p.preOrderNote?.trim() ? p.preOrderNote.trim().slice(0, 160) : undefined,
      colors: safeColors.map((c, idx) => {
        const fallbackImg = safeImages.length > 0 ? safeImages[idx % safeImages.length] || safeImages[0] : undefined;
        // Never duplicate large data:image/ strings across colors to stay well under Firestore's 1MB doc limit
        const existingImg = c.image && !c.image.startsWith('data:image/') ? c.image : undefined;
        const candidateImg = existingImg || (fallbackImg && !fallbackImg.startsWith('data:image/') ? fallbackImg : undefined);
        return candidateImg ? { name: c.name, hex: c.hex, image: candidateImg } : { name: c.name, hex: c.hex };
      }),
    };

    setSaving(true);
    setUploadError('');
    setFormError('');
    try {
      const saveResult = await firestoreService.upsertProduct(payload, isNewProduct);
      try {
        await logAdminActivity({
          action: isNewProduct ? 'Created Product' : 'Updated Product',
          module: 'Products',
          relatedId: payload.id,
          relatedLabel: `${payload.sku} · ${payload.name}`,
          previousValue: originalProductSnapshot
            ? `Price ₹${originalProductSnapshot.discountPrice}, Stock ${originalProductSnapshot.stockQuantity}`
            : undefined,
          updatedValue: `Price ₹${payload.discountPrice}, Stock ${payload.stockQuantity}, Active: ${payload.activeStatus}`,
        });
      } catch (logErr) {
        console.warn('Product saved, admin log skipped:', logErr);
      }
      void triggerSitemapRefresh(
        `${isNewProduct ? 'Product Created' : 'Product Updated'}: ${payload.sku}`
      );
      const isFutureScheduled =
        typeof payload.scheduledPublishAtMs === 'number' &&
        payload.scheduledPublishAtMs > Date.now();
      const visibilityNote = !payload.activeStatus
        ? ' (Saved as Draft — hidden from storefront)'
        : isFutureScheduled
          ? ` (Scheduled to go live on ${new Date(payload.scheduledPublishAtMs!).toLocaleDateString('en-IN')})`
          : ' (Live on storefront)';
      if (saveResult?.inventoryWarning) {
        showToast(`${payload.name} saved${visibilityNote}. ${saveResult.inventoryWarning}`, 'info');
      } else {
        showToast(
          isNewProduct
            ? `${payload.name} created${visibilityNote}.`
            : `${payload.name} updated${visibilityNote}.`,
          'success'
        );
      }
      setEditingProduct(null);
    } catch (err) {
      setFormError(formatFirestoreErrorMessage(err, 'Unable to save product to Firestore.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    try {
      await firestoreService.deleteProduct(product.id);
      await logAdminActivity({
        action: 'Deleted Product',
        module: 'Products',
        relatedId: product.id,
        relatedLabel: `${product.sku} · ${product.name}`,
      });
      void triggerSitemapRefresh(`Product Deleted: ${product.sku}`);
      showToast(`Deleted ${product.name} from Firestore.`, 'info');
    } catch (err) {
      showToast(formatFirestoreErrorMessage(err, 'Failed to delete product. Check role permissions.'), 'error');
    }
  };

  const handleTogglePublish = async (product: Product) => {
    try {
      await firestoreService.patchProduct(product.id, { activeStatus: !product.activeStatus });
      await logAdminActivity({
        action: !product.activeStatus ? 'Published Product' : 'Unpublished Product',
        module: 'Products',
        relatedId: product.id,
        relatedLabel: product.sku,
        previousValue: String(product.activeStatus),
        updatedValue: String(!product.activeStatus),
      });
      void triggerSitemapRefresh(
        `${!product.activeStatus ? 'Published' : 'Unpublished'} Product: ${product.sku}`
      );
      showToast(
        !product.activeStatus
          ? `${product.name} is now published live.`
          : `${product.name} unpublished from storefront.`,
        'success'
      );
    } catch (err) {
      showToast(formatFirestoreErrorMessage(err, 'Failed to update publish status.'), 'error');
    }
  };

  const handleToggleBestSeller = async (product: Product) => {
    try {
      await firestoreService.patchProduct(product.id, { bestSeller: !product.bestSeller });
      void triggerSitemapRefresh(`Updated Best Seller Collection: ${product.sku}`);
      showToast('Best seller flag updated.', 'info');
    } catch (err) {
      showToast(formatFirestoreErrorMessage(err, 'Failed to update best seller status.'), 'error');
    }
  };

  const handleBulkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkParsing(true);
    try {
      const result = await parseBulkProductFile(file);
      setBulkValidProducts(result.validProducts);
      setBulkErrors(result.errors);
    } catch {
      setBulkValidProducts([]);
      setBulkErrors(['Unable to parse uploaded spreadsheet. Use the provided .xlsx template.']);
    } finally {
      setBulkParsing(false);
      e.target.value = '';
    }
  };

  const handleCommitBulkImport = async () => {
    if (bulkValidProducts.length === 0) return;
    setBulkCommitting(true);
    try {
      const imported = await adminService.bulkImportProducts(bulkValidProducts, userProfile.email);
      await logAdminActivity({
        action: 'Bulk Product Import',
        module: 'Products',
        relatedLabel: `${imported} products`,
        updatedValue: bulkValidProducts.map((p) => p.sku).slice(0, 10).join(', '),
      });
      void triggerSitemapRefresh(`Bulk Product Import: ${imported} items`);
      showToast(`Imported ${imported} products and initialized variant inventory.`, 'success');
      setBulkValidProducts([]);
      setBulkErrors([]);
      setBulkOpen(false);
    } catch (err) {
      showToast(
        formatFirestoreErrorMessage(err, 'Bulk import failed. Ensure all SKUs are unique and valid.'),
        'error'
      );
    } finally {
      setBulkCommitting(false);
    }
  };

  const openAdjustModal = (variant: InventoryVariant) => {
    setAdjustingVariant(variant);
    setAdjustQty(variant.stockQuantity);
    setAdjustThreshold(variant.lowStockThreshold ?? 5);
    setAdjustReason('');
  };

  const handleSaveVariantAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingVariant) return;
    setSavingAdjust(true);
    try {
      const parentProduct = productLookup.get(adjustingVariant.productId);
      const siblings = inventoryVariants.filter((v) => v.productId === adjustingVariant.productId);
      await adminService.adjustVariantStockAtomic({
        variant: adjustingVariant,
        product: parentProduct,
        nextQty: adjustQty,
        lowStockThreshold: adjustThreshold,
        reason: adjustReason || 'Manual inventory reconciliation',
        actorEmail: userProfile.email,
        allVariantsForProduct: siblings,
      });

      await logAdminActivity({
        action: 'Stock Adjusted',
        module: 'Inventory',
        relatedId: adjustingVariant.id,
        relatedLabel: `${adjustingVariant.sku} (${adjustingVariant.size} / ${adjustingVariant.colorName})`,
        previousValue: String(adjustingVariant.stockQuantity),
        updatedValue: String(adjustQty),
      });

      if (adjustQty <= adjustThreshold && parentProduct) {
        await sendOrderNotification({
          event: 'low_stock_alert',
          recipientEmail: userProfile.email,
          subject: `Low Stock Alert: ${parentProduct.name} (${adjustingVariant.sku})`,
          message: `Variant ${adjustingVariant.size} · ${adjustingVariant.colorName} now has ${adjustQty} unit(s) available (threshold: ${adjustThreshold}).`,
        });
      }

      showToast(`Updated stock for ${adjustingVariant.sku} to ${adjustQty} unit(s).`, 'success');
      setAdjustingVariant(null);
    } catch (err) {
      showToast(formatFirestoreErrorMessage(err, 'Failed to update variant stock.'), 'error');
    } finally {
      setSavingAdjust(false);
    }
  };

  if (mode === 'inventory') {
    const totalAvailableUnits = inventoryVariants.reduce((s, v) => s + v.stockQuantity, 0);
    const totalReservedUnits = inventoryVariants.reduce((s, v) => s + (v.reservedQuantity ?? 0), 0);
    const totalSoldUnits = inventoryVariants.reduce((s, v) => s + (v.soldQuantity ?? 0), 0);
    const lowStockVariants = inventoryVariants.filter((v) => {
      const t = v.lowStockThreshold ?? 5;
      return v.stockQuantity > 0 && v.stockQuantity <= t;
    }).length;
    const outOfStockVariants = inventoryVariants.filter((v) => v.stockQuantity <= 0).length;

    return (
      <div className="space-y-6">
        {/* Inventory KPI Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Tracked SKUs', value: inventoryVariants.length, tone: 'text-[#1F1718]' },
            { label: 'Available Units', value: totalAvailableUnits, tone: 'text-[#1F5132]' },
            { label: 'Reserved (COD)', value: totalReservedUnits, tone: 'text-[#8B5E1A]' },
            { label: 'Sold Units', value: totalSoldUnits, tone: 'text-[#5A1424]' },
            { label: 'Low Stock Variants', value: lowStockVariants, tone: 'text-[#8B5E1A]' },
            { label: 'Out of Stock', value: outOfStockVariants, tone: 'text-[#8B1E2B]' },
          ].map((stat) => (
            <div key={stat.label} className="bg-white border border-[#E5DACB] rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#6B5D5F] font-semibold">
                {stat.label}
              </p>
              <p className={`mt-1 font-serif text-2xl font-bold tabular-nums ${stat.tone}`}>
                {stat.value.toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={invSearch}
              onChange={(e) => setInvSearch(e.target.value)}
              placeholder="Search SKU, garment name, size or colour..."
              className="w-full min-h-[40px] pl-9 pr-3 bg-white border border-[#E5DACB] rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            {(
              [
                { id: 'all', label: `All Variants (${inventoryVariants.length})` },
                { id: 'low', label: `Low Stock (${lowStockVariants})` },
                { id: 'out', label: `Out of Stock (${outOfStockVariants})` },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setInvFilter(btn.id)}
                className={`px-3.5 py-2 rounded-lg border font-semibold ${
                  invFilter === btn.id
                    ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                    : 'bg-white text-[#3B2E30] border-[#E5DACB]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Variant Inventory Table */}
        <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F3EDE2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                  <th className="py-3.5 px-4">Product &amp; SKU</th>
                  <th className="py-3.5 px-3">Variant (Size / Colour)</th>
                  <th className="py-3.5 px-3 text-right">Available</th>
                  <th className="py-3.5 px-3 text-right">Reserved</th>
                  <th className="py-3.5 px-3 text-right">Sold</th>
                  <th className="py-3.5 px-3">Health</th>
                  <th className="py-3.5 px-4 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD0]">
                {filteredVariants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#6B5D5F]">
                      No inventory variants match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredVariants.slice(0, 80).map((variant) => {
                    const parent = productLookup.get(variant.productId);
                    const threshold = variant.lowStockThreshold ?? 5;
                    const isOut = variant.stockQuantity <= 0;
                    const isLow = !isOut && variant.stockQuantity <= threshold;
                    return (
                      <tr key={variant.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#1F1718]">
                            {parent?.name || variant.productId}
                          </p>
                          <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                            {variant.sku} · {parent?.productType || 'Apparel'}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-medium text-[#1F1718]">{variant.size}</span>
                          <span className="text-[#6B5D5F]"> · {variant.colorName}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-bold tabular-nums text-[#1F1718]">
                          {variant.stockQuantity}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#8B5E1A]">
                          {variant.reservedQuantity ?? 0}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#5A1424]">
                          {variant.soldQuantity ?? 0}
                        </td>
                        <td className="py-3 px-3">
                          {isOut ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F6EAEC] text-[#8B1E2B] font-semibold text-[11px]">
                              <AlertTriangle className="w-3 h-3" /> Out of Stock
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FDF4E7] text-[#8B5E1A] font-semibold text-[11px]">
                              <AlertCircle className="w-3 h-3" /> Low (&le;{threshold})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EAF4EE] text-[#1F5132] font-semibold text-[11px]">
                              <PackageCheck className="w-3 h-3" /> Healthy
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openAdjustModal(variant)}
                            className="px-3 py-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424] font-semibold text-[#5A1424]"
                          >
                            Adjust Stock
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

        {/* Immutable Stock History Ledger */}
        <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#5A1424]" />
              <h3 className="font-serif text-lg font-semibold text-[#1F1718]">
                Stock Movement Ledger
              </h3>
            </div>
            <span className="text-[11px] text-[#6B5D5F]">
              Immutable audit trail across checkout, cancellations, returns &amp; manual edits
            </span>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#6B5D5F]">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-3">SKU &amp; Variant</th>
                  <th className="py-2.5 px-3">Event</th>
                  <th className="py-2.5 px-3 text-right">Change</th>
                  <th className="py-2.5 px-3">Reason / Reference</th>
                  <th className="py-2.5 px-4">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DFD0]">
                {stockHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#6B5D5F]">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  stockHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 px-4 tabular-nums text-[11px] text-[#6B5D5F]">
                        {new Date(h.createdAtMs).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#1F1718]">{h.sku}</span>
                        <span className="text-[#6B5D5F]">
                          {' '}
                          ({h.size} · {h.colorName})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#5A1424]">{h.changeType}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold">
                        <span className={h.delta >= 0 ? 'text-[#1F5132]' : 'text-[#8B1E2B]'}>
                          {h.delta >= 0 ? `+${h.delta}` : h.delta}
                        </span>{' '}
                        <span className="text-[11px] font-normal text-[#6B5D5F]">
                          ({h.previousQty} &rarr; {h.newQty})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#3B2E30]">
                        {h.reason}
                        {h.orderNumber ? ` (${h.orderNumber})` : ''}
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-[#6B5D5F]">{h.actorEmail}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Adjust Variant Stock Modal */}
        {adjustingVariant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              onClick={() => setAdjustingVariant(null)}
              className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
            />
            <form
              onSubmit={handleSaveVariantAdjustment}
              className="relative z-10 w-full max-w-md bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#E5DACB]">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#1F1718]">
                    Adjust Variant Stock
                  </h3>
                  <p className="text-[11px] text-[#6B5D5F]">
                    {adjustingVariant.sku} · {adjustingVariant.size} · {adjustingVariant.colorName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustingVariant(null)}
                  className="text-[#6B5D5F] font-semibold"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#1F1718]">Available Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Low Stock Alert At</label>
                  <input
                    type="number"
                    min={1}
                    value={adjustThreshold}
                    onChange={(e) => setAdjustThreshold(Math.max(1, Number(e.target.value)))}
                    className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#1F1718]">Audit Reason *</label>
                <input
                  type="text"
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Fresh atelier batch received from New Market workshop"
                  className="mt-1 w-full min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-md"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustingVariant(null)}
                  className="px-4 py-2 rounded-md border border-[#E5DACB] bg-white font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdjust}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold"
                >
                  {savingAdjust && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Commit Stock Update</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- Products Mode ---
  const subcatOptions =
    editingProduct && editingProduct.category in CATEGORY_TAXONOMY
      ? CATEGORY_TAXONOMY[editingProduct.category as keyof typeof CATEGORY_TAXONOMY].subcategories
      : ['Designer suits', 'Party wear suits', 'Festive wear', 'Casual wear'];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search name, SKU, fabric..."
              className="w-full min-h-[40px] pl-9 pr-3 bg-white border border-[#E5DACB] rounded-lg text-xs"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-lg text-xs"
          >
            <option value="all">All Categories</option>
            <option value="stitched-suits">Stitched Suits</option>
            <option value="unstitched-suits">Unstitched Suits</option>
            <option value="indo-western">Indo-Western</option>
            <option value="designer-suits">Designer Suits</option>
            <option value="party-wear">Party Wear</option>
            <option value="festive-collection">Festive Collection</option>
            <option value="casual-wear">Casual Wear</option>
          </select>

          <select
            value={stockStatusFilter}
            onChange={(e) => {
              setStockStatusFilter(e.target.value as typeof stockStatusFilter);
              setCurrentPage(1);
            }}
            className="min-h-[40px] px-3 bg-white border border-[#E5DACB] rounded-lg text-xs"
          >
            <option value="all">All Stock States</option>
            <option value="in_stock">In Stock (&gt;0)</option>
            <option value="low_stock">Low Stock (&le;10)</option>
            <option value="out_of_stock">Out of Stock (0)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canFullProductCrud && sampleSeedProducts.length > 0 && (
            <button
              type="button"
              disabled={clearingSamples}
              onClick={handlePurgeSampleProducts}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 border border-[#8B1E2B]/50 bg-[#F6EAEC] hover:bg-[#8B1E2B] text-[#8B1E2B] hover:text-white text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
            >
              {clearingSamples ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              <span>Remove {sampleSeedProducts.length} Sample Products</span>
            </button>
          )}
          {canFullProductCrud && (
            <>
              <button
                type="button"
                onClick={() => setBulkOpen(true)}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 border border-[#C8A464] bg-white hover:bg-[#F3EDE2] text-[#1F1718] text-xs font-semibold rounded-md"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#5A1424]" />
                <span>Bulk Import (.xlsx/.csv)</span>
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add Wholesale Product</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!canFullProductCrud && (
        <div className="p-3 rounded-lg bg-[#F3EDE2] border border-[#E5DACB] text-xs text-[#5A1424] flex items-center gap-2">
          <Boxes className="w-4 h-4 shrink-0" />
          <span>
            Signed in as <strong>{userProfile.adminRole}</strong>. Use the{' '}
            <strong>Inventory &amp; Ledger</strong> section to adjust variant stock levels. Full
            catalogue edits require Product Manager or Super Admin permissions.
          </span>
        </div>
      )}

      {storeSettings.stockUpdateMode && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            <strong>Stock Update Mode is ON:</strong> Product updates save normally here, but public
            visitors currently see the <strong>Stock Update Page</strong> instead of the storefront
            until you turn Stock Update Mode OFF.
          </span>
        </div>
      )}

      {productsError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-xs text-[#8B1E2B] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Could not load products:</strong> {productsError}
          </span>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white border border-[#E5DACB] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3EDE2] border-b border-[#E5DACB] text-[11px] uppercase tracking-wider text-[#5A1424]">
                <th className="py-3.5 px-4 font-semibold">Product</th>
                <th className="py-3.5 px-3 font-semibold">Category</th>
                <th className="py-3.5 px-3 font-semibold">Pricing (INR)</th>
                <th className="py-3.5 px-3 font-semibold">Stock</th>
                <th className="py-3.5 px-3 font-semibold">Merchandising</th>
                <th className="py-3.5 px-3 font-semibold">Visibility</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9DFD0]">
              {productsLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#6B5D5F]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#5A1424]" />
                      <span>Loading products from Firestore...</span>
                    </span>
                  </td>
                </tr>
              ) : paginatedProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center space-y-2.5">
                    <Database className="w-7 h-7 text-[#C8A464] mx-auto" />
                    <p className="font-semibold text-[#1F1718]">
                      {products.length === 0
                        ? 'No products uploaded yet'
                        : 'No products match your search or filters'}
                    </p>
                    <p className="text-[11px] text-[#6B5D5F]">
                      {products.length === 0
                        ? 'Click “Add Wholesale Product” or “Bulk Import” above to publish your first lot.'
                        : 'Clear your search query or change the category/stock filter.'}
                    </p>
                  </td>
                </tr>
              ) : null}
              {paginatedProducts.map((product) => {
                const isScheduledFuture =
                  typeof product.scheduledPublishAtMs === 'number' &&
                  product.scheduledPublishAtMs > Date.now();
                return (
                  <tr key={product.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <div className="w-12 h-14 rounded-md overflow-hidden bg-[#F3EDE2] shrink-0">
                          <ResilientImage
                            src={product.images[0]}
                            alt={product.name}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={() => navigateToProduct(product.slug)}
                            className="font-serif text-base font-semibold text-[#1F1718] hover:text-[#5A1424] text-left"
                          >
                            {product.name}
                          </button>
                          <p className="text-[11px] text-[#6B5D5F] tabular-nums">
                            {product.sku} · {product.productType} · {product.fabric}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <p className="font-medium text-[#1F1718]">{product.categoryLabel}</p>
                      <p className="text-[11px] text-[#6B5D5F]">{product.subcategory}</p>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums">
                      <p className="font-semibold text-[#1F1718]">
                        {formatInr(product.discountPrice)}
                      </p>
                      <p className="text-[11px] text-[#6B5D5F]">
                        MRP {formatInr(product.price)} ({product.discountPercent}% off)
                      </p>
                      {typeof product.costPrice === 'number' && (
                        <p className="text-[10px] text-[#1F5132]">
                          Cost {formatInr(product.costPrice)}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap tabular-nums">
                      <span
                        className={`font-bold ${
                          product.stockQuantity <= 0
                            ? 'text-[#8B1E2B]'
                            : product.stockQuantity <= 10
                              ? 'text-[#8B5E1A]'
                              : 'text-[#1F5132]'
                        }`}
                      >
                        {product.stockQuantity} units
                      </span>
                      <p className="text-[11px] text-[#6B5D5F]">
                        Sold: {product.salesCount}
                      </p>
                      {product.allowPreOrder && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#8B5A12]/15 text-[#8B5A12] text-[10px] font-semibold">
                          No Stock · Pre-Order
                        </span>
                      )}
                      {product.launchDate && (
                        <p className="text-[10px] text-[#554749] mt-0.5">
                          Launch: {formatShortDate(product.launchDate)}
                        </p>
                      )}
                      {product.stockEndDate && (
                        <p className="text-[10px] text-[#8B1E2B]">
                          Ends: {formatShortDate(product.stockEndDate)}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!canFullProductCrud}
                        onClick={() => handleToggleBestSeller(product)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold disabled:opacity-60 ${
                          product.bestSeller
                            ? 'bg-[#C8A464]/25 border-[#C8A464] text-[#5A1424]'
                            : 'border-[#E5DACB] text-[#6B5D5F]'
                        }`}
                      >
                        <Star
                          className={`w-3 h-3 ${
                            product.bestSeller ? 'fill-[#C8A464] text-[#C8A464]' : ''
                          }`}
                        />
                        <span>{product.bestSeller ? 'Best Seller' : 'Standard'}</span>
                      </button>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="space-y-1">
                        <button
                          type="button"
                          disabled={!canFullProductCrud}
                          onClick={() => handleTogglePublish(product)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold disabled:opacity-60 ${
                            product.activeStatus
                              ? 'bg-[#EAF4EE] border-[#1F5132]/30 text-[#1F5132]'
                              : 'bg-[#F6EAEC] border-[#8B1E2B]/30 text-[#8B1E2B]'
                          }`}
                        >
                          {product.activeStatus ? (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Published</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Draft</span>
                            </>
                          )}
                        </button>
                        {isScheduledFuture && (
                          <p className="text-[10px] text-[#8B5E1A] flex items-center gap-1">
                            <CalendarClock className="w-3 h-3" />
                            <span>
                              Go-live:{' '}
                              {new Date(product.scheduledPublishAtMs!).toLocaleDateString('en-IN')}
                            </span>
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const url = buildProductShareUrl(product.slug);
                            const ok = await copyTextToClipboard(url);
                            if (ok) {
                              setCopiedShareId(product.id);
                              showToast(`Shareable link copied for "${product.name}".`, 'success');
                              window.setTimeout(() => {
                                setCopiedShareId((prev) => (prev === product.id ? null : prev));
                              }, 1800);
                            } else {
                              showToast('Could not copy product link.', 'error');
                            }
                          }}
                          title="Copy shareable product link"
                          aria-label={`Copy shareable link for ${product.name}`}
                          className={`p-1.5 rounded-md border ${
                            copiedShareId === product.id
                              ? 'border-[#1F5132] bg-[#EAF4EE] text-[#1F5132]'
                              : 'border-[#E5DACB] hover:border-[#5A1424] text-[#5A1424]'
                          }`}
                        >
                          {copiedShareId === product.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {canFullProductCrud && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5DACB] hover:border-[#5A1424] text-[#1F1718]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateProduct(product)}
                              title="Duplicate product"
                              aria-label={`Duplicate ${product.name}`}
                              className="p-1.5 rounded-md border border-[#E5DACB] hover:border-[#C8A464] text-[#5A1424]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(product)}
                              aria-label={`Delete ${product.name}`}
                              className="p-1.5 rounded-md border border-[#E5DACB] hover:border-[#8B1E2B] text-[#8B1E2B]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E5DACB] bg-[#FAF7F2] flex items-center justify-between text-xs">
            <span className="text-[#6B5D5F]">
              Showing {paginatedProducts.length} of {filteredProducts.length} products
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded border border-[#E5DACB] bg-white disabled:opacity-40"
              >
                Prev
              </button>
              <span className="font-semibold text-[#5A1424] tabular-nums">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded border border-[#E5DACB] bg-white disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Product Upload Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setBulkOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="px-6 py-4 border-b border-[#E5DACB] bg-[#F3EDE2]/60 flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  Bulk Product Import (.xlsx / .csv)
                </h3>
                <p className="text-[11px] text-[#6B5D5F]">
                  Upload multiple stitched, unstitched, or Indo-Western SKUs in a single validated batch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="p-2 rounded-full hover:bg-[#E5DACB]/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-white border border-[#E5DACB]">
                <div>
                  <p className="font-semibold text-[#1F1718]">Step 1: Download Sample Template</p>
                  <p className="text-[11px] text-[#6B5D5F]">
                    Includes required SKU, Category, MRP, Selling Price, Fabric &amp; Variant columns.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadSampleProductTemplateXlsx}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#C8A464] bg-[#F3EDE2] text-[#5A1424] font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .xlsx Template</span>
                </button>
              </div>

              <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-[#C8A464] bg-white hover:bg-[#F3EDE2]/30 cursor-pointer text-center space-y-2">
                {bulkParsing ? (
                  <Loader2 className="w-7 h-7 animate-spin text-[#5A1424]" />
                ) : (
                  <Upload className="w-7 h-7 text-[#5A1424]" />
                )}
                <span className="font-semibold text-[#1F1718]">
                  Step 2: Select .xlsx, .xls, or .csv Catalogue File
                </span>
                <span className="text-[11px] text-[#6B5D5F]">
                  Rows are validated locally before committing to Firestore.
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleBulkFileChange}
                  className="sr-only"
                />
              </label>

              {bulkErrors.length > 0 && (
                <div className="p-4 rounded-lg bg-[#F6EAEC] border border-[#8B1E2B]/30 text-[#8B1E2B] space-y-1 max-h-40 overflow-y-auto">
                  <p className="font-semibold">Validation Errors ({bulkErrors.length}):</p>
                  {bulkErrors.map((err, idx) => (
                    <p key={idx} className="text-[11px]">
                      • {err}
                    </p>
                  ))}
                </div>
              )}

              {bulkValidProducts.length > 0 && (
                <div className="p-4 rounded-lg bg-[#EAF4EE] border border-[#1F5132]/30 text-[#1F5132] space-y-2">
                  <p className="font-semibold">
                    {bulkValidProducts.length} Valid Product(s) Ready to Import
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] text-[#1F1718]">
                    {bulkValidProducts.map((p) => (
                      <div key={p.id} className="flex justify-between">
                        <span>
                          <strong>{p.sku}</strong> — {p.name} ({p.categoryLabel})
                        </span>
                        <span className="tabular-nums font-semibold">
                          {formatInr(p.discountPrice)} · {p.stockQuantity} qty
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#E5DACB] bg-[#F3EDE2]/60 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-4 py-2 rounded-md border border-[#E5DACB] bg-white font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkValidProducts.length === 0 || bulkCommitting}
                onClick={handleCommitBulkImport}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold disabled:opacity-50"
              >
                {bulkCommitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Import {bulkValidProducts.length} Products</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingProduct(null)}
            className="fixed inset-0 bg-[#1F1718]/55 backdrop-blur-xs"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={isNewProduct ? 'Add New Product' : 'Edit Product'}
            className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#E5DACB] flex items-center justify-between bg-[#F3EDE2]/60">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1718] leading-tight">
                  {isNewProduct ? 'Quick Add Product' : `Quick Edit · ${editingProduct.sku}`}
                </h2>
                <p className="text-[11px] text-[#6B5D5F]">
                  Only Name, Rate, Stock &amp; 1 photo/link needed — optional details are below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close product form"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#E5DACB]/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              id="admin-product-form"
              noValidate
              onSubmit={handleSaveProduct}
              className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
            >
              {!isNewProduct && editingProduct.slug && (
                <div className="p-3 rounded-lg bg-white border border-[#C8A464]/50 space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A1424] shrink-0">
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Share Link</span>
                    </div>
                    <input
                      type="text"
                      readOnly
                      value={buildProductShareUrl(editingProduct.slug)}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label="Shareable product URL"
                      className="flex-1 min-h-[34px] px-2.5 py-1 bg-[#FAF7F2] border border-[#E5DACB] rounded-md text-[11px] text-[#3B2E30] truncate"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const url = buildProductShareUrl(editingProduct.slug);
                          const ok = await copyTextToClipboard(url);
                          if (ok) {
                            setCopiedShareId(editingProduct.id);
                            showToast('Shareable product link copied!', 'success');
                            window.setTimeout(() => {
                              setCopiedShareId((prev) =>
                                prev === editingProduct.id ? null : prev
                              );
                            }, 1800);
                          } else {
                            showToast('Could not copy link.', 'error');
                          }
                        }}
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-[11px] font-semibold"
                      >
                        {copiedShareId === editingProduct.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <a
                        href={buildWhatsAppShareUrl(editingProduct)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md bg-[#1F5132] hover:bg-[#173F26] text-[#FAF7F2] text-[11px] font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                  {!editingProduct.activeStatus && (
                    <p className="text-[11px] text-[#8B5E1A] font-medium">
                      This product is currently a Draft — publish it so buyers can open this link.
                    </p>
                  )}
                </div>
              )}

              {/* 1. Compact Essential Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-semibold text-[#1F1718]">Product Name *</label>
                  <input
                    type="text"
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                    placeholder="e.g. Zarina Maroon Velvet Sharara"
                    className="mt-1 w-full min-h-[38px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-md"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">SKU *</label>
                  <input
                    type="text"
                    value={editingProduct.sku}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                    placeholder="SWG-ST-201"
                    className="mt-1 w-full min-h-[38px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-md uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-[#1F1718]">Product Type</label>
                  <select
                    value={editingProduct.productType}
                    onChange={(e) => {
                      const nextType = e.target.value as ProductType;
                      setEditingProduct({
                        ...editingProduct,
                        productType: nextType,
                        sizes:
                          nextType === 'Unstitched'
                            ? ['Unstitched (Free Size)']
                            : ['M', 'L', 'XL', 'XXL'],
                      });
                    }}
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md"
                  >
                    <option value="Stitched">Stitched</option>
                    <option value="Unstitched">Unstitched</option>
                    <option value="Indo-Western">Indo-Western</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Category</label>
                  <select
                    value={editingProduct.category}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as Product['category'],
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md"
                  >
                    <option value="stitched-suits">Stitched Suits</option>
                    <option value="unstitched-suits">Unstitched Suits</option>
                    <option value="indo-western">Indo-Western</option>
                    <option value="designer-suits">Designer Suits</option>
                    <option value="party-wear">Party Wear</option>
                    <option value="festive-collection">Festive Collection</option>
                    <option value="casual-wear">Casual Wear</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Subcategory</label>
                  <select
                    value={editingProduct.subcategory}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, subcategory: e.target.value })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md"
                  >
                    {subcatOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 2. Quick Wholesale Price, Stock & Set Size */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label className="font-semibold text-[#1F1718]">MRP (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Wholesale (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    value={editingProduct.discountPrice}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        discountPrice: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Stock (pcs)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.stockQuantity}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stockQuantity: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">MOQ</label>
                  <input
                    type="number"
                    min={2}
                    max={1000}
                    value={editingProduct.minOrderQty ?? 4}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        minOrderQty: Math.max(2, Number(e.target.value) || 2),
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1F1718]">Set Size</label>
                  <input
                    type="number"
                    min={2}
                    max={200}
                    value={editingProduct.packSize ?? 4}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        packSize: Math.max(2, Number(e.target.value) || 2),
                      })
                    }
                    className="mt-1 w-full min-h-[38px] px-2.5 py-1.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                  />
                </div>
              </div>

              {/* 3. Photos & Instant Generated Image Link Picker */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isDraggingMedia) setIsDraggingMedia(true);
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget === e.target) setIsDraggingMedia(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingMedia(false);
                  const dropped = Array.from(e.dataTransfer.files || []).filter(
                    (f) =>
                      f.type.startsWith('image/') ||
                      /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(f.name)
                  );
                  if (dropped.length > 0) {
                    void processProductImageFiles(dropped);
                  } else {
                    setUploadError('Please drop JPG, PNG, WebP, or GIF image files.');
                  }
                }}
                className={`p-3.5 rounded-lg border space-y-3 transition-colors ${
                  isDraggingMedia
                    ? 'bg-[#EBD2D4]/40 border-[#5A1424] border-dashed'
                    : 'bg-[#F3EDE2]/60 border-[#E5DACB]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="font-semibold text-[#1F1718]">
                      Product Photos ({editingProduct.images.length}/{MAX_PRODUCT_IMAGES})
                      {editingProduct.images.length > 0 && (
                        <span className="ml-2 font-normal text-[11px] text-[#1F5132] tabular-nums">
                          · {Math.round(editingProduct.images.reduce((s, img) => s + img.length, 0) / 1024)} KB
                        </span>
                      )}
                    </label>
                    <p className="text-[11px] text-[#6B5D5F]">
                      Pick an instant Generated Image Link or upload new photos.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGeneratedPicker((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                        showGeneratedPicker
                          ? 'bg-[#1F1718] text-[#FAF7F2] border-[#1F1718]'
                          : 'bg-white text-[#5A1424] border-[#5A1424] hover:bg-[#5A1424] hover:text-[#FAF7F2]'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>
                        Pick Generated Link ({generatedLinks.length})
                      </span>
                    </button>

                    <label
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#5A1424] text-[#FAF7F2] font-semibold transition-opacity ${
                        uploadingImages || editingProduct.images.length >= MAX_PRODUCT_IMAGES
                          ? 'opacity-60 cursor-not-allowed'
                          : 'cursor-pointer hover:bg-[#440D19]'
                      }`}
                    >
                      {uploadingImages ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingImages
                          ? 'Optimizing...'
                          : editingProduct.images.length >= MAX_PRODUCT_IMAGES
                            ? 'Max 8'
                            : 'Upload Photos'}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/*"
                        disabled={uploadingImages || editingProduct.images.length >= MAX_PRODUCT_IMAGES}
                        onChange={handleFilesUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {/* Inline Generated Image Link Library Picker */}
                {showGeneratedPicker && (
                  <div className="p-3 rounded-lg bg-white border border-[#C8A464]/60 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#5A1424]">
                        Click any generated image to add/remove instantly
                      </span>
                      <div className="relative">
                        <Search className="w-3 h-3 text-[#6B5D5F] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={generatedSearch}
                          onChange={(e) => setGeneratedSearch(e.target.value)}
                          placeholder="Filter images..."
                          className="w-44 pl-7 pr-2 py-1 text-[11px] bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                        />
                      </div>
                    </div>

                    {filteredGeneratedLinks.length === 0 ? (
                      <p className="text-[11px] text-[#6B5D5F] italic py-3 text-center">
                        {generatedLinks.length === 0
                          ? 'No generated image links yet. Upload photos in Admin → Image Link Generator.'
                          : 'No matching generated images found.'}
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-48 overflow-y-auto">
                        {filteredGeneratedLinks.map((link) => {
                          const selected =
                            editingProduct.images.includes(link.fullUrl) ||
                            editingProduct.images.includes(link.relativeUrl);
                          return (
                            <button
                              key={link.id}
                              type="button"
                              onClick={() => {
                                setFormError('');
                                setEditingProduct((prev) => {
                                  if (!prev) return prev;
                                  if (selected) {
                                    return {
                                      ...prev,
                                      images: prev.images.filter(
                                        (img) => img !== link.fullUrl && img !== link.relativeUrl
                                      ),
                                    };
                                  }
                                  if (prev.images.length >= MAX_PRODUCT_IMAGES) {
                                    setFormError(`Maximum ${MAX_PRODUCT_IMAGES} photos reached.`);
                                    return prev;
                                  }
                                  return {
                                    ...prev,
                                    images: [...prev.images, link.fullUrl],
                                  };
                                });
                              }}
                              title={link.fileName}
                              className={`relative aspect-square rounded-md overflow-hidden border transition-all ${
                                selected
                                  ? 'border-[#1F5132] ring-2 ring-[#1F5132]/50'
                                  : 'border-[#E5DACB] hover:border-[#5A1424]'
                              }`}
                            >
                              <img
                                src={link.dataUrl}
                                alt={link.fileName}
                                className="w-full h-full object-cover"
                              />
                              {selected && (
                                <span className="absolute inset-0 bg-[#1F5132]/40 flex items-center justify-center">
                                  <span className="w-6 h-6 rounded-full bg-[#1F5132] text-white flex items-center justify-center">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                </span>
                              )}
                              <span className="absolute bottom-0 inset-x-0 bg-[#1F1718]/70 text-white text-[9px] truncate px-1 py-0.5">
                                {link.fileName}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {uploadError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-2.5 rounded-md bg-[#F6EAEC] border border-[#8B1E2B]/30 text-[#8B1E2B] text-[11px] font-medium"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{uploadError}</span>
                  </div>
                )}

                {editingProduct.images.length > 0 ? (
                  <div className="flex flex-wrap gap-2.5">
                    {editingProduct.images.map((imgUrl, idx) => (
                      <div
                        key={`img-${idx}-${imgUrl.length}-${imgUrl.slice(-16)}`}
                        className={`relative w-16 h-20 rounded-md overflow-hidden border bg-white ${
                          idx === 0 ? 'border-[#5A1424] ring-1 ring-[#5A1424]/40' : 'border-[#C8A464]/50'
                        }`}
                      >
                        <ResilientImage
                          src={imgUrl}
                          alt={`Product preview ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 ? (
                          <span className="absolute bottom-0 inset-x-0 bg-[#5A1424]/90 text-[#FAF7F2] text-[8px] font-semibold text-center py-0.5 uppercase tracking-wider">
                            Cover
                          </span>
                        ) : (
                          <button
                            type="button"
                            title="Make cover photo"
                            onClick={() =>
                              setEditingProduct((prev) => {
                                if (!prev) return prev;
                                const next = [...prev.images];
                                const [chosen] = next.splice(idx, 1);
                                if (chosen) next.unshift(chosen);
                                return { ...prev, images: next };
                              })
                            }
                            className="absolute bottom-0 inset-x-0 bg-[#1F1718]/75 hover:bg-[#5A1424] text-[#FAF7F2] text-[8px] font-semibold py-0.5 flex items-center justify-center gap-0.5 transition-colors"
                          >
                            <Star className="w-2.5 h-2.5" />
                            <span>Cover</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Remove image"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              images: editingProduct.images.filter((_, i) => i !== idx),
                            })
                          }
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#1F1718]/80 text-[#FAF7F2] flex items-center justify-center"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#6B5D5F] italic">
                    No photo added yet. Click “Pick Generated Link”, “Upload Photos”, or paste a URL below.
                  </p>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="url"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="Or paste generated / hosted image link..."
                    className="flex-1 min-h-[34px] px-2.5 py-1 bg-white border border-[#E5DACB] rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newImageUrl.trim();
                      if (!trimmed) return;
                      if (editingProduct.images.length >= MAX_PRODUCT_IMAGES) {
                        setFormError(`Maximum ${MAX_PRODUCT_IMAGES} product photos allowed.`);
                        return;
                      }
                      if (!isSafeMediaUrl(trimmed)) {
                        setFormError('Please paste a valid image URL or pick a generated link above.');
                        return;
                      }
                      if (trimmed.startsWith('data:image/') && trimmed.length > 180_000) {
                        setFormError('That pasted image data is too large. Please use Upload Photos instead.');
                        return;
                      }
                      if (editingProduct.images.includes(trimmed)) {
                        setFormError('That image is already added to this product.');
                        return;
                      }
                      setFormError('');
                      setEditingProduct({
                        ...editingProduct,
                        images: [...editingProduct.images, trimmed].slice(0, MAX_PRODUCT_IMAGES),
                      });
                      setNewImageUrl('');
                    }}
                    className="min-h-[34px] px-3 py-1 bg-[#1F1718] text-[#FAF7F2] rounded-md font-semibold"
                  >
                    Add Link
                  </button>
                </div>
              </div>

              {/* 4. Compact Sizes & Colours */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#F3EDE2]/45 border border-[#E5DACB] space-y-2">
                  <p className="font-semibold text-[#1F1718]">Sizes / Yardage</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[...STITCHED_SIZE_PRESETS, 'Unstitched (Free Size)'].map((sz) => {
                      const active = editingProduct.sizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              sizes: active
                                ? editingProduct.sizes.filter((s) => s !== sz)
                                : [...editingProduct.sizes, sz],
                            })
                          }
                          className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                            active
                              ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                              : 'bg-white border-[#E5DACB]'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-[#F3EDE2]/45 border border-[#E5DACB] space-y-2">
                  <p className="font-semibold text-[#1F1718]">Colours</p>
                  <div className="flex flex-wrap gap-1.5">
                    {editingProduct.colors.map((c: ProductColor, idx: number) => (
                      <span
                        key={`${c.name}-${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#E5DACB] text-[11px]"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-[#C8A464]"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              colors: editingProduct.colors.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-[#6B5D5F] hover:text-[#8B1E2B]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      aria-label="Choose colour hex"
                      className="w-7 h-7 rounded border border-[#E5DACB] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder="Add colour..."
                      className="flex-1 min-h-[30px] px-2 py-0.5 bg-white border border-[#E5DACB] rounded-md text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cleanName = newColorName.trim().slice(0, 64);
                        if (cleanName.length < 2) {
                          setFormError('Colour name must be at least 2 characters.');
                          return;
                        }
                        if (editingProduct.colors.length >= 6) {
                          setFormError('Maximum 6 colours allowed per product.');
                          return;
                        }
                        if (
                          editingProduct.colors.some(
                            (c) => c.name.toLowerCase() === cleanName.toLowerCase()
                          )
                        ) {
                          setFormError(`Colour "${cleanName}" is already added.`);
                          return;
                        }
                        setFormError('');
                        setEditingProduct({
                          ...editingProduct,
                          colors: [
                            ...editingProduct.colors,
                            { name: cleanName, hex: newColorHex },
                          ].slice(0, 6),
                        });
                        setNewColorName('');
                      }}
                      className="min-h-[30px] px-2.5 py-0.5 bg-[#1F1718] text-[#FAF7F2] rounded-md text-[11px] font-semibold"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Publish Switch */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 font-semibold text-[#1F1718] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.activeStatus}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, activeStatus: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#5A1424]"
                  />
                  <span>Publish to Website Immediately</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowMoreDetails((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#C8A464] bg-[#F3EDE2]/70 hover:bg-[#E9DFD0] text-[#5A1424] font-semibold transition-colors"
                >
                  {showMoreDetails ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {showMoreDetails ? 'Hide Optional Details' : 'More Details (Optional)'}
                  </span>
                </button>
              </div>

              {/* Collapsible Optional / Advanced Details */}
              {showMoreDetails && (
                <div className="p-4 rounded-lg bg-white border border-[#E5DACB] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-[#1F1718]">
                        Subtitle <span className="font-normal text-[#6B5D5F]">(auto-filled if blank)</span>
                      </label>
                      <input
                        type="text"
                        value={editingProduct.subtitle}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, subtitle: e.target.value })
                        }
                        placeholder="e.g. Ready-made Embroidered Kurti & Sharara"
                        className="mt-1 w-full min-h-[38px] px-3 py-1.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-[#1F1718]">
                        Description <span className="font-normal text-[#6B5D5F]">(auto-filled if blank)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={editingProduct.description}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, description: e.target.value })
                        }
                        placeholder="Describe silhouette, drape, embroidery craft..."
                        className="mt-1 w-full p-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="font-semibold text-[#1F1718]">Fabric</label>
                      <input
                        type="text"
                        value={editingProduct.fabric}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, fabric: e.target.value })
                        }
                        className="mt-1 w-full min-h-[36px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Occasion</label>
                      <input
                        type="text"
                        value={editingProduct.occasion}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, occasion: e.target.value })
                        }
                        className="mt-1 w-full min-h-[36px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Work Type</label>
                      <input
                        type="text"
                        value={editingProduct.workType}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, workType: e.target.value })
                        }
                        className="mt-1 w-full min-h-[36px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Cost Price (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.costPrice ?? ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            costPrice: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="Optional"
                        className="mt-1 w-full min-h-[36px] px-2.5 bg-[#FAF7F2] border border-[#E5DACB] rounded-md tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#1F1718]">Scheduled Go-Live</label>
                      <input
                        type="datetime-local"
                        value={toLocalDatetimeInput(editingProduct.scheduledPublishAtMs)}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            scheduledPublishAtMs: e.target.value
                              ? new Date(e.target.value).getTime()
                              : undefined,
                          })
                        }
                        className="mt-1 w-full min-h-[36px] px-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-md"
                      />
                    </div>
                  </div>

                  {/* Launching Date, Stock Ending Date & Pre-Order */}
                  <div className="p-3 rounded-lg bg-[#F3EDE2]/60 border border-[#C8A464]/40 space-y-2.5">
                    <div className="flex items-center gap-1.5 font-semibold text-[#1F1718]">
                      <CalendarClock className="w-3.5 h-3.5 text-[#5A1424]" />
                      <span>Launch Date, Stock Ending Date &amp; Pre-Order</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="font-medium text-[#1F1718]">Launching Date</label>
                        <input
                          type="date"
                          value={editingProduct.launchDate ?? ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              launchDate: e.target.value || undefined,
                            })
                          }
                          className="mt-1 w-full min-h-[36px] px-2.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#1F1718]">Stock Ending Date</label>
                        <input
                          type="date"
                          value={editingProduct.stockEndDate ?? ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              stockEndDate: e.target.value || undefined,
                            })
                          }
                          className="mt-1 w-full min-h-[36px] px-2.5 bg-white border border-[#E5DACB] rounded-md tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#1F1718]">Pre-Order Note</label>
                        <input
                          type="text"
                          maxLength={160}
                          value={editingProduct.preOrderNote ?? ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              preOrderNote: e.target.value,
                            })
                          }
                          placeholder="e.g. Dispatches in 7–10 days"
                          className="mt-1 w-full min-h-[36px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct.allowPreOrder)}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            allowPreOrder: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#5A1424]"
                      />
                      <span className="font-medium text-[#1F1718]">No Stock – Allow Pre-Order</span>
                    </label>
                  </div>

                  {/* Real Product Video Upload */}
                  <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E5DACB] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-semibold text-[#1F1718] flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-[#5A1424]" />
                        <span>Product Video (Optional · MP4 / WebM / MOV)</span>
                      </label>
                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#5A1424] bg-white text-[#5A1424] font-semibold transition-colors ${
                          uploadingVideo
                            ? 'opacity-60 cursor-not-allowed'
                            : 'hover:bg-[#5A1424] hover:text-[#FAF7F2] cursor-pointer'
                        }`}
                      >
                        {uploadingVideo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{uploadingVideo ? 'Uploading...' : 'Upload Video'}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          disabled={uploadingVideo}
                          onChange={handleVideoFileUpload}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingProduct.videoUrl || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, videoUrl: e.target.value })
                        }
                        placeholder="https://... or /uploads/video.mp4"
                        className="flex-1 min-h-[34px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                      />
                      {editingProduct.videoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingProduct({ ...editingProduct, videoUrl: '' })}
                          className="min-h-[34px] px-3 rounded-md border border-[#8B1E2B]/40 text-[#8B1E2B] font-semibold"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {editingProduct.videoUrl && (
                      <div className="rounded-lg overflow-hidden bg-[#1A090E] max-w-xs border border-[#E5DACB]">
                        <video
                          src={editingProduct.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full max-h-44 object-contain"
                        />
                      </div>
                    )}
                  </div>

                  {/* Unstitched Piece Specs */}
                  {editingProduct.productType === 'Unstitched' && (
                    <div className="p-3 rounded-lg bg-[#EBD2D4]/30 border border-[#E5DACB] space-y-2.5">
                      <p className="font-semibold text-[#5A1424]">Unstitched Piece Specifications</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="font-medium">Number of Pieces</label>
                          <select
                            value={editingProduct.specifications.piecesCount ?? 3}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                specifications: {
                                  ...editingProduct.specifications,
                                  piecesCount: Number(e.target.value),
                                },
                              })
                            }
                            className="mt-1 w-full min-h-[34px] px-2 bg-white border border-[#E5DACB] rounded-md"
                          >
                            <option value={2}>2-Piece</option>
                            <option value={3}>3-Piece</option>
                          </select>
                        </div>
                        <label className="flex items-center gap-2 pt-5">
                          <input
                            type="checkbox"
                            checked={editingProduct.specifications.dupattaIncluded !== false}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                specifications: {
                                  ...editingProduct.specifications,
                                  dupattaIncluded: e.target.checked,
                                },
                              })
                            }
                            className="w-4 h-4 accent-[#5A1424]"
                          />
                          <span>Dupatta Included</span>
                        </label>
                        <label className="flex items-center gap-2 pt-5">
                          <input
                            type="checkbox"
                            checked={editingProduct.specifications.bottomIncluded !== false}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                specifications: {
                                  ...editingProduct.specifications,
                                  bottomIncluded: e.target.checked,
                                },
                              })
                            }
                            className="w-4 h-4 accent-[#5A1424]"
                          />
                          <span>Bottom Included</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={editingProduct.specifications.fabricLength || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              specifications: {
                                ...editingProduct.specifications,
                                fabricLength: e.target.value,
                              },
                            })
                          }
                          placeholder="Fabric Length (e.g. Kurta 2.5m · Bottom 2.5m)"
                          className="min-h-[34px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                        />
                        <input
                          type="text"
                          value={editingProduct.specifications.embroideryDetails || ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              specifications: {
                                ...editingProduct.specifications,
                                embroideryDetails: e.target.value,
                              },
                            })
                          }
                          placeholder="Embroidery Details"
                          className="min-h-[34px] px-2.5 bg-white border border-[#E5DACB] rounded-md"
                        />
                      </div>
                    </div>
                  )}

                  {/* Extra Flags */}
                  <div className="flex flex-wrap gap-4 pt-1">
                    <label className="flex items-center gap-2 font-medium text-[#1F1718]">
                      <input
                        type="checkbox"
                        checked={editingProduct.bestSeller}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, bestSeller: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#5A1424]"
                      />
                      <span>Best Seller</span>
                    </label>
                    <label className="flex items-center gap-2 font-medium text-[#1F1718]">
                      <input
                        type="checkbox"
                        checked={editingProduct.featuredStatus}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, featuredStatus: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#5A1424]"
                      />
                      <span>Featured on Homepage</span>
                    </label>
                    <label className="flex items-center gap-2 font-medium text-[#1F1718]">
                      <input
                        type="checkbox"
                        checked={editingProduct.isNewArrival}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, isNewArrival: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#5A1424]"
                      />
                      <span>New Arrival</span>
                    </label>
                    {editingProduct.productType !== 'Unstitched' && (
                      <label className="flex items-center gap-2 font-medium text-[#1F1718]">
                        <input
                          type="checkbox"
                          checked={Boolean(editingProduct.specifications.customTailoringSupported)}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              specifications: {
                                ...editingProduct.specifications,
                                customTailoringSupported: e.target.checked,
                              },
                            })
                          }
                          className="w-4 h-4 accent-[#5A1424]"
                        />
                        <span>Custom-Size Enquiry</span>
                      </label>
                    )}
                  </div>
                </div>
              )}
            </form>

            <div className="px-6 py-4 border-t border-[#E5DACB] bg-[#F3EDE2]/70 space-y-3">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 rounded-md bg-[#F6EAEC] border border-[#8B1E2B]/25 text-[#8B1E2B] text-xs font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="min-h-[42px] px-5 py-2 border border-[#E5DACB] bg-white rounded-md text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="admin-product-form"
                  disabled={saving || uploadingImages || uploadingVideo}
                  className="inline-flex items-center gap-2 min-h-[42px] px-6 py-2 bg-[#5A1424] hover:bg-[#440D19] disabled:opacity-60 text-[#FAF7F2] rounded-md text-xs font-semibold uppercase tracking-wider"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving to Firestore</span>
                    </>
                  ) : uploadingImages || uploadingVideo ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading Media...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isNewProduct ? 'Save Product' : 'Save Changes'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
