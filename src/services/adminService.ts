import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AdminActivityLog,
  AdminRoleType,
  AdminSection,
  AdminUserRecord,
  BannerItem,
  Coupon,
  CustomerDirectoryRecord,
  InventoryVariant,
  NotificationTemplateEvent,
  Order,
  Product,
  StaffInviteRecord,
  StockHistoryEntry,
  StoreSettings,
  SupportTicket,
  SupportTicketResponse,
  SupportTicketStatus,
  SupportTicketType,
} from '../types/store';

export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'nyanviecoclean@gmail.com';

function toMs(val: unknown): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return typeof val === 'number' ? val : Date.now();
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brandName: 'SWARGRANI',
  tagline: 'Elegance in Every Thread',
  logoUrl: '',
  faviconUrl: '',
  supportEmail: 'order@swargrani.com',
  supportPhone: '+91 8479006624',
  businessAddress: 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087',
  instagramUrl: 'https://instagram.com/swargrani',
  facebookUrl: 'https://facebook.com/swargrani',
  whatsappNumber: '+91 8479006624',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  gstin: '',
  originState: 'West Bengal',
  gstRateBelow1000: 5,
  gstRateAbove1000: 12,
  flatShippingFeeInr: 250,
  freeShippingThresholdInr: 4999,
  codEnabled: true,
  codFeeInr: 99,
  codMaxOrderInr: 50000,
  courierPartners: ['BlueDart Express', 'Delhivery', 'DTDC Priority', 'Xpressbees'],
  blockedPincodes: [],
  announcementEnabled: true,
  announcementText: 'Discover Your Perfect Style | New Collection Available',
  featuredSectionTitle: 'Signature Atelier Edits',
  featuredLimit: 4,
  showStitchedSection: true,
  showUnstitchedSection: true,
  returnPolicyText:
    'Eligible for return or size exchange within 7 days of delivery with original unworn boutique tags, folded packaging, and invoice intact.',
  privacyPolicyText:
    'We protect customer data strictly for order fulfilment, GST invoicing, and verified patron notifications. We never sell personal details to third parties.',
  termsText:
    'All orders are billed in INR inclusive of applicable Indian apparel GST (CGST/SGST/IGST). Pre-shipment cancellations automatically restock reserved inventory.',
  notificationTemplates: {
    order_confirmation: {
      enabled: true,
      subject: 'Order {{orderNumber}} Confirmed — SWARGRANI',
      body: 'Thank you for your patronage. Your order {{orderNumber}} totaling {{total}} has been confirmed at our Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087 showroom.',
    },
    order_shipped: {
      enabled: true,
      subject: 'Order {{orderNumber}} Dispatched — SWARGRANI',
      body: 'Your ensemble has been dispatched via {{courier}} (AWB: {{trackingNumber}}). Estimated delivery: {{eta}}.',
    },
    order_delivered: {
      enabled: true,
      subject: 'Order {{orderNumber}} Delivered — SWARGRANI',
      body: 'Your SWARGRANI order {{orderNumber}} has been delivered. Wear it in grace and elegance.',
    },
    payment_alert: {
      enabled: true,
      subject: 'Payment Received for {{orderNumber}} — SWARGRANI',
      body: 'We have verified your payment of {{total}} (Ref: {{paymentId}}) for order {{orderNumber}}.',
    },
    low_stock_alert: {
      enabled: true,
      subject: 'Low Stock Alert: {{productName}} ({{sku}})',
      body: 'Variant {{variant}} currently has {{qty}} units remaining. Consider restocking soon.',
    },
    new_customer_alert: {
      enabled: true,
      subject: 'Welcome to SWARGRANI Atelier',
      body: 'Welcome to SWARGRANI! Explore stitched, unstitched, and Indo-Western heritage ensembles crafted for every celebration.',
    },
    return_refund_alert: {
      enabled: true,
      subject: 'Return & Refund Update ({{returnNumber}}) — SWARGRANI',
      body: 'Your request {{returnNumber}} is currently {{status}}. Any approved refund will be processed to your original payment source.',
    },
  },
  stockUpdateMode: false,
  stockUpdateTitle: '',
  stockUpdateMessage: '',
  stockUpdateResumeAt: '',
  zohoBillingEnabled: false,
  zohoBillingRegion: 'in',
  zohoOrganizationId: '',
  zohoAutoSyncOrders: false,
  zohoDefaultGstTreatment: 'business_gst',
};

export const ROLE_PERMISSIONS: Record<AdminRoleType, AdminSection[]> = {
  'Super Admin': [
    'overview',
    'products',
    'mediaLinks',
    'inventory',
    'stockUpdate',
    'orders',
    'customers',
    'coupons',
    'banners',
    'videos',
    'seo',
    'reports',
    'zohoBilling',
    'shipping',
    'support',
    'notifications',
    'settings',
    'team',
    'logs',
  ],
  'Product Manager': ['overview', 'products', 'mediaLinks', 'inventory', 'stockUpdate', 'coupons', 'banners', 'videos', 'seo', 'logs'],
  'Order Manager': ['overview', 'orders', 'shipping', 'customers', 'reports', 'zohoBilling', 'support', 'logs'],
  'Inventory Manager': ['overview', 'inventory', 'stockUpdate', 'products', 'mediaLinks', 'shipping', 'logs'],
  'Customer Support': ['overview', 'support', 'customers', 'orders', 'logs'],
};

export function canAccessAdminSection(role: AdminRoleType | undefined, section: AdminSection): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(section) ?? false;
}

