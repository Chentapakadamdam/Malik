import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  INITIAL_ADDRESSES,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_MESSAGES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_REMINDERS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
} from '../data/seed';
import {
  deleteStorageImageFile,
  isSupabaseConfigured,
  supabase,
  uploadProductImageFile,
} from '../lib/supabase';

const ADMIN_STOREFRONT_TAB_KEY = 'am_admin_viewing_storefront';

function isBareRootUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const rawHash = (window.location.hash || '').trim();
  const isRootHash = rawHash === '' || rawHash === '#' || rawHash === '#/';
  const search = window.location.search || '';
  return isRootHash && !search.includes('auth_redirect=');
}

function isAdminPreviewingStorefront(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(ADMIN_STOREFRONT_TAB_KEY) === '1';
  } catch {
    return false;
  }
}

function setAdminPreviewingStorefront(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.sessionStorage.setItem(ADMIN_STOREFRONT_TAB_KEY, '1');
    } else {
      window.sessionStorage.removeItem(ADMIN_STOREFRONT_TAB_KEY);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}
import {
  clearCartDb,
  deleteCartItemDb,
  fetchAdminDashboardData,
  fetchCatalogFromSupabase,
  fetchCustomerData,
  fetchMyProfile,
  fetchStoreSettingsFromSupabase,
  insertProductImageDb,
  migrateExistingCatalogToSupabase,
  saveStoreSettingsToSupabase,
  setWishlistDb,
  syncCartItemDb,
  upsertCategoryDb,
  upsertProductDb,
  verifyIsAdminRpc,
} from '../lib/supabaseData';
import {
  logAdminActivity,
  markCartOrderCompletedDb,
  trackCartEventDb,
} from '../lib/adminOpsData';
import type {
  Address,
  AppRoute,
  CartItem,
  Category,
  ContactMessage,
  Coupon,
  Customer,
  GiftOccasion,
  GiftReminder,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductImageRecord,
  Review,
  StoreSettings,
  Subcategory,
  ToastMessage,
  WrappingOption,
} from '../types/store';

const STORAGE_KEY = 'alder_moss_store_v3_supabase';

interface PersistedState {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  productImages: ProductImageRecord[];
  customers: Customer[];
  addresses: Address[];
  reminders: GiftReminder[];
  orders: Order[];
  reviews: Review[];
  coupons: Coupon[];
  messages: ContactMessage[];
  cart: CartItem[];
  wishlist: string[];
  appliedCouponCode: string | null;
  wrappingOption: WrappingOption;
  newsletterEmails: string[];
}

export interface AdminUser {
  id: string;
  email: string;
  role: 'admin';
  name: string;
}

export type AuthActionResult = {
  ok: boolean;
  message: string;
  needsConfirmation?: boolean;
  isAdmin?: boolean;
};

function loadState(): PersistedState {
  const defaults: PersistedState = {
    settings: INITIAL_SETTINGS,
    categories: INITIAL_CATEGORIES,
    products: INITIAL_PRODUCTS,
    productImages: [],
    customers: [],
    addresses: INITIAL_ADDRESSES,
    reminders: INITIAL_REMINDERS,
    orders: isSupabaseConfigured ? [] : INITIAL_ORDERS,
    reviews: INITIAL_REVIEWS,
    coupons: INITIAL_COUPONS,
    messages: INITIAL_MESSAGES,
    cart: [],
    wishlist: [],
    appliedCouponCode: null,
    wrappingOption: 'standard_linen',
    newsletterEmails: [],
  };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState> & Record<string, unknown>;
    delete parsed.isAdminSignedIn;
    delete parsed.currentCustomerId;

    return {
      ...defaults,
      ...parsed,
      settings: {
        ...INITIAL_SETTINGS,
        ...(parsed.settings || {}),
        currency:
          typeof parsed.settings?.currency === 'string' && parsed.settings.currency.trim()
            ? parsed.settings.currency.trim().toUpperCase()
            : INITIAL_SETTINGS.currency,
        enabledPaymentMethods:
          Array.isArray(parsed.settings?.enabledPaymentMethods) &&
          parsed.settings.enabledPaymentMethods.length > 0
            ? parsed.settings.enabledPaymentMethods
            : INITIAL_SETTINGS.enabledPaymentMethods,
      },
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : defaults.categories,
      products:
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : defaults.products,
      productImages: Array.isArray(parsed.productImages)
        ? parsed.productImages
        : defaults.productImages,
      // Never hydrate customer directory or orders when Supabase is active
      customers: isSupabaseConfigured
        ? []
        : Array.isArray(parsed.customers)
          ? parsed.customers.filter((c) => c && c.role === 'customer')
          : [],
      orders: isSupabaseConfigured
        ? []
        : Array.isArray(parsed.orders)
          ? parsed.orders
          : defaults.orders,
      addresses: Array.isArray(parsed.addresses) ? parsed.addresses : defaults.addresses,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : defaults.reminders,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : defaults.reviews,
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : defaults.coupons,
      messages: Array.isArray(parsed.messages) ? parsed.messages : defaults.messages,
      cart: Array.isArray(parsed.cart) ? parsed.cart : defaults.cart,
      wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : defaults.wishlist,
      newsletterEmails: Array.isArray(parsed.newsletterEmails)
        ? parsed.newsletterEmails
        : defaults.newsletterEmails,
    };
  } catch {
    return defaults;
  }
}

export function routeToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'shop': {
      const p = new URLSearchParams();
      if (route.category) p.set('category', route.category);
      if (route.subcategory) p.set('subcategory', route.subcategory);
      if (route.occasion) p.set('occasion', route.occasion);
      if (route.q) p.set('q', route.q);
      const qs = p.toString();
      return qs ? `#/shop?${qs}` : '#/shop';
    }
    case 'categories':
      return '#/categories';
    case 'product':
      return `#/product/${encodeURIComponent(route.slug)}`;
    case 'cart':
      return '#/cart';
    case 'checkout':
      return '#/checkout';
    case 'order-confirmed':
      return `#/order-confirmed/${encodeURIComponent(route.orderNumber)}`;
    case 'about':
      return '#/about';
    case 'gifting':
      return '#/gifting';
    case 'journal':
      return route.slug ? `#/journal/${encodeURIComponent(route.slug)}` : '#/journal';
    case 'faq':
      return '#/faq';
    case 'contact':
      return '#/contact';
    case 'policy':
      return `#/policy/${route.section}`;
    case 'account':
      return route.tab ? `#/account/${route.tab}` : '#/account';
    case 'admin':
      return route.tab ? `#/admin/${route.tab}` : '#/admin';
  }
}

export function parseHash(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '');
  if (!cleaned) return { page: 'home' };

  const [pathPart, queryPart] = cleaned.split('?');
  const segs = pathPart.split('/').filter(Boolean);
  const params = new URLSearchParams(queryPart || '');

  switch (segs[0]) {
    case 'shop':
      return {
        page: 'shop',
        category: params.get('category') || undefined,
        subcategory: params.get('subcategory') || undefined,
        occasion: (params.get('occasion') as GiftOccasion) || undefined,
        q: params.get('q') || undefined,
      };
    case 'categories':
      return { page: 'categories' };
    case 'product':
      return segs[1] ? { page: 'product', slug: decodeURIComponent(segs[1]) } : { page: 'shop' };
    case 'cart':
      return { page: 'cart' };
    case 'checkout':
      return { page: 'checkout' };
    case 'order-confirmed':
      return segs[1]
        ? { page: 'order-confirmed', orderNumber: decodeURIComponent(segs[1]) }
        : { page: 'home' };
    case 'about':
      return { page: 'about' };
    case 'gifting':
      return { page: 'gifting' };
    case 'journal':
      return { page: 'journal', slug: segs[1] ? decodeURIComponent(segs[1]) : undefined };
    case 'faq':
      return { page: 'faq' };
    case 'contact':
      return { page: 'contact' };
    case 'policy': {
      const sec = segs[1];
      if (sec === 'terms' || sec === 'shipping' || sec === 'privacy') {
        return { page: 'policy', section: sec };
      }
      return { page: 'policy', section: 'privacy' };
    }
    case 'account':
      return { page: 'account', tab: segs[1] || 'overview' };
    case 'admin':
      return { page: 'admin', tab: segs[1] || 'overview' };
    default:
      return { page: 'home' };
  }
}

interface PlaceOrderInput {
  fullName: string;
  email: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  shippingMethod: 'standard' | 'express';
  paymentMethod: PaymentMethod;
  orderGiftMessage?: string;
}

interface CartTotals {
  itemCount: number;
  subtotal: number;
  discount: number;
  shippingStandard: number;
  shippingExpress: number;
  wrappingCost: number;
  freeShippingUnlocked: boolean;
  amountToFreeShipping: number;
  appliedCoupon: Coupon | null;
  estimatedTax: number;
}

interface StoreContextValue {
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  state: PersistedState;
  supabaseReady: boolean;
  authLoading: boolean;
  passwordRecoveryMode: boolean;
  recoveryError: string;
  clearRecoveryError: () => void;
  supabaseCatalogLoaded: boolean;
  currentCustomer: Customer | null;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  announcementDismissed: boolean;
  dismissAnnouncement: () => void;
  toasts: ToastMessage[];
  showToast: (text: string, tone?: 'default' | 'success' | 'error') => void;
  dismissToast: (id: string) => void;

  // Cart & wishlist
  cartTotals: CartTotals;
  addToCart: (
    product: Product,
    options?: {
      variantId?: string;
      quantity?: number;
      personalizationText?: string;
      giftNote?: string;
      openDrawer?: boolean;
    }
  ) => void;
  updateCartQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  setWrappingOption: (option: WrappingOption) => void;
  applyCoupon: (code: string) => { ok: boolean; message: string };
  removeCoupon: () => void;
  toggleWishlist: (productId: string) => void;
  placeOrder: (input: PlaceOrderInput) => Promise<Order | null>;
  reorderItems: (order: Order) => void;

