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

export function isSafeMediaUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/')) return true;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