export const adminService = {
  async checkAdminRoleDetail(
    uid: string,
    email: string | null,
    emailVerified: boolean,
    displayName?: string | null
  ): Promise<{ isAdmin: boolean; role?: AdminRoleType }> {
    if (!emailVerified || !email) return { isAdmin: false };
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
      return { isAdmin: true, role: 'Super Admin' };
    }

    try {
      const adminRef = doc(db, 'admins', uid);
      const snap = await getDoc(adminRef);
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        if (data.active === true && data.role) {
          return { isAdmin: true, role: data.role as AdminRoleType };
        }
        return { isAdmin: false };
      }

      // Check staff invite by lowercase email and self-claim once verified
      const inviteSnap = await getDoc(doc(db, 'staffInvites', normalizedEmail));
      if (inviteSnap.exists()) {
        const invite = inviteSnap.data() as Record<string, unknown>;
        if (invite.active === true && invite.role) {
          const claimedRole = invite.role as AdminRoleType;
          await setDoc(adminRef, {
            email: normalizedEmail,
            name: String(invite.name || displayName || 'Atelier Staff').slice(0, 100),
            role: claimedRole,
            active: true,
            grantedAt: serverTimestamp(),
          });
          return { isAdmin: true, role: claimedRole };
        }
      }
    } catch {
      return { isAdmin: false };
    }

    return { isAdmin: false };
  },

  // --- Immutable Admin Activity Logs ---
  async logAdminAction(params: {
    adminUid: string;
    adminEmail: string;
    adminRole: string;
    action: string;
    module: string;
    relatedId?: string;
    relatedLabel?: string;
    previousValue?: string;
    updatedValue?: string;
  }): Promise<void> {
    if (!params.adminUid || !params.adminEmail) return;
    const id = `alog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      const payload: Record<string, unknown> = {
        adminUid: params.adminUid,
        adminEmail: params.adminEmail.slice(0, 160),
        adminRole: params.adminRole.slice(0, 48),
        action: params.action.slice(0, 80),
        module: params.module.slice(0, 48),
        createdAt: serverTimestamp(),
      };
      if (params.relatedId) payload.relatedId = params.relatedId.slice(0, 128);
      if (params.relatedLabel) payload.relatedLabel = params.relatedLabel.slice(0, 160);
      if (params.previousValue !== undefined) payload.previousValue = params.previousValue.slice(0, 500);
      if (params.updatedValue !== undefined) payload.updatedValue = params.updatedValue.slice(0, 500);
      await setDoc(doc(db, 'adminLogs', id), payload);
    } catch (err) {
      console.warn('Admin activity audit write skipped:', err);
    }
  },

  subscribeAdminLogs(onData: (logs: AdminActivityLog[]) => void) {
    const path = 'adminLogs';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: AdminActivityLog[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            adminUid: String(data.adminUid ?? ''),
            adminEmail: String(data.adminEmail ?? ''),
            adminRole: String(data.adminRole ?? ''),
            action: String(data.action ?? ''),
            module: String(data.module ?? ''),
            relatedId: data.relatedId ? String(data.relatedId) : undefined,
            relatedLabel: data.relatedLabel ? String(data.relatedLabel) : undefined,
            previousValue: data.previousValue ? String(data.previousValue) : undefined,
            updatedValue: data.updatedValue ? String(data.updatedValue) : undefined,
            createdAtMs: toMs(data.createdAt),
          };
        });
        onData(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  // --- Inventory Ledger & Atomic Adjustments ---
  subscribeStockHistory(onData: (entries: StockHistoryEntry[]) => void) {
    const path = 'stockHistory';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: StockHistoryEntry[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            variantId: data.variantId ? String(data.variantId) : undefined,
            productId: String(data.productId ?? ''),
            sku: String(data.sku ?? ''),
            productName: String(data.productName ?? ''),
            size: String(data.size ?? ''),
            colorName: String(data.colorName ?? ''),
            previousQty: Number(data.previousQty ?? 0),
            newQty: Number(data.newQty ?? 0),
            delta: Number(data.delta ?? 0),
            changeType: (data.changeType as StockHistoryEntry['changeType']) ?? 'Manual Adjustment',
            reason: String(data.reason ?? ''),
            orderNumber: data.orderNumber ? String(data.orderNumber) : undefined,
            actorEmail: String(data.actorEmail ?? ''),
            createdAtMs: toMs(data.createdAt),
          };
        });
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async adjustVariantStockAtomic(params: {
    variant: InventoryVariant;
    product: Product | undefined;
    nextQty: number;
    lowStockThreshold?: number;
    reason: string;
    actorEmail: string;
    allVariantsForProduct: InventoryVariant[];
  }): Promise<void> {
    const { variant, product, nextQty, lowStockThreshold, reason, actorEmail, allVariantsForProduct } = params;
    const cleanQty = Math.max(0, Math.round(nextQty));
    const path = `inventory/${variant.id}`;

    try {
      const otherVariantsSum = allVariantsForProduct
        .filter((v) => v.id !== variant.id)
        .reduce((sum, v) => sum + v.stockQuantity, 0);
      const nextProductStock = otherVariantsSum + cleanQty;

      await runTransaction(db, async (tx) => {
        const varRef = doc(db, 'inventory', variant.id);
        const varSnap = await tx.get(varRef);
        const prevQty = varSnap.exists()
          ? Number((varSnap.data() as Record<string, unknown>).stockQuantity ?? variant.stockQuantity)
          : variant.stockQuantity;

        const varPatch: Record<string, unknown> = {
          stockQuantity: cleanQty,
          updatedAt: serverTimestamp(),
        };
        if (typeof lowStockThreshold === 'number' && lowStockThreshold >= 0) {
          varPatch.lowStockThreshold = Math.round(lowStockThreshold);
        }
        tx.update(varRef, varPatch);

        if (product) {
          const prodRef = doc(db, 'products', product.id);
          const prodSnap = await tx.get(prodRef);
          if (prodSnap.exists()) {
            tx.update(prodRef, {
              stockQuantity: nextProductStock,
              updatedAt: serverTimestamp(),
            });
          }
        }

        const histId = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        tx.set(doc(db, 'stockHistory', histId), {
          variantId: variant.id,
          productId: variant.productId,
          sku: variant.sku,
          productName: (product?.name || variant.sku).slice(0, 140),
          size: variant.size,
          colorName: variant.colorName,
          previousQty: prevQty,
          newQty: cleanQty,
          delta: cleanQty - prevQty,
          changeType: 'Manual Adjustment',
          reason: (reason.trim() || 'Manual inventory reconciliation').slice(0, 240),
          actorEmail: actorEmail.slice(0, 160),
          createdAt: serverTimestamp(),
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- Customer Management ---
  subscribeCustomersDirectory(
    orders: Order[],
    onData: (customers: CustomerDirectoryRecord[]) => void
  ) {
    const path = 'users';
    return onSnapshot(
      collection(db, path),
      async (snapshot) => {
        const orderStats = new Map<string, { count: number; spent: number; lastAt: number; name?: string; email?: string; phone?: string; city?: string; pincode?: string }>();
        for (const o of orders) {
          if (!o.customerId) continue;
          const prev = orderStats.get(o.customerId) ?? {
            count: 0,
            spent: 0,
            lastAt: 0,
          };
          const validSpend = o.orderStatus !== 'Cancelled' ? o.totalInr : 0;
          orderStats.set(o.customerId, {
            count: prev.count + 1,
            spent: prev.spent + validSpend,
            lastAt: Math.max(prev.lastAt, o.createdAtMs),
            name: prev.name || o.customerName,
            email: prev.email || o.customerEmail,
            phone: prev.phone || o.customerPhone,
            city: prev.city || o.deliveryAddress?.city,
            pincode: prev.pincode || o.deliveryAddress?.pincode,
          });
        }

        const records: CustomerDirectoryRecord[] = await Promise.all(
          snapshot.docs.map(async (d) => {
            const data = d.data() as Record<string, unknown>;
            const uid = d.id;
            let privateData: Record<string, unknown> = {};
            try {
              const pSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
              if (pSnap.exists()) privateData = pSnap.data() as Record<string, unknown>;
            } catch {
              // skip if role has no PII read
            }
            const stats = orderStats.get(uid);
            return {
              uid,
              displayName: String(data.displayName || stats?.name || 'Patron'),
              email: String(privateData.email || stats?.email || ''),
              phone: String(privateData.phone || stats?.phone || ''),
              city: String(privateData.city || stats?.city || ''),
              pincode: String(privateData.pincode || stats?.pincode || ''),
              accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
              suspensionReason: data.suspensionReason ? String(data.suspensionReason) : undefined,
              registeredAtMs: Number(data.registeredAtMs || toMs(data.updatedAt)),
              totalOrders: stats?.count ?? 0,
              totalSpendingInr: stats?.spent ?? 0,
              lastOrderAtMs: stats?.lastAt || undefined,
            };
          })
        );

        records.sort((a, b) => b.totalSpendingInr - a.totalSpendingInr || b.registeredAtMs - a.registeredAtMs);
        onData(records);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async setCustomerAccountStatus(
    uid: string,
    accountStatus: 'active' | 'suspended',
    suspensionReason?: string
  ): Promise<void> {
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        accountStatus,
        suspensionReason: accountStatus === 'suspended' ? (suspensionReason || 'Suspended by administrator').slice(0, 300) : '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async fetchCustomerAddressesAdmin(uid: string) {
    try {
      const snap = await getDocs(collection(db, 'users', uid, 'addresses'));
      return snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          uid,
          fullName: String(data.fullName ?? ''),
          mobile: String(data.mobile ?? ''),
          pincode: String(data.pincode ?? ''),
          houseNo: String(data.houseNo ?? ''),
          street: String(data.street ?? ''),
          landmark: data.landmark ? String(data.landmark) : '',
          city: String(data.city ?? ''),
          state: String(data.state ?? ''),
          addressType: (data.addressType as 'Home' | 'Office' | 'Other') ?? 'Home',
          isDefault: Boolean(data.isDefault),
        };
      });
    } catch {
      return [];
    }
  },

  // --- Coupons & Promotional Campaigns ---
  subscribeAllCouponsAdmin(onData: (coupons: Coupon[]) => void) {
    const path = 'coupons';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list: Coupon[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            code: String(data.code ?? d.id),
            discountType: data.discountType === 'flat' ? 'flat' : 'percent',
            value: Number(data.value ?? 0),
            minOrderInr: Number(data.minOrderInr ?? 0),
            maxDiscountInr: typeof data.maxDiscountInr === 'number' ? data.maxDiscountInr : undefined,
            startAtMs: typeof data.startAtMs === 'number' ? data.startAtMs : undefined,
            expiresAtMs: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : undefined,
            usageLimit: typeof data.usageLimit === 'number' ? data.usageLimit : undefined,
            perCustomerLimit: typeof data.perCustomerLimit === 'number' ? data.perCustomerLimit : undefined,
            usedCount: typeof data.usedCount === 'number' ? data.usedCount : 0,
            eligibleCategories: Array.isArray(data.eligibleCategories)
              ? (data.eligibleCategories as string[])
              : undefined,
            eligibleCustomerGroup: (data.eligibleCustomerGroup as Coupon['eligibleCustomerGroup']) ?? 'all',
            campaignTag: data.campaignTag ? String(data.campaignTag) : undefined,
            description: String(data.description ?? ''),
            active: data.active !== false,
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        list.sort((a, b) => Number(b.active) - Number(a.active) || a.code.localeCompare(b.code));
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async upsertCouponAdmin(coupon: Coupon): Promise<void> {
    const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const path = `coupons/${code}`;
    try {
      const payload: Record<string, unknown> = {
        code,
        discountType: coupon.discountType,
        value: Number(coupon.value),
        minOrderInr: Number(coupon.minOrderInr || 0),
        usedCount: Number(coupon.usedCount || 0),
        description: coupon.description.trim().slice(0, 180),
        active: Boolean(coupon.active),
        updatedAt: serverTimestamp(),
      };
      if (typeof coupon.maxDiscountInr === 'number' && coupon.maxDiscountInr > 0) {
        payload.maxDiscountInr = coupon.maxDiscountInr;
      }
      if (typeof coupon.startAtMs === 'number' && coupon.startAtMs > 0) {
        payload.startAtMs = coupon.startAtMs;
      }
      if (typeof coupon.expiresAtMs === 'number' && coupon.expiresAtMs > 0) {
        payload.expiresAtMs = coupon.expiresAtMs;
      }
      if (typeof coupon.usageLimit === 'number' && coupon.usageLimit > 0) {
        payload.usageLimit = coupon.usageLimit;
      }
      if (typeof coupon.perCustomerLimit === 'number' && coupon.perCustomerLimit > 0) {
        payload.perCustomerLimit = coupon.perCustomerLimit;
      }
      if (coupon.eligibleCategories && coupon.eligibleCategories.length > 0) {
        payload.eligibleCategories = coupon.eligibleCategories.slice(0, 10);
      }
      if (coupon.eligibleCustomerGroup) {
        payload.eligibleCustomerGroup = coupon.eligibleCustomerGroup;
      }
      if (coupon.campaignTag && coupon.campaignTag.trim()) {
        payload.campaignTag = coupon.campaignTag.trim().slice(0, 64);
      }
      await setDoc(doc(db, 'coupons', code), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteCouponAdmin(code: string): Promise<void> {
    const path = `coupons/${code}`;
    try {
      await deleteDoc(doc(db, 'coupons', code));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- Homepage & Banners CMS ---
  subscribePublishedBanners(onData: (banners: BannerItem[]) => void) {
    const path = 'banners';
    const q = query(collection(db, path), where('active', '==', true));
    return onSnapshot(
      q,
      (snapshot) => {
        const now = Date.now();
        const items: BannerItem[] = snapshot.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              title: String(data.title ?? ''),
              subtitle: String(data.subtitle ?? ''),
              ctaText: String(data.ctaText ?? 'Explore'),
              destinationType: (data.destinationType as BannerItem['destinationType']) ?? 'category',
              destinationValue: String(data.destinationValue ?? 'all'),
              imageUrl: String(data.imageUrl ?? ''),
              placement: (data.placement as BannerItem['placement']) ?? 'hero',
              scheduledStartMs: typeof data.scheduledStartMs === 'number' ? data.scheduledStartMs : undefined,
              scheduledEndMs: typeof data.scheduledEndMs === 'number' ? data.scheduledEndMs : undefined,
              sortOrder: Number(data.sortOrder ?? 0),
              active: Boolean(data.active),
              updatedAtMs: toMs(data.updatedAt),
            };
          })
          .filter(
            (b) =>
              (!b.scheduledStartMs || b.scheduledStartMs <= now) &&
              (!b.scheduledEndMs || b.scheduledEndMs >= now)
          )
          .sort((a, b) => a.sortOrder - b.sortOrder);
        onData(items);
      },
      () => onData([])
    );
  },

  subscribeAllBannersAdmin(onData: (banners: BannerItem[]) => void) {
    const path = 'banners';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const items: BannerItem[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            title: String(data.title ?? ''),
            subtitle: String(data.subtitle ?? ''),
            ctaText: String(data.ctaText ?? 'Explore'),
            destinationType: (data.destinationType as BannerItem['destinationType']) ?? 'category',
            destinationValue: String(data.destinationValue ?? 'all'),
            imageUrl: String(data.imageUrl ?? ''),
            placement: (data.placement as BannerItem['placement']) ?? 'hero',
            scheduledStartMs: typeof data.scheduledStartMs === 'number' ? data.scheduledStartMs : undefined,
            scheduledEndMs: typeof data.scheduledEndMs === 'number' ? data.scheduledEndMs : undefined,
            sortOrder: Number(data.sortOrder ?? 0),
            active: data.active !== false,
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        items.sort((a, b) => a.sortOrder - b.sortOrder);
        onData(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async upsertBanner(banner: BannerItem): Promise<void> {
    const rawId = (banner.id || `bnr_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const id = rawId.length >= 2 ? rawId : `bnr_${Date.now()}`;
    const path = `banners/${id}`;
    try {
      const rawTitle = String(banner.title ?? '').trim();
      const safeTitle = (rawTitle.length >= 2 ? rawTitle : 'Marketing Slide').slice(0, 140);
      const safeSubtitle = String(banner.subtitle ?? '').trim().slice(0, 260);
      const safeCta = String(banner.ctaText ?? '').trim().slice(0, 60) || 'View';
      const safeDestType: BannerItem['destinationType'] =
        banner.destinationType === 'product' || banner.destinationType === 'contact'
          ? banner.destinationType
          : 'category';
      const safeDestVal = String(banner.destinationValue ?? '').trim().slice(0, 140);
      const safePlacement: BannerItem['placement'] =
        banner.placement === 'promo_strip' ? 'promo_strip' : 'hero';
      const safeSortOrder = Math.max(
        0,
        Math.min(999, Math.round(Number.isFinite(Number(banner.sortOrder)) ? Number(banner.sortOrder) : 0))
      );
      const safeImageUrl = String(banner.imageUrl ?? '').trim();
      if (!safeImageUrl) {
        throw new Error('Banner image is missing.');
      }
      if (safeImageUrl.length > 300000) {
        throw new Error('Banner image is too large for storage. Please re-upload via Choose Image File.');
      }

      const payload: Record<string, unknown> = {
        title: safeTitle,
        subtitle: safeSubtitle,
        ctaText: safeCta,
        destinationType: safeDestType,
        destinationValue: safeDestVal,
        imageUrl: safeImageUrl,
        placement: safePlacement,
        sortOrder: safeSortOrder,
        active: Boolean(banner.active),
        updatedAt: serverTimestamp(),
      };
      if (typeof banner.scheduledStartMs === 'number' && banner.scheduledStartMs > 0) {
        payload.scheduledStartMs = banner.scheduledStartMs;
      }
      if (typeof banner.scheduledEndMs === 'number' && banner.scheduledEndMs > 0) {
        payload.scheduledEndMs = banner.scheduledEndMs;
      }
      await setDoc(doc(db, 'banners', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteBanner(id: string): Promise<void> {
    const path = `banners/${id}`;
    try {
      await deleteDoc(doc(db, 'banners', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- Website & Business Settings ---
  subscribeStoreSettings(onData: (settings: StoreSettings) => void) {
    const ref = doc(db, 'storeSettings', 'main');
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          onData(DEFAULT_STORE_SETTINGS);
          return;
        }
        const data = snap.data() as Partial<StoreSettings> & { updatedAt?: unknown };
        const rawAddr = typeof data.businessAddress === 'string' ? data.businessAddress.trim() : '';
        const lowerAddr = rawAddr.toLowerCase();
        const normalizedBusinessAddress =
          !rawAddr ||
          lowerAddr === 'new market, kolkata - 700087' ||
          lowerAddr === '2nd floor, globe shopping mall, near khadya bhawan, kolkata - 700087'
            ? DEFAULT_STORE_SETTINGS.businessAddress
            : rawAddr;
        onData({
          ...DEFAULT_STORE_SETTINGS,
          ...data,
          businessAddress: normalizedBusinessAddress,
          courierPartners: Array.isArray(data.courierPartners)
            ? data.courierPartners
            : DEFAULT_STORE_SETTINGS.courierPartners,
          blockedPincodes: Array.isArray(data.blockedPincodes) ? data.blockedPincodes : [],
          notificationTemplates: {
            ...DEFAULT_STORE_SETTINGS.notificationTemplates,
            ...(data.notificationTemplates || {}),
          },
          updatedAtMs: toMs(data.updatedAt),
        });
      },
      () => onData(DEFAULT_STORE_SETTINGS)
    );
  },

  async saveStoreSettings(settings: StoreSettings, actorEmail: string): Promise<void> {
    const path = 'storeSettings/main';
    try {
      const { updatedAtMs: _ignore, ...clean } = settings;
      const payload: Record<string, unknown> = {
        ...clean,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        courierPartners: settings.courierPartners.slice(0, 20),
        blockedPincodes: settings.blockedPincodes.slice(0, 100),
        updatedBy: actorEmail.slice(0, 160),
        updatedAt: serverTimestamp(),
      };
      if (!payload.logoUrl) delete payload.logoUrl;
      if (!payload.faviconUrl) delete payload.faviconUrl;
      if (!payload.instagramUrl) delete payload.instagramUrl;
      if (!payload.facebookUrl) delete payload.facebookUrl;
      if (!payload.whatsappNumber) delete payload.whatsappNumber;
      if (!payload.gstin) delete payload.gstin;
      if (typeof payload.stockUpdateMode !== 'boolean') payload.stockUpdateMode = false;
      if (!payload.stockUpdateTitle) delete payload.stockUpdateTitle;
      if (!payload.stockUpdateMessage) delete payload.stockUpdateMessage;
      if (!payload.stockUpdateResumeAt) delete payload.stockUpdateResumeAt;
      if (!payload.stockUpdateUpdatedBy) delete payload.stockUpdateUpdatedBy;
      if (typeof payload.stockUpdateUpdatedAtMs !== 'number') delete payload.stockUpdateUpdatedAtMs;
      if (typeof payload.zohoBillingEnabled !== 'boolean') payload.zohoBillingEnabled = false;
      if (!payload.zohoBillingRegion) payload.zohoBillingRegion = 'in';
      if (!payload.zohoOrganizationId) delete payload.zohoOrganizationId;
      if (typeof payload.zohoAutoSyncOrders !== 'boolean') payload.zohoAutoSyncOrders = false;
      if (!payload.zohoDefaultGstTreatment) payload.zohoDefaultGstTreatment = 'business_gst';
      await setDoc(doc(db, 'storeSettings', 'main'), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveZohoBillingConfig(
    currentSettings: StoreSettings,
    patch: {
      zohoBillingEnabled: boolean;
      zohoBillingRegion: StoreSettings['zohoBillingRegion'];
      zohoOrganizationId: string;
      zohoAutoSyncOrders: boolean;
      zohoDefaultGstTreatment: StoreSettings['zohoDefaultGstTreatment'];
    },
    actorEmail: string
  ): Promise<void> {
    const path = 'storeSettings/main';
    try {
      const ref = doc(db, 'storeSettings', 'main');
      const snap = await getDoc(ref);
      const cleanOrgId = patch.zohoOrganizationId.trim().slice(0, 64);
      const cleanRegion = patch.zohoBillingRegion || 'in';
      const cleanGstTreatment = patch.zohoDefaultGstTreatment || 'business_gst';
      const cleanActor = actorEmail.trim().slice(0, 160);

      if (snap.exists()) {
        await updateDoc(ref, {
          zohoBillingEnabled: Boolean(patch.zohoBillingEnabled),
          zohoBillingRegion: cleanRegion,
          zohoOrganizationId: cleanOrgId,
          zohoAutoSyncOrders: Boolean(patch.zohoAutoSyncOrders),
          zohoDefaultGstTreatment: cleanGstTreatment,
          updatedBy: cleanActor,
          updatedAt: serverTimestamp(),
        });
      } else {
        const merged: StoreSettings = {
          ...DEFAULT_STORE_SETTINGS,
          ...currentSettings,
          zohoBillingEnabled: Boolean(patch.zohoBillingEnabled),
          zohoBillingRegion: cleanRegion,
          zohoOrganizationId: cleanOrgId,
          zohoAutoSyncOrders: Boolean(patch.zohoAutoSyncOrders),
          zohoDefaultGstTreatment: cleanGstTreatment,
        };
        await this.saveStoreSettings(merged, cleanActor);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveStockUpdateConfig(
    currentSettings: StoreSettings,
    patch: {
      stockUpdateMode: boolean;
      stockUpdateTitle: string;
      stockUpdateMessage: string;
      stockUpdateResumeAt: string;
    },
    actorEmail: string
  ): Promise<void> {
    const path = 'storeSettings/main';
    try {
      const ref = doc(db, 'storeSettings', 'main');
      const snap = await getDoc(ref);
      const cleanTitle = patch.stockUpdateTitle.trim().slice(0, 140);
      const cleanMessage = patch.stockUpdateMessage.trim().slice(0, 600);
      const cleanResume = patch.stockUpdateResumeAt.trim().slice(0, 80);
      const cleanActor = actorEmail.trim().slice(0, 160);
      const nowMs = Date.now();

      if (snap.exists()) {
        await updateDoc(ref, {
          stockUpdateMode: Boolean(patch.stockUpdateMode),
          stockUpdateTitle: cleanTitle,
          stockUpdateMessage: cleanMessage,
          stockUpdateResumeAt: cleanResume,
          stockUpdateUpdatedBy: cleanActor,
          stockUpdateUpdatedAtMs: nowMs,
          updatedBy: cleanActor,
          updatedAt: serverTimestamp(),
        });
      } else {
        const merged: StoreSettings = {
          ...DEFAULT_STORE_SETTINGS,
          ...currentSettings,
          stockUpdateMode: Boolean(patch.stockUpdateMode),
          stockUpdateTitle: cleanTitle,
          stockUpdateMessage: cleanMessage,
          stockUpdateResumeAt: cleanResume,
          stockUpdateUpdatedBy: cleanActor,
          stockUpdateUpdatedAtMs: nowMs,
        };
        const { updatedAtMs: _ignore, ...clean } = merged;
        const payload: Record<string, unknown> = {
          ...clean,
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          courierPartners: merged.courierPartners.slice(0, 20),
          blockedPincodes: merged.blockedPincodes.slice(0, 100),
          updatedBy: cleanActor,
          updatedAt: serverTimestamp(),
        };
        if (!payload.logoUrl) delete payload.logoUrl;
        if (!payload.faviconUrl) delete payload.faviconUrl;
        if (!payload.instagramUrl) delete payload.instagramUrl;
        if (!payload.facebookUrl) delete payload.facebookUrl;
        if (!payload.whatsappNumber) delete payload.whatsappNumber;
        if (!payload.gstin) delete payload.gstin;
        await setDoc(ref, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async quickUpdateProductsStock(
    updates: Array<{
      product: Product;
      stockQuantity: number;
      launchDate: string;
      stockEndDate: string;
      allowPreOrder: boolean;
      activeStatus: boolean;
    }>,
    actorEmail: string,
    canEditLaunchAndActive: boolean,
    existingVariants: InventoryVariant[] = []
  ): Promise<number> {
    if (!updates.length) return 0;
    const path = 'products';
    try {
      const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
      let count = 0;
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

      for (const item of updates) {
        const cleanQty = Math.max(0, Math.min(100000, Math.round(Number(item.stockQuantity) || 0)));
        const prodPatch: Record<string, unknown> = {
          stockQuantity: cleanQty,
          allowPreOrder: Boolean(item.allowPreOrder),
          updatedAt: serverTimestamp(),
        };
        if (item.stockEndDate && dateRegex.test(item.stockEndDate)) {
          prodPatch.stockEndDate = item.stockEndDate;
        } else if (!item.stockEndDate && item.product.stockEndDate) {
          prodPatch.stockEndDate = deleteField();
        }
        if (canEditLaunchAndActive) {
          prodPatch.activeStatus = Boolean(item.activeStatus);
          if (item.launchDate && dateRegex.test(item.launchDate)) {
            prodPatch.launchDate = item.launchDate;
          } else if (!item.launchDate && item.product.launchDate) {
            prodPatch.launchDate = deleteField();
          }
        }
        ops.push((batch) => batch.update(doc(db, 'products', item.product.id), prodPatch));

        if (cleanQty !== item.product.stockQuantity) {
          // Keep variant inventory docs in sync so Product Detail Page never shows stale 0 stock
          const prodVariants = existingVariants.filter((v) => v.productId === item.product.id);
          if (prodVariants.length > 0) {
            const baseQty = Math.floor(cleanQty / prodVariants.length);
            const remainder = cleanQty % prodVariants.length;
            prodVariants.forEach((v, idx) => {
              const allocated = cleanQty === 0 ? 0 : baseQty + (idx < remainder ? 1 : 0);
              ops.push((batch) =>
                batch.update(doc(db, 'inventory', v.id), {
                  stockQuantity: allocated,
                  updatedAt: serverTimestamp(),
                })
              );
            });
          }

          const histId = `stk_${Date.now()}_${count}_${Math.random().toString(36).slice(2, 6)}`;
          ops.push((batch) =>
            batch.set(doc(db, 'stockHistory', histId), {
              productId: item.product.id,
              sku: item.product.sku,
              productName: item.product.name.slice(0, 140),
              size: item.product.sizes[0] || 'Standard',
              colorName: item.product.colors[0]?.name || 'Default',
              previousQty: Math.max(0, Number(item.product.stockQuantity) || 0),
              newQty: cleanQty,
              delta: cleanQty - (Number(item.product.stockQuantity) || 0),
              changeType: 'Manual Adjustment',
              reason: 'Admin Stock Update Page quick update',
              actorEmail: (actorEmail || 'admin').slice(0, 160),
              createdAt: serverTimestamp(),
            })
          );
        }
        count += 1;
      }

      const CHUNK_SIZE = 400;
      for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        ops.slice(i, i + CHUNK_SIZE).forEach((apply) => apply(batch));
        await batch.commit();
      }
      return count;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- Customer Support Centre ---
  async submitSupportTicket(input: {
    type: SupportTicketType;
    customerId?: string;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    orderNumber?: string;
    subject: string;
    message: string;
  }): Promise<SupportTicket> {
    const id = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ticketNumber = `TKT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    const path = `supportTickets/${id}`;

    try {
      const payload: Record<string, unknown> = {
        ticketNumber,
        type: input.type,
        customerName: input.customerName.trim().slice(0, 100),
        customerEmail: input.customerEmail.trim().slice(0, 160),
        subject: input.subject.trim().slice(0, 160),
        message: input.message.trim().slice(0, 2000),
        status: 'Open',
        responses: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.customerId) payload.customerId = input.customerId;
      if (input.customerPhone?.trim()) payload.customerPhone = input.customerPhone.trim().slice(0, 32);
      if (input.orderNumber?.trim()) payload.orderNumber = input.orderNumber.trim().slice(0, 32);

      await setDoc(doc(db, 'supportTickets', id), payload);
      return {
        id,
        ticketNumber,
        type: input.type,
        customerId: input.customerId,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        orderNumber: input.orderNumber,
        subject: input.subject,
        message: input.message,
        status: 'Open',
        responses: [],
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  subscribeAllSupportTicketsAdmin(onData: (tickets: SupportTicket[]) => void) {
    const path = 'supportTickets';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list: SupportTicket[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            ticketNumber: String(data.ticketNumber ?? ''),
            type: (data.type as SupportTicketType) ?? 'Enquiry',
            customerId: data.customerId ? String(data.customerId) : undefined,
            customerName: String(data.customerName ?? ''),
            customerEmail: String(data.customerEmail ?? ''),
            customerPhone: data.customerPhone ? String(data.customerPhone) : undefined,
            orderNumber: data.orderNumber ? String(data.orderNumber) : undefined,
            subject: String(data.subject ?? ''),
            message: String(data.message ?? ''),
            status: (data.status as SupportTicketStatus) ?? 'Open',
            adminNotes: data.adminNotes ? String(data.adminNotes) : undefined,
            responses: Array.isArray(data.responses)
              ? (data.responses as SupportTicketResponse[])
              : [],
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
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

  subscribeUserSupportTickets(uid: string, onData: (tickets: SupportTicket[]) => void) {
    const path = 'supportTickets';
    const q = query(collection(db, path), where('customerId', '==', uid));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: SupportTicket[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            ticketNumber: String(data.ticketNumber ?? ''),
            type: (data.type as SupportTicketType) ?? 'Enquiry',
            customerId: String(data.customerId ?? uid),
            customerName: String(data.customerName ?? ''),
            customerEmail: String(data.customerEmail ?? ''),
            customerPhone: data.customerPhone ? String(data.customerPhone) : undefined,
            orderNumber: data.orderNumber ? String(data.orderNumber) : undefined,
            subject: String(data.subject ?? ''),
            message: String(data.message ?? ''),
            status: (data.status as SupportTicketStatus) ?? 'Open',
            responses: Array.isArray(data.responses)
              ? (data.responses as SupportTicketResponse[])
              : [],
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        onData(list);
      },
      () => onData([])
    );
  },

  async updateSupportTicketAdmin(
    ticket: SupportTicket,
    patch: {
      status: SupportTicketStatus;
      adminNotes?: string;
      newReply?: string;
      actorEmail: string;
    }
  ): Promise<void> {
    const path = `supportTickets/${ticket.id}`;
    try {
      const nextResponses = patch.newReply?.trim()
        ? [
            ...ticket.responses,
            {
              sender: patch.actorEmail,
              senderRole: 'Support Admin' as const,
              message: patch.newReply.trim().slice(0, 1000),
              timestampMs: Date.now(),
            },
          ].slice(-30)
        : ticket.responses;

      const updateData: Record<string, unknown> = {
        status: patch.status,
        responses: nextResponses,
        updatedAt: serverTimestamp(),
      };
      if (patch.adminNotes !== undefined) {
        updateData.adminNotes = patch.adminNotes.trim().slice(0, 1000);
      }
      await updateDoc(doc(db, 'supportTickets', ticket.id), updateData);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async addCustomerTicketReply(ticket: SupportTicket, customerName: string, message: string): Promise<void> {
    const path = `supportTickets/${ticket.id}`;
    try {
      const nextResponses = [
        ...ticket.responses,
        {
          sender: customerName.slice(0, 80),
          senderRole: 'Customer' as const,
          message: message.trim().slice(0, 1000),
          timestampMs: Date.now(),
        },
      ].slice(-30);
      await updateDoc(doc(db, 'supportTickets', ticket.id), {
        responses: nextResponses,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // --- Team & Role Management ---
  subscribeAdmins(onData: (admins: AdminUserRecord[]) => void) {
    const path = 'admins';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list: AdminUserRecord[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            uid: d.id,
            email: String(data.email ?? ''),
            name: data.name ? String(data.name) : undefined,
            role: (data.role as AdminRoleType) ?? 'Customer Support',
            active: Boolean(data.active),
            grantedAtMs: toMs(data.grantedAt),
          };
        });
        onData(list);
      },
      () => onData([])
    );
  },

  subscribeStaffInvites(onData: (invites: StaffInviteRecord[]) => void) {
    const path = 'staffInvites';
    return onSnapshot(
      collection(db, path),
      (snapshot) => {
        const list: StaffInviteRecord[] = snapshot.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            email: String(data.email ?? d.id),
            name: String(data.name ?? ''),
            role: (data.role as AdminRoleType) ?? 'Customer Support',
            active: Boolean(data.active),
            invitedBy: String(data.invitedBy ?? ''),
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        onData(list);
      },
      () => onData([])
    );
  },

  async upsertStaffInvite(invite: Omit<StaffInviteRecord, 'updatedAtMs'>): Promise<void> {
    const emailLower = invite.email.trim().toLowerCase();
    const path = `staffInvites/${emailLower}`;
    try {
      await setDoc(doc(db, 'staffInvites', emailLower), {
        email: emailLower,
        name: invite.name.trim().slice(0, 100),
        role: invite.role,
        active: Boolean(invite.active),
        invitedBy: invite.invitedBy.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteStaffInvite(email: string): Promise<void> {
    const emailLower = email.trim().toLowerCase();
    const path = `staffInvites/${emailLower}`;
    try {
      await deleteDoc(doc(db, 'staffInvites', emailLower));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async updateAdminUser(record: AdminUserRecord): Promise<void> {
    const path = `admins/${record.uid}`;
    try {
      await setDoc(doc(db, 'admins', record.uid), {
        email: record.email.trim().toLowerCase(),
        name: (record.name || 'Staff Member').slice(0, 100),
        role: record.role,
        active: Boolean(record.active),
        grantedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async removeAdminUser(uid: string): Promise<void> {
    const path = `admins/${uid}`;
    try {
      await deleteDoc(doc(db, 'admins', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- Bulk Product Import Helper (commits products first so inventory rules' exists() check succeeds) ---
  async bulkImportProducts(productsToImport: Product[], actorEmail: string): Promise<number> {
    if (!productsToImport.length) return 0;
    const productOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const secondaryOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    let count = 0;

    for (const p of productsToImport) {
      const safeId = p.id
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 128);
      if (safeId.length < 2) continue;

      const cleanPayload: Record<string, unknown> = {
        sku: p.sku.trim().toUpperCase().slice(0, 40),
        slug: p.slug.trim().toLowerCase().slice(0, 140),
        name: p.name.trim().slice(0, 140),
        subtitle: p.subtitle.trim().slice(0, 200),
        category: p.category,
        subcategory: p.subcategory.trim().slice(0, 80),
        categoryLabel: p.categoryLabel.trim().slice(0, 80),
        productType: p.productType,
        description: p.description.trim().slice(0, 2500),
        images: p.images.slice(0, 8),
        minOrderQty: Math.max(2, Math.min(1000, Math.round(p.minOrderQty || 4))),
        packSize: Math.max(2, Math.min(200, Math.round(p.packSize || 4))),
        price: p.price,
        discountPrice: p.discountPrice,
        discountPercent: Math.max(0, Math.min(95, p.discountPercent)),
        fabric: p.fabric.trim().slice(0, 140),
        occasion: p.occasion.trim().slice(0, 80),
        workType: p.workType.trim().slice(0, 80),
        colors: p.colors.slice(0, 6),
        sizes: p.sizes.slice(0, 8),
        stockQuantity: Math.max(0, Math.min(100000, Math.round(p.stockQuantity || 0))),
        specifications: p.specifications || {},
        rating: p.rating ?? 4.8,
        reviewCount: p.reviewCount ?? 0,
        salesCount: p.salesCount ?? 0,
        featuredStatus: Boolean(p.featuredStatus),
        bestSeller: Boolean(p.bestSeller),
        isNewArrival: Boolean(p.isNewArrival),
        activeStatus: Boolean(p.activeStatus),
      };
      if (typeof p.costPrice === 'number' && Number.isFinite(p.costPrice) && p.costPrice >= 0) {
        cleanPayload.costPrice = p.costPrice;
      }

      productOps.push((batch) =>
        batch.set(doc(db, 'products', safeId), {
          ...cleanPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      const safeStock = Number(cleanPayload.stockQuantity || 0);
      const totalVariants = p.sizes.length * p.colors.length;
      const baseQty = totalVariants > 0 ? Math.floor(safeStock / totalVariants) : 0;
      const remainder = totalVariants > 0 ? safeStock % totalVariants : 0;
      let vIdx = 0;

      for (const size of p.sizes.slice(0, 8)) {
        for (const color of p.colors.slice(0, 6)) {
          const slugSize = size.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'std';
          const slugColor = color.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'col';
          const variantId = `${safeId}_${slugSize}_${slugColor}`.slice(0, 128);
          const allocated = safeStock === 0 ? 0 : baseQty + (vIdx < remainder ? 1 : 0);
          vIdx += 1;
          secondaryOps.push((batch) =>
            batch.set(doc(db, 'inventory', variantId), {
              productId: safeId,
              sku: `${String(cleanPayload.sku)}-${slugSize.toUpperCase().slice(0, 6)}`.slice(0, 50),
              size,
              colorName: color.name.slice(0, 64),
              stockQuantity: allocated,
              updatedAt: serverTimestamp(),
            })
          );
        }
      }

      const histId = `stk_${Date.now()}_${count}_${Math.random().toString(36).slice(2, 5)}`;
      secondaryOps.push((batch) =>
        batch.set(doc(db, 'stockHistory', histId), {
          productId: safeId,
          sku: String(cleanPayload.sku),
          productName: String(cleanPayload.name).slice(0, 140),
          size: p.sizes[0] || 'Standard',
          colorName: p.colors[0]?.name || 'Default',
          previousQty: 0,
          newQty: safeStock,
          delta: safeStock,
          changeType: 'Bulk Upload',
          reason: 'Bulk spreadsheet import',
          actorEmail: (actorEmail || 'admin').slice(0, 160),
          createdAt: serverTimestamp(),
        })
      );

      count += 1;
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < productOps.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      productOps.slice(i, i + CHUNK_SIZE).forEach((apply) => apply(batch));
      await batch.commit();
    }
    for (let i = 0; i < secondaryOps.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      secondaryOps.slice(i, i + CHUNK_SIZE).forEach((apply) => apply(batch));
      await batch.commit();
    }
    return count;
  },

  // --- Full Store JSON Backup ---
  downloadStoreJsonBackup(payload: {
    products: Product[];
    inventory: InventoryVariant[];
    orders: Order[];
    coupons: Coupon[];
    banners: BannerItem[];
    settings: StoreSettings;
    tickets: SupportTicket[];
  }): void {
    const backup = {
      exportedAt: new Date().toISOString(),
      brand: payload.settings.brandName,
      counts: {
        products: payload.products.length,
        inventoryVariants: payload.inventory.length,
        orders: payload.orders.length,
        coupons: payload.coupons.length,
        banners: payload.banners.length,
        supportTickets: payload.tickets.length,
      },
      data: payload,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SWARGRANI-Full-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  renderNotificationTemplate(
    settings: StoreSettings,
    event: NotificationTemplateEvent,
    vars: Record<string, string>
  ): { enabled: boolean; subject: string; body: string } {
    const tpl = settings.notificationTemplates[event];
    if (!tpl) return { enabled: true, subject: '', body: '' };
    const substitute = (text: string) =>
      text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? '');
    return {
      enabled: tpl.enabled,
      subject: substitute(tpl.subject),
      body: substitute(tpl.body),
    };
  },
};
