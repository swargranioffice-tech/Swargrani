import { LEGACY_ASSET_MAP } from '../data/bundledAssets';
import { CartItem, Product } from '../types/store';

export const DEFAULT_WHOLESALE_MOQ = 4;
export const DEFAULT_WHOLESALE_PACK = 4;

export function getProductMoq(product: Pick<Product, 'minOrderQty' | 'packSize'>): number {
  const raw = Number(product.minOrderQty || product.packSize || DEFAULT_WHOLESALE_MOQ);
  return Math.max(2, Math.min(1000, Math.round(Number.isFinite(raw) ? raw : DEFAULT_WHOLESALE_MOQ)));
}

export function getProductPackSize(product: Pick<Product, 'packSize' | 'minOrderQty'>): number {
  const raw = Number(product.packSize || product.minOrderQty || DEFAULT_WHOLESALE_PACK);
  return Math.max(2, Math.min(200, Math.round(Number.isFinite(raw) ? raw : DEFAULT_WHOLESALE_PACK)));
}

export function getCartItemMoq(item: Pick<CartItem, 'minOrderQty' | 'packSize'>): number {
  const raw = Number(item.minOrderQty || item.packSize || DEFAULT_WHOLESALE_MOQ);
  return Math.max(2, Math.min(1000, Math.round(Number.isFinite(raw) ? raw : DEFAULT_WHOLESALE_MOQ)));
}

export function getCartItemPackSize(item: Pick<CartItem, 'packSize' | 'minOrderQty'>): number {
  const raw = Number(item.packSize || item.minOrderQty || DEFAULT_WHOLESALE_PACK);
  return Math.max(2, Math.min(200, Math.round(Number.isFinite(raw) ? raw : DEFAULT_WHOLESALE_PACK)));
}

export function normalizeWholesaleQuantity(
  requestedQty: number,
  moq: number,
  packSize: number
): number {
  const safeMoq = Math.max(2, moq);
  const safePack = Math.max(2, packSize);
  const base = Math.max(safeMoq, Math.round(requestedQty));
  const sets = Math.max(1, Math.ceil(base / safePack));
  const aligned = Math.max(safeMoq, sets * safePack);
  return Math.min(1000, aligned);
}

export function getWholesaleSetCount(quantity: number, packSize: number): number {
  const safePack = Math.max(2, Math.round(packSize || DEFAULT_WHOLESALE_PACK));
  return Math.max(1, Math.round(quantity / safePack));
}

export function isSampleSeedProduct(product: Pick<Product, 'id' | 'images'>): boolean {
  if (/^swg-0\d{2}$/i.test(product.id)) return true;
  if (
    product.images.length > 0 &&
    product.images.every(
      (img) => img.startsWith('/assets/') || img.includes('unsplash.com') || img.includes('picsum.photos')
    )
  ) {
    return true;
  }
  return false;
}

export function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (LEGACY_ASSET_MAP[trimmed]) {
    return LEGACY_ASSET_MAP[trimmed];
  }
  const cleanPath = trimmed.split('?')[0];
  if (LEGACY_ASSET_MAP[cleanPath]) {
    return LEGACY_ASSET_MAP[cleanPath];
  }
  if (cleanPath.includes('/assets/images/')) {
    const filename = cleanPath.split('/').pop() || '';
    if (filename && LEGACY_ASSET_MAP[filename]) {
      return LEGACY_ASSET_MAP[filename];
    }
  }
  return trimmed;
}

export function isSafeMediaUrl(url?: string): boolean {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return false;
  if (resolved.startsWith('/uploads/')) return true;
  if (resolved.startsWith('/api/media/link/')) return true;
  if (resolved.startsWith('/assets/')) return true;
  if (resolved.startsWith('/src/assets/')) return true;
  if (resolved.startsWith('/images/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif|avif|bmp);base64,/i.test(resolved)) return true;
  if (resolved.startsWith('blob:')) return true;
  try {
    const parsed = new URL(resolved);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidIsoDate(value?: string): boolean {
  return typeof value === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value.trim());
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(isoDate?: string): string {
  if (!isValidIsoDate(isoDate)) return '';
  const [y, m, d] = isoDate!.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return isoDate!;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export interface ProductAvailability {
  hasReadyStock: boolean;
  isUpcomingLaunch: boolean;
  isStockEnded: boolean;
  isPreOrder: boolean;
  canOrder: boolean;
  isBlockedOutOfStock: boolean;
  launchDateFormatted: string;
  stockEndDateFormatted: string;
}

export function getProductAvailability(
  product: Pick<Product, 'stockQuantity' | 'launchDate' | 'stockEndDate' | 'allowPreOrder'>,
  variantStock?: number
): ProductAvailability {
  const today = getTodayIsoDate();
  const launchIso = isValidIsoDate(product.launchDate) ? product.launchDate!.trim() : '';
  const endIso = isValidIsoDate(product.stockEndDate) ? product.stockEndDate!.trim() : '';

  const isUpcomingLaunch = Boolean(launchIso && launchIso > today);
  const isStockEnded = Boolean(endIso && endIso < today);
  const effectiveStock =
    typeof variantStock === 'number'
      ? Math.min(variantStock, product.stockQuantity)
      : product.stockQuantity;
  const hasReadyStock = effectiveStock > 0 && !isStockEnded && !isUpcomingLaunch;

  const isPreOrder = Boolean(product.allowPreOrder) && !hasReadyStock;
  const canOrder = hasReadyStock || isPreOrder;
  const isBlockedOutOfStock = !canOrder;

  return {
    hasReadyStock,
    isUpcomingLaunch,
    isStockEnded,
    isPreOrder,
    canOrder,
    isBlockedOutOfStock,
    launchDateFormatted: formatShortDate(launchIso),
    stockEndDateFormatted: formatShortDate(endIso),
  };
}
