import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { DEFAULT_COUPONS, SEED_BLOGS, SEED_PRODUCTS } from '../data/seedCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BlogPost,
  CartItem,
  Coupon,
  CustomerAddress,
  CustomSizeEnquiry,
  InventoryVariant,
  NotificationLog,
  Order,
  OrderActivityEntry,
  OrderLineItem,
  OrderStage,
  OrderTaxBreakup,
  OrderTrackingEvent,
  PaymentStatus,
  Product,
  ReturnRequest,
  ReturnStatus,
  UserProfile,
} from '../types/store';

function toSlugId(value: string, fallback = 'item'): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function stripUndefinedFields(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

function toMs(val: unknown): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return typeof val === 'number' ? val : Date.now();
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    sku: String(data.sku ?? ''),
    slug: String(data.slug ?? id),
    name: String(data.name ?? ''),
    subtitle: String(data.subtitle ?? ''),
    category: (data.category as Product['category']) ?? 'stitched-suits',
    subcategory: String(data.subcategory ?? ''),
    categoryLabel: String(data.categoryLabel ?? ''),
    productType: (data.productType as Product['productType']) ?? 'Stitched',
    description: String(data.description ?? ''),
    images: Array.isArray(data.images) ? (data.images as string[]) : [],
    videoUrl: typeof data.videoUrl === 'string' && data.videoUrl.trim() ? data.videoUrl.trim() : undefined,
    minOrderQty: typeof data.minOrderQty === 'number' && data.minOrderQty >= 2 ? data.minOrderQty : undefined,
    packSize: typeof data.packSize === 'number' && data.packSize >= 2 ? data.packSize : undefined,
    price: Number(data.price ?? 0),
    discountPrice: Number(data.discountPrice ?? data.price ?? 0),
    discountPercent: Number(data.discountPercent ?? 0),
    fabric: String(data.fabric ?? ''),
    occasion: String(data.occasion ?? 'Festive'),
    workType: String(data.workType ?? 'Zari'),
    colors: Array.isArray(data.colors) ? (data.colors as Product['colors']) : [],
    sizes: Array.isArray(data.sizes) ? (data.sizes as string[]) : [],
    stockQuantity: Number(data.stockQuantity ?? 0),
    reservedQuantity: typeof data.reservedQuantity === 'number' ? data.reservedQuantity : undefined,
    soldQuantity: typeof data.soldQuantity === 'number' ? data.soldQuantity : undefined,
    costPrice: typeof data.costPrice === 'number' ? data.costPrice : undefined,
    specifications: (data.specifications as Product['specifications']) ?? {
      craftsmanship: '',
      care: 'Dry Clean Only',
      deliveryEstimate: '3-5 business days',
    },
    rating: Number(data.rating ?? 4.8),
    reviewCount: Number(data.reviewCount ?? 0),
    salesCount: Number(data.salesCount ?? 0),
    featuredStatus: Boolean(data.featuredStatus),
    bestSeller: Boolean(data.bestSeller),
    isNewArrival: Boolean(data.isNewArrival),
    activeStatus: data.activeStatus !== false,
    scheduledPublishAtMs:
      typeof data.scheduledPublishAtMs === 'number' ? data.scheduledPublishAtMs : undefined,
    launchDate:
      typeof data.launchDate === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.launchDate)
        ? data.launchDate
        : undefined,
    stockEndDate:
      typeof data.stockEndDate === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.stockEndDate)
        ? data.stockEndDate
        : undefined,
    allowPreOrder: Boolean(data.allowPreOrder),
    preOrderNote:
      typeof data.preOrderNote === 'string' && data.preOrderNote.trim()
        ? data.preOrderNote.trim()
        : undefined,
    createdAtMs: toMs(data.createdAt ?? data.createdAtMs),
  };
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    invoiceNumber: String(data.invoiceNumber ?? ''),
    customerId: String(data.customerId ?? ''),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    businessName: data.businessName ? String(data.businessName) : undefined,
    gstin: data.gstin ? String(data.gstin) : undefined,
    gstState: data.gstState ? String(data.gstState) : undefined,
    gstBillingAddress: data.gstBillingAddress ? String(data.gstBillingAddress) : undefined,
    deliveryAddress: (data.deliveryAddress as Order['deliveryAddress']) ?? {
      fullName: '',
      mobile: '',
      pincode: '',
      houseNo: '',
      street: '',
      city: '',
      state: '',
      addressType: 'Home',
    },
    items: Array.isArray(data.items) ? (data.items as OrderLineItem[]) : [],
    subtotalInr: Number(data.subtotalInr ?? 0),
    discountInr: Number(data.discountInr ?? 0),
    couponCode: data.couponCode ? String(data.couponCode) : undefined,
    shippingFeeInr: Number(data.shippingFeeInr ?? 0),
    codFeeInr: Number(data.codFeeInr ?? 0),
    taxBreakup: (data.taxBreakup as OrderTaxBreakup) ?? {
      taxableValueInr: 0,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 0,
      totalTaxInr: 0,
      taxRateLabel: '12%',
      isIntraState: false,
    },
    totalInr: Number(data.totalInr ?? 0),
    paymentMethod: (data.paymentMethod as Order['paymentMethod']) ?? 'COD',
    paymentStatus: (data.paymentStatus as PaymentStatus) ?? 'Pending',
    paymentGateway: (data.paymentGateway as Order['paymentGateway']) ?? {
      verifiedOnServer: false,
    },
    orderStatus: (data.orderStatus as OrderStage) ?? 'Order Placed',
    courierName: data.courierName ? String(data.courierName) : undefined,
    trackingNumber: data.trackingNumber ? String(data.trackingNumber) : undefined,
    estimatedDelivery: data.estimatedDelivery ? String(data.estimatedDelivery) : undefined,
    trackingEvents: Array.isArray(data.trackingEvents)
      ? (data.trackingEvents as OrderTrackingEvent[])
      : [],
    activityLog: Array.isArray(data.activityLog)
      ? (data.activityLog as OrderActivityEntry[])
      : [],
    deliveredAtMs: typeof data.deliveredAtMs === 'number' ? data.deliveredAtMs : undefined,
    zohoBilling:
      data.zohoBilling && typeof data.zohoBilling === 'object'
        ? (data.zohoBilling as Order['zohoBilling'])
        : undefined,
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function mapReturnDoc(id: string, data: Record<string, unknown>): ReturnRequest {
  return {
    id,
    returnNumber: String(data.returnNumber ?? ''),
    orderId: String(data.orderId ?? ''),
    orderNumber: String(data.orderNumber ?? ''),
    customerId: String(data.customerId ?? ''),
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    items: Array.isArray(data.items) ? (data.items as ReturnRequest['items']) : [],
    requestType: (data.requestType as ReturnRequest['requestType']) ?? 'Return',
    reason: String(data.reason ?? ''),
    comments: data.comments ? String(data.comments) : undefined,
    photos: Array.isArray(data.photos) ? (data.photos as string[]) : [],
    status: (data.status as ReturnStatus) ?? 'Requested',
    refundAmountInr: Number(data.refundAmountInr ?? 0),
    refundStatus: (data.refundStatus as ReturnRequest['refundStatus']) ?? 'None',
    refundReference: data.refundReference ? String(data.refundReference) : undefined,
    adminNotes: data.adminNotes ? String(data.adminNotes) : undefined,
    createdAtMs: toMs(data.createdAt),
    updatedAtMs: toMs(data.updatedAt),
  };
}

function mapBlogDoc(id: string, data: Record<string, unknown>): BlogPost {
  return {
    id,
    slug: String(data.slug ?? id),
    title: String(data.title ?? ''),
    excerpt: String(data.excerpt ?? ''),
    content: String(data.content ?? ''),
    coverImage: String(data.coverImage ?? ''),
    category: String(data.category ?? 'Editorial'),
    author: String(data.author ?? 'SWARGRANI Atelier'),
    readTimeMinutes: Number(data.readTimeMinutes ?? 3),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    activeStatus: data.activeStatus !== false,
    scheduledPublishAtMs:
      typeof data.scheduledPublishAtMs === 'number' ? data.scheduledPublishAtMs : undefined,
    createdAtMs: toMs(data.createdAt ?? data.createdAtMs),
    updatedAtMs: toMs(data.updatedAt ?? data.updatedAtMs),
  };
}