  // Customer auth & dashboard (Supabase Auth)
  signInCustomer: (email: string, password: string) => Promise<AuthActionResult>;
  registerCustomer: (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    address?: string;
  }) => Promise<AuthActionResult>;
  signOutCustomer: () => Promise<void>;
  sendPasswordReset: (email: string, target?: 'account' | 'admin') => Promise<AuthActionResult>;
  completePasswordReset: (newPassword: string) => Promise<AuthActionResult>;
  updateCustomerProfile: (
    updates: Partial<
      Pick<
        Customer,
        'name' | 'phone' | 'address' | 'city' | 'state' | 'postalCode' | 'country' | 'newsletterOptIn'
      >
    >
  ) => Promise<void>;
  saveAddress: (address: Omit<Address, 'id' | 'customerId'> & { id?: string }) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  saveReminder: (rem: Omit<GiftReminder, 'id' | 'customerId'> & { id?: string }) => void;
  deleteReminder: (id: string) => void;
  cancelCustomerOrder: (orderId: string) => Promise<void>;

  // Reviews, contact, newsletter
  submitReview: (data: {
    productId: string;
    authorName: string;
    location: string;
    rating: number;
    title: string;
    comment: string;
  }) => void;
  submitContactMessage: (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'status'>) => void;
  subscribeNewsletter: (email: string) => { ok: boolean; message: string };

  // Admin auth & Supabase management
  isAdminAuthenticated: boolean;
  adminUser: AdminUser | null;
  signInAdmin: (email: string, password: string) => Promise<AuthActionResult>;
  signOutAdmin: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
  migrateCatalogToSupabase: (onProgress?: (msg: string) => void) => Promise<AuthActionResult>;
  uploadAndAttachProductImage: (
    productId: string,
    file: File,
    altText?: string,
    isPrimary?: boolean
  ) => Promise<ProductImageRecord | null>;
  deleteProductImageRecord: (imageId: string, storagePath: string, productId: string) => Promise<void>;
  setPrimaryProductImage: (imageId: string, productId: string) => Promise<void>;

  saveProduct: (
    product: Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'> & { id?: string }
  ) => Promise<string | null>;
  deleteProduct: (id: string) => Promise<void>;
  duplicateProduct: (id: string) => Promise<void>;
  adjustProductStock: (id: string, nextStock: number) => Promise<void>;
  saveCategory: (cat: Omit<Category, 'id'> & { id?: string }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addSubcategory: (categoryId: string, sub: Omit<Subcategory, 'id'>) => Promise<void>;
  updateSubcategory: (categoryId: string, sub: Subcategory) => Promise<void>;
  deleteSubcategory: (categoryId: string, subId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingNumber?: string) => Promise<void>;
  updateCustomerNote: (customerId: string, note: string) => Promise<void>;
  saveCoupon: (coupon: Omit<Coupon, 'id' | 'usageCount'> & { id?: string }) => void;
  deleteCoupon: (id: string) => void;
  toggleCouponActive: (id: string) => void;
  updateReviewModeration: (reviewId: string, status: Review['status'], studioReply?: string) => void;
  deleteReview: (reviewId: string) => void;
  updateMessageStatus: (messageId: string, status: ContactMessage['status']) => void;
  deleteMessage: (messageId: string) => void;
  updateSettings: (
    settings: StoreSettings,
    options?: { previousLogoStoragePath?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  uploadStoreLogo: (file: File) => Promise<{ ok: boolean; url?: string; storagePath?: string; message: string }>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return { page: 'home' };
    const authRedirect = new URLSearchParams(window.location.search).get('auth_redirect');
    if (authRedirect === 'admin-reset-password') {
      return { page: 'admin', tab: 'reset-password' };
    }
    if (authRedirect === 'reset-password') {
      return { page: 'account', tab: 'reset-password' };
    }
    return parseHash(window.location.hash);
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Auth & Supabase state (role verified directly against Supabase profiles table / is_admin RPC)
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const [currentProfile, setCurrentProfile] = useState<Customer | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [supabaseCatalogLoaded, setSupabaseCatalogLoaded] = useState(false);
  const authHydrationSeqRef = useRef(0);
  const lastUserIdRef = useRef<string | null>(null);
  const currentProfileRef = useRef<Customer | null>(null);
  const adminSignInInProgressRef = useRef(false);

  useEffect(() => {
    currentProfileRef.current = currentProfile;
  }, [currentProfile]);

  const showToast = useCallback(
    (text: string, tone: 'default' | 'success' | 'error' = 'default') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist non-sensitive storefront preferences & guest cart to localStorage
  useEffect(() => {
    try {
      const toStore = isSupabaseConfigured
        ? {
            ...state,
            customers: [],
            orders: [],
          }
        : state;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Listen to hash route changes (ignore Supabase OAuth/recovery token hash fragments)
  useEffect(() => {
    const onHash = () => {
      const rawHash = window.location.hash || '';
      if (
        rawHash.includes('access_token=') ||
        rawHash.includes('refresh_token=') ||
        rawHash.includes('type=recovery') ||
        rawHash.includes('error_description=')
      ) {
        return;
      }
      const parsed = parseHash(rawHash);
      setRoute(parsed);
      if (parsed.page === 'account' && parsed.tab === 'reset-password') {
        setPasswordRecoveryMode(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    if (currentProfileRef.current?.role === 'admin') {
      setAdminPreviewingStorefront(next.page !== 'admin');
    }
    const hash = routeToHash(next);
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(next);
    }
    setSearchOpen(false);
    setCartOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load public catalog & store settings from Supabase if configured & populated
  const refreshPublicCatalog = useCallback(async () => {
    if (!supabase) return;
    try {
      const [catalogRes, remoteSettings] = await Promise.all([
        fetchCatalogFromSupabase().catch(() => null),
        fetchStoreSettingsFromSupabase().catch(() => null),
      ]);

      if (catalogRes && catalogRes.hasData) {
        setState((prev) => ({
          ...prev,
          settings: remoteSettings ? { ...prev.settings, ...remoteSettings } : prev.settings,
          categories: catalogRes.categories.length > 0 ? catalogRes.categories : prev.categories,
          products: catalogRes.products.length > 0 ? catalogRes.products : prev.products,
          productImages: catalogRes.images,
        }));
        setSupabaseCatalogLoaded(true);
      } else {
        if (remoteSettings) {
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, ...remoteSettings },
          }));
        }
        setSupabaseCatalogLoaded(false);
      }
    } catch {
      // Keep bundled catalog visible if tables are not migrated yet
      setSupabaseCatalogLoaded(false);
    }
  }, []);

  // Load admin data (all customers, orders, images) strictly when verified profile.role === 'admin'
  const refreshAdminData = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) return;
      const profile = await fetchMyProfile(userData.user.id);
      const isAdmin = profile?.role === 'admin' || (await verifyIsAdminRpc());
      if (!isAdmin) return;

      const [catalogRes, adminRes, remoteSettings] = await Promise.all([
        fetchCatalogFromSupabase(),
        fetchAdminDashboardData(),
        fetchStoreSettingsFromSupabase().catch(() => null),
      ]);
      setState((prev) => ({
        ...prev,
        settings: remoteSettings ? { ...prev.settings, ...remoteSettings } : prev.settings,
        categories: catalogRes.categories.length > 0 ? catalogRes.categories : prev.categories,
        products: catalogRes.products.length > 0 ? catalogRes.products : prev.products,
        productImages: adminRes.images,
        customers: adminRes.customers,
        orders: adminRes.orders,
      }));
      if (catalogRes.hasData) setSupabaseCatalogLoaded(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh admin data.', 'error');
    }
  }, [showToast]);

  // Hydrate profile & private customer data for an authenticated Supabase session
  // Returns resolved Customer | null, or undefined if superseded by a newer hydration.
  const hydrateSessionUser = useCallback(
    async (session: Session | null): Promise<Customer | null | undefined> => {
      const seq = ++authHydrationSeqRef.current;
      const prevUserId = lastUserIdRef.current;

      if (!session || !supabase) {
        lastUserIdRef.current = null;
        setAdminPreviewingStorefront(false);
        setAuthSession(null);
        setCurrentProfile(null);
        if (isSupabaseConfigured && prevUserId) {
          setState((prev) => ({
            ...prev,
            cart: [],
            wishlist: [],
            appliedCouponCode: null,
            customers: [],
            orders: [],
          }));
        } else if (isSupabaseConfigured) {
          setState((prev) => ({
            ...prev,
            customers: [],
            orders: [],
          }));
        }
        return null;
      }

      const nextUserId = session.user.id;
      const switchedUser = prevUserId !== null && prevUserId !== nextUserId;
      lastUserIdRef.current = nextUserId;
      setAuthSession(session);

      if (switchedUser) {
        setState((prev) => ({
          ...prev,
          cart: [],
          wishlist: [],
          appliedCouponCode: null,
          customers: [],
          orders: [],
        }));
      }

      const fetchedProfile = await fetchMyProfile(nextUserId);
      if (seq !== authHydrationSeqRef.current) return undefined;

      // Cross-check the authoritative PostgreSQL public.is_admin() function so a
      // transient profile SELECT hiccup never downgrades an authenticated admin to 'customer'
      // and triggers an accidental redirect away from the Admin Dashboard.
      let confirmedAdmin = fetchedProfile?.role === 'admin';
      if (!confirmedAdmin) {
        confirmedAdmin = await verifyIsAdminRpc();
        if (seq !== authHydrationSeqRef.current) return undefined;
      }

      const email = (session.user.email || '').trim().toLowerCase();
      const meta = (session.user.user_metadata || {}) as Record<string, unknown>;
      const prevProfile = currentProfileRef.current;

      if (
        !fetchedProfile &&
        !confirmedAdmin &&
        prevProfile?.id === nextUserId &&
        prevProfile.role === 'admin'
      ) {
        return prevProfile;
      }

      const resolvedRole: Customer['role'] = confirmedAdmin ? 'admin' : 'customer';
      const profile: Customer = fetchedProfile
        ? { ...fetchedProfile, role: resolvedRole }
        : {
            id: nextUserId,
            name:
              (typeof meta.name === 'string' && meta.name.trim()) ||
              email.split('@')[0] ||
              (confirmedAdmin ? 'Studio Owner' : 'Customer'),
            email,
            phone: typeof meta.phone === 'string' ? meta.phone.trim() : '',
            address: typeof meta.address === 'string' ? meta.address.trim() : '',
            country: 'Pakistan',
            joinedAt: (session.user.created_at || new Date().toISOString()).slice(0, 10),
            role: resolvedRole,
            newsletterOptIn: true,
          };

      setCurrentProfile(profile);

      if (profile.role === 'admin') {
        try {
          const [catalogRes, adminRes] = await Promise.all([
            fetchCatalogFromSupabase(),
            fetchAdminDashboardData(),
          ]);
          if (seq !== authHydrationSeqRef.current) return undefined;
          setState((prev) => ({
            ...prev,
            categories: catalogRes.categories.length > 0 ? catalogRes.categories : prev.categories,
            products: catalogRes.products.length > 0 ? catalogRes.products : prev.products,
            productImages: adminRes.images,
            customers: adminRes.customers,
            orders: adminRes.orders,
          }));
          if (catalogRes.hasData) setSupabaseCatalogLoaded(true);
        } catch {
          // Ignore if schema migration has not been executed yet
        }
        return profile;
      }

      // Regular customer: load strictly their own cart, wishlist, and orders
      try {
        const custData = await fetchCustomerData(nextUserId);
        if (seq !== authHydrationSeqRef.current) return undefined;
        setState((prev) => ({
          ...prev,
          cart:
            switchedUser || prevUserId === nextUserId
              ? custData.cart
              : custData.cart.length > 0
                ? custData.cart
                : prev.cart,
          wishlist:
            switchedUser || prevUserId === nextUserId
              ? custData.wishlist
              : custData.wishlist.length > 0
                ? custData.wishlist
                : prev.wishlist,
          orders: custData.orders,
        }));
      } catch {
        // Ignore if schema migration has not been executed yet
      }
      return profile;
    },
    []
  );

  // Boot Supabase session listener + catalog load + auth redirect handling
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    let bootComplete = false;

    const redirectAdminIfBareRoot = (profile: Customer | null | undefined) => {
      if (!profile || profile.role !== 'admin') return;
      if (!isBareRootUrl() || isAdminPreviewingStorefront()) return;
      const url = new URL(window.location.href);
      window.history.replaceState({}, '', `${url.pathname}${url.search}#/admin/overview`);
      setRoute({ page: 'admin', tab: 'overview' });
    };

    const applyAuthRedirectParam = (hasSession: boolean): boolean => {
      const url = new URL(window.location.href);
      const authRedirect = url.searchParams.get('auth_redirect');
      const rawHash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
      const hashParams = new URLSearchParams(rawHash);
      const errDesc =
        hashParams.get('error_description') || url.searchParams.get('error_description') || '';
      const errCode = hashParams.get('error_code') || url.searchParams.get('error_code') || '';
      const hasRecoveryError = Boolean(errDesc || hashParams.get('error') || url.searchParams.get('error'));

      if (!authRedirect && !hasRecoveryError) return false;

      if (hasRecoveryError) {
        const readableError = errDesc
          ? decodeURIComponent(errDesc.replace(/\+/g, ' '))
          : errCode === 'otp_expired'
            ? 'This password reset link has expired or was already used.'
            : 'This password reset link is invalid or has expired.';
        setRecoveryError(`${readableError} Please request a new reset link below.`);
        setPasswordRecoveryMode(false);
      }

      url.searchParams.delete('auth_redirect');
      url.searchParams.delete('error');
      url.searchParams.delete('error_code');
      url.searchParams.delete('error_description');

      const nextHash =
        authRedirect === 'admin-reset-password'
          ? '#/admin/reset-password'
          : authRedirect === 'reset-password'
            ? '#/account/reset-password'
            : authRedirect === 'account'
              ? '#/account/overview'
              : hasRecoveryError
                ? url.hash.startsWith('#/admin')
                  ? '#/admin/reset-password'
                  : '#/account/reset-password'
                : url.hash;

      window.history.replaceState({}, '', `${url.pathname}${url.search}${nextHash}`);

      if (authRedirect === 'admin-reset-password') {
        if (!hasRecoveryError && hasSession) {
          setRecoveryError('');
          setPasswordRecoveryMode(true);
        }
        setRoute({ page: 'admin', tab: 'reset-password' });
      } else if (authRedirect === 'reset-password') {
        if (!hasRecoveryError && hasSession) {
          setRecoveryError('');
          setPasswordRecoveryMode(true);
        }
        setRoute({ page: 'account', tab: 'reset-password' });
      } else if (authRedirect === 'account' && hasSession) {
        setRoute({ page: 'account', tab: 'overview' });
      } else if (hasRecoveryError) {
        setRoute(
          nextHash === '#/admin/reset-password'
            ? { page: 'admin', tab: 'reset-password' }
            : { page: 'account', tab: 'reset-password' }
        );
      }
      return true;
    };

    // Load public catalog concurrently without blocking auth/session restoration
    void refreshPublicCatalog();

    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const restoredProfile = await hydrateSessionUser(data.session);
        if (!mounted) return;
        const handledRedirectParam = applyAuthRedirectParam(Boolean(data.session));
        if (!handledRedirectParam) {
          redirectAdminIfBareRoot(restoredProfile ?? currentProfileRef.current);
        }
      } finally {
        bootComplete = true;
        if (mounted) setAuthLoading(false);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        const isAdminRecovery =
          window.location.search.includes('auth_redirect=admin-reset-password') ||
          window.location.hash.startsWith('#/admin');
        setPasswordRecoveryMode(true);
        setRoute(
          isAdminRecovery
            ? { page: 'admin', tab: 'reset-password' }
            : { page: 'account', tab: 'reset-password' }
        );
      }
      if (event === 'INITIAL_SESSION' && !bootComplete) {
        return;
      }
      if (event === 'SIGNED_OUT') {
        setAdminPreviewingStorefront(false);
      }
      // Defer async profile fetch outside callback to avoid auth lock contention
      // Skip while signInAdmin is actively verifying and committing the admin session
      window.setTimeout(() => {
        if (!mounted || adminSignInInProgressRef.current) return;
        void (async () => {
          const resolved = await hydrateSessionUser(session);
          if (!mounted) return;
          if (event === 'SIGNED_IN') {
            redirectAdminIfBareRoot(resolved);
          }
        })();
      }, 0);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrateSessionUser, refreshPublicCatalog]);

  const currentCustomer = useMemo(() => {
    if (!authSession || !currentProfile) return null;
    if (currentProfile.role === 'admin') return null;
    return currentProfile;
  }, [authSession, currentProfile]);

  const isAdminAuthenticated = Boolean(
    isSupabaseConfigured && authSession && currentProfile && currentProfile.role === 'admin'
  );

  const adminUser = useMemo<AdminUser | null>(() => {
    if (!isAdminAuthenticated || !currentProfile) return null;
    return {
      id: currentProfile.id,
      email: currentProfile.email,
      role: 'admin',
      name: currentProfile.name || 'Studio Owner',
    };
  }, [isAdminAuthenticated, currentProfile]);

  const requireAdminRole = useCallback((): boolean => {
    if (!isSupabaseConfigured || !supabase) {
      showToast('Connect Supabase environment variables first.', 'error');
      return false;
    }
    if (!authSession || !currentProfile || currentProfile.role !== 'admin') {
      showToast('Store owner admin access required.', 'error');
      return false;
    }
    return true;
  }, [authSession, currentProfile, showToast]);

  const cartTotals = useMemo<CartTotals>(() => {
    const itemCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = state.cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    const appliedCoupon =
      state.appliedCouponCode
        ? state.coupons.find(
            (c) =>
              c.code.toUpperCase() === state.appliedCouponCode!.toUpperCase() &&
              c.active &&
              subtotal >= c.minOrder
          ) || null
        : null;

    let discount = 0;
    if (appliedCoupon) {
      if (appliedCoupon.type === 'percent') {
        discount = Math.round((subtotal * appliedCoupon.value) / 100);
      } else if (appliedCoupon.type === 'fixed') {
        discount = Math.min(subtotal, Math.round(appliedCoupon.value));
      }
    }

    const freeShipByCoupon = appliedCoupon?.type === 'free_shipping';
    const freeShippingUnlocked =
      subtotal >= state.settings.freeShippingThreshold || freeShipByCoupon;
    const amountToFreeShipping = Math.max(0, state.settings.freeShippingThreshold - subtotal);
    const shippingStandard =
      subtotal === 0 ? 0 : freeShippingUnlocked ? 0 : state.settings.standardShippingRate;
    const shippingExpress = subtotal === 0 ? 0 : state.settings.expressShippingRate;
    const wrappingCost =
      subtotal > 0 && state.wrappingOption === 'keepsake_box'
        ? state.settings.keepsakeBoxPrice
        : 0;
    const taxable = Math.max(0, subtotal - discount);
    const estimatedTax = Math.round(taxable * (state.settings.taxRatePercent / 100));

    return {
      itemCount,
      subtotal,
      discount,
      shippingStandard,
      shippingExpress,
      wrappingCost,
      freeShippingUnlocked,
      amountToFreeShipping,
      appliedCoupon,
      estimatedTax,
    };
  }, [state.cart, state.appliedCouponCode, state.coupons, state.settings, state.wrappingOption]);

  // Debounced privacy-safe cart activity tracking for Abandoned Cart Analytics
  useEffect(() => {
    if (!supabase || !supabaseCatalogLoaded || state.cart.length === 0) return;
    const timer = window.setTimeout(() => {
      const snapshots = state.cart.map((item) => {
        const prod = state.products.find((p) => p.id === item.productId);
        return {
          productId: item.productId,
          name: prod?.name || item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        };
      });
      const cartValue = state.cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      void trackCartEventDb(snapshots, cartValue, false);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [state.cart, state.products, supabaseCatalogLoaded]);

  const addToCart = useCallback(
    (
      product: Product,
      options?: {
        variantId?: string;
        quantity?: number;
        personalizationText?: string;
        giftNote?: string;
        openDrawer?: boolean;
      }
    ) => {
      const qty = Math.max(1, options?.quantity ?? 1);
      const variant =
        product.variants.find((v) => v.id === options?.variantId) || product.variants[0];
      const unitPrice = product.price + (variant?.priceDelta ?? 0);
      const pText = options?.personalizationText?.trim() || '';
      const gNote = options?.giftNote?.trim() || '';
      const key = `${product.id}::${variant?.id || 'default'}::${pText}::${gNote}`;

      let persistedItem: CartItem | null = null;
      setState((prev) => {
        const existing = prev.cart.find((item) => item.key === key);
        const nextItem: CartItem = existing
          ? { ...existing, quantity: Math.min(product.stock || 99, existing.quantity + qty) }
          : {
              key,
              productId: product.id,
              variantId: variant?.id,
              variantLabel: variant?.label,
              quantity: Math.min(product.stock || 99, qty),
              unitPrice,
              personalizationText: pText || undefined,
              giftNote: gNote || undefined,
            };
        persistedItem = nextItem;
        const nextCart = existing
          ? prev.cart.map((item) => (item.key === key ? nextItem : item))
          : [...prev.cart, nextItem];
        return { ...prev, cart: nextCart };
      });

      if (authSession?.user?.id && supabase && supabaseCatalogLoaded && persistedItem) {
        void syncCartItemDb(authSession.user.id, persistedItem).catch(() => {});
      }

      if (options?.openDrawer !== false) {
        setCartOpen(true);
      } else {
        showToast(`Added "${product.name}" to your bag`, 'success');
      }
    },
    [authSession, supabaseCatalogLoaded, showToast]
  );

  const updateCartQuantity = useCallback(
    (key: string, quantity: number) => {
      let updatedItem: CartItem | null = null;
      setState((prev) => {
        if (quantity <= 0) {
          return { ...prev, cart: prev.cart.filter((i) => i.key !== key) };
        }
        return {
          ...prev,
          cart: prev.cart.map((i) => {
            if (i.key !== key) return i;
            const prod = prev.products.find((p) => p.id === i.productId);
            const cap = prod?.stock ?? 99;
            updatedItem = { ...i, quantity: Math.min(cap, quantity) };
            return updatedItem;
          }),
        };
      });

      if (authSession?.user?.id && supabase && supabaseCatalogLoaded) {
        if (quantity <= 0) {
          void deleteCartItemDb(authSession.user.id, key).catch(() => {});
        } else if (updatedItem) {
          void syncCartItemDb(authSession.user.id, updatedItem).catch(() => {});
        }
      }
    },
    [authSession, supabaseCatalogLoaded]
  );

  const removeFromCart = useCallback(
    (key: string) => {
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((i) => i.key !== key),
      }));
      if (authSession?.user?.id && supabase && supabaseCatalogLoaded) {
        void deleteCartItemDb(authSession.user.id, key).catch(() => {});
      }
    },
    [authSession, supabaseCatalogLoaded]
  );

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [], appliedCouponCode: null }));
    if (authSession?.user?.id && supabase && supabaseCatalogLoaded) {
      void clearCartDb(authSession.user.id).catch(() => {});
    }
  }, [authSession, supabaseCatalogLoaded]);

  const setWrappingOption = useCallback((option: WrappingOption) => {
    setState((prev) => ({ ...prev, wrappingOption: option }));
  }, []);

  const applyCoupon = useCallback(
    (codeInput: string): { ok: boolean; message: string } => {
      const code = codeInput.trim().toUpperCase();
      if (!code) return { ok: false, message: 'Enter a promo code first.' };
      const found = state.coupons.find((c) => c.code.toUpperCase() === code);
      if (!found || !found.active) {
        return { ok: false, message: `Code "${code}" is not active or does not exist.` };
      }
      if (found.expiresAt && new Date(found.expiresAt).getTime() < Date.now()) {
        return { ok: false, message: `Code "${code}" has expired.` };
      }
      if (cartTotals.subtotal < found.minOrder) {
        return {
          ok: false,
          message: `Add PKR ${Math.round(found.minOrder - cartTotals.subtotal).toLocaleString('en-US')} more to use ${code}.`,
        };
      }
      setState((prev) => ({ ...prev, appliedCouponCode: found.code }));
      return { ok: true, message: `Applied ${found.code}: ${found.description}` };
    },
    [state.coupons, cartTotals.subtotal]
  );

  const removeCoupon = useCallback(() => {
    setState((prev) => ({ ...prev, appliedCouponCode: null }));
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const exists = state.wishlist.includes(productId);
      const prod = state.products.find((p) => p.id === productId);
      setState((prev) => ({
        ...prev,
        wishlist: exists
          ? prev.wishlist.filter((id) => id !== productId)
          : [productId, ...prev.wishlist],
      }));
      showToast(
        exists
          ? `Removed ${prod?.name || 'item'} from wishlist`
          : `Saved ${prod?.name || 'item'} to wishlist`
      );
      if (authSession?.user?.id && supabase && supabaseCatalogLoaded) {
        void setWishlistDb(authSession.user.id, productId, !exists).catch(() => {});
      }
    },
    [state.wishlist, state.products, authSession, supabaseCatalogLoaded, showToast]
  );

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<Order | null> => {
      if (state.cart.length === 0) return null;

      const shippingCost =
        input.shippingMethod === 'express'
          ? cartTotals.shippingExpress
          : cartTotals.shippingStandard;
      const wrappingCost = cartTotals.wrappingCost;
      const total = Math.round(
        cartTotals.subtotal -
          cartTotals.discount +
          shippingCost +
          wrappingCost +
          cartTotals.estimatedTax
      );

      const items = state.cart
        .map((c) => {
          const p = state.products.find((prod) => prod.id === c.productId);
          if (!p) return null;
          return {
            productId: p.id,
            variantId: c.variantId,
            sku: p.sku,
            name: p.name,
            slug: p.slug,
            image: p.images[0] || '',
            variantLabel: c.variantLabel,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            personalizationText: c.personalizationText,
            giftNote: c.giftNote,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const shippingAddress = {
        line1: input.line1.trim(),
        line2: input.line2?.trim() || undefined,
        city: input.city.trim(),
        state: input.state.trim(),
        postalCode: input.postalCode.trim(),
        country: input.country.trim() || 'Pakistan',
      };

      const now = new Date().toISOString();
      let orderId = `ord-${Date.now()}`;
      let orderNumber = `AM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      let finalSubtotal = cartTotals.subtotal;
      let finalDiscount = cartTotals.discount;
      let finalCouponCode = cartTotals.appliedCoupon?.code;
      let finalShippingCost = shippingCost;
      let finalWrappingCost = wrappingCost;
      let finalTax = cartTotals.estimatedTax;
      let finalTotal = total;
      let finalPaymentStatus: Order['paymentStatus'] =
        input.paymentMethod === 'COD' ? 'Pending on Delivery' : 'Pending Payment';
      let finalStatus: OrderStatus = 'Pending';

      if (supabase && supabaseCatalogLoaded) {
        const { data, error } = await supabase.rpc('place_order', {
          p_customer_name: input.fullName.trim(),
          p_customer_email: input.email.trim(),
          p_customer_phone: input.phone.trim(),
          p_shipping_address: shippingAddress,
          p_shipping_method: input.shippingMethod,
          p_wrapping_option: state.wrappingOption,
          p_payment_method: input.paymentMethod,
          p_order_gift_message: input.orderGiftMessage?.trim() || '',
          p_coupon_code: cartTotals.appliedCoupon?.code || '',
          p_items: items.map((it) => ({
            product_id: it.productId,
            variant_id: it.variantId || '',
            variant_label: it.variantLabel || '',
            quantity: it.quantity,
            personalization_text: it.personalizationText || '',
            gift_note: it.giftNote || '',
          })),
        });

        if (error) {
          showToast(error.message || 'Could not place order. Please try again.', 'error');
          return null;
        }

        const result = (data || {}) as {
          id?: string;
          order_number?: string;
          subtotal?: number;
          discount?: number;
          coupon_code?: string | null;
          shipping_cost?: number;
          wrapping_cost?: number;
          tax?: number;
          total?: number;
          payment_status?: Order['paymentStatus'];
          status?: OrderStatus;
        };
        if (result.id) orderId = result.id;
        if (result.order_number) orderNumber = result.order_number;
        if (typeof result.subtotal === 'number') finalSubtotal = result.subtotal;
        if (typeof result.discount === 'number') finalDiscount = result.discount;
        if (result.coupon_code !== undefined) {
          finalCouponCode = result.coupon_code || undefined;
        }
        if (typeof result.shipping_cost === 'number') finalShippingCost = result.shipping_cost;
        if (typeof result.wrapping_cost === 'number') finalWrappingCost = result.wrapping_cost;
        if (typeof result.tax === 'number') finalTax = result.tax;
        if (typeof result.total === 'number') finalTotal = result.total;
        if (result.payment_status) finalPaymentStatus = result.payment_status;
        if (result.status) finalStatus = result.status;
        if (result.id) {
          void markCartOrderCompletedDb(result.id);
        }
      }

      const order: Order = {
        id: orderId,
        orderNumber,
        customerId: authSession?.user?.id || 'guest',
        customerName: input.fullName.trim(),
        customerEmail: input.email.trim(),
        customerPhone: input.phone.trim(),
        shippingAddress,
        items: items.map(({ variantId: _variantId, ...rest }) => rest),
        subtotal: finalSubtotal,
        discount: finalDiscount,
        couponCode: finalCouponCode,
        shippingCost: finalShippingCost,
        shippingMethod: input.shippingMethod,
        wrappingOption: state.wrappingOption,
        wrappingCost: finalWrappingCost,
        tax: finalTax,
        total: finalTotal,
        paymentMethod: input.paymentMethod,
        paymentStatus: finalPaymentStatus,
        orderGiftMessage: input.orderGiftMessage?.trim() || undefined,
        status: finalStatus,
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => {
        const nextProducts = prev.products.map((prod) => {
          const orderedQty = items
            .filter((it) => it.productId === prod.id)
            .reduce((s, it) => s + it.quantity, 0);
          if (orderedQty === 0) return prod;
          return { ...prod, stock: Math.max(0, prod.stock - orderedQty) };
        });

        const nextCoupons = cartTotals.appliedCoupon
          ? prev.coupons.map((c) =>
              c.id === cartTotals.appliedCoupon!.id
                ? { ...c, usageCount: c.usageCount + 1 }
                : c
            )
          : prev.coupons;

        return {
          ...prev,
          orders: [order, ...prev.orders],
          products: nextProducts,
          coupons: nextCoupons,
          cart: [],
          appliedCouponCode: null,
        };
      });

      return order;
    },
    [
      state.cart,
      state.products,
      state.wrappingOption,
      cartTotals,
      authSession,
      supabaseCatalogLoaded,
      showToast,
    ]
  );

  const reorderItems = useCallback(
    (order: Order) => {
      let added = 0;
      setState((prev) => {
        let nextCart = [...prev.cart];
        order.items.forEach((snap) => {
          const prod = prev.products.find((p) => p.id === snap.productId && p.stock > 0);
          if (!prod) return;
          const key = `${prod.id}::reorder::${snap.variantLabel || ''}::`;
          const ex = nextCart.find((i) => i.key === key);
          if (ex) {
            nextCart = nextCart.map((i) =>
              i.key === key ? { ...i, quantity: Math.min(prod.stock, i.quantity + snap.quantity) } : i
            );
          } else {
            nextCart.push({
              key,
              productId: prod.id,
              variantLabel: snap.variantLabel,
              quantity: Math.min(prod.stock, snap.quantity),
              unitPrice: prod.price,
            });
          }
          added += 1;
        });
        return { ...prev, cart: nextCart };
      });
      if (added > 0) {
        setCartOpen(true);
        showToast(`Added ${added} item(s) from ${order.orderNumber} to your bag`, 'success');
      } else {
        showToast('Those items are currently out of stock.', 'error');
      }
    },
    [showToast]
  );

  // Customer Auth (strictly Supabase Auth — no mock fallback)
  const signInCustomer = useCallback(
    async (emailInput: string, passwordInput: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          message:
            'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings → Secrets.',
        };
      }
      const email = emailInput.trim().toLowerCase();
      if (!email || !passwordInput) {
        return { ok: false, message: 'Enter both your email and password.' };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: passwordInput,
      });

      if (error || !data.user || !data.session) {
        return { ok: false, message: error?.message || 'Invalid email or password.' };
      }

      // Keep Customer and Admin authentication separate
      const profile = await fetchMyProfile(data.user.id);
      const isOwnerAdmin = profile?.role === 'admin' || (await verifyIsAdminRpc());
      if (isOwnerAdmin) {
        authHydrationSeqRef.current += 1;
        lastUserIdRef.current = null;
        await supabase.auth.signOut();
        setAuthSession(null);
        setCurrentProfile(null);
        return {
          ok: false,
          message:
            'This account belongs to the Admin Dashboard. Please sign in through the Admin Dashboard.',
        };
      }

      await hydrateSessionUser(data.session);
      showToast('Signed in successfully.', 'success');
      return { ok: true, message: 'Signed in.' };
    },
    [hydrateSessionUser, showToast]
  );

  const registerCustomer = useCallback(
    async (data: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      address?: string;
    }): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          message:
            'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings → Secrets.',
        };
      }
      const email = data.email.trim().toLowerCase();
      const name = data.name.trim();
      if (!name || !email.includes('@')) {
        return { ok: false, message: 'Please enter your full name and a valid email address.' };
      }
      if (data.password.length < 8) {
        return { ok: false, message: 'Password must be at least 8 characters.' };
      }

      const { data: authData, error } = await supabase.auth.signUp({
        email,
        password: data.password,
        options: {
          // Avoid '#' inside emailRedirectTo so Supabase can append auth tokens cleanly
          emailRedirectTo: `${window.location.origin}/?auth_redirect=account`,
          data: {
            name,
            phone: (data.phone || '').trim(),
            address: (data.address || '').trim(),
          },
        },
      });

      if (error) {
        return { ok: false, message: error.message || 'Could not create your account.' };
      }

      // Supabase returns an empty identities array instead of an error for existing emails
      if (
        authData.user &&
        Array.isArray(authData.user.identities) &&
        authData.user.identities.length === 0
      ) {
        return {
          ok: false,
          message: 'An account with this email already exists. Please sign in or reset your password.',
        };
      }

      if (!authData.session) {
        return {
          ok: true,
          needsConfirmation: true,
          message: 'Account created! Please check your email inbox to confirm your account, then sign in.',
        };
      }

      await hydrateSessionUser(authData.session);
      showToast(`Welcome to Alder & Moss, ${name.split(' ')[0]}!`, 'success');
      return { ok: true, message: 'Account created.' };
    },
    [hydrateSessionUser, showToast]
  );

  const signOutCustomer = useCallback(async () => {
    authHydrationSeqRef.current += 1;
    lastUserIdRef.current = null;
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAuthSession(null);
    setCurrentProfile(null);
    setPasswordRecoveryMode(false);
    setState((prev) => ({
      ...prev,
      cart: [],
      wishlist: [],
      appliedCouponCode: null,
      orders: isSupabaseConfigured ? [] : prev.orders,
    }));
    showToast('Signed out');
  }, [showToast]);

  const formatAuthError = useCallback(
    (
      error: { message?: string; status?: number; code?: string } | null | undefined,
      fallback: string,
      isEmailRequest = false
    ): string => {
      const msg = error?.message || '';
      const code = error?.code || '';
      const isRateLimited =
        error?.status === 429 ||
        code === 'over_email_send_rate_limit' ||
        code === 'over_request_rate_limit' ||
        /rate limit|limit exceeded|too many requests|for security purposes/i.test(msg);

      if (isRateLimited) {
        if (isEmailRequest) {
          return 'Email sending limit reached in Supabase Auth. Please wait before trying again instead of resubmitting repeatedly. For immediate access, update your password directly in Supabase Dashboard → Authentication → Users. To stop hitting limits and deliver reliably to Gmail, configure Custom SMTP in Supabase Dashboard → Authentication → SMTP Settings.';
        }
        return 'Too many login attempts right now (Supabase rate limit). Please wait a moment before trying again.';
      }

      return msg || fallback;
    },
    []
  );

  const sendPasswordReset = useCallback(
    async (emailInput: string, target: 'account' | 'admin' = 'account'): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          message: 'Supabase is not configured yet.',
        };
      }
      const email = emailInput.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return { ok: false, message: 'Enter a valid email address.' };
      }
      const redirectParam = target === 'admin' ? 'admin-reset-password' : 'reset-password';
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/?auth_redirect=${redirectParam}`,
      });
      if (error) {
        return {
          ok: false,
          message: formatAuthError(error, 'Unable to send reset email.', true),
        };
      }
      return {
        ok: true,
        message:
          'Reset request accepted by Supabase Auth. If an account exists for that email, check your inbox (and Spam/Junk folder) shortly.',
      };
    },
    [formatAuthError]
  );

  const completePasswordReset = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { ok: false, message: 'Supabase is not configured yet.' };
      }
      if (newPassword.length < 8) {
        return { ok: false, message: 'New password must be at least 8 characters.' };
      }
      const { data: userData, error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, message: error.message || 'Unable to update password.' };
      }
      let isAdmin = currentProfileRef.current?.role === 'admin';
      if (!isAdmin && userData.user?.id) {
        const prof = await fetchMyProfile(userData.user.id);
        isAdmin = prof?.role === 'admin' || (await verifyIsAdminRpc());
        if (isAdmin) {
          const email = (userData.user.email || '').trim().toLowerCase();
          setCurrentProfile(
            prof
              ? { ...prof, role: 'admin' }
              : {
                  id: userData.user.id,
                  name: email.split('@')[0] || 'Studio Owner',
                  email,
                  phone: '',
                  country: 'Pakistan',
                  joinedAt: new Date().toISOString().slice(0, 10),
                  role: 'admin',
                  newsletterOptIn: true,
                }
          );
        }
      }
      setRecoveryError('');
      setPasswordRecoveryMode(false);
      showToast('Password updated successfully.', 'success');
      return { ok: true, message: 'Password updated.', isAdmin };
    },
    [showToast]
  );

  const updateCustomerProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          Customer,
          'name' | 'phone' | 'address' | 'city' | 'state' | 'postalCode' | 'country' | 'newsletterOptIn'
        >
      >
    ) => {
      if (!supabase || !authSession?.user?.id) return;
      const payload: Record<string, unknown> = {};
      if (updates.name !== undefined) payload.name = updates.name.trim();
      if (updates.phone !== undefined) payload.phone = updates.phone.trim();
      if (updates.address !== undefined) payload.address = updates.address.trim();
      if (updates.city !== undefined) payload.city = updates.city.trim();
      if (updates.state !== undefined) payload.state = updates.state.trim();
      if (updates.postalCode !== undefined) payload.postal_code = updates.postalCode.trim();
      if (updates.country !== undefined) payload.country = updates.country.trim();
      if (updates.newsletterOptIn !== undefined)
        payload.newsletter_opt_in = Boolean(updates.newsletterOptIn);

      const { error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', authSession.user.id);

      if (error) {
        showToast(error.message || 'Could not update profile.', 'error');
        return;
      }

      setCurrentProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      showToast('Profile updated', 'success');
    },
    [authSession, showToast]
  );

  const saveAddress = useCallback(
    (address: Omit<Address, 'id' | 'customerId'> & { id?: string }) => {
      if (!currentCustomer) return;
      setState((prev) => {
        const id = address.id || `addr-${Date.now()}`;
        let list = prev.addresses;
        if (address.isDefault) {
          list = list.map((a) =>
            a.customerId === currentCustomer.id ? { ...a, isDefault: false } : a
          );
        }
        const entry: Address = {
          ...address,
          id,
          customerId: currentCustomer.id,
        };
        const exists = list.some((a) => a.id === id);
        return {
          ...prev,
          addresses: exists ? list.map((a) => (a.id === id ? entry : a)) : [entry, ...list],
        };
      });
      showToast(address.id ? 'Address updated' : 'Address saved', 'success');
    },
    [currentCustomer, showToast]
  );

  const deleteAddress = useCallback(
    (id: string) => {
      if (!currentCustomer) return;
      setState((prev) => ({
        ...prev,
        addresses: prev.addresses.filter(
          (a) => !(a.id === id && a.customerId === currentCustomer.id)
        ),
      }));
      showToast('Address removed');
    },
    [currentCustomer, showToast]
  );

  const setDefaultAddress = useCallback(
    (id: string) => {
      if (!currentCustomer) return;
      setState((prev) => ({
        ...prev,
        addresses: prev.addresses.map((a) =>
          a.customerId === currentCustomer.id ? { ...a, isDefault: a.id === id } : a
        ),
      }));
      showToast('Default shipping address updated', 'success');
    },
    [currentCustomer, showToast]
  );

  const saveReminder = useCallback(
    (rem: Omit<GiftReminder, 'id' | 'customerId'> & { id?: string }) => {
      if (!currentCustomer) return;
      setState((prev) => {
        const id = rem.id || `rem-${Date.now()}`;
        const entry: GiftReminder = { ...rem, id, customerId: currentCustomer.id };
        const exists = prev.reminders.some((r) => r.id === id);
        return {
          ...prev,
          reminders: exists
            ? prev.reminders.map((r) =>
                r.id === id && r.customerId === currentCustomer.id ? entry : r
              )
            : [entry, ...prev.reminders],
        };
      });
      showToast(rem.id ? 'Gift reminder updated' : 'Gift reminder added', 'success');
    },
    [currentCustomer, showToast]
  );

  const deleteReminder = useCallback(
    (id: string) => {
      if (!currentCustomer) return;
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.filter(
          (r) => !(r.id === id && r.customerId === currentCustomer.id)
        ),
      }));
      showToast('Gift reminder removed');
    },
    [currentCustomer, showToast]
  );

  const cancelCustomerOrder = useCallback(
    async (orderId: string) => {
      if (!currentCustomer) return;
      if (supabase && supabaseCatalogLoaded) {
        const { error } = await supabase.rpc('cancel_own_order', { p_order_id: orderId });
        if (error) {
          showToast(error.message || 'Could not cancel this order.', 'error');
          return;
        }
      }
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId && o.customerId === currentCustomer.id
            ? {
                ...o,
                status: 'Cancelled',
                paymentStatus: o.paymentStatus === 'Paid' ? 'Refunded' : 'Cancelled',
                updatedAt: new Date().toISOString(),
              }
            : o
        ),
      }));
      showToast('Order cancelled');
    },
    [currentCustomer, supabaseCatalogLoaded, showToast]
  );

  // Reviews, contact, newsletter
  const submitReview = useCallback(
    (data: {
      productId: string;
      authorName: string;
      location: string;
      rating: number;
      title: string;
      comment: string;
    }) => {
      const review: Review = {
        id: `rev-${Date.now()}`,
        productId: data.productId,
        customerId: currentCustomer?.id,
        authorName: data.authorName.trim(),
        location: data.location.trim() || 'Pakistan',
        rating: data.rating,
        title: data.title.trim(),
        comment: data.comment.trim(),
        createdAt: new Date().toISOString().slice(0, 10),
        verifiedPurchase: Boolean(currentCustomer),
        status: 'Approved',
      };

      setState((prev) => {
        const nextReviews = [review, ...prev.reviews];
        const prodReviews = nextReviews.filter(
          (r) => r.productId === data.productId && r.status === 'Approved'
        );
        const avg =
          prodReviews.reduce((s, r) => s + r.rating, 0) / Math.max(1, prodReviews.length);
        return {
          ...prev,
          reviews: nextReviews,
          products: prev.products.map((p) =>
            p.id === data.productId
              ? { ...p, rating: Math.round(avg * 10) / 10, reviewCount: prodReviews.length }
              : p
          ),
        };
      });
      showToast('Thank you — your review is live.', 'success');
    },
    [currentCustomer, showToast]
  );

  const submitContactMessage = useCallback(
    (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'status'>) => {
      const entry: ContactMessage = {
        ...msg,
        id: `msg-${Date.now()}`,
        createdAt: new Date().toISOString(),
        status: 'Unread',
      };
      setState((prev) => ({ ...prev, messages: [entry, ...prev.messages] }));
      showToast('Inquiry received — our studio will reply shortly.', 'success');
    },
    [showToast]
  );

  const subscribeNewsletter = useCallback(
    (emailInput: string): { ok: boolean; message: string } => {
      const email = emailInput.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return { ok: false, message: 'Please enter a valid email address.' };
      }
      if (state.newsletterEmails.includes(email)) {
        return { ok: true, message: 'You are already subscribed to studio notes.' };
      }
      setState((prev) => ({ ...prev, newsletterEmails: [...prev.newsletterEmails, email] }));
      return { ok: true, message: 'Welcome — use code WELCOME10 for 10% off your first order.' };
    },
    [state.newsletterEmails]
  );

  // Admin Auth (verified strictly by Supabase Auth + profiles.role === 'admin' / is_admin RPC)
  const signInAdmin = useCallback(
    async (emailInput: string, passwordInput: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          ok: false,
          message:
            'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings → Secrets.',
        };
      }
      adminSignInInProgressRef.current = true;
      authHydrationSeqRef.current += 1;
      try {
        const email = emailInput.trim().toLowerCase();
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: passwordInput,
        });

        if (error || !data.user || !data.session) {
          return {
            ok: false,
            message: formatAuthError(error, 'Invalid admin email or password.', false),
          };
        }

        const fetchedProfile = await fetchMyProfile(data.user.id);
        const confirmedAdmin =
          fetchedProfile?.role === 'admin' || (await verifyIsAdminRpc());

        if (!confirmedAdmin) {
          authHydrationSeqRef.current += 1;
          lastUserIdRef.current = null;
          await supabase.auth.signOut();
          setAuthSession(null);
          setCurrentProfile(null);
          setState((prev) => ({
            ...prev,
            customers: isSupabaseConfigured ? [] : prev.customers,
            orders: isSupabaseConfigured ? [] : prev.orders,
          }));
          return {
            ok: false,
            message: 'Access denied. This account does not have authorized administrator privileges.',
          };
        }

        const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
        const adminProfile: Customer = fetchedProfile
          ? { ...fetchedProfile, role: 'admin' }
          : {
              id: data.user.id,
              name:
                (typeof meta.name === 'string' && meta.name.trim()) ||
                email.split('@')[0] ||
                'Studio Owner',
              email,
              phone: typeof meta.phone === 'string' ? meta.phone.trim() : '',
              address: typeof meta.address === 'string' ? meta.address.trim() : '',
              country: 'Pakistan',
              joinedAt: (data.user.created_at || new Date().toISOString()).slice(0, 10),
              role: 'admin',
              newsletterOptIn: true,
            };

        authHydrationSeqRef.current += 1;
        lastUserIdRef.current = data.user.id;
        setAdminPreviewingStorefront(false);
        setPasswordRecoveryMode(false);
        setAuthSession(data.session);
        setCurrentProfile(adminProfile);
        navigate({ page: 'admin', tab: 'overview' });
        void refreshAdminData();
        showToast('Signed into Studio Admin Console', 'success');
        return { ok: true, message: 'Signed in.', isAdmin: true };
      } finally {
        adminSignInInProgressRef.current = false;
      }
    },
    [navigate, refreshAdminData, showToast]
  );

  const signOutAdmin = useCallback(async () => {
    authHydrationSeqRef.current += 1;
    lastUserIdRef.current = null;
    setAdminPreviewingStorefront(false);
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAuthSession(null);
    setCurrentProfile(null);
    setState((prev) => ({
      ...prev,
      customers: isSupabaseConfigured ? [] : prev.customers,
      orders: isSupabaseConfigured ? [] : prev.orders,
    }));
    showToast('Signed out of Studio Admin Console');
  }, [showToast]);

  const migrateCatalogToSupabase = useCallback(
    async (onProgress?: (msg: string) => void): Promise<AuthActionResult> => {
      if (!requireAdminRole()) {
        return { ok: false, message: 'Admin access required.' };
      }
      try {
        const res = await migrateExistingCatalogToSupabase(
          state.categories,
          state.products,
          onProgress
        );
        await refreshAdminData();
        showToast(
          `Migrated ${res.categoriesSynced} categories, ${res.productsSynced} products & ${res.imagesUploaded} studio images.`,
          'success'
        );
        return {
          ok: true,
          message: `Synced ${res.categoriesSynced} categories, ${res.productsSynced} products, ${res.imagesUploaded} uploaded images, and ${res.imageRecordsSynced} image records.`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Migration failed.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [requireAdminRole, state.categories, state.products, refreshAdminData, showToast]
  );

  const uploadAndAttachProductImage = useCallback(
    async (
      productId: string,
      file: File,
      altText = '',
      isPrimary = false
    ): Promise<ProductImageRecord | null> => {
      if (!requireAdminRole() || !supabase) return null;
      try {
        const { storagePath, publicUrl } = await uploadProductImageFile(file, productId);
        const existingCount = state.productImages.filter((i) => i.productId === productId).length;
        const record = await insertProductImageDb({
          productId,
          storagePath,
          url: publicUrl,
          altText,
          isPrimary: isPrimary || existingCount === 0,
          sortOrder: existingCount,
        });
        await refreshAdminData();
        showToast('Image uploaded to Supabase Storage', 'success');
        return record;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
        return null;
      }
    },
    [requireAdminRole, state.productImages, refreshAdminData, showToast]
  );

  const deleteProductImageRecord = useCallback(
    async (imageId: string, storagePath: string, _productId: string) => {
      if (!requireAdminRole() || !supabase) return;
      try {
        const { error } = await supabase.from('product_images').delete().eq('id', imageId);
        if (error) throw new Error(error.message);
        await deleteStorageImageFile(storagePath).catch(() => {});
        await refreshAdminData();
        showToast('Image removed');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not delete image.', 'error');
      }
    },
    [requireAdminRole, refreshAdminData, showToast]
  );

  const setPrimaryProductImage = useCallback(
    async (imageId: string, productId: string) => {
      if (!requireAdminRole() || !supabase) return;
      try {
        await supabase
          .from('product_images')
          .update({ is_primary: false })
          .eq('product_id', productId);
        const { error } = await supabase
          .from('product_images')
          .update({ is_primary: true })
          .eq('id', imageId);
        if (error) throw new Error(error.message);
        await refreshAdminData();
        showToast('Primary product image updated', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update primary image.', 'error');
      }
    },
    [requireAdminRole, refreshAdminData, showToast]
  );

  const saveProduct = useCallback(
    async (
      product: Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'> & { id?: string }
    ): Promise<string | null> => {
      if (!requireAdminRole()) return null;
      const existing = product.id ? state.products.find((p) => p.id === product.id) : undefined;
      const next: Product = existing
        ? { ...existing, ...product }
        : {
            ...product,
            id: `prod-${Date.now()}`,
            createdAt: new Date().toISOString().slice(0, 10),
            rating: 5.0,
            reviewCount: 0,
          };

      if (supabase) {
        try {
          await upsertProductDb(next);
          if (!existing && next.images[0]) {
            await insertProductImageDb({
              productId: next.id,
              storagePath: next.images[0],
              url: next.images[0],
              altText: next.name,
              isPrimary: true,
              sortOrder: 0,
            }).catch(() => {});
          }
          await refreshAdminData();
          void logAdminActivity({
            action: existing ? 'Product edited' : 'Product created',
            category: 'product',
            relatedRecordId: next.id,
            summary: `${existing ? 'Updated' : 'Created'} product "${next.name}" (${next.sku})`,
          });
          showToast(existing ? 'Product updated in Supabase' : 'New product saved to Supabase', 'success');
          return next.id;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not save product.', 'error');
          return null;
        }
      }
      return null;
    },
    [requireAdminRole, state.products, refreshAdminData, showToast]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!requireAdminRole() || !supabase) return;
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) {
        showToast(error.message || 'Could not delete product.', 'error');
        return;
      }
      const targetProd = state.products.find((p) => p.id === id);
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
        productImages: prev.productImages.filter((i) => i.productId !== id),
        cart: prev.cart.filter((c) => c.productId !== id),
        wishlist: prev.wishlist.filter((w) => w !== id),
      }));
      void logAdminActivity({
        action: 'Product deleted',
        category: 'product',
        relatedRecordId: id,
        summary: `Deleted product "${targetProd?.name || id}"`,
      });
      showToast('Product removed from Supabase');
    },
    [requireAdminRole, showToast]
  );

  const duplicateProduct = useCallback(
    async (id: string) => {
      if (!requireAdminRole()) return;
      const src = state.products.find((p) => p.id === id);
      if (!src) return;
      await saveProduct({
        ...src,
        id: undefined,
        sku: `${src.sku}-COPY-${Date.now().toString().slice(-3)}`,
        name: `${src.name} (Copy)`,
        slug: `${src.slug}-copy-${Date.now().toString().slice(-4)}`,
        status: 'Draft',
      });
    },
    [requireAdminRole, state.products, saveProduct]
  );

  const adjustProductStock = useCallback(
    async (id: string, nextStock: number) => {
      if (!requireAdminRole() || !supabase) return;
      const safeStock = Math.max(0, Math.round(nextStock));
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, stock: safeStock } : p)),
      }));
      const { error } = await supabase
        .from('products')
        .update({ stock: safeStock })
        .eq('id', id);
      if (error) {
        showToast(error.message || 'Could not update stock.', 'error');
        return;
      }
      const targetProd = state.products.find((p) => p.id === id);
      void logAdminActivity({
        action: 'Inventory adjusted',
        category: 'inventory',
        relatedRecordId: id,
        summary: `Adjusted stock for "${targetProd?.name || id}" to ${safeStock}`,
      });
    },
    [requireAdminRole, state.products, showToast]
  );

  const saveCategory = useCallback(
    async (cat: Omit<Category, 'id'> & { id?: string }) => {
      if (!requireAdminRole()) return;
      const next: Category = cat.id
        ? { ...cat, id: cat.id }
        : { ...cat, id: `cat-${Date.now()}` };
      try {
        await upsertCategoryDb(next, state.categories.length);
        await refreshAdminData();
        showToast(cat.id ? 'Category updated' : 'Category added', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not save category.', 'error');
      }
    },
    [requireAdminRole, state.categories.length, refreshAdminData, showToast]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      if (!requireAdminRole() || !supabase) return;
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) {
        showToast(error.message || 'Could not delete category.', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      }));
      showToast('Category removed');
    },
    [requireAdminRole, showToast]
  );

  const addSubcategory = useCallback(
    async (categoryId: string, sub: Omit<Subcategory, 'id'>) => {
      if (!requireAdminRole()) return;
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat) return;
      const updated: Category = {
        ...cat,
        subcategories: [...cat.subcategories, { ...sub, id: `sub-${Date.now()}` }],
      };
      try {
        await upsertCategoryDb(updated);
        setState((prev) => ({
          ...prev,
          categories: prev.categories.map((c) => (c.id === categoryId ? updated : c)),
        }));
        showToast('Subcategory added', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not add subcategory.', 'error');
      }
    },
    [requireAdminRole, state.categories, showToast]
  );

  const updateSubcategory = useCallback(
    async (categoryId: string, sub: Subcategory) => {
      if (!requireAdminRole()) return;
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat) return;
      const updated: Category = {
        ...cat,
        subcategories: cat.subcategories.map((s) => (s.id === sub.id ? sub : s)),
      };
      try {
        await upsertCategoryDb(updated);
        setState((prev) => ({
          ...prev,
          categories: prev.categories.map((c) => (c.id === categoryId ? updated : c)),
        }));
        showToast('Subcategory updated', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update subcategory.', 'error');
      }
    },
    [requireAdminRole, state.categories, showToast]
  );

  const deleteSubcategory = useCallback(
    async (categoryId: string, subId: string) => {
      if (!requireAdminRole()) return;
      const cat = state.categories.find((c) => c.id === categoryId);
      if (!cat) return;
      const updated: Category = {
        ...cat,
        subcategories: cat.subcategories.filter((s) => s.id !== subId),
      };
      try {
        await upsertCategoryDb(updated);
        setState((prev) => ({
          ...prev,
          categories: prev.categories.map((c) => (c.id === categoryId ? updated : c)),
        }));
        showToast('Subcategory removed');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not remove subcategory.', 'error');
      }
    },
    [requireAdminRole, state.categories, showToast]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus, trackingNumber?: string) => {
      if (!requireAdminRole() || !supabase) return;
      const target = state.orders.find((o) => o.id === orderId);
      // Keep order fulfillment status and payment status strictly independent.
      // Never mark an unpaid COD/Bank Transfer order Paid just because it was Delivered.
      const nextTracking =
        trackingNumber !== undefined ? trackingNumber.trim() || null : target?.trackingNumber || null;

      const { error } = await supabase
        .from('orders')
        .update({
          status,
          tracking_number: nextTracking,
        })
        .eq('id', orderId);

      if (error) {
        showToast(error.message || 'Could not update order status.', 'error');
        return;
      }

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                trackingNumber:
                  trackingNumber !== undefined ? trackingNumber.trim() || undefined : o.trackingNumber,
                updatedAt: new Date().toISOString(),
              }
            : o
        ),
      }));
      void logAdminActivity({
        action: 'Order status changed',
        category: 'order',
        relatedRecordId: target?.orderNumber || orderId,
        summary: `Order ${target?.orderNumber || orderId} changed from ${target?.status || '—'} to ${status}${nextTracking ? ` (Tracking: ${nextTracking})` : ''}`,
      });
      showToast(`Order marked ${status} (payment status unchanged)`, 'success');
    },
    [requireAdminRole, state.orders, showToast]
  );

  const updateCustomerNote = useCallback(
    async (customerId: string, note: string) => {
      if (!requireAdminRole() || !supabase) return;
      const target = state.customers.find((c) => c.id === customerId);
      const { error } = await supabase
        .from('profiles')
        .update({ notes: note })
        .eq('id', customerId);
      if (error) {
        showToast(error.message || 'Could not save customer note.', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customerId ? { ...c, notes: note } : c)),
      }));
      void logAdminActivity({
        action: 'Customer info updated',
        category: 'customer',
        relatedRecordId: customerId,
        summary: `Updated studio note for customer "${target?.name || target?.email || customerId}"`,
      });
      showToast('Customer note saved', 'success');
    },
    [requireAdminRole, state.customers, showToast]
  );

  const saveCoupon = useCallback(
    (coupon: Omit<Coupon, 'id' | 'usageCount'> & { id?: string }) => {
      if (!requireAdminRole()) return;
      const code = coupon.code.toUpperCase();
      const couponId = coupon.id || `cpn-${Date.now()}`;
      setState((prev) => {
        if (coupon.id) {
          return {
            ...prev,
            coupons: prev.coupons.map((c) =>
              c.id === coupon.id ? { ...c, ...coupon, code } : c
            ),
          };
        }
        return {
          ...prev,
          coupons: [{ ...coupon, id: couponId, code, usageCount: 0 }, ...prev.coupons],
        };
      });
      void logAdminActivity({
        action: coupon.id ? 'Coupon updated' : 'Coupon created',
        category: 'coupon',
        relatedRecordId: code,
        summary: `${coupon.id ? 'Updated' : 'Created'} coupon ${code}`,
      });
      showToast(coupon.id ? 'Coupon updated' : 'Coupon created', 'success');
    },
    [requireAdminRole, showToast]
  );

  const deleteCoupon = useCallback(
    (id: string) => {
      if (!requireAdminRole()) return;
      const target = state.coupons.find((c) => c.id === id);
      setState((prev) => ({ ...prev, coupons: prev.coupons.filter((c) => c.id !== id) }));
      void logAdminActivity({
        action: 'Coupon deleted',
        category: 'coupon',
        relatedRecordId: target?.code || id,
        summary: `Deleted coupon ${target?.code || id}`,
      });
      showToast('Coupon deleted');
    },
    [requireAdminRole, state.coupons, showToast]
  );

  const toggleCouponActive = useCallback(
    (id: string) => {
      if (!requireAdminRole()) return;
      const target = state.coupons.find((c) => c.id === id);
      setState((prev) => ({
        ...prev,
        coupons: prev.coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
      }));
      void logAdminActivity({
        action: 'Coupon toggled',
        category: 'coupon',
        relatedRecordId: target?.code || id,
        summary: `Set coupon ${target?.code || id} to ${target?.active ? 'Inactive' : 'Active'}`,
      });
    },
    [requireAdminRole, state.coupons]
  );

  const updateReviewModeration = useCallback(
    (reviewId: string, status: Review['status'], studioReply?: string) => {
      if (!requireAdminRole()) return;
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) =>
          r.id === reviewId
            ? { ...r, status, studioReply: studioReply !== undefined ? studioReply : r.studioReply }
            : r
        ),
      }));
      showToast('Review updated', 'success');
    },
    [requireAdminRole, showToast]
  );

  const deleteReview = useCallback(
    (reviewId: string) => {
      if (!requireAdminRole()) return;
      setState((prev) => ({ ...prev, reviews: prev.reviews.filter((r) => r.id !== reviewId) }));
      showToast('Review deleted');
    },
    [requireAdminRole, showToast]
  );

  const updateMessageStatus = useCallback(
    (messageId: string, status: ContactMessage['status']) => {
      if (!requireAdminRole()) return;
      setState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) => (m.id === messageId ? { ...m, status } : m)),
      }));
      showToast(`Inquiry marked ${status}`, 'success');
    },
    [requireAdminRole, showToast]
  );

  const deleteMessage = useCallback(
    (messageId: string) => {
      if (!requireAdminRole()) return;
      setState((prev) => ({ ...prev, messages: prev.messages.filter((m) => m.id !== messageId) }));
      showToast('Message removed');
    },
    [requireAdminRole, showToast]
  );

  const uploadStoreLogo = useCallback(
    async (
      file: File
    ): Promise<{ ok: boolean; url?: string; storagePath?: string; message: string }> => {
      if (!requireAdminRole()) {
        return { ok: false, message: 'Administrator sign-in required to upload a store logo.' };
      }
      if (!supabase) {
        return {
          ok: false,
          message: 'Supabase Storage is not configured. Add your Supabase environment variables first.',
        };
      }
      try {
        const uploaded = await uploadProductImageFile(file, 'branding');
        return {
          ok: true,
          url: uploaded.publicUrl,
          storagePath: uploaded.storagePath,
          message: 'Logo uploaded. Click Save Changes to apply it across the store.',
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to upload store logo.';
        showToast(message, 'error');
        return { ok: false, message };
      }
    },
    [requireAdminRole, showToast]
  );

  const updateSettings = useCallback(
    async (
      settings: StoreSettings,
      options?: { previousLogoStoragePath?: string }
    ): Promise<{ ok: boolean; message: string }> => {
      if (!requireAdminRole()) {
        return { ok: false, message: 'Administrator sign-in required.' };
      }

      const normalized: StoreSettings = {
        ...settings,
        storeName: settings.storeName.trim(),
        tagline: settings.tagline.trim(),
        logoUrl: settings.logoUrl.trim(),
        logoStoragePath: settings.logoStoragePath.trim(),
        announcementText: settings.announcementText.trim(),
        supportEmail: settings.supportEmail.trim(),
        supportPhone: settings.supportPhone.trim(),
        whatsappNumber: settings.whatsappNumber.trim(),
        studioAddress: settings.studioAddress.trim(),
        studioHours: settings.studioHours.trim(),
        storeDescription: settings.storeDescription.trim(),
        aboutStore: settings.aboutStore.trim(),
        businessInfo: settings.businessInfo.trim(),
        supportInfo: settings.supportInfo.trim(),
        currency: (settings.currency || 'PKR').trim().toUpperCase(),
        enabledPaymentMethods:
          settings.enabledPaymentMethods.length > 0
            ? Array.from(new Set(settings.enabledPaymentMethods))
            : [],
        bankTransferDetails: settings.bankTransferDetails.trim(),
        freeShippingThreshold: Math.max(0, Math.round(Number(settings.freeShippingThreshold) || 0)),
        standardShippingRate: Math.max(0, Math.round(Number(settings.standardShippingRate) || 0)),
        expressShippingRate: Math.max(0, Math.round(Number(settings.expressShippingRate) || 0)),
        keepsakeBoxPrice: Math.max(0, Math.round(Number(settings.keepsakeBoxPrice) || 0)),
        taxRatePercent: Math.min(100, Math.max(0, Number(settings.taxRatePercent) || 0)),
      };

      if (!normalized.storeName) {
        return { ok: false, message: 'Store name is required.' };
      }
      if (normalized.enabledPaymentMethods.length === 0) {
        return { ok: false, message: 'Please keep at least one payment method enabled.' };
      }

      if (supabase) {
        try {
          await saveStoreSettingsToSupabase(normalized);
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Could not save settings to Supabase. Run migration 003 in Supabase SQL Editor if you have not yet.';
          showToast(message, 'error');
          return { ok: false, message };
        }

        // Remove old replaced logo file only after the DB update succeeds
        const oldPath = options?.previousLogoStoragePath?.trim();
        if (oldPath && oldPath !== normalized.logoStoragePath) {
          void deleteStorageImageFile(oldPath).catch(() => {});
        }
      }

      setState((prev) => ({ ...prev, settings: normalized }));
      void logAdminActivity({
        action: 'Settings changed',
        category: 'settings',
        relatedRecordId: 'store_settings:1',
        summary: `Updated store settings (${normalized.storeName}, shipping PKR ${normalized.standardShippingRate})`,
      });
      showToast('Store settings saved', 'success');
      return {
        ok: true,
        message: supabase
          ? 'Store settings saved to Supabase and applied across the website.'
          : 'Store settings saved locally.',
      };
    },
    [requireAdminRole, showToast]
  );

  const value: StoreContextValue = {
    route,
    navigate,
    state,
    supabaseReady: isSupabaseConfigured,
    authLoading,
    passwordRecoveryMode,
    recoveryError,
    clearRecoveryError: () => setRecoveryError(''),
    supabaseCatalogLoaded,
    currentCustomer,
    cartOpen,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    announcementDismissed,
    dismissAnnouncement: () => setAnnouncementDismissed(true),
    toasts,
    showToast,
    dismissToast,
    cartTotals,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    setWrappingOption,
    applyCoupon,
    removeCoupon,
    toggleWishlist,
    placeOrder,
    reorderItems,
    signInCustomer,
    registerCustomer,
    signOutCustomer,
    sendPasswordReset,
    completePasswordReset,
    updateCustomerProfile,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
    saveReminder,
    deleteReminder,
    cancelCustomerOrder,
    submitReview,
    submitContactMessage,
    subscribeNewsletter,
    isAdminAuthenticated,
    adminUser,
    signInAdmin,
    signOutAdmin,
    refreshAdminData,
    migrateCatalogToSupabase,
    uploadAndAttachProductImage,
    deleteProductImageRecord,
    setPrimaryProductImage,
    saveProduct,
    deleteProduct,
    duplicateProduct,
    adjustProductStock,
    saveCategory,
    deleteCategory,
    addSubcategory,
    updateSubcategory,
    deleteSubcategory,
    updateOrderStatus,
    updateCustomerNote,
    saveCoupon,
    deleteCoupon,
    toggleCouponActive,
    updateReviewModeration,
    deleteReview,
    updateMessageStatus,
    deleteMessage,
    updateSettings,
    uploadStoreLogo,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
