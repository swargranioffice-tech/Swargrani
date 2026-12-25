import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { SEED_BLOGS } from '../data/seedCatalog';
import {
  getCartItemMoq,
  getCartItemPackSize,
  getProductAvailability,
  getProductMoq,
  getProductPackSize,
  normalizeWholesaleQuantity,
} from '../utils/wholesale';
import {
  auth,
  authPopupRedirectResolver,
  formatFirestoreErrorMessage,
  googleProvider,
  testFirestoreConnection,
} from '../lib/firebase';
import { firestoreService } from '../services/firestoreService';
import {
  adminService,
  canAccessAdminSection,
  DEFAULT_STORE_SETTINGS,
} from '../services/adminService';
import { paymentService } from '../services/paymentService';
import { DEFAULT_SEO_STATUS, seoService } from '../services/seoService';
import { socialVideoService } from '../services/socialVideoService';
import { buildRouteSeoPayload } from '../utils/seoSchemaEngine';
import {
  ActiveView,
  AdminRoleType,
  AdminSection,
  BannerItem,
  BlogPost,
  CartItem,
  CategorySlug,
  Coupon,
  CustomerAddress,
  DashboardTab,
  InventoryVariant,
  NotificationLog,
  Order,
  PolicyTopic,
  Product,
  ProductColor,
  ReturnRequest,
  SeoStatusRecord,
  SocialVideoItem,
  StoreSettings,
  SupportTicket,
  UserProfile,
} from '../types/store';

interface ToastState {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface AuthActionResult {
  ok: boolean;
  message: string;
  needsEmailVerification?: boolean;
  providerNotEnabled?: boolean;
}

interface StoreContextValue {
  authReady: boolean;
  productsLoading: boolean;
  productsError: string | null;
  isUsingSeedFallback: boolean;
  products: Product[];
  publishedProducts: Product[];
  blogs: BlogPost[];
  publishedBlogs: BlogPost[];
  seoStatus: SeoStatusRecord;
  triggerSitemapRefresh: (triggerEvent: string) => Promise<void>;
  inventoryVariants: InventoryVariant[];
  getVariantStock: (product: Product, size: string, colorName: string) => number;
  seedDatabaseNow: () => Promise<void>;

  activeView: ActiveView;
  navigateToHome: () => void;
  navigateToCategory: (
    slug: CategorySlug,
    subcategory?: string,
    initialQuery?: string
  ) => void;
  navigateToProduct: (slug: string) => void;
  navigateToBlogs: () => void;
  navigateToBlogPost: (slug: string) => void;
  navigateToWholesaleInfo: () => void;
  navigateToAbout: () => void;
  navigateToContact: () => void;
  navigateToPolicy: (topic: PolicyTopic) => void;
  navigateToAuth: (initialTab?: 'login' | 'register') => void;
  navigateToCheckout: () => void;
  navigateToDashboard: (tab?: DashboardTab, focusOrderId?: string) => void;
  navigateToAdminLogin: () => void;
  navigateToAdmin: (initialSection?: AdminSection) => void;
  storeSettings: StoreSettings;
  isStockUpdateMode: boolean;
  publishedBanners: BannerItem[];
  canAccessSection: (section: AdminSection) => boolean;
  logAdminActivity: (params: {
    action: string;
    module: string;
    relatedId?: string;
    relatedLabel?: string;
    previousValue?: string;
    updatedValue?: string;
  }) => Promise<void>;

  bag: CartItem[];
  bagCount: number;
  bagOriginalSubtotalInr: number;
  bagSubtotalInr: number;
  bagProductSavingsInr: number;
  appliedCoupon: Coupon | null;
  couponDiscountInr: number;
  shippingFeeInr: number;
  finalTotalInr: number;
  applyCouponCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeCoupon: () => void;
  addToBag: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity?: number,
    openDrawer?: boolean
  ) => void;
  updateBagQuantity: (cartItemId: string, delta: number) => void;
  updateBagVariant: (cartItemId: string, newSize: string, newColor: ProductColor) => void;
  removeFromBag: (cartItemId: string) => void;
  clearBag: () => void;

  wishlist: Product[];
  wishlistIds: string[];
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: Product) => void;

  recentlyViewedIds: string[];
  recentlyViewedProducts: Product[];
  recordProductView: (productId: string) => void;

  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  isBagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  isWishlistOpen: boolean;
  setWishlistOpen: (open: boolean) => void;
  isAccountOpen: boolean;
  setAccountOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;

  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;

  activePolicy: PolicyTopic | null;
  setActivePolicy: (topic: PolicyTopic | null) => void;

  userProfile: UserProfile;
  isUserVerified: boolean;
  addresses: CustomerAddress[];
  orders: Order[];
  returnsList: ReturnRequest[];
  notifications: NotificationLog[];
  userSupportTickets: SupportTicket[];

  googleAuthLoading: boolean;
  signInWithGoogle: () => Promise<AuthActionResult>;
  registerWithEmailPassword: (params: {
    fullName: string;
    mobile: string;
    email: string;
    password: string;
  }) => Promise<AuthActionResult>;
  loginWithEmailPassword: (email: string, password: string) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<AuthActionResult>;
  refreshAuthUser: () => Promise<boolean>;
  sendPhoneOtp: (
    phoneNumberE164: string,
    containerId: string
  ) => Promise<{ ok: boolean; confirmationResult?: ConfirmationResult; message: string; providerNotEnabled?: boolean }>;
  verifyPhoneOtp: (
    confirmationResult: ConfirmationResult,
    otpCode: string,
    displayName?: string
  ) => Promise<AuthActionResult>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<AuthActionResult>;
  saveUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  signOutUser: () => Promise<void>;

  sendOrderNotification: (params: {
    uid?: string;
    recipientEmail?: string;
    recipientPhone?: string;
    orderNumber?: string;
    event: string;
    subject: string;
    message: string;
  }) => Promise<void>;

  toast: ToastState | null;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
  dismissToast: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'swargrani_phase2_cart';
const WISHLIST_STORAGE_KEY = 'swargrani_phase2_wishlist_ids';
const RECENT_STORAGE_KEY = 'swargrani_phase2_recent_ids';
const COUPON_STORAGE_KEY = 'swargrani_phase2_coupon';

const EMPTY_USER: UserProfile = {
  uid: '',
  name: '',
  email: '',
  emailVerified: false,
  photoURL: '',
  phone: '',
  city: '',
  address: '',
  pincode: '',
  isSignedIn: false,
  isAdmin: false,
  providerIds: [],
};

function makeCartItemId(productId: string, size: string, colorName: string): string {
  const safe = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  return `${safe(productId)}__${safe(size)}__${safe(colorName)}`.slice(0, 120);
}