export function calculateGstBreakup(
  subtotalInr: number,
  discountInr: number,
  shippingState: string,
  originStateOverride?: string,
  gstBelow1000 = 5,
  gstAbove1000 = 12
): OrderTaxBreakup {
  const netInclusive = Math.max(0, subtotalInr - discountInr);
  const storeOriginState = (originStateOverride || import.meta.env.VITE_STORE_STATE || 'West Bengal')
    .trim()
    .toLowerCase();
  const isIntraState = shippingState.trim().toLowerCase() === storeOriginState;
  const gstPercent = netInclusive <= 1000 ? gstBelow1000 : gstAbove1000;
  const taxableValueInr = Math.round((netInclusive / (1 + gstPercent / 100)) * 100) / 100;
  const totalTaxInr = Math.round((netInclusive - taxableValueInr) * 100) / 100;
  const halfTax = Math.round((totalTaxInr / 2) * 100) / 100;

  return {
    taxableValueInr,
    cgstInr: isIntraState ? halfTax : 0,
    sgstInr: isIntraState ? Math.round((totalTaxInr - halfTax) * 100) / 100 : 0,
    igstInr: isIntraState ? 0 : totalTaxInr,
    totalTaxInr,
    taxRateLabel: isIntraState ? `${gstPercent / 2}% + ${gstPercent / 2}%` : `${gstPercent}%`,
    isIntraState,
  };
}

