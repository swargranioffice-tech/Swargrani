export type CategorySlug =
  | 'all'
  | 'stitched-suits'
  | 'unstitched-suits'
  | 'indo-western'
  | 'new-arrivals'
  | 'best-sellers'
  | 'designer-suits'
  | 'party-wear'
  | 'festive-collection'
  | 'casual-wear';

export type ProductType = 'Stitched' | 'Unstitched' | 'Indo-Western';

export interface ProductColor {
  name: string;
  hex: string;
  image?: string;
}

export interface ProductSpecifications {
  craftsmanship: string;
  care: string;
  deliveryEstimate: string;
  customTailoringSupported?: boolean;
  // Unstitched suit specific fields
  frontImage?: string;
  backImage?: string;
  bottomFabric?: string;
  bottomIncluded?: boolean;
  dupattaImage?: string;
  dupattaIncluded?: boolean;
  embroideryDetails?: string;
  fabricComposition?: string;
  fabricLength?: string;
  piecesCount?: number;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  subtitle: string;
  category: Exclude<CategorySlug, 'all' | 'new-arrivals' | 'best-sellers'>;
  subcategory: string;
  categoryLabel: string;
  productType: ProductType;
  description: string;
  images: string[];
  videoUrl?: string;
  minOrderQty?: number;
  packSize?: number;
  price: number;
  discountPrice: number;
  discountPercent: number;
  costPrice?: number;
  fabric: string;
  occasion: string;
  workType: string;
  colors: ProductColor[];
  sizes: string[];
  stockQuantity: number;
  reservedQuantity?: number;
  soldQuantity?: number;
  specifications: ProductSpecifications;
  rating: number;
  reviewCount: number;
  salesCount: number;
  featuredStatus: boolean;
  bestSeller: boolean;
  isNewArrival: boolean;
  activeStatus: boolean;
  scheduledPublishAtMs?: number;
  launchDate?: string;
  stockEndDate?: string;
  allowPreOrder?: boolean;
  preOrderNote?: string;
  createdAtMs?: number;
}

export interface InventoryVariant {
  id: string;
  productId: string;
  sku: string;
  size: string;
  colorName: string;
  stockQuantity: number;
  reservedQuantity?: number;
  soldQuantity?: number;
  lowStockThreshold?: number;
  updatedAtMs?: number;
}

export type StockChangeType =
  | 'Order Reserved'
  | 'Order Confirmed'
  | 'Order Cancelled Restock'
  | 'Return Restock'
  | 'Manual Adjustment'
  | 'Bulk Upload';

export interface StockHistoryEntry {
  id: string;
  variantId?: string;
  productId: string;
  sku: string;
  productName: string;
  size: string;
  colorName: string;
  previousQty: number;
  newQty: number;
  delta: number;
  changeType: StockChangeType;
  reason: string;
  orderNumber?: string;
  actorEmail: string;
  createdAtMs: number;
}

export interface CategoryCardItem {
  id: string;
  slug: CategorySlug;
  title: string;
  subtitle: string;
  itemCountLabel: string;
  image: string;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  sku: string;
  productName: string;
  productSlug: string;
  productImage: string;
  productType: ProductType;
  selectedSize: string;
  selectedColorName: string;
  selectedColorHex: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  minOrderQty?: number;
  packSize?: number;
  isPreOrder?: boolean;
  availableSizes: string[];
  availableColors: ProductColor[];
}

export type CouponCustomerGroup = 'all' | 'new_customer' | 'first_order' | 'vip';

export interface Coupon {
  code: string;
  discountType: 'percent' | 'flat';
  value: number;
  minOrderInr: number;
  maxDiscountInr?: number;
  startAtMs?: number;
  expiresAtMs?: number;
  usageLimit?: number;
  perCustomerLimit?: number;
  usedCount?: number;
  eligibleCategories?: string[];
  eligibleCustomerGroup?: CouponCustomerGroup;
  campaignTag?: string;
  description: string;
  active: boolean;
  updatedAtMs?: number;
}

export interface Testimonial {
  id: string;
  name: string;
  city: string;
  purchasedItem: string;
  rating: number;
  quote: string;
}

export type AdminRoleType =
  | 'Super Admin'
  | 'Product Manager'
  | 'Order Manager'
  | 'Inventory Manager'
  | 'Customer Support';

export interface AdminUserRecord {
  uid: string;
  email: string;
  name?: string;
  role: AdminRoleType;
  active: boolean;
  grantedAtMs?: number;
}