function mapFirebaseAuthError(error: unknown): {
  message: string;
  providerNotEnabled?: boolean;
} {
  const code = (error as { code?: string })?.code || '';
  if (code === 'auth/popup-blocked') {
    return {
      message:
        'Google Sign-In popup was blocked by your browser. Please allow popups for this site or open the app in a full browser tab and try again.',
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      message: 'Google Sign-In was closed before finishing. Click "Continue with Google" to try again.',
    };
  }
  if (code === 'auth/cancelled-popup-request') {
    return {
      message: 'A Google Sign-In window is already open. Please complete sign-in there or try again.',
    };
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return {
      message: `Google Sign-In is not authorized for "${host}". Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`,
    };
  }
  if (code === 'auth/network-request-failed') {
    return {
      message: 'Network error while connecting to Google Sign-In. Please check your connection and try again.',
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      message:
        'An account with this email already exists using a different sign-in method (such as Email & Password). Please sign in with that method.',
    };
  }
  if (code === 'auth/user-disabled') {
    return {
      message: 'This account has been disabled. Please contact SWARGRANI support for assistance.',
    };
  }
  if (
    code === 'auth/web-storage-unsupported' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return {
      message:
        'Browser storage or popups are restricted in this browser view. Please enable cookies/popups or open this page in Chrome or Safari.',
    };
  }
  if (code === 'auth/internal-error') {
    return {
      message:
        'Google Sign-In could not complete due to a browser popup or cookie restriction. Please allow popups and third-party cookies for this site and retry.',
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      providerNotEnabled: true,
      message:
        'This sign-in provider is not yet enabled in Firebase Console (Authentication -> Sign-in method). Enable it there or try another sign-in option.',
    };
  }
  if (code === 'auth/billing-not-enabled') {
    return {
      providerNotEnabled: true,
      message:
        'Firebase Phone OTP SMS requires the Blaze billing plan or Firebase Console Test Phone Numbers configured under Authentication -> Sign-in method -> Phone.',
    };
  }
  if (code === 'auth/email-already-in-use') {
    return { message: 'An account with this email already exists. Please sign in instead.' };
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return { message: 'Invalid email or password. Please check your credentials and try again.' };
  }
  if (code === 'auth/too-many-requests') {
    return { message: 'Too many attempts. Please wait a few minutes before trying again.' };
  }
  if (code === 'auth/weak-password') {
    return { message: 'Please choose a stronger password (at least 8 characters with letters and numbers).' };
  }
  if (code === 'auth/invalid-verification-code') {
    return { message: 'The OTP code entered is incorrect. Please check and try again.' };
  }
  return {
    message: error instanceof Error ? error.message : 'Authentication failed. Please try again.',
  };
}

const COLLECTION_ROUTE_SLUGS = new Set<CategorySlug>([
  'designer-suits',
  'party-wear',
  'festive-collection',
  'new-arrivals',
  'best-sellers',
  'all',
]);

const VALID_CATEGORY_SLUGS = new Set<string>([
  'all',
  'stitched-suits',
  'unstitched-suits',
  'indo-western',
  'new-arrivals',
  'best-sellers',
  'designer-suits',
  'party-wear',
  'festive-collection',
  'casual-wear',
]);

function getCanonicalPathForView(view: ActiveView): string {
  switch (view.type) {
    case 'home':
      return '/';
    case 'wholesaleInfo':
      return '/wholesale-info';
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'policy':
      return `/${view.topic}`;
    case 'blogs':
      return '/blog';
    case 'blogDetail':
      return `/blog/${encodeURIComponent(view.slug)}`;
    case 'product':
      return `/product/${encodeURIComponent(view.slug)}`;
    case 'category':
      return COLLECTION_ROUTE_SLUGS.has(view.slug)
        ? `/collections/${encodeURIComponent(view.slug)}`
        : `/category/${encodeURIComponent(view.slug)}`;
    case 'auth':
      return '/auth';
    case 'checkout':
      return '/checkout';
    case 'dashboard':
      return '/dashboard';
    case 'adminLogin':
      return '/admin/login';
    case 'admin':
      return '/admin';
  }
}

function safeDecodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function getInitialViewFromLocation(): ActiveView {
  if (typeof window === 'undefined') return { type: 'home' };
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/admin/login') return { type: 'adminLogin' };
  if (p === '/admin') return { type: 'admin' };
  if (p === '/wholesale-info' || p === '/wholesale') return { type: 'wholesaleInfo' };
  if (p === '/about') return { type: 'about' };
  if (p === '/contact') return { type: 'contact' };
  if (p === '/privacy' || p === '/privacy-policy') return { type: 'policy', topic: 'privacy' };
  if (p === '/terms' || p === '/terms-and-conditions') return { type: 'policy', topic: 'terms' };
  if (p === '/shipping' || p === '/shipping-policy') return { type: 'policy', topic: 'shipping' };
  if (p === '/returns' || p === '/return-policy') return { type: 'policy', topic: 'returns' };
  if (p === '/auth' || p === '/login') return { type: 'auth' };
  if (p === '/checkout') return { type: 'checkout' };
  if (p === '/dashboard') return { type: 'dashboard' };
  if (p === '/blog') return { type: 'blogs' };
  if (p.startsWith('/blog/')) {
    const slug = safeDecodeSegment(p.slice('/blog/'.length).split('/')[0] || '');
    if (slug) return { type: 'blogDetail', slug };
  }
  if (p.startsWith('/product/')) {
    const slug = safeDecodeSegment(p.slice('/product/'.length).split('/')[0] || '');
    if (slug) return { type: 'product', slug };
  }
  if (p.startsWith('/products/')) {
    const slug = safeDecodeSegment(p.slice('/products/'.length).split('/')[0] || '');
    if (slug) return { type: 'product', slug };
  }
  if (p.startsWith('/category/')) {
    const slug = safeDecodeSegment(p.slice('/category/'.length));
    if (VALID_CATEGORY_SLUGS.has(slug)) {
      return { type: 'category', slug: slug as CategorySlug };
    }
  }
  if (p.startsWith('/collections/')) {
    const slug = safeDecodeSegment(p.slice('/collections/'.length));
    if (VALID_CATEGORY_SLUGS.has(slug)) {
      return { type: 'category', slug: slug as CategorySlug };
    }
  }
  // Support query/hash share aliases like /?product=slug or /#/product/slug
  try {
    const params = new URLSearchParams(window.location.search);
    const queryProduct = safeDecodeSegment(params.get('product') || '');
    if (queryProduct) return { type: 'product', slug: queryProduct };
  } catch {
    // ignore malformed search string
  }
  const hash = (window.location.hash || '').replace(/^#\/?/, '');
  if (hash.startsWith('product/')) {
    const slug = safeDecodeSegment(hash.slice('product/'.length).split(/[/?#]/)[0] || '');
    if (slug) return { type: 'product', slug };
  }
  if (hash.startsWith('products/')) {
    const slug = safeDecodeSegment(hash.slice('products/'.length).split(/[/?#]/)[0] || '');
    if (slug) return { type: 'product', slug };
  }
  return { type: 'home' };
}

function syncBrowserPath(path: string) {
  try {
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  } catch {
    // ignore history error
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [isUsingSeedFallback, setIsUsingSeedFallback] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>(SEED_BLOGS);
  const [seoStatus, setSeoStatus] = useState<SeoStatusRecord>(DEFAULT_SEO_STATUS);
  const [inventoryVariants, setInventoryVariants] = useState<InventoryVariant[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [publishedBanners, setPublishedBanners] = useState<BannerItem[]>([]);
  const [publishedSocialVideos, setPublishedSocialVideos] = useState<SocialVideoItem[]>([]);
  const [activeView, setActiveView] = useState<ActiveView>(getInitialViewFromLocation);

  const [userProfile, setUserProfile] = useState<UserProfile>(EMPTY_USER);
  const [googleAuthLoading, setGoogleAuthLoading] = useState(false);
  const googleAuthInFlightRef = useRef(false);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [userSupportTickets, setUserSupportTickets] = useState<SupportTicket[]>([]);

  const [bag, setBag] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(() => {
    try {
      const raw = localStorage.getItem(COUPON_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Coupon) : null;
    } catch {
      return null;
    }
  });

  const [isSearchOpen, setSearchOpen] = useState(false);
  const [isBagOpen, setBagOpen] = useState(false);
  const [isWishlistOpen, setWishlistOpen] = useState(false);
  const [isAccountOpen, setAccountOpen] = useState(false);
  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [activePolicy, setActivePolicy] = useState<PolicyTopic | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), message, type });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Initial Firestore connection check + public StoreSettings & Banners + browser back/forward sync
  useEffect(() => {
    testFirestoreConnection();
    const unsubSettings = adminService.subscribeStoreSettings(setStoreSettings);
    const unsubBanners = adminService.subscribePublishedBanners(setPublishedBanners);
    const unsubSeoStatus = seoService.subscribeSeoStatus(setSeoStatus);
    const handlePop = () => {
      setActiveView(getInitialViewFromLocation());
    };
    window.addEventListener('popstate', handlePop);
    return () => {
      unsubSettings();
      unsubBanners();
      unsubSeoStatus();
      window.removeEventListener('popstate', handlePop);
    };
  }, []);

  const isUserVerified = useMemo(() => {
    if (!userProfile.isSignedIn) return false;
    return Boolean(
      userProfile.emailVerified ||
        userProfile.providerIds?.includes('google.com') ||
        userProfile.providerIds?.includes('phone')
    );
  }, [userProfile.isSignedIn, userProfile.emailVerified, userProfile.providerIds]);

  // Complete any pending mobile/standalone Google redirect sign-in on startup
  useEffect(() => {
    let active = true;
    getRedirectResult(auth, authPopupRedirectResolver)
      .then((cred) => {
        if (!active || !cred?.user) return;
        setAccountOpen(false);
        showToast(
          `Signed in as ${cred.user.displayName || cred.user.email || 'Patron'}.`,
          'success'
        );
      })
      .catch((error) => {
        if (!active) return;
        const code = (error as { code?: string })?.code || '';
        if (code && code !== 'auth/no-auth-event') {
          const mapped = mapFirebaseAuthError(error);
          showToast(mapped.message, 'error');
        }
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Auth listener (wrapped in try/catch/finally so transient Firestore errors never block sign-in)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUserProfile(EMPTY_USER);
        setAddresses([]);
        setOrders([]);
        setReturnsList([]);
        setNotifications([]);
        setUserSupportTickets([]);
        setAuthReady(true);
        return;
      }

      const providerIds = firebaseUser.providerData.map((p) => p.providerId);
      const isGoogleUser = providerIds.includes('google.com');
      const isPhoneVerified = Boolean(firebaseUser.phoneNumber);
      const isVerified = firebaseUser.emailVerified || isGoogleUser || isPhoneVerified;

      let adminDetail: { isAdmin: boolean; role?: AdminRoleType } = { isAdmin: false };
      let privateInfo: Partial<UserProfile> | null = null;
      let prefs: {
        recentlyViewed: string[];
        accountStatus: 'active' | 'suspended';
        suspensionReason?: string;
      } = { recentlyViewed: [], accountStatus: 'active' };

      try {
        adminDetail = await adminService.checkAdminRoleDetail(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.emailVerified,
          firebaseUser.displayName
        );

        if (isVerified) {
          const [loadedPrivate, loadedPrefs] = await Promise.all([
            firestoreService.loadUserPrivateInfo(firebaseUser.uid).catch(() => null),
            firestoreService
              .loadUserPreferences(firebaseUser.uid)
              .catch(() => ({ recentlyViewed: [] as string[], accountStatus: 'active' as const })),
          ]);
          privateInfo = loadedPrivate;
          prefs = loadedPrefs;
        }
      } catch (err) {
        console.warn('Auth profile enrichment fallback:', err);
      } finally {
        setUserProfile((prev) => ({
          ...prev,
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || prev.name || 'Patron',
          email: firebaseUser.email || '',
          emailVerified: firebaseUser.emailVerified,
          photoURL: firebaseUser.photoURL || '',
          phone: privateInfo?.phone || firebaseUser.phoneNumber || prev.phone || '',
          city: privateInfo?.city || prev.city || '',
          address: privateInfo?.address || prev.address || '',
          pincode: privateInfo?.pincode || prev.pincode || '',
          isSignedIn: true,
          isAdmin: adminDetail.isAdmin,
          adminRole: adminDetail.role as AdminRoleType | undefined,
          accountStatus: prefs.accountStatus,
          suspensionReason: prefs.suspensionReason,
          providerIds,
        }));
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [showToast]);

  // Real-time Products & Inventory Subscriptions (strictly live Firestore — no fake seed fallback)
  useEffect(() => {
    if (!authReady) return;
    setProductsLoading(true);
    setProductsError(null);

    let unsubProducts: () => void;
    if (userProfile.isAdmin) {
      unsubProducts = firestoreService.subscribeAllProductsAdmin(
        (items) => {
          setProducts(items);
          setIsUsingSeedFallback(false);
          setProductsError(null);
          setProductsLoading(false);
        },
        (err) => {
          setProductsError(
            formatFirestoreErrorMessage(err, 'Unable to load products from Firestore.')
          );
          setProductsLoading(false);
        }
      );
    } else {
      unsubProducts = firestoreService.subscribePublishedProducts(
        (items) => {
          setProducts(items);
          setIsUsingSeedFallback(false);
          setProductsError(null);
          setProductsLoading(false);
        },
        (err) => {
          setProductsError(
            formatFirestoreErrorMessage(err, 'Unable to load products right now.')
          );
          setProductsLoading(false);
        }
      );
    }

    let unsubBlogs: () => void;
    if (userProfile.isAdmin) {
      unsubBlogs = firestoreService.subscribeAllBlogsAdmin((items) => {
        setBlogs(items.length > 0 ? items : SEED_BLOGS);
      });
    } else {
      unsubBlogs = firestoreService.subscribePublishedBlogs((items, fromEmptyDb) => {
        setBlogs(fromEmptyDb ? SEED_BLOGS : items);
      });
    }

    const unsubInventory = firestoreService.subscribeInventory((variants) => {
      setInventoryVariants(variants);
    });

    const unsubSocialVideos = socialVideoService.subscribePublishedVideos((videos) => {
      setPublishedSocialVideos(videos);
    });

    return () => {
      unsubProducts();
      unsubBlogs();
      unsubInventory();
      unsubSocialVideos();
    };
  }, [authReady, userProfile.isAdmin]);

  // Sync Cart, Wishlist, Addresses, Orders, Returns & Notifications with Firestore when verified
  useEffect(() => {
    if (!userProfile.isSignedIn || !userProfile.uid || !isUserVerified) return;

    const uid = userProfile.uid;

    const mergeGuestCart = async () => {
      if (storeSettings.stockUpdateMode && !userProfile.isAdmin) return;
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        const guestItems = raw ? (JSON.parse(raw) as CartItem[]) : [];
        for (const item of guestItems) {
          await firestoreService.upsertCartItem(uid, item);
        }
      } catch {
        // ignore merge error
      }
    };
    mergeGuestCart();

    const unsubCart = firestoreService.subscribeUserCart(uid, (remoteItems) => {
      setBag(remoteItems);
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(remoteItems));
      } catch {
        // ignore
      }
    });

    const unsubWishlist = firestoreService.subscribeUserWishlist(uid, (remoteIds) => {
      if (remoteIds.length > 0) {
        setWishlistIds(remoteIds);
        try {
          localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(remoteIds));
        } catch {
          // ignore
        }
      }
    });

    const unsubAddresses = firestoreService.subscribeUserAddresses(uid, (list) => {
      setAddresses(list);
    });

    const unsubOrders = firestoreService.subscribeUserOrders(uid, (list) => {
      setOrders(list);
    });

    const unsubReturns = firestoreService.subscribeUserReturns(uid, (list) => {
      setReturnsList(list);
    });

    const unsubNotifications = firestoreService.subscribeUserNotifications(uid, (list) => {
      setNotifications(list);
    });

    const unsubTickets = adminService.subscribeUserSupportTickets(uid, (list) => {
      setUserSupportTickets(list);
    });

    firestoreService.loadUserPreferences(uid).then((prefs) => {
      if (prefs.recentlyViewed.length > 0) {
        setRecentlyViewedIds((prev) =>
          Array.from(new Set([...prefs.recentlyViewed, ...prev])).slice(0, 8)
        );
      }
    });

    return () => {
      unsubCart();
      unsubWishlist();
      unsubAddresses();
      unsubOrders();
      unsubReturns();
      unsubNotifications();
      unsubTickets();
    };
  }, [userProfile.isSignedIn, userProfile.uid, isUserVerified]);

  // Persist guest localStorage state
  useEffect(() => {
    if (!userProfile.isSignedIn) {
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(bag));
      } catch {
        // ignore
      }
    }
  }, [bag, userProfile.isSignedIn]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentlyViewedIds));
    } catch {
      // ignore
    }
  }, [recentlyViewedIds]);

  useEffect(() => {
    try {
      if (appliedCoupon) {
        localStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [appliedCoupon]);

  const isStockUpdateMode = Boolean(storeSettings.stockUpdateMode);
  const isWebModificationLocked = isStockUpdateMode && !userProfile.isAdmin;

  const publishedProducts = useMemo(() => {
    const now = Date.now();
    return products.filter(
      (p) => p.activeStatus && (!p.scheduledPublishAtMs || p.scheduledPublishAtMs <= now)
    );
  }, [products]);

  const publishedBlogs = useMemo(() => {
    const now = Date.now();
    return blogs.filter(
      (b) => b.activeStatus && (!b.scheduledPublishAtMs || b.scheduledPublishAtMs <= now)
    );
  }, [blogs]);

  const triggerSitemapRefresh = useCallback(
    async (triggerEvent: string) => {
      if (!userProfile.isAdmin) return;
      await seoService.notifyContentMutation(triggerEvent, userProfile.email || 'admin', seoStatus);
    },
    [userProfile.isAdmin, userProfile.email, seoStatus]
  );

  // Dynamic SEO + AEO + GEO Canonical, OpenGraph, Twitter, Verification & @graph JSON-LD Head Sync
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const origin = window.location.origin;
    const canonicalPath = getCanonicalPathForView(activeView);

    const seoPayload = buildRouteSeoPayload({
      origin,
      canonicalPath,
      activeView,
      publishedProducts,
      publishedBlogs,
      publishedVideos: publishedSocialVideos,
      storeSettings,
    });

    document.title = seoPayload.title;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    upsertMeta('name', 'description', seoPayload.description);
    upsertMeta(
      'name',
      'robots',
      seoPayload.isNoIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertMeta('property', 'og:site_name', storeSettings.brandName || 'SWARGRANI');
    upsertMeta('property', 'og:locale', 'en_IN');
    upsertMeta('property', 'og:type', seoPayload.ogType);
    upsertMeta('property', 'og:title', seoPayload.title);
    upsertMeta('property', 'og:description', seoPayload.description);
    upsertMeta('property', 'og:url', seoPayload.canonicalUrl);
    upsertMeta('property', 'og:image', seoPayload.ogImage);
    upsertMeta('property', 'og:image:alt', seoPayload.ogImageAlt);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', seoPayload.title);
    upsertMeta('name', 'twitter:description', seoPayload.description);
    upsertMeta('name', 'twitter:image', seoPayload.ogImage);
    upsertMeta('name', 'twitter:image:alt', seoPayload.ogImageAlt);

    if (seoStatus.gscVerificationToken) {
      upsertMeta('name', 'google-site-verification', seoStatus.gscVerificationToken);
    }

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = seoPayload.canonicalUrl;

    let ldEl = document.getElementById('swargrani-jsonld') as HTMLScriptElement | null;
    if (!ldEl) {
      ldEl = document.createElement('script');
      ldEl.id = 'swargrani-jsonld';
      ldEl.type = 'application/ld+json';
      document.head.appendChild(ldEl);
    }
    ldEl.textContent = JSON.stringify(seoPayload.jsonLdGraph);
  }, [
    activeView,
    publishedProducts,
    publishedBlogs,
    publishedSocialVideos,
    storeSettings,
    seoStatus.gscVerificationToken,
  ]);

  const getVariantStock = useCallback(
    (product: Product, size: string, colorName: string): number => {
      const found = inventoryVariants.find(
        (v) =>
          v.productId === product.id &&
          v.size.toLowerCase() === size.toLowerCase() &&
          v.colorName.toLowerCase() === colorName.toLowerCase()
      );
      if (found) return found.stockQuantity;
      return product.stockQuantity;
    },
    [inventoryVariants]
  );

  const seedDatabaseNow = useCallback(async () => {
    const res = await firestoreService.seedCatalogIfEmpty();
    if (res.seeded) {
      showToast(`Seeded ${res.count} products, variant inventory & coupons to Firestore.`, 'success');
    } else {
      showToast(`Firestore already contains ${res.count} products.`, 'info');
    }
  }, [showToast]);

  const closeOverlays = () => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setQuickViewProduct(null);
    setAccountOpen(false);
    setBagOpen(false);
    setWishlistOpen(false);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHome = useCallback(() => {
    const next: ActiveView = { type: 'home' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToCategory = useCallback(
    (slug: CategorySlug, subcategory?: string, initialQuery?: string) => {
      const next: ActiveView = { type: 'category', slug, subcategory, initialQuery };
      setActiveView(next);
      syncBrowserPath(getCanonicalPathForView(next));
      closeOverlays();
      scrollToTop();
    },
    []
  );

  const navigateToProduct = useCallback((slug: string) => {
    const next: ActiveView = { type: 'product', slug };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToBlogs = useCallback(() => {
    const next: ActiveView = { type: 'blogs' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToBlogPost = useCallback((slug: string) => {
    const next: ActiveView = { type: 'blogDetail', slug };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToWholesaleInfo = useCallback(() => {
    const next: ActiveView = { type: 'wholesaleInfo' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToAbout = useCallback(() => {
    const next: ActiveView = { type: 'about' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToContact = useCallback(() => {
    const next: ActiveView = { type: 'contact' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToPolicy = useCallback((topic: PolicyTopic) => {
    const next: ActiveView = { type: 'policy', topic };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToAuth = useCallback((initialTab: 'login' | 'register' = 'login') => {
    const next: ActiveView = { type: 'auth', initialTab };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToCheckout = useCallback(() => {
    if (isWebModificationLocked) {
      showToast('Stock Update in progress — checkout and website modifications are temporarily locked.', 'info');
      return;
    }
    const next: ActiveView = { type: 'checkout' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, [isWebModificationLocked, showToast]);

  const navigateToDashboard = useCallback((tab: DashboardTab = 'orders', focusOrderId?: string) => {
    const next: ActiveView = { type: 'dashboard', tab, focusOrderId };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToAdminLogin = useCallback(() => {
    const next: ActiveView = { type: 'adminLogin' };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const navigateToAdmin = useCallback((initialSection?: AdminSection) => {
    const next: ActiveView = { type: 'admin', initialSection };
    setActiveView(next);
    syncBrowserPath(getCanonicalPathForView(next));
    closeOverlays();
    scrollToTop();
  }, []);

  const canAccessSection = useCallback(
    (section: AdminSection) => canAccessAdminSection(userProfile.adminRole, section),
    [userProfile.adminRole]
  );

  const logAdminActivity = useCallback(
    async (params: {
      action: string;
      module: string;
      relatedId?: string;
      relatedLabel?: string;
      previousValue?: string;
      updatedValue?: string;
    }) => {
      if (!userProfile.isAdmin || !userProfile.uid) return;
      await adminService.logAdminAction({
        adminUid: userProfile.uid,
        adminEmail: userProfile.email,
        adminRole: userProfile.adminRole || 'Admin',
        ...params,
      });
    },
    [userProfile.isAdmin, userProfile.uid, userProfile.email, userProfile.adminRole]
  );

  const recordProductView = useCallback(
    (productId: string) => {
      if (isWebModificationLocked) return;
      setRecentlyViewedIds((prev) => {
        const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
        if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
          firestoreService
            .saveUserPreferences(userProfile.uid, userProfile.name, next)
            .catch(() => {});
        }
        return next;
      });
    },
    [isWebModificationLocked, userProfile.isSignedIn, userProfile.uid, isUserVerified, userProfile.name]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => publishedProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentlyViewedIds, publishedProducts]
  );

  const addToBag = useCallback(
    (
      product: Product,
      size: string,
      color: ProductColor,
      quantity?: number,
      openDrawer = true
    ) => {
      if (isWebModificationLocked) {
        showToast('Stock Update in progress — website modifications are temporarily locked.', 'info');
        return;
      }
      const moq = getProductMoq(product);
      const packSize = getProductPackSize(product);
      const requested = typeof quantity === 'number' && quantity > 0 ? quantity : moq;
      const addQty = normalizeWholesaleQuantity(requested, moq, packSize);
      const cartItemId = makeCartItemId(product.id, size, color.name);
      const itemImage = color.image || product.images[0] || '';
      const availability = getProductAvailability(product);
      const isPreOrder = availability.isPreOrder;

      setBag((prev) => {
        const existing = prev.find((i) => i.cartItemId === cartItemId);
        const nextQty = Math.min(1000, Math.max(moq, (existing?.quantity ?? 0) + addQty));
        const updatedItem: CartItem = {
          cartItemId,
          productId: product.id,
          sku: product.sku,
          productName: product.name,
          productSlug: product.slug,
          productImage: itemImage,
          productType: product.productType,
          selectedSize: size,
          selectedColorName: color.name,
          selectedColorHex: color.hex,
          unitPrice: product.discountPrice,
          originalPrice: product.price,
          quantity: nextQty,
          minOrderQty: moq,
          packSize,
          isPreOrder,
          availableSizes: product.sizes,
          availableColors: product.colors,
        };

        if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
          firestoreService.upsertCartItem(userProfile.uid, updatedItem).catch(() => {});
        }

        if (existing) {
          return prev.map((i) => (i.cartItemId === cartItemId ? updatedItem : i));
        }
        return [...prev, updatedItem];
      });

      showToast(
        isPreOrder
          ? `${product.name} (${addQty} pcs wholesale Pre-Order) added to your bag.`
          : `${product.name} (${addQty} pcs wholesale set) added to your bag.`,
        'success'
      );
      if (openDrawer) setBagOpen(true);
    },
    [isWebModificationLocked, userProfile.isSignedIn, userProfile.uid, isUserVerified, showToast]
  );

  const updateBagQuantity = useCallback(
    (cartItemId: string, delta: number) => {
      if (isWebModificationLocked) {
        showToast('Stock Update in progress — bag modifications are temporarily locked.', 'info');
        return;
      }
      setBag((prev) => {
        const target = prev.find((i) => i.cartItemId === cartItemId);
        if (!target) return prev;
        const moq = getCartItemMoq(target);
        const pack = getCartItemPackSize(target);
        // Step by wholesale pack size if caller passed +1 / -1
        const stepDelta =
          Math.abs(delta) === 1 ? (delta > 0 ? pack : -pack) : delta;
        const nextQty = target.quantity + stepDelta;
        if (nextQty < moq) {
          if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
            firestoreService.removeCartItem(userProfile.uid, cartItemId).catch(() => {});
          }
          return prev.filter((i) => i.cartItemId !== cartItemId);
        }
        const updated = { ...target, quantity: Math.min(1000, nextQty), minOrderQty: moq, packSize: pack };
        if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
          firestoreService.upsertCartItem(userProfile.uid, updated).catch(() => {});
        }
        return prev.map((i) => (i.cartItemId === cartItemId ? updated : i));
      });
    },
    [isWebModificationLocked, userProfile.isSignedIn, userProfile.uid, isUserVerified, showToast]
  );

  const updateBagVariant = useCallback(
    (cartItemId: string, newSize: string, newColor: ProductColor) => {
      if (isWebModificationLocked) {
        showToast('Stock Update in progress — bag modifications are temporarily locked.', 'info');
        return;
      }
      setBag((prev) => {
        const current = prev.find((i) => i.cartItemId === cartItemId);
        if (!current) return prev;
        const newId = makeCartItemId(current.productId, newSize, newColor.name);
        if (newId === cartItemId) return prev;

        const moq = getCartItemMoq(current);
        const existingTarget = prev.find((i) => i.cartItemId === newId);
        const updatedItem: CartItem = {
          ...current,
          cartItemId: newId,
          selectedSize: newSize,
          selectedColorName: newColor.name,
          selectedColorHex: newColor.hex,
          productImage: newColor.image || current.productImage,
          quantity: Math.min(1000, Math.max(moq, current.quantity + (existingTarget?.quantity ?? 0))),
        };

        if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
          firestoreService.removeCartItem(userProfile.uid, cartItemId).catch(() => {});
          firestoreService.upsertCartItem(userProfile.uid, updatedItem).catch(() => {});
        }

        const withoutOld = prev.filter((i) => i.cartItemId !== cartItemId && i.cartItemId !== newId);
        return [...withoutOld, updatedItem];
      });
      showToast('Updated wholesale lot size & colour in your bag.', 'info');
    },
    [isWebModificationLocked, userProfile.isSignedIn, userProfile.uid, isUserVerified, showToast]
  );

  const removeFromBag = useCallback(
    (cartItemId: string) => {
      if (isWebModificationLocked) {
        showToast('Stock Update in progress — bag modifications are temporarily locked.', 'info');
        return;
      }
      setBag((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
      if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
        firestoreService.removeCartItem(userProfile.uid, cartItemId).catch(() => {});
      }
    },
    [isWebModificationLocked, userProfile.isSignedIn, userProfile.uid, isUserVerified, showToast]
  );

  const clearBag = useCallback(() => {
    if (isWebModificationLocked) {
      showToast('Stock Update in progress — bag modifications are temporarily locked.', 'info');
      return;
    }
    bag.forEach((item) => {
      if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
        firestoreService.removeCartItem(userProfile.uid, item.cartItemId).catch(() => {});
      }
    });
    setBag([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [isWebModificationLocked, bag, userProfile.isSignedIn, userProfile.uid, isUserVerified, showToast]);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    (product: Product) => {
      if (isWebModificationLocked) {
        showToast('Stock Update in progress — wishlist modifications are temporarily locked.', 'info');
        return;
      }
      const exists = wishlistIds.includes(product.id);
      setWishlistIds((prev) =>
        exists ? prev.filter((id) => id !== product.id) : [product.id, ...prev]
      );
      if (userProfile.isSignedIn && userProfile.uid && isUserVerified) {
        firestoreService.setWishlistItem(userProfile.uid, product.id, !exists).catch(() => {});
      }
      showToast(
        exists
          ? `${product.name} removed from wishlist.`
          : `${product.name} saved to your wishlist.`,
        exists ? 'info' : 'success'
      );
    },
    [isWebModificationLocked, wishlistIds, userProfile.isSignedIn, userProfile.uid, isUserVerified, showToast]
  );

  const wishlist = useMemo(
    () =>
      wishlistIds
        .map((id) => publishedProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [wishlistIds, publishedProducts]
  );

  const bagCount = useMemo(() => bag.reduce((sum, item) => sum + item.quantity, 0), [bag]);
  const bagOriginalSubtotalInr = useMemo(
    () => bag.reduce((sum, item) => sum + item.originalPrice * item.quantity, 0),
    [bag]
  );
  const bagSubtotalInr = useMemo(
    () => bag.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [bag]
  );
  const bagProductSavingsInr = Math.max(0, bagOriginalSubtotalInr - bagSubtotalInr);

  const couponDiscountInr = useMemo(() => {
    if (!appliedCoupon || bagSubtotalInr < appliedCoupon.minOrderInr) return 0;
    let rawDiscount =
      appliedCoupon.discountType === 'percent'
        ? Math.round((bagSubtotalInr * appliedCoupon.value) / 100)
        : Math.min(bagSubtotalInr, appliedCoupon.value);
    if (appliedCoupon.maxDiscountInr && appliedCoupon.maxDiscountInr > 0) {
      rawDiscount = Math.min(rawDiscount, appliedCoupon.maxDiscountInr);
    }
    return rawDiscount;
  }, [appliedCoupon, bagSubtotalInr]);

  const afterCouponInr = Math.max(0, bagSubtotalInr - couponDiscountInr);
  const shippingFeeInr =
    bagCount === 0 || afterCouponInr >= storeSettings.freeShippingThresholdInr
      ? 0
      : storeSettings.flatShippingFeeInr;
  const finalTotalInr = afterCouponInr + shippingFeeInr;

  const applyCouponCode = useCallback(
    async (code: string): Promise<{ ok: boolean; message: string }> => {
      if (isWebModificationLocked) {
        return {
          ok: false,
          message: 'Stock Update in progress — website modifications are temporarily locked.',
        };
      }
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) {
        return { ok: false, message: 'Please enter a coupon code (e.g. SWARGRANI10).' };
      }
      const cartCategories = Array.from(
        new Set(
          bag
            .map((item) => products.find((p) => p.id === item.productId)?.category)
            .filter((c): c is Product['category'] => Boolean(c))
        )
      );
      let idToken: string | undefined;
      try {
        idToken = await auth.currentUser?.getIdToken();
      } catch {
        idToken = undefined;
      }

      const serverRes = await paymentService.validateCouponOnServer(
        {
          code: trimmed,
          subtotalInr: bagSubtotalInr,
          cartCategories,
          customerOrderCount: orders.filter((o) => o.orderStatus !== 'Cancelled').length,
        },
        idToken
      );

      if (serverRes.ok && serverRes.coupon) {
        setAppliedCoupon(serverRes.coupon);
        return { ok: true, message: serverRes.message };
      }

      // Fallback if server endpoint could not reach Firestore REST (e.g. cold unseeded)
      if (!serverRes.message || serverRes.message.includes('Unable to validate')) {
        const found = await firestoreService.verifyCoupon(trimmed);
        if (!found) {
          return {
            ok: false,
            message: `Coupon "${trimmed}" is invalid or expired. Try SWARGRANI10 or FESTIVE15.`,
          };
        }
        if (bagSubtotalInr < found.minOrderInr) {
          return {
            ok: false,
            message: `Add ₹${(found.minOrderInr - bagSubtotalInr).toLocaleString('en-IN')} more to apply ${found.code}.`,
          };
        }
        setAppliedCoupon(found);
        return { ok: true, message: `Coupon ${found.code} applied: ${found.description}.` };
      }

      return { ok: false, message: serverRes.message };
    },
    [isWebModificationLocked, bag, products, bagSubtotalInr, orders]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    showToast('Coupon removed.', 'info');
  }, [showToast]);

  const sendOrderNotification = useCallback(
    async (params: {
      uid?: string;
      recipientEmail?: string;
      recipientPhone?: string;
      orderNumber?: string;
      event: string;
      subject: string;
      message: string;
    }) => {
      const dispatchRes = await paymentService.dispatchNotification({
        event: params.event,
        recipientEmail: params.recipientEmail,
        recipientPhone: params.recipientPhone,
        orderNumber: params.orderNumber,
        subject: params.subject,
        message: params.message,
      });

      const targetUid = params.uid || userProfile.uid;
      if (targetUid && isUserVerified) {
        await firestoreService.logNotification({
          uid: targetUid,
          orderNumber: params.orderNumber,
          event: params.event,
          subject: params.subject,
          message: params.message,
          emailStatus: dispatchRes.emailStatus,
          smsStatus: dispatchRes.smsStatus,
        });
      }
    },
    [userProfile.uid, isUserVerified]
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    if (googleAuthInFlightRef.current) {
      return {
        ok: false,
        message: 'Google Sign-In is already in progress. Please complete it in the Google window.',
      };
    }

    googleAuthInFlightRef.current = true;
    setGoogleAuthLoading(true);

    try {
      // IMPORTANT: Invoke signInWithPopup immediately inside the click gesture (no prior awaits)
      // so Safari, iOS Chrome, and Firefox do not block the OAuth popup.
      const cred = await signInWithPopup(auth, googleProvider, authPopupRedirectResolver);
      const user = cred.user;
      const providerIds = user.providerData.map((p) => p.providerId);
      const displayName = user.displayName || user.email || 'Patron';

      // Immediately reflect signed-in user so UI transitions smoothly while onAuthStateChanged enriches profile/RBAC
      setUserProfile((prev) => ({
        ...prev,
        uid: user.uid,
        name: displayName,
        email: user.email || '',
        emailVerified: user.emailVerified || providerIds.includes('google.com'),
        photoURL: user.photoURL || '',
        phone: user.phoneNumber || prev.phone || '',
        isSignedIn: true,
        providerIds: providerIds.length > 0 ? providerIds : ['google.com'],
      }));
      setAccountOpen(false);
      showToast(`Signed in as ${displayName}.`, 'success');
      return { ok: true, message: `Signed in as ${displayName}.` };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      let isInsideIframe = false;
      try {
        isInsideIframe = typeof window !== 'undefined' && window.self !== window.top;
      } catch {
        isInsideIframe = true;
      }

      // On standalone mobile/desktop browsers (NOT inside an iframe), fall back to redirect if popup is blocked
      if (
        !isInsideIframe &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider, authPopupRedirectResolver);
          return { ok: true, message: 'Redirecting to Google Sign-In...' };
        } catch (redirectError) {
          const mappedRedirect = mapFirebaseAuthError(redirectError);
          showToast(mappedRedirect.message, 'error');
          return {
            ok: false,
            message: mappedRedirect.message,
            providerNotEnabled: mappedRedirect.providerNotEnabled,
          };
        }
      }

      const mapped = mapFirebaseAuthError(error);
      showToast(mapped.message, code === 'auth/popup-closed-by-user' ? 'info' : 'error');
      return {
        ok: false,
        message: mapped.message,
        providerNotEnabled: mapped.providerNotEnabled,
      };
    } finally {
      googleAuthInFlightRef.current = false;
      setGoogleAuthLoading(false);
    }
  }, [showToast]);

  const registerWithEmailPassword = useCallback(
    async (params: {
      fullName: string;
      mobile: string;
      email: string;
      password: string;
    }): Promise<AuthActionResult> => {
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          params.email.trim(),
          params.password
        );
        await updateProfile(cred.user, { displayName: params.fullName.trim() });
        await sendEmailVerification(cred.user);

        setUserProfile((prev) => ({
          ...prev,
          uid: cred.user.uid,
          name: params.fullName.trim(),
          email: params.email.trim(),
          phone: params.mobile.trim(),
          emailVerified: cred.user.emailVerified,
          isSignedIn: true,
        }));

        await paymentService.dispatchNotification({
          event: 'customer_registration',
          recipientEmail: params.email.trim(),
          recipientPhone: params.mobile.trim(),
          subject: 'Welcome to SWARGRANI — Please Verify Your Email',
          message: `Dear ${params.fullName.trim()}, thank you for joining SWARGRANI. Please verify your email using the Firebase verification link sent to ${params.email.trim()} to activate your Patron Dashboard and checkout.`,
        });

        showToast('Account created. Verification email sent!', 'success');
        return {
          ok: true,
          needsEmailVerification: true,
          message: `Account created! A verification link has been sent to ${params.email.trim()}. Click the link in your inbox, then click "I've Verified — Refresh Status".`,
        };
      } catch (error) {
        const mapped = mapFirebaseAuthError(error);
        return {
          ok: false,
          message: mapped.message,
          providerNotEnabled: mapped.providerNotEnabled,
        };
      }
    },
    [showToast]
  );

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          return {
            ok: true,
            needsEmailVerification: true,
            message:
              'Signed in, but your email address is not yet verified. Please check your inbox for the verification link or click Resend.',
          };
        }
        showToast(`Welcome back, ${cred.user.displayName || cred.user.email}.`, 'success');
        return { ok: true, message: 'Signed in successfully.' };
      } catch (error) {
        const mapped = mapFirebaseAuthError(error);
        return {
          ok: false,
          message: mapped.message,
          providerNotEnabled: mapped.providerNotEnabled,
        };
      }
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return {
        ok: true,
        message: `Password reset instructions sent to ${email.trim()}. Check your inbox and spam folder.`,
      };
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      return { ok: false, message: mapped.message };
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<AuthActionResult> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Please sign in first to resend verification.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return {
        ok: true,
        message: `Verification email resent to ${auth.currentUser.email}.`,
      };
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      return { ok: false, message: mapped.message };
    }
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = Boolean(auth.currentUser.emailVerified || auth.currentUser.phoneNumber);
    setUserProfile((prev) => ({
      ...prev,
      emailVerified: auth.currentUser?.emailVerified ?? prev.emailVerified,
    }));
    if (verified) {
      showToast('Email verification confirmed!', 'success');
    } else {
      showToast('Verification link not clicked yet. Check your inbox.', 'info');
    }
    return verified;
  }, [showToast]);

  const sendPhoneOtp = useCallback(
    async (phoneNumberE164: string, containerId: string) => {
      try {
        const existingContainer = document.getElementById(containerId);
        if (existingContainer) existingContainer.innerHTML = '';
        const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
        const confirmationResult = await signInWithPhoneNumber(auth, phoneNumberE164, verifier);
        return {
          ok: true,
          confirmationResult,
          message: `OTP sent to ${phoneNumberE164}. Enter the 6-digit code below.`,
        };
      } catch (error) {
        const mapped = mapFirebaseAuthError(error);
        return {
          ok: false,
          message: mapped.message,
          providerNotEnabled: mapped.providerNotEnabled,
        };
      }
    },
    []
  );

  const verifyPhoneOtp = useCallback(
    async (
      confirmationResult: ConfirmationResult,
      otpCode: string,
      displayName?: string
    ): Promise<AuthActionResult> => {
      try {
        const cred = await confirmationResult.confirm(otpCode.trim());
        if (displayName?.trim() && !cred.user.displayName) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        showToast('Mobile OTP verified. Welcome to SWARGRANI.', 'success');
        return { ok: true, message: 'Mobile OTP verified.' };
      } catch (error) {
        const mapped = mapFirebaseAuthError(error);
        return { ok: false, message: mapped.message };
      }
    },
    [showToast]
  );

  const changeUserPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthActionResult> => {
      const user = auth.currentUser;
      if (!user || !user.email) {
        return {
          ok: false,
          message:
            'Password updates apply to Email/Password accounts. Google or Mobile OTP accounts are authenticated directly by Google/SMS.',
        };
      }
      const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
      if (!hasPasswordProvider) {
        return {
          ok: false,
          message:
            'Your account signs in via Google or Mobile OTP, so there is no separate SWARGRANI password to change.',
        };
      }
      try {
        const credential = EmailAuthProvider.credential(user.email, currentPassword);
        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, newPassword);
        showToast('Password updated securely.', 'success');
        return { ok: true, message: 'Password updated successfully.' };
      } catch (error) {
        const mapped = mapFirebaseAuthError(error);
        return { ok: false, message: mapped.message };
      }
    },
    [showToast]
  );

  const saveUserProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (isWebModificationLocked) {
        showToast('Stock Update in progress — profile edits are temporarily locked.', 'info');
        return;
      }
      const merged = { ...userProfile, ...patch };
      setUserProfile(merged);
      if (auth.currentUser && patch.name && patch.name.trim()) {
        await updateProfile(auth.currentUser, { displayName: patch.name.trim() }).catch(() => {});
      }
      if (merged.isSignedIn && merged.uid && isUserVerified) {
        await firestoreService.saveUserPreferences(merged.uid, merged.name, recentlyViewedIds);
        await firestoreService.saveUserPrivateInfo(merged.uid, merged);
      }
      showToast('Profile details saved securely.', 'success');
    },
    [isWebModificationLocked, userProfile, isUserVerified, recentlyViewedIds, showToast]
  );

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setUserProfile(EMPTY_USER);
    setAddresses([]);
    setOrders([]);
    setReturnsList([]);
    setNotifications([]);
    setUserSupportTickets([]);
    showToast('Signed out of SWARGRANI.', 'info');
  }, [showToast]);

  const value: StoreContextValue = {
    authReady,
    productsLoading,
    productsError,
    isUsingSeedFallback,
    products,
    publishedProducts,
    blogs,
    publishedBlogs,
    seoStatus,
    triggerSitemapRefresh,
    inventoryVariants,
    getVariantStock,
    seedDatabaseNow,
    activeView,
    navigateToHome,
    navigateToCategory,
    navigateToProduct,
    navigateToBlogs,
    navigateToBlogPost,
    navigateToWholesaleInfo,
    navigateToAbout,
    navigateToContact,
    navigateToPolicy,
    navigateToAuth,
    navigateToCheckout,
    navigateToDashboard,
    navigateToAdminLogin,
    navigateToAdmin,
    storeSettings,
    isStockUpdateMode,
    publishedBanners,
    canAccessSection,
    logAdminActivity,
    bag,
    bagCount,
    bagOriginalSubtotalInr,
    bagSubtotalInr,
    bagProductSavingsInr,
    appliedCoupon,
    couponDiscountInr,
    shippingFeeInr,
    finalTotalInr,
    applyCouponCode,
    removeCoupon,
    addToBag,
    updateBagQuantity,
    updateBagVariant,
    removeFromBag,
    clearBag,
    wishlist,
    wishlistIds,
    isWishlisted,
    toggleWishlist,
    recentlyViewedIds,
    recentlyViewedProducts,
    recordProductView,
    isSearchOpen,
    setSearchOpen,
    isBagOpen,
    setBagOpen,
    isWishlistOpen,
    setWishlistOpen,
    isAccountOpen,
    setAccountOpen,
    isMobileMenuOpen,
    setMobileMenuOpen,
    quickViewProduct,
    setQuickViewProduct,
    activePolicy,
    setActivePolicy,
    userProfile,
    isUserVerified,
    addresses,
    orders,
    returnsList,
    notifications,
    userSupportTickets,
    googleAuthLoading,
    signInWithGoogle,
    registerWithEmailPassword,
    loginWithEmailPassword,
    sendPasswordReset,
    resendVerificationEmail,
    refreshAuthUser,
    sendPhoneOtp,
    verifyPhoneOtp,
    changeUserPassword,
    saveUserProfile,
    signOutUser,
    sendOrderNotification,
    toast,
    showToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside a StoreProvider');
  }
  return ctx;
}