async function restoreOrderInventory(
  order: Order,
  actorEmail: string,
  reason: string,
  changeType: 'Order Cancelled Restock' | 'Return Restock' = 'Order Cancelled Restock',
  itemsOverride?: Array<{
    productId: string;
    sku: string;
    productName: string;
    selectedSize: string;
    selectedColorName: string;
    quantity: number;
  }>
): Promise<void> {
  const targetItems = itemsOverride ?? order.items;
  if (!targetItems.length) return;

  try {
    await runTransaction(db, async (tx) => {
      const productMap = new Map<
        string,
        {
          ref: ReturnType<typeof doc>;
          stockQuantity: number;
          reservedQuantity: number;
          soldQuantity: number;
          salesCount: number;
          qtyDelta: number;
        }
      >();

      const variantList: Array<{
        ref: ReturnType<typeof doc>;
        variantId: string;
        item: (typeof targetItems)[number];
        prevQty: number;
        prevReserved: number;
        prevSold: number;
      }> = [];

      for (const item of targetItems) {
        const variantId = `${item.productId}_${toSlugId(item.selectedSize)}_${toSlugId(item.selectedColorName)}`;
        const varRef = doc(db, 'inventory', variantId);
        const varSnap = await tx.get(varRef);
        if (varSnap.exists()) {
          const vData = varSnap.data() as Record<string, unknown>;
          variantList.push({
            ref: varRef,
            variantId,
            item,
            prevQty: Number(vData.stockQuantity ?? 0),
            prevReserved: Number(vData.reservedQuantity ?? 0),
            prevSold: Number(vData.soldQuantity ?? 0),
          });
        }

        const prodRef = doc(db, 'products', item.productId);
        let pTrack = productMap.get(item.productId);
        if (!pTrack) {
          const pSnap = await tx.get(prodRef);
          if (pSnap.exists()) {
            const pData = pSnap.data() as Record<string, unknown>;
            pTrack = {
              ref: prodRef,
              stockQuantity: Number(pData.stockQuantity ?? 0),
              reservedQuantity: Number(pData.reservedQuantity ?? 0),
              soldQuantity: Number(pData.soldQuantity ?? 0),
              salesCount: Number(pData.salesCount ?? 0),
              qtyDelta: 0,
            };
            productMap.set(item.productId, pTrack);
          }
        }
        if (pTrack) {
          pTrack.qtyDelta += item.quantity;
        }
      }

      const wasPaid = order.paymentStatus === 'Paid' || order.paymentStatus === 'Refunded' || order.paymentStatus === 'Partially Refunded';

      for (const v of variantList) {
        const nextQty = v.prevQty + v.item.quantity;
        tx.update(v.ref, {
          stockQuantity: nextQty,
          reservedQuantity: wasPaid ? v.prevReserved : Math.max(0, v.prevReserved - v.item.quantity),
          soldQuantity: wasPaid ? Math.max(0, v.prevSold - v.item.quantity) : v.prevSold,
          updatedAt: serverTimestamp(),
        });

        const histId = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        tx.set(doc(db, 'stockHistory', histId), {
          variantId: v.variantId,
          productId: v.item.productId,
          sku: v.item.sku,
          productName: v.item.productName.slice(0, 140),
          size: v.item.selectedSize,
          colorName: v.item.selectedColorName,
          previousQty: v.prevQty,
          newQty: nextQty,
          delta: v.item.quantity,
          changeType,
          reason: reason.slice(0, 240),
          orderNumber: order.orderNumber,
          actorEmail: actorEmail.slice(0, 160),
          createdAt: serverTimestamp(),
        });
      }

      for (const [, pTrack] of productMap.entries()) {
        tx.update(pTrack.ref, {
          stockQuantity: pTrack.stockQuantity + pTrack.qtyDelta,
          reservedQuantity: wasPaid
            ? pTrack.reservedQuantity
            : Math.max(0, pTrack.reservedQuantity - pTrack.qtyDelta),
          soldQuantity: wasPaid
            ? Math.max(0, pTrack.soldQuantity - pTrack.qtyDelta)
            : pTrack.soldQuantity,
          salesCount: Math.max(0, pTrack.salesCount - pTrack.qtyDelta),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.warn('Restock transaction skipped or partial:', err);
  }
}

async function convertOrderReservedToSold(order: Order, actorEmail: string, reason: string): Promise<void> {
  if (!order.items.length) return;
  try {
    await runTransaction(db, async (tx) => {
      const productMap = new Map<
        string,
        { ref: ReturnType<typeof doc>; reservedQuantity: number; soldQuantity: number; qtyDelta: number }
      >();
      const variantList: Array<{
        ref: ReturnType<typeof doc>;
        variantId: string;
        item: OrderLineItem;
        stockQuantity: number;
        reservedQuantity: number;
        soldQuantity: number;
      }> = [];

      for (const item of order.items) {
        const variantId = `${item.productId}_${toSlugId(item.selectedSize)}_${toSlugId(item.selectedColorName)}`;
        const varRef = doc(db, 'inventory', variantId);
        const varSnap = await tx.get(varRef);
        if (varSnap.exists()) {
          const vData = varSnap.data() as Record<string, unknown>;
          variantList.push({
            ref: varRef,
            variantId,
            item,
            stockQuantity: Number(vData.stockQuantity ?? 0),
            reservedQuantity: Number(vData.reservedQuantity ?? 0),
            soldQuantity: Number(vData.soldQuantity ?? 0),
          });
        }

        const prodRef = doc(db, 'products', item.productId);
        let pTrack = productMap.get(item.productId);
        if (!pTrack) {
          const pSnap = await tx.get(prodRef);
          if (pSnap.exists()) {
            const pData = pSnap.data() as Record<string, unknown>;
            pTrack = {
              ref: prodRef,
              reservedQuantity: Number(pData.reservedQuantity ?? 0),
              soldQuantity: Number(pData.soldQuantity ?? 0),
              qtyDelta: 0,
            };
            productMap.set(item.productId, pTrack);
          }
        }
        if (pTrack) {
          pTrack.qtyDelta += item.quantity;
        }
      }

      for (const v of variantList) {
        const moveQty = Math.min(v.reservedQuantity, v.item.quantity);
        if (moveQty <= 0) continue;
        tx.update(v.ref, {
          reservedQuantity: Math.max(0, v.reservedQuantity - moveQty),
          soldQuantity: v.soldQuantity + moveQty,
          updatedAt: serverTimestamp(),
        });
        const histId = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        tx.set(doc(db, 'stockHistory', histId), {
          variantId: v.variantId,
          productId: v.item.productId,
          sku: v.item.sku,
          productName: v.item.productName.slice(0, 140),
          size: v.item.selectedSize,
          colorName: v.item.selectedColorName,
          previousQty: v.stockQuantity,
          newQty: v.stockQuantity,
          delta: 0,
          changeType: 'Order Confirmed',
          reason: reason.slice(0, 240),
          orderNumber: order.orderNumber,
          actorEmail: actorEmail.slice(0, 160),
          createdAt: serverTimestamp(),
        });
      }

      for (const [, pTrack] of productMap.entries()) {
        const moveQty = Math.min(pTrack.reservedQuantity, pTrack.qtyDelta);
        if (moveQty <= 0) continue;
        tx.update(pTrack.ref, {
          reservedQuantity: Math.max(0, pTrack.reservedQuantity - moveQty),
          soldQuantity: pTrack.soldQuantity + moveQty,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.warn('Reserve->Sold conversion skipped:', err);
  }
}

export const firestoreService = {
  subscribePublishedProducts(
    onData: (products: Product[], fromEmptyDb: boolean) => void,
    onError?: (err: unknown) => void
  ) {
    const path = 'products';
    const q = query(collection(db, path), where('activeStatus', '==', true));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          onData([], true);
          return;
        }
        const items = snapshot.docs.map((d) =>
          mapProductDoc(d.id, d.data() as Record<string, unknown>)
        );
        onData(items, false);
      },
      (error) => {
        console.error('Firestore Error (subscribePublishedProducts):', error);
        if (onError) onError(error);
      }
    );
  },

  subscribeAllProductsAdmin(
    onData: (products: Product[]) => void,
    onError?: (err: unknown) => void
  ) {
    const path = 'products';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const items = snapshot.docs.map((d) =>
          mapProductDoc(d.id, d.data() as Record<string, unknown>)
        );
        onData(items);
      },
      (error) => {
        console.error('Firestore Error (subscribeAllProductsAdmin):', error);
        if (onError) onError(error);
      }
    );
  },

  async fetchProductBySlugOrId(slugOrId: string, includeDrafts = false): Promise<Product | null> {
    const clean = slugOrId.trim();
    if (!clean) return null;
    try {
      const slugConstraints = includeDrafts
        ? [where('slug', '==', clean), limit(1)]
        : [where('slug', '==', clean), where('activeStatus', '==', true), limit(1)];
      const snap = await getDocs(query(collection(db, 'products'), ...slugConstraints));
      if (!snap.empty) {
        const d = snap.docs[0];
        return mapProductDoc(d.id, d.data() as Record<string, unknown>);
      }
    } catch (err) {
      console.warn('Direct slug lookup failed:', err);
    }

    // Fallback: try direct document ID lookup (e.g. /product/swg-...)
    if (/^[A-Za-z0-9_-]{3,128}$/.test(clean)) {
      try {
        const d = await getDoc(doc(db, 'products', clean));
        if (d.exists()) {
          const prod = mapProductDoc(d.id, d.data() as Record<string, unknown>);
          if (includeDrafts || prod.activeStatus) return prod;
        }
      } catch {
        // Non-fatal (e.g. draft product requested by unauthenticated buyer)
      }
    }
    return null;
  },

  subscribeInventory(onData: (variants: InventoryVariant[]) => void) {
    const path = 'inventory';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const items: InventoryVariant[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            productId: String(data.productId ?? ''),
            sku: String(data.sku ?? ''),
            size: String(data.size ?? ''),
            colorName: String(data.colorName ?? ''),
            stockQuantity: Number(data.stockQuantity ?? 0),
            reservedQuantity: Number(data.reservedQuantity ?? 0),
            soldQuantity: Number(data.soldQuantity ?? 0),
            lowStockThreshold: Number(data.lowStockThreshold ?? 5),
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        onData(items);
      },
      (error) => {
        console.error('Firestore Error (subscribeInventory):', error);
      }
    );
  },

  async checkIsAdminInDb(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
    if (!emailVerified) return false;
    if (email === 'nyanviecoclean@gmail.com') return true;
    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      return snap.exists();
    } catch {
      return false;
    }
  },

  async seedCatalogIfEmpty(): Promise<{ seeded: boolean; count: number; blogsSeeded?: number }> {
    const path = 'products';
    try {
      const existingSnap = await getDocs(collection(db, path));
      const existingBlogsSnap = await getDocs(collection(db, 'blogs')).catch(() => null);
      let blogsSeeded = 0;

      if (existingBlogsSnap && existingBlogsSnap.empty) {
        const blogBatch = writeBatch(db);
        for (const b of SEED_BLOGS) {
          const { id, createdAtMs: _c, updatedAtMs: _u, ...rest } = b;
          blogBatch.set(doc(db, 'blogs', id), {
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await blogBatch.commit();
        blogsSeeded = SEED_BLOGS.length;
      }

      if (!existingSnap.empty) {
        return { seeded: blogsSeeded > 0, count: existingSnap.size, blogsSeeded };
      }

      const batch = writeBatch(db);
      for (const p of SEED_PRODUCTS) {
        const { id, createdAtMs: _ignore, ...rest } = p;
        const pRef = doc(db, 'products', id);
        batch.set(pRef, {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const coupon of DEFAULT_COUPONS) {
        batch.set(doc(db, 'coupons', coupon.code), coupon);
      }
      await batch.commit();

      const invBatch = writeBatch(db);
      for (const p of SEED_PRODUCTS) {
        const perVariantStock =
          p.stockQuantity === 0
            ? 0
            : Math.max(1, Math.floor(p.stockQuantity / Math.max(1, p.sizes.length)));
        for (const size of p.sizes) {
          for (const color of p.colors) {
            const variantId = `${p.id}_${toSlugId(size)}_${toSlugId(color.name)}`;
            invBatch.set(doc(db, 'inventory', variantId), {
              productId: p.id,
              sku: `${p.sku}-${toSlugId(size).toUpperCase().slice(0, 6)}`,
              size,
              colorName: color.name,
              stockQuantity: perVariantStock,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      await invBatch.commit();

      return { seeded: true, count: SEED_PRODUCTS.length, blogsSeeded };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async upsertProduct(product: Product, isNew: boolean): Promise<{ inventoryWarning?: string }> {
    const safeId = String(product.id ?? '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 128);
    if (safeId.length < 2) {
      throw new Error('Invalid product ID. Please close and reopen the product form.');
    }
    const path = `products/${safeId}`;
    try {
      const productRef = doc(db, 'products', safeId);
      const cleanImages = (Array.isArray(product.images) ? product.images : [])
        .map((img) => String(img ?? '').trim())
        .filter(Boolean)
        .slice(0, 8);
      const totalImageChars = cleanImages.reduce((sum, img) => sum + img.length, 0);
      if (totalImageChars > 820_000) {
        throw new Error(
          'Total photo size is too large to save in one product (exceeds storage limit). Please remove or re-upload a few photos.'
        );
      }

      const cleanColors = (Array.isArray(product.colors) ? product.colors : [])
        .map((c) => {
          const name = String(c?.name ?? '').trim().slice(0, 64);
          const hex = String(c?.hex ?? '#5A1424').trim().slice(0, 16) || '#5A1424';
          const img =
            typeof c?.image === 'string' && c.image.trim() && !c.image.trim().startsWith('data:image/')
              ? c.image.trim()
              : undefined;
          return img ? { name, hex, image: img } : { name, hex };
        })
        .filter((c) => c.name.length >= 2)
        .slice(0, 6);
      if (cleanColors.length === 0) {
        throw new Error('Please add at least one colour (2+ characters).');
      }

      const cleanSizes = (Array.isArray(product.sizes) ? product.sizes : [])
        .map((s) => String(s ?? '').trim().slice(0, 64))
        .filter(Boolean)
        .slice(0, 8);
      if (cleanSizes.length === 0) {
        throw new Error('Please select at least one size/yardage option.');
      }

      const rawSku = String(product.sku ?? '').trim().toUpperCase().slice(0, 40);
      if (rawSku.length < 3) {
        throw new Error('SKU must be at least 3 characters.');
      }
      const rawSlug = String(product.slug ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 140);
      const safeSlug = rawSlug.length >= 3 ? rawSlug : safeId.toLowerCase().slice(0, 140);

      const safePrice = Number.isFinite(Number(product.price)) ? Math.round(Number(product.price)) : 0;
      const safeDiscountPrice = Number.isFinite(Number(product.discountPrice))
        ? Math.round(Number(product.discountPrice))
        : 0;
      if (safePrice <= 0 || safePrice > 1_000_000 || safeDiscountPrice <= 0 || safeDiscountPrice > safePrice) {
        throw new Error('Wholesale rate must be greater than ₹0 and less than or equal to Retail MRP.');
      }
      const safeDiscountPercent = Math.max(
        0,
        Math.min(95, Math.round(((safePrice - safeDiscountPrice) / safePrice) * 100))
      );

      const cleanSpecs = stripUndefinedFields(
        (product.specifications && typeof product.specifications === 'object'
          ? product.specifications
          : {}) as Record<string, unknown>
      );

      const validCategories: Product['category'][] = [
        'stitched-suits',
        'unstitched-suits',
        'indo-western',
        'designer-suits',
        'party-wear',
        'festive-collection',
        'casual-wear',
      ];
      const safeCategory = validCategories.includes(product.category)
        ? product.category
        : 'stitched-suits';
      const validTypes: Product['productType'][] = ['Stitched', 'Unstitched', 'Indo-Western'];
      const safeType = validTypes.includes(product.productType) ? product.productType : 'Stitched';

      const safeMoq =
        typeof product.minOrderQty === 'number' && Number.isFinite(product.minOrderQty)
          ? Math.max(2, Math.min(1000, Math.round(product.minOrderQty)))
          : 4;
      const safePackSize =
        typeof product.packSize === 'number' && Number.isFinite(product.packSize)
          ? Math.max(2, Math.min(200, Math.round(product.packSize)))
          : Math.min(200, safeMoq);
      const safeStockQty = Math.max(
        0,
        Math.min(100000, Math.round(Number.isFinite(Number(product.stockQuantity)) ? Number(product.stockQuantity) : 0))
      );
      const safeRating = Math.max(
        0,
        Math.min(5, Number.isFinite(Number(product.rating)) ? Number(product.rating) : 4.8)
      );
      const safeReviewCount = Math.max(
        0,
        Math.min(1_000_000, Math.round(Number.isFinite(Number(product.reviewCount)) ? Number(product.reviewCount) : 0))
      );
      const safeSalesCount = Math.max(
        0,
        Math.min(1_000_000, Math.round(Number.isFinite(Number(product.salesCount)) ? Number(product.salesCount) : 0))
      );

      // Strictly whitelist only fields allowed by firestore.rules isValidProduct
      const cleanPayload: Record<string, unknown> = {
        sku: rawSku,
        slug: safeSlug,
        name: String(product.name ?? '').trim().slice(0, 140),
        subtitle: String(product.subtitle ?? '').trim().slice(0, 200),
        category: safeCategory,
        subcategory: String(product.subcategory ?? '').trim().slice(0, 80) || 'Wholesale Lot',
        categoryLabel: String(product.categoryLabel ?? '').trim().slice(0, 80) || 'Stitched Suits',
        productType: safeType,
        description: String(product.description ?? '').trim().slice(0, 2500),
        images: cleanImages,
        minOrderQty: safeMoq,
        packSize: safePackSize,
        price: safePrice,
        discountPrice: safeDiscountPrice,
        discountPercent: safeDiscountPercent,
        fabric: String(product.fabric ?? '').trim().slice(0, 140),
        occasion: String(product.occasion ?? '').trim().slice(0, 80),
        workType: String(product.workType ?? '').trim().slice(0, 80),
        colors: cleanColors,
        sizes: cleanSizes,
        stockQuantity: safeStockQty,
        specifications: cleanSpecs,
        rating: safeRating,
        reviewCount: safeReviewCount,
        salesCount: safeSalesCount,
        featuredStatus: Boolean(product.featuredStatus),
        bestSeller: Boolean(product.bestSeller),
        isNewArrival: Boolean(product.isNewArrival),
        activeStatus: Boolean(product.activeStatus),
        allowPreOrder: Boolean(product.allowPreOrder),
      };

      if (typeof product.costPrice === 'number' && Number.isFinite(product.costPrice) && product.costPrice >= 0 && product.costPrice <= 1_000_000) {
        cleanPayload.costPrice = Math.round(product.costPrice);
      } else if (!isNew) {
        cleanPayload.costPrice = deleteField();
      }
      if (typeof product.scheduledPublishAtMs === 'number' && Number.isFinite(product.scheduledPublishAtMs) && product.scheduledPublishAtMs > 0) {
        cleanPayload.scheduledPublishAtMs = Math.round(product.scheduledPublishAtMs);
      } else if (!isNew) {
        cleanPayload.scheduledPublishAtMs = deleteField();
      }
      if (typeof product.reservedQuantity === 'number' && Number.isFinite(product.reservedQuantity) && product.reservedQuantity >= 0) {
        cleanPayload.reservedQuantity = Math.round(product.reservedQuantity);
      }
      if (typeof product.soldQuantity === 'number' && Number.isFinite(product.soldQuantity) && product.soldQuantity >= 0) {
        cleanPayload.soldQuantity = Math.round(product.soldQuantity);
      }
      if (typeof product.videoUrl === 'string' && product.videoUrl.trim().length >= 5) {
        cleanPayload.videoUrl = product.videoUrl.trim().slice(0, 500);
      } else if (!isNew) {
        cleanPayload.videoUrl = deleteField();
      }

      const isoPattern = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
      if (typeof product.launchDate === 'string' && isoPattern.test(product.launchDate.trim())) {
        cleanPayload.launchDate = product.launchDate.trim();
      } else if (!isNew) {
        cleanPayload.launchDate = deleteField();
      }
      if (typeof product.stockEndDate === 'string' && isoPattern.test(product.stockEndDate.trim())) {
        cleanPayload.stockEndDate = product.stockEndDate.trim();
      } else if (!isNew) {
        cleanPayload.stockEndDate = deleteField();
      }
      if (typeof product.preOrderNote === 'string' && product.preOrderNote.trim()) {
        cleanPayload.preOrderNote = product.preOrderNote.trim().slice(0, 160);
      } else if (!isNew) {
        cleanPayload.preOrderNote = deleteField();
      }

      if (cleanImages.length === 0 && typeof cleanPayload.videoUrl !== 'string') {
        throw new Error('Please upload at least 1 real product photo or 1 real product video.');
      }

      const approxBytes = new TextEncoder().encode(JSON.stringify(cleanPayload)).length;
      if (approxBytes > 950_000) {
        throw new Error(
          'This product exceeds Firestore’s 1 MB document limit. Please remove a photo or re-upload smaller JPG/WebP files.'
        );
      }

      if (isNew) {
        await setDoc(productRef, {
          ...cleanPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(productRef, {
          ...cleanPayload,
          updatedAt: serverTimestamp(),
        });
      }

      // Sync variant inventory rows accurately (non-fatal if product document already succeeded)
      try {
        const invBatch = writeBatch(db);
        const totalVariants = cleanSizes.length * cleanColors.length;
        const baseQty = totalVariants > 0 ? Math.floor(safeStockQty / totalVariants) : 0;
        const remainder = totalVariants > 0 ? safeStockQty % totalVariants : 0;
        let variantIdx = 0;

        for (let sIdx = 0; sIdx < cleanSizes.length; sIdx++) {
          const size = cleanSizes[sIdx];
          const sizeSlug = toSlugId(size, `s${sIdx + 1}`);
          for (let cIdx = 0; cIdx < cleanColors.length; cIdx++) {
            const color = cleanColors[cIdx];
            const colorSlug = toSlugId(color.name, `c${cIdx + 1}`);
            const variantId = `${safeId}_${sizeSlug}_${colorSlug}`.slice(0, 128);
            if (!/^[a-zA-Z0-9_-]{2,128}$/.test(variantId)) continue;
            const variantSku = `${rawSku}-${sizeSlug.toUpperCase().slice(0, 6)}`.slice(0, 50);
            const allocatedQty = safeStockQty === 0 ? 0 : baseQty + (variantIdx < remainder ? 1 : 0);
            variantIdx += 1;
            invBatch.set(
              doc(db, 'inventory', variantId),
              {
                productId: safeId,
                sku: variantSku.length >= 3 ? variantSku : `${rawSku}-V1`,
                size,
                colorName: color.name,
                stockQuantity: allocatedQty,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        }
        if (variantIdx > 0) {
          await invBatch.commit();
        }
        return {};
      } catch (invErr) {
        console.warn('Product saved, variant inventory sync partial:', invErr);
        return {
          inventoryWarning:
            'Product details saved, but variant inventory counts could not finish syncing. You can adjust them in Inventory & Ledger.',
        };
      }
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  },

  async patchProduct(
    productId: string,
    patch: Partial<
      Pick<Product, 'activeStatus' | 'bestSeller' | 'featuredStatus' | 'stockQuantity'>
    >
  ): Promise<void> {
    const path = `products/${productId}`;
    try {
      const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (typeof patch.activeStatus === 'boolean') safePatch.activeStatus = patch.activeStatus;
      if (typeof patch.bestSeller === 'boolean') safePatch.bestSeller = patch.bestSeller;
      if (typeof patch.featuredStatus === 'boolean') safePatch.featuredStatus = patch.featuredStatus;
      if (typeof patch.stockQuantity === 'number' && Number.isFinite(patch.stockQuantity)) {
        safePatch.stockQuantity = Math.max(0, Math.min(100000, Math.round(patch.stockQuantity)));
      }
      await updateDoc(doc(db, 'products', productId), safePatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async attachImageToProduct(
    productId: string,
    imageUrl: string,
    setAsCover = false
  ): Promise<string[]> {
    const safeId = String(productId ?? '').trim();
    const safeUrl = String(imageUrl ?? '').trim();
    if (!safeId || !safeUrl) {
      throw new Error('Missing product ID or image link.');
    }
    const path = `products/${safeId}`;
    try {
      const productRef = doc(db, 'products', safeId);
      const snap = await getDoc(productRef);
      if (!snap.exists()) {
        throw new Error('Product not found in Firestore.');
      }
      const data = snap.data() as Record<string, unknown>;
      const existing = Array.isArray(data.images)
        ? data.images.map((img) => String(img ?? '').trim()).filter(Boolean)
        : [];
      const deduped = existing.filter((img) => img !== safeUrl);
      const nextImages = setAsCover
        ? [safeUrl, ...deduped].slice(0, 8)
        : [...deduped.slice(0, 7), safeUrl];
      await updateDoc(productRef, {
        images: nextImages,
        updatedAt: serverTimestamp(),
      });
      return nextImages;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updateVariantStock(variantId: string, stockQuantity: number): Promise<void> {
    const path = `inventory/${variantId}`;
    try {
      await updateDoc(doc(db, 'inventory', variantId), {
        stockQuantity,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteProduct(productId: string): Promise<void> {
    const path = `products/${productId}`;
    try {
      const invSnap = await getDocs(
        query(collection(db, 'inventory'), where('productId', '==', productId))
      );
      const batch = writeBatch(db);
      invSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'products', productId));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async deleteSampleSeedProducts(sampleProductIds: string[]): Promise<number> {
    if (sampleProductIds.length === 0) return 0;
    let deletedCount = 0;
    for (const productId of sampleProductIds) {
      try {
        await this.deleteProduct(productId);
        deletedCount += 1;
      } catch {
        // skip if already removed
      }
    }
    return deletedCount;
  },

  async verifyCoupon(code: string): Promise<Coupon | null> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;
    try {
      const snap = await getDoc(doc(db, 'coupons', normalized));
      if (snap.exists()) {
        const data = snap.data() as Coupon;
        return data.active ? data : null;
      }
    } catch {
      // Fallback to default active coupon rules if DB has not yet been seeded
    }
    return DEFAULT_COUPONS.find((c) => c.code === normalized && c.active) ?? null;
  },

  subscribeUserCart(uid: string, onData: (items: CartItem[]) => void) {
    const path = `users/${uid}/cart`;
    const q = query(collection(db, path), where('uid', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: CartItem[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            cartItemId: d.id,
            productId: String(data.productId ?? ''),
            sku: String(data.sku ?? ''),
            productName: String(data.productName ?? ''),
            productSlug: String(data.productSlug ?? ''),
            productImage: String(data.productImage ?? ''),
            productType: (data.productType as CartItem['productType']) ?? 'Stitched',
            selectedSize: String(data.selectedSize ?? ''),
            selectedColorName: String(data.selectedColorName ?? ''),
            selectedColorHex: String(data.selectedColorHex ?? '#5A1424'),
            unitPrice: Number(data.unitPrice ?? 0),
            originalPrice: Number(data.originalPrice ?? 0),
            quantity: Math.max(2, Number(data.quantity ?? 4)),
            minOrderQty: typeof data.minOrderQty === 'number' ? data.minOrderQty : undefined,
            packSize: typeof data.packSize === 'number' ? data.packSize : undefined,
            isPreOrder: Boolean(data.isPreOrder),
            availableSizes: Array.isArray(data.availableSizes)
              ? (data.availableSizes as string[])
              : [],
            availableColors: Array.isArray(data.availableColors)
              ? (data.availableColors as CartItem['availableColors'])
              : [],
          };
        });
        onData(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async upsertCartItem(uid: string, item: CartItem): Promise<void> {
    const path = `users/${uid}/cart/${item.cartItemId}`;
    try {
      const safeMoq = Math.max(2, Number(item.minOrderQty || item.packSize || 4));
      const safePack = Math.max(2, Number(item.packSize || item.minOrderQty || 4));
      const rawImage = String(item.productImage || '').trim();
      const safeProductImage = rawImage.length <= 200_000 ? rawImage : '';
      const safeColors = item.availableColors.slice(0, 6).map((c) => {
        const img =
          typeof c.image === 'string' && c.image.trim() && !c.image.trim().startsWith('data:image/')
            ? c.image.trim()
            : undefined;
        return img ? { name: c.name, hex: c.hex, image: img } : { name: c.name, hex: c.hex };
      });
      await setDoc(doc(db, 'users', uid, 'cart', item.cartItemId), {
        uid,
        productId: item.productId,
        sku: item.sku,
        productName: item.productName.slice(0, 140),
        productSlug: item.productSlug.slice(0, 140),
        productImage: safeProductImage,
        productType: item.productType,
        selectedSize: item.selectedSize.slice(0, 64),
        selectedColorName: item.selectedColorName.slice(0, 64),
        selectedColorHex: item.selectedColorHex.slice(0, 16),
        unitPrice: item.unitPrice,
        originalPrice: item.originalPrice,
        quantity: Math.max(safeMoq, Math.min(1000, item.quantity)),
        minOrderQty: safeMoq,
        packSize: safePack,
        isPreOrder: Boolean(item.isPreOrder),
        availableSizes: item.availableSizes.slice(0, 8),
        availableColors: safeColors,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async removeCartItem(uid: string, cartItemId: string): Promise<void> {
    const path = `users/${uid}/cart/${cartItemId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'cart', cartItemId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  subscribeUserWishlist(uid: string, onData: (productIds: string[]) => void) {
    const path = `users/${uid}/wishlist`;
    const q = query(collection(db, path), where('uid', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        onData(snapshot.docs.map((d) => String((d.data() as Record<string, unknown>).productId ?? d.id)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async setWishlistItem(uid: string, productId: string, add: boolean): Promise<void> {
    const path = `users/${uid}/wishlist/${productId}`;
    try {
      const ref = doc(db, 'users', uid, 'wishlist', productId);
      if (add) {
        await setDoc(ref, {
          uid,
          productId,
          addedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(ref);
      }
    } catch (error) {
      handleFirestoreError(error, add ? OperationType.CREATE : OperationType.DELETE, path);
    }
  },

  async saveUserPreferences(uid: string, displayName: string, recentlyViewed: string[]): Promise<void> {
    const path = `users/${uid}`;
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          uid,
          displayName: displayName.slice(0, 100) || 'Patron',
          recentlyViewed: recentlyViewed.slice(0, 12),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async loadUserPreferences(uid: string): Promise<{
    recentlyViewed: string[];
    accountStatus: 'active' | 'suspended';
    suspensionReason?: string;
  }> {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return { recentlyViewed: [], accountStatus: 'active' };
      const data = snap.data() as Record<string, unknown>;
      return {
        recentlyViewed: Array.isArray(data.recentlyViewed) ? (data.recentlyViewed as string[]) : [],
        accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
        suspensionReason: data.suspensionReason ? String(data.suspensionReason) : undefined,
      };
    } catch {
      return { recentlyViewed: [], accountStatus: 'active' };
    }
  },

  async loadUserPrivateInfo(uid: string): Promise<Partial<UserProfile> | null> {
    try {
      const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      if (!snap.exists()) return null;
      const data = snap.data() as Record<string, unknown>;
      return {
        phone: data.phone ? String(data.phone) : '',
        city: data.city ? String(data.city) : '',
        address: data.address ? String(data.address) : '',
        pincode: data.pincode ? String(data.pincode) : '',
      };
    } catch {
      return null;
    }
  },

  async saveUserPrivateInfo(uid: string, profile: UserProfile): Promise<void> {
    const path = `users/${uid}/private/info`;
    try {
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          uid,
          email: profile.email || '',
          phone: profile.phone || '',
          city: profile.city || '',
          address: profile.address || '',
          pincode: profile.pincode || '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async submitCustomSizeEnquiry(enquiry: Omit<CustomSizeEnquiry, 'id' | 'status'>): Promise<string> {
    const id = `inq_${Date.now()}`;
    const path = `users/${enquiry.uid}/inquiries/${id}`;
    try {
      await setDoc(doc(db, 'users', enquiry.uid, 'inquiries', id), {
        uid: enquiry.uid,
        productId: enquiry.productId,
        productName: enquiry.productName.slice(0, 140),
        customerName: enquiry.customerName.slice(0, 100),
        measurementsNote: enquiry.measurementsNote.slice(0, 1000),
        status: 'submitted',
        createdAt: serverTimestamp(),
      });
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  // --- Phase 3: Address Book ---
  subscribeUserAddresses(uid: string, onData: (addresses: CustomerAddress[]) => void) {
    const path = `users/${uid}/addresses`;
    const q = query(collection(db, path), where('uid', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: CustomerAddress[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            uid: String(data.uid ?? uid),
            fullName: String(data.fullName ?? ''),
            mobile: String(data.mobile ?? ''),
            pincode: String(data.pincode ?? ''),
            houseNo: String(data.houseNo ?? ''),
            street: String(data.street ?? ''),
            landmark: data.landmark ? String(data.landmark) : '',
            city: String(data.city ?? ''),
            state: String(data.state ?? ''),
            addressType: (data.addressType as CustomerAddress['addressType']) ?? 'Home',
            isDefault: Boolean(data.isDefault),
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        list.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async saveCustomerAddress(
    uid: string,
    address: Omit<CustomerAddress, 'id' | 'uid' | 'createdAtMs' | 'updatedAtMs'> & { id?: string },
    existingAddresses: CustomerAddress[]
  ): Promise<string> {
    const isNew = !address.id;
    const addressId = address.id || `addr_${Date.now()}`;
    const path = `users/${uid}/addresses/${addressId}`;
    const shouldBeDefault = address.isDefault || existingAddresses.length === 0;

    try {
      const batch = writeBatch(db);
      if (shouldBeDefault) {
        for (const existing of existingAddresses) {
          if (existing.id !== addressId && existing.isDefault) {
            batch.update(doc(db, 'users', uid, 'addresses', existing.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const payload: Record<string, unknown> = {
        uid,
        fullName: address.fullName.trim().slice(0, 100),
        mobile: address.mobile.trim().slice(0, 20),
        pincode: address.pincode.trim().slice(0, 6),
        houseNo: address.houseNo.trim().slice(0, 120),
        street: address.street.trim().slice(0, 160),
        city: address.city.trim().slice(0, 80),
        state: address.state.trim().slice(0, 80),
        addressType: address.addressType,
        isDefault: shouldBeDefault,
        updatedAt: serverTimestamp(),
      };
      if (address.landmark && address.landmark.trim()) {
        payload.landmark = address.landmark.trim().slice(0, 120);
      }

      const ref = doc(db, 'users', uid, 'addresses', addressId);
      if (isNew) {
        payload.createdAt = serverTimestamp();
        batch.set(ref, payload);
      } else {
        batch.update(ref, payload);
      }

      await batch.commit();
      return addressId;
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  },

  async deleteCustomerAddress(uid: string, addressId: string): Promise<void> {
    const path = `users/${uid}/addresses/${addressId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async setDefaultAddress(uid: string, addressId: string, allAddresses: CustomerAddress[]): Promise<void> {
    const path = `users/${uid}/addresses/${addressId}`;
    try {
      const batch = writeBatch(db);
      for (const addr of allAddresses) {
        const nextDefault = addr.id === addressId;
        if (addr.isDefault !== nextDefault) {
          batch.update(doc(db, 'users', uid, 'addresses', addr.id), {
            isDefault: nextDefault,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- Phase 3: Orders & Sequential Order Numbers ---
  async generateNextOrderNumber(): Promise<string> {
    const path = 'counters/orders';
    try {
      const nextSeq = await runTransaction(db, async (tx) => {
        const ref = doc(db, 'counters', 'orders');
        const snap = await tx.get(ref);
        const currentSeq = snap.exists() ? Number((snap.data() as { seq?: number }).seq ?? 0) : 0;
        const seq = currentSeq + 1;
        tx.set(ref, { seq, updatedAt: serverTimestamp() });
        return seq;
      });
      const year = new Date().getFullYear();
      return `SWG-${year}-${String(nextSeq).padStart(6, '0')}`;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async createOrder(
    orderInput: Omit<Order, 'id' | 'createdAtMs' | 'updatedAtMs'>
  ): Promise<Order> {
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `orders/${orderId}`;
    try {
      const payload: Record<string, unknown> = {
        ...orderInput,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!orderInput.couponCode) delete payload.couponCode;
      if (!orderInput.businessName) delete payload.businessName;
      if (!orderInput.gstin) delete payload.gstin;
      if (!orderInput.gstState) delete payload.gstState;
      if (!orderInput.gstBillingAddress) delete payload.gstBillingAddress;
      if (!orderInput.courierName) delete payload.courierName;
      if (!orderInput.trackingNumber) delete payload.trackingNumber;
      if (!orderInput.estimatedDelivery) delete payload.estimatedDelivery;
      if (typeof orderInput.deliveredAtMs !== 'number') delete payload.deliveredAtMs;
      if (!orderInput.zohoBilling) delete payload.zohoBilling;

      const isPaidNow = orderInput.paymentStatus === 'Paid';

      await runTransaction(db, async (tx) => {
        const productUpdates = new Map<
          string,
          {
            ref: ReturnType<typeof doc>;
            currentStock: number;
            currentReserved: number;
            currentSold: number;
            currentSalesCount: number;
            allowPreOrder: boolean;
            qtyDelta: number;
          }
        >();
        const variantUpdates: Array<{
          ref: ReturnType<typeof doc>;
          variantId: string;
          item: OrderLineItem;
          prevQty: number;
          newQty: number;
          prevReserved: number;
          prevSold: number;
          isPreOrderLine: boolean;
        }> = [];

        // 1. Validate & reserve/deduct variant + product stock atomically
        for (const item of orderInput.items) {
          const variantId = `${item.productId}_${toSlugId(item.selectedSize)}_${toSlugId(item.selectedColorName)}`;
          const varRef = doc(db, 'inventory', variantId);
          const varSnap = await tx.get(varRef);

          const prodRef = doc(db, 'products', item.productId);
          let prodTrack = productUpdates.get(item.productId);
          if (!prodTrack) {
            const prodSnap = await tx.get(prodRef);
            if (prodSnap.exists()) {
              const pData = prodSnap.data() as Record<string, unknown>;
              prodTrack = {
                ref: prodRef,
                currentStock: Number(pData.stockQuantity ?? 0),
                currentReserved: Number(pData.reservedQuantity ?? 0),
                currentSold: Number(pData.soldQuantity ?? 0),
                currentSalesCount: Number(pData.salesCount ?? 0),
                allowPreOrder: Boolean(pData.allowPreOrder),
                qtyDelta: 0,
              };
              productUpdates.set(item.productId, prodTrack);
            }
          }

          const canPreOrder = Boolean(prodTrack?.allowPreOrder);

          if (varSnap.exists()) {
            const vData = varSnap.data() as Record<string, unknown>;
            const avail = Number(vData.stockQuantity ?? 0);
            if (avail < item.quantity && !canPreOrder) {
              throw new Error(
                `Insufficient stock for ${item.productName} (${item.selectedSize} / ${item.selectedColorName}). Only ${avail} left.`
              );
            }
            variantUpdates.push({
              ref: varRef,
              variantId,
              item,
              prevQty: avail,
              newQty: Math.max(0, avail - item.quantity),
              prevReserved: Number(vData.reservedQuantity ?? 0),
              prevSold: Number(vData.soldQuantity ?? 0),
              isPreOrderLine: avail < item.quantity,
            });
          } else if (prodTrack && prodTrack.currentStock < item.quantity && !canPreOrder) {
            throw new Error(
              `Insufficient stock for ${item.productName}. Only ${prodTrack.currentStock} left.`
            );
          }

          if (prodTrack) {
            prodTrack.qtyDelta += item.quantity;
          }
        }

        // Check coupon & usage if applied
        let couponRef: ReturnType<typeof doc> | null = null;
        let couponCurrentUsed = 0;
        let usageRef: ReturnType<typeof doc> | null = null;
        let usageCurrentCount = 0;
        if (orderInput.couponCode) {
          const code = orderInput.couponCode.toUpperCase();
          couponRef = doc(db, 'coupons', code);
          const couponSnap = await tx.get(couponRef);
          if (couponSnap.exists()) {
            const cData = couponSnap.data() as Record<string, unknown>;
            couponCurrentUsed = Number(cData.usedCount ?? 0);
            usageRef = doc(db, 'couponUsage', `${code}_${orderInput.customerId}`);
            const usageSnap = await tx.get(usageRef);
            usageCurrentCount = usageSnap.exists()
              ? Number((usageSnap.data() as Record<string, unknown>).count ?? 0)
              : 0;
          } else {
            couponRef = null;
          }
        }

        // 2. Execute all writes atomically
        tx.set(doc(db, 'orders', orderId), payload);

        for (const vu of variantUpdates) {
          tx.update(vu.ref, {
            stockQuantity: vu.newQty,
            reservedQuantity: isPaidNow ? vu.prevReserved : vu.prevReserved + vu.item.quantity,
            soldQuantity: isPaidNow ? vu.prevSold + vu.item.quantity : vu.prevSold,
            updatedAt: serverTimestamp(),
          });

          const histId = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          tx.set(doc(db, 'stockHistory', histId), {
            variantId: vu.variantId,
            productId: vu.item.productId,
            sku: vu.item.sku,
            productName: vu.item.productName.slice(0, 140),
            size: vu.item.selectedSize,
            colorName: vu.item.selectedColorName,
            previousQty: vu.prevQty,
            newQty: vu.newQty,
            delta: vu.newQty - vu.prevQty,
            changeType: isPaidNow ? 'Order Confirmed' : 'Order Reserved',
            reason: vu.isPreOrderLine
              ? `Pre-Order booked (${vu.item.quantity} pcs) for ${orderInput.orderNumber}`
              : isPaidNow
                ? `Razorpay payment verified for ${orderInput.orderNumber}`
                : `Stock reserved for COD order ${orderInput.orderNumber}`,
            orderNumber: orderInput.orderNumber,
            actorEmail: orderInput.customerEmail || orderInput.customerName || 'customer',
            createdAt: serverTimestamp(),
          });
        }

        for (const [, pTrack] of productUpdates.entries()) {
          const nextProdStock = Math.max(0, pTrack.currentStock - pTrack.qtyDelta);
          tx.update(pTrack.ref, {
            stockQuantity: nextProdStock,
            reservedQuantity: isPaidNow ? pTrack.currentReserved : pTrack.currentReserved + pTrack.qtyDelta,
            soldQuantity: isPaidNow ? pTrack.currentSold + pTrack.qtyDelta : pTrack.currentSold,
            salesCount: pTrack.currentSalesCount + pTrack.qtyDelta,
            updatedAt: serverTimestamp(),
          });
        }

        if (couponRef && orderInput.couponCode) {
          tx.update(couponRef, {
            usedCount: couponCurrentUsed + 1,
            updatedAt: serverTimestamp(),
          });
          if (usageRef) {
            if (usageCurrentCount === 0) {
              tx.set(usageRef, {
                couponCode: orderInput.couponCode.toUpperCase(),
                uid: orderInput.customerId,
                count: 1,
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.update(usageRef, {
                count: usageCurrentCount + 1,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      });

      return {
        ...orderInput,
        id: orderId,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Insufficient stock')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  subscribeUserOrders(uid: string, onData: (orders: Order[]) => void) {
    const path = 'orders';
    const q = query(collection(db, path), where('customerId', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  subscribeAllOrdersAdmin(onData: (orders: Order[]) => void) {
    const path = 'orders';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async updateOrderAdmin(
    order: Order,
    patch: Partial<{
      orderStatus: OrderStage;
      paymentStatus: PaymentStatus;
      paymentGateway: Order['paymentGateway'];
      courierName: string;
      trackingNumber: string;
      estimatedDelivery: string;
    }>,
    actorEmail: string,
    note: string
  ): Promise<void> {
    const path = `orders/${order.id}`;
    try {
      const nowMs = Date.now();
      const nextStatus = patch.orderStatus ?? order.orderStatus;
      const nextTrackingEvents =
        patch.orderStatus && patch.orderStatus !== order.orderStatus
          ? [
              ...order.trackingEvents,
              {
                stage: patch.orderStatus,
                note,
                timestampMs: nowMs,
              },
            ].slice(-20)
          : order.trackingEvents;

      const nextActivityLog = [
        ...order.activityLog,
        {
          action: patch.orderStatus ? `Status -> ${patch.orderStatus}` : 'Order Updated',
          actor: actorEmail,
          timestampMs: nowMs,
          detail: note,
        },
      ].slice(-40);

      const updateData: Record<string, unknown> = {
        orderStatus: nextStatus,
        paymentStatus: patch.paymentStatus ?? order.paymentStatus,
        paymentGateway: patch.paymentGateway ?? order.paymentGateway,
        trackingEvents: nextTrackingEvents,
        activityLog: nextActivityLog,
        updatedAt: serverTimestamp(),
      };

      if (patch.courierName !== undefined) updateData.courierName = patch.courierName;
      if (patch.trackingNumber !== undefined) updateData.trackingNumber = patch.trackingNumber;
      if (patch.estimatedDelivery !== undefined) updateData.estimatedDelivery = patch.estimatedDelivery;
      if (nextStatus === 'Delivered' && !order.deliveredAtMs) {
        updateData.deliveredAtMs = nowMs;
      }

      await updateDoc(doc(db, 'orders', order.id), updateData);

      // Restock eligible inventory if admin cancels a previously active order
      if (nextStatus === 'Cancelled' && order.orderStatus !== 'Cancelled') {
        await restoreOrderInventory(order, actorEmail, note || 'Order cancelled by admin');
      } else if (
        order.paymentMethod === 'COD' &&
        order.paymentStatus !== 'Paid' &&
        (patch.paymentStatus === 'Paid' || nextStatus === 'Delivered')
      ) {
        await convertOrderReservedToSold(
          order,
          actorEmail,
          `COD payment collected / order delivered (${order.orderNumber})`
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async cancelOrderCustomer(order: Order, reason: string): Promise<void> {
    const path = `orders/${order.id}`;
    try {
      const nowMs = Date.now();
      const nextPaymentStatus: PaymentStatus =
        order.paymentMethod === 'COD' ? 'Cancelled' : order.paymentStatus;
      await updateDoc(doc(db, 'orders', order.id), {
        orderStatus: 'Cancelled',
        paymentStatus: nextPaymentStatus,
        trackingEvents: [
          ...order.trackingEvents,
          {
            stage: 'Cancelled',
            note: reason || 'Cancelled by customer prior to dispatch.',
            timestampMs: nowMs,
          },
        ].slice(-20),
        activityLog: [
          ...order.activityLog,
          {
            action: 'Cancelled by Customer',
            actor: order.customerEmail || order.customerName,
            timestampMs: nowMs,
            detail: reason,
          },
        ].slice(-40),
        updatedAt: serverTimestamp(),
      });

      await restoreOrderInventory(
        order,
        order.customerEmail || order.customerName || 'customer',
        reason || 'Cancelled by customer prior to dispatch'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- Phase 3: Returns & Exchanges ---
  async submitReturnRequest(
    reqInput: Omit<ReturnRequest, 'id' | 'returnNumber' | 'status' | 'refundStatus' | 'createdAtMs' | 'updatedAtMs'>
  ): Promise<ReturnRequest> {
    const id = `ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const returnNumber = `RET-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    const path = `returns/${id}`;

    try {
      const payload: Record<string, unknown> = {
        ...reqInput,
        returnNumber,
        status: 'Requested',
        refundStatus: reqInput.requestType === 'Return' ? 'Pending' : 'None',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!reqInput.comments) delete payload.comments;

      await setDoc(doc(db, 'returns', id), payload);
      return {
        ...reqInput,
        id,
        returnNumber,
        status: 'Requested',
        refundStatus: reqInput.requestType === 'Return' ? 'Pending' : 'None',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  subscribeUserReturns(uid: string, onData: (returnsList: ReturnRequest[]) => void) {
    const path = 'returns';
    const q = query(collection(db, path), where('customerId', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapReturnDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  subscribeAllReturnsAdmin(onData: (returnsList: ReturnRequest[]) => void) {
    const path = 'returns';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapReturnDoc(d.id, d.data() as Record<string, unknown>));
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async updateReturnAdmin(
    retId: string,
    patch: {
      status: ReturnStatus;
      refundAmountInr: number;
      refundStatus: ReturnRequest['refundStatus'];
      refundReference?: string;
      adminNotes?: string;
    },
    restockContext?: {
      returnReq: ReturnRequest;
      parentOrder?: Order;
      actorEmail: string;
      shouldRestock: boolean;
    }
  ): Promise<void> {
    const path = `returns/${retId}`;
    try {
      const payload: Record<string, unknown> = {
        status: patch.status,
        refundAmountInr: patch.refundAmountInr,
        refundStatus: patch.refundStatus,
        updatedAt: serverTimestamp(),
      };
      if (patch.refundReference !== undefined) payload.refundReference = patch.refundReference;
      if (patch.adminNotes !== undefined) payload.adminNotes = patch.adminNotes;

      await updateDoc(doc(db, 'returns', retId), payload);

      if (
        restockContext?.shouldRestock &&
        restockContext.parentOrder &&
        restockContext.returnReq.status !== 'Received' &&
        (patch.status === 'Received' || patch.status === 'Completed')
      ) {
        await restoreOrderInventory(
          restockContext.parentOrder,
          restockContext.actorEmail,
          `Returned item received (${restockContext.returnReq.returnNumber})`,
          'Return Restock',
          restockContext.returnReq.items
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- Phase 3: Notification Audit Log ---
  async logNotification(
    entry: Omit<NotificationLog, 'id' | 'createdAtMs'>
  ): Promise<void> {
    const id = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `users/${entry.uid}/notifications/${id}`;
    try {
      const payload: Record<string, unknown> = {
        uid: entry.uid,
        event: entry.event.slice(0, 64),
        subject: entry.subject.slice(0, 160),
        message: entry.message.slice(0, 600),
        emailStatus: entry.emailStatus,
        smsStatus: entry.smsStatus,
        createdAt: serverTimestamp(),
      };
      if (entry.orderNumber) payload.orderNumber = entry.orderNumber.slice(0, 32);
      await setDoc(doc(db, 'users', entry.uid, 'notifications', id), payload);
    } catch {
      // Non-blocking audit log fallback if unverified user just registered
    }
  },

  subscribeUserNotifications(uid: string, onData: (logs: NotificationLog[]) => void) {
    const path = `users/${uid}/notifications`;
    const q = query(collection(db, path), where('uid', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: NotificationLog[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            uid: String(data.uid ?? uid),
            orderNumber: data.orderNumber ? String(data.orderNumber) : undefined,
            event: String(data.event ?? ''),
            subject: String(data.subject ?? ''),
            message: String(data.message ?? ''),
            emailStatus: (data.emailStatus as NotificationLog['emailStatus']) ?? 'not_configured',
            smsStatus: (data.smsStatus as NotificationLog['smsStatus']) ?? 'not_configured',
            createdAtMs: toMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  // --- Editorial Blogs & Lookbook Stories (SEO / Sitemap) ---
  subscribePublishedBlogs(
    onData: (blogs: BlogPost[], fromEmptyDb: boolean) => void,
    onError?: (err: unknown) => void
  ) {
    const path = 'blogs';
    const q = query(collection(db, path), where('activeStatus', '==', true));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          onData([], true);
          return;
        }
        const items = snapshot.docs.map((d) => mapBlogDoc(d.id, d.data() as Record<string, unknown>));
        items.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
        onData(items, false);
      },
      (error) => {
        if (onError) onError(error);
      }
    );
  },

  subscribeAllBlogsAdmin(onData: (blogs: BlogPost[]) => void) {
    const path = 'blogs';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const items = snapshot.docs.map((d) => mapBlogDoc(d.id, d.data() as Record<string, unknown>));
        items.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
        onData(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async upsertBlogPost(post: BlogPost, isNew: boolean): Promise<void> {
    const path = `blogs/${post.id}`;
    try {
      const cleanCover = post.coverImage.trim();
      if (cleanCover.length > 300_000) {
        throw new Error('Blog cover image is too large. Please re-upload using Upload Cover Photo.');
      }
      const rawSlug = post.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 140);
      const safeSlug = rawSlug.length >= 3 ? rawSlug : post.id.toLowerCase().slice(0, 140);
      const payload: Record<string, unknown> = {
        slug: safeSlug,
        title: post.title.trim().slice(0, 160),
        excerpt: post.excerpt.trim().slice(0, 360),
        content: post.content.trim().slice(0, 8000),
        coverImage: cleanCover,
        category: post.category.trim().slice(0, 60) || 'Editorial',
        author: post.author.trim().slice(0, 100) || 'SWARGRANI Atelier',
        readTimeMinutes: Math.max(1, Math.min(60, Math.round(post.readTimeMinutes || 3))),
        tags: post.tags.slice(0, 8),
        activeStatus: Boolean(post.activeStatus),
        updatedAt: serverTimestamp(),
      };
      if (typeof post.scheduledPublishAtMs === 'number' && post.scheduledPublishAtMs > 0) {
        payload.scheduledPublishAtMs = post.scheduledPublishAtMs;
      }
      if (isNew) {
        payload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'blogs', post.id), payload);
      } else {
        await updateDoc(doc(db, 'blogs', post.id), payload);
      }
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  },

  async patchBlogPost(postId: string, activeStatus: boolean): Promise<void> {
    const path = `blogs/${postId}`;
    try {
      await updateDoc(doc(db, 'blogs', postId), {
        activeStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteBlogPost(postId: string): Promise<void> {
    const path = `blogs/${postId}`;
    try {
      await deleteDoc(doc(db, 'blogs', postId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async updateOrderZohoSync(
    orderId: string,
    zohoBilling: NonNullable<Order['zohoBilling']>
  ): Promise<void> {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        zohoBilling,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
};