export interface StaffInviteRecord {
  email: string;
  name: string;
  role: AdminRoleType;
  active: boolean;
  invitedBy: string;
  updatedAtMs?: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  emailVerified: boolean;
  photoURL?: string;
  phone: string;
  city: string;
  address: string;
  pincode: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  adminRole?: AdminRoleType;
  accountStatus?: 'active' | 'suspended';
  suspensionReason?: string;
  providerIds?: string[];
}

export interface CustomerDirectoryRecord {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
  pincode: string;
  accountStatus: 'active' | 'suspended';
  suspensionReason?: string;
  registeredAtMs: number;
  totalOrders: number;
  totalSpendingInr: number;
  lastOrderAtMs?: number;
}

export interface CustomerAddress {
  id: string;
  uid: string;
  fullName: string;
  mobile: string;
  pincode: string;
  houseNo: string;
  street: string;
  landmark?: string;
  city: string;
  state: string;
  addressType: 'Home' | 'Office' | 'Other';
  isDefault: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface OrderLineItem {
  productId: string;
  sku: string;
  productName: string;
  productSlug: string;
  productImage: string;
  productType: ProductType;
  hsnCode: string;
  selectedSize: string;
  selectedColorName: string;
  quantity: number;
  unitPriceInr: number;
  originalPriceInr: number;
  lineTotalInr: number;
  isPreOrder?: boolean;
}

export interface OrderTaxBreakup {
  taxableValueInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalTaxInr: number;
  taxRateLabel: string;
  isIntraState: boolean;
}

export type OrderStage =
  | 'Order Placed'
  | 'Payment Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'RAZORPAY' | 'COD';

export type PaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Failed'
  | 'Cancelled'
  | 'Refunded'
  | 'Partially Refunded';

export interface OrderTrackingEvent {
  stage: OrderStage;
  note: string;
  timestampMs: number;
  location?: string;
}

export interface OrderActivityEntry {
  action: string;
  actor: string;
  timestampMs: number;
  detail?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  businessName?: string;
  gstin?: string;
  gstState?: string;
  gstBillingAddress?: string;
  deliveryAddress: {
    fullName: string;
    mobile: string;
    pincode: string;
    houseNo: string;
    street: string;
    landmark?: string;
    city: string;
    state: string;
    addressType: 'Home' | 'Office' | 'Other';
  };
  items: OrderLineItem[];
  subtotalInr: number;
  discountInr: number;
  couponCode?: string;
  shippingFeeInr: number;
  codFeeInr: number;
  taxBreakup: OrderTaxBreakup;
  totalInr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentGateway: {
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    gatewayMethod?: string;
    verifiedOnServer: boolean;
    failureReason?: string;
  };
  orderStatus: OrderStage;
  courierName?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  trackingEvents: OrderTrackingEvent[];
  activityLog: OrderActivityEntry[];
  deliveredAtMs?: number;
  zohoBilling?: OrderZohoBillingSync;
  createdAtMs: number;
  updatedAtMs: number;
}

export type ZohoBillingRegion = 'in' | 'com' | 'eu' | 'com.au' | 'jp';

export type ZohoGstTreatment = 'business_gst' | 'business_none' | 'consumer';

export interface OrderZohoBillingSync {
  status: 'synced' | 'failed' | 'pending';
  invoiceId?: string;
  invoiceNumber?: string;
  customerId?: string;
  invoiceUrl?: string;
  syncedAtMs?: number;
  lastError?: string;
}

export type ReturnStatus =
  | 'Requested'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'Pickup Scheduled'
  | 'Received'
  | 'Refund Processing'
  | 'Completed';

export interface ReturnRequest {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: Array<{
    productId: string;
    sku: string;
    productName: string;
    selectedSize: string;
    selectedColorName: string;
    quantity: number;
    refundValueInr: number;
  }>;
  requestType: 'Return' | 'Exchange';
  reason: string;
  comments?: string;
  photos: string[];
  status: ReturnStatus;
  refundAmountInr: number;
  refundStatus: 'None' | 'Pending' | 'Processed';
  refundReference?: string;
  adminNotes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface NotificationLog {
  id: string;
  uid: string;
  orderNumber?: string;
  event: string;
  subject: string;
  message: string;
  emailStatus: 'sent' | 'not_configured' | 'failed';
  smsStatus: 'sent' | 'not_configured' | 'failed';
  createdAtMs: number;
}

export interface NotificationTemplateConfig {
  enabled: boolean;
  subject: string;
  body: string;
}

export type NotificationTemplateEvent =
  | 'order_confirmation'
  | 'order_shipped'
  | 'order_delivered'
  | 'payment_alert'
  | 'low_stock_alert'
  | 'new_customer_alert'
  | 'return_refund_alert';

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  destinationType: 'category' | 'product' | 'contact';
  destinationValue: string;
  imageUrl: string;
  placement: 'hero' | 'promo_strip';
  scheduledStartMs?: number;
  scheduledEndMs?: number;
  sortOrder: number;
  active: boolean;
  updatedAtMs?: number;
}

export interface StoreSettings {
  brandName: string;
  tagline: string;
  logoUrl?: string;
  faviconUrl?: string;
  supportEmail: string;
  supportPhone: string;
  businessAddress: string;
  instagramUrl?: string;
  facebookUrl?: string;
  whatsappNumber?: string;
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  gstin?: string;
  originState: string;
  gstRateBelow1000: number;
  gstRateAbove1000: number;
  flatShippingFeeInr: number;
  freeShippingThresholdInr: number;
  codEnabled: boolean;
  codFeeInr: number;
  codMaxOrderInr: number;
  courierPartners: string[];
  blockedPincodes: string[];
  announcementEnabled: boolean;
  announcementText: string;
  featuredSectionTitle: string;
  featuredLimit: number;
  showStitchedSection: boolean;
  showUnstitchedSection: boolean;
  returnPolicyText: string;
  privacyPolicyText: string;
  termsText: string;
  notificationTemplates: Record<NotificationTemplateEvent, NotificationTemplateConfig>;
  stockUpdateMode?: boolean;
  stockUpdateTitle?: string;
  stockUpdateMessage?: string;
  stockUpdateResumeAt?: string;
  stockUpdateUpdatedBy?: string;
  stockUpdateUpdatedAtMs?: number;
  zohoBillingEnabled?: boolean;
  zohoBillingRegion?: ZohoBillingRegion;
  zohoOrganizationId?: string;
  zohoAutoSyncOrders?: boolean;
  zohoDefaultGstTreatment?: ZohoGstTreatment;
  updatedBy?: string;
  updatedAtMs?: number;
}

export type SupportTicketType =
  | 'Enquiry'
  | 'Contact Form'
  | 'Order Complaint'
  | 'Return Query'
  | 'Exchange Query'
  | 'Refund Enquiry';

export type SupportTicketStatus =
  | 'Open'
  | 'In Progress'
  | 'Waiting for Customer'
  | 'Resolved'
  | 'Closed';

export interface SupportTicketResponse {
  sender: string;
  senderRole: 'Customer' | 'Support Admin';
  message: string;
  timestampMs: number;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  type: SupportTicketType;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderNumber?: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminNotes?: string;
  responses: SupportTicketResponse[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AdminActivityLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  adminRole: string;
  action: string;
  module: string;
  relatedId?: string;
  relatedLabel?: string;
  previousValue?: string;
  updatedValue?: string;
  createdAtMs: number;
}

export interface PaymentGatewayConfig {
  razorpayConfigured: boolean;
  razorpayKeyId: string;
  mode: 'test' | 'live' | 'unconfigured';
  smtpConfigured: boolean;
  smsConfigured: boolean;
  codFeeInr: number;
  codMaxOrderInr: number;
}

export interface CustomSizeEnquiry {
  id?: string;
  uid: string;
  productId: string;
  productName: string;
  customerName: string;
  measurementsNote: string;
  status: 'submitted' | 'reviewed' | 'closed';
}

export type SortOption =
  | 'newest'
  | 'price-asc'
  | 'price-desc'
  | 'best-selling'
  | 'most-popular'
  | 'highest-rated';

export interface FilterCriteria {
  category: CategorySlug;
  subcategory: string;
  searchQuery: string;
  minPrice: number | null;
  maxPrice: number | null;
  size: string;
  color: string;
  fabric: string;
  occasion: string;
  workType: string;
  inStockOnly: boolean;
  minDiscount: number;
  sortBy: SortOption;
}

export type PolicyTopic = 'shipping' | 'returns' | 'privacy' | 'terms';

export type DashboardTab =
  | 'profile'
  | 'orders'
  | 'tracking'
  | 'addresses'
  | 'wishlist'
  | 'cart'
  | 'payments'
  | 'returns'
  | 'security';

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  author: string;
  readTimeMinutes: number;
  tags: string[];
  activeStatus: boolean;
  scheduledPublishAtMs?: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface SitemapChildInfo {
  key: 'pages' | 'products' | 'categories' | 'collections' | 'blogs' | 'images';
  label: string;
  path: string;
  url: string;
  urlCount: number;
  imageCount?: number;
  lastmod: string;
  xmlValid: boolean;
  validationErrors: string[];
}

export interface SitemapDiagnosticsResponse {
  ok: boolean;
  origin: string;
  indexUrl: string;
  robotsUrl: string;
  robotsHasSitemapDirective: boolean;
  indexXmlValid: boolean;
  generatedAtIso: string;
  lastContentChangeIso: string;
  totalCanonicalUrls: number;
  totalImageTags: number;
  firestoreLiveConnected: boolean;
  counts: {
    pages: number;
    products: number;
    categories: number;
    collections: number;
    blogs: number;
    images: number;
  };
  sitemaps: SitemapChildInfo[];
  excludedPaths: string[];
  validationSummary: {
    allXmlValid: boolean;
    duplicateUrlsRemoved: number;
    unpublishedProductsExcluded: number;
    unpublishedBlogsExcluded: number;
    inlineDataImagesSkipped: number;
  };
}

export interface SeoEventEntry {
  event: string;
  detail: string;
  timestampMs: number;
  actor: string;
}

export interface SeoStatusRecord {
  lastGeneratedAtMs: number;
  lastContentChangeAtMs: number;
  lastTriggerEvent: string;
  totalUrls: number;
  counts: {
    pages: number;
    products: number;
    categories: number;
    collections: number;
    blogs: number;
    images: number;
  };
  lastSearchConsolePingAtMs?: number;
  lastSearchConsoleStatus?: string;
  lastSearchConsoleMessage?: string;
  gscVerificationToken?: string;
  recentEvents: SeoEventEntry[];
  updatedBy: string;
  updatedAtMs?: number;
}

export type SocialVideoPlatform = 'instagram' | 'facebook';

export interface SocialVideoItem {
  id: string;
  title: string;
  description: string;
  platform: SocialVideoPlatform;
  videoUrl: string;
  embedKind?: 'video' | 'post';
  featured: boolean;
  published: boolean;
  sortOrder: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface GeoSeoAuditReport {
  ok: boolean;
  origin: string;
  generatedAtIso: string;
  overallScore: number;
  scores: {
    technicalSeo: number;
    structuredData: number;
    aeoReadiness: number;
    geoReadiness: number;
    pwaReadiness: number;
  };
  endpoints: Array<{
    label: string;
    path: string;
    url: string;
    category: 'SEO' | 'GEO' | 'PWA';
    status: 'active';
    description: string;
  }>;
  schemasActive: Array<{
    type: string;
    scope: string;
    purpose: string;
  }>;
  aiCrawlers: Array<{
    bot: string;
    engine: string;
    access: string;
  }>;
  catalogAudit: {
    publishedProducts: number;
    inStockProducts: number;
    publishedBlogs: number;
    publishedVideos: number;
    productsWithCompleteSeo: number;
    productsNeedingAttention: Array<{
      id: string;
      name: string;
      slug: string;
      issues: string[];
    }>;
  };
  faqCoverage: {
    homepageFaqs: number;
    categoryFaqSets: number;
    dynamicProductFaqsEnabled: boolean;
    speakableEnabled: boolean;
  };
}

export type MediaLinkFolder = 'Products' | 'Banners' | 'Catalogues' | 'Blogs' | 'General';

export interface MediaLinkRecord {
  id: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png' | 'image/gif';
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
  folder: MediaLinkFolder;
  createdByEmail: string;
  createdAtMs: number;
  relativeUrl: string;
  fullUrl: string;
}

export type AdminSection =
  | 'overview'
  | 'products'
  | 'mediaLinks'
  | 'inventory'
  | 'stockUpdate'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'banners'
  | 'videos'
  | 'seo'
  | 'reports'
  | 'zohoBilling'
  | 'shipping'
  | 'support'
  | 'notifications'
  | 'settings'
  | 'team'
  | 'logs';

export type ActiveView =
  | { type: 'home' }
  | { type: 'category'; slug: CategorySlug; subcategory?: string; initialQuery?: string }
  | { type: 'product'; slug: string }
  | { type: 'blogs' }
  | { type: 'blogDetail'; slug: string }
  | { type: 'wholesaleInfo' }
  | { type: 'about' }
  | { type: 'contact' }
  | { type: 'policy'; topic: PolicyTopic }
  | { type: 'auth'; initialTab?: 'login' | 'register' }
  | { type: 'checkout' }
  | { type: 'dashboard'; tab?: DashboardTab; focusOrderId?: string }
  | { type: 'adminLogin' }
  | { type: 'admin'; initialSection?: AdminSection };
