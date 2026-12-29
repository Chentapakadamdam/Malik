import type {
  AdminNotification,
  CartItem,
  Category,
  Customer,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductImageRecord,
  ProductStatus,
  ProductVariant,
  StoreSettings,
  Subcategory,
  WrappingOption,
} from '../types/store';
import {
  PRODUCT_IMAGES_BUCKET,
  getPublicProductImageUrl,
  supabase,
} from './supabase';

export interface DbProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  role: 'customer' | 'admin';
  newsletter_opt_in: boolean | null;
  notes: string | null;
  created_at: string;
}

interface DbCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  accent_note: string | null;
  subcategories: Subcategory[] | null;
  sort_order: number | null;
}

interface DbProductImage {
  id: string;
  product_id: string;
  storage_path: string;
  url: string | null;
  alt_text: string | null;
  is_primary: boolean | null;
  sort_order: number | null;
  created_at: string;
}

interface DbProduct {
  id: string;
  sku: string;
  name: string;
  slug: string;
  category_id: string | null;
  subcategory_id: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  status: ProductStatus;
  short_description: string | null;
  description: string | null;
  materials: string[] | null;
  dimensions: string | null;
  care_instructions: string | null;
  origin_note: string | null;
  occasions: Product['occasions'] | null;
  variants: ProductVariant[] | null;
  personalizable: boolean | null;
  personalization_label: string | null;
  featured: boolean | null;
  bestseller: boolean | null;
  kicker: string | null;
  rating: number | null;
  review_count: number | null;
  view_count?: number | null;
  created_at: string;
}

interface DbOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  sku: string;
  name: string;
  slug: string;
  image: string | null;
  variant_label: string | null;
  quantity: number;
  unit_price: number;
  personalization_text: string | null;
  gift_note: string | null;
}

interface DbOrder {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  shipping_address: Order['shippingAddress'];
  subtotal: number;
  discount: number;
  coupon_code: string | null;
  shipping_cost: number;
  shipping_method: 'standard' | 'express';
  wrapping_option: WrappingOption;
  wrapping_cost: number;
  tax: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: Order['paymentStatus'];
  order_gift_message: string | null;
  status: OrderStatus;
  tracking_number: string | null;
  created_at: string;
  updated_at: string;
  order_items?: DbOrderItem[];
}

interface DbCartItem {
  id: string;
  user_id: string;
  item_key: string;
  product_id: string;
  variant_id: string | null;
  variant_label: string | null;
  quantity: number;
  unit_price: number;
  personalization_text: string | null;
  gift_note: string | null;
}

export function mapDbProfileToCustomer(row: DbProfile): Customer {
  return {
    id: row.id,
    name: row.name || row.email.split('@')[0],
    email: row.email,
    phone: row.phone || '',
    address: row.address || '',
    city: row.city || '',
    state: row.state || '',
    postalCode: row.postal_code || '',
    country: row.country || 'Pakistan',
    joinedAt: (row.created_at || new Date().toISOString()).slice(0, 10),
    role: row.role === 'admin' ? 'admin' : 'customer',
    newsletterOptIn: Boolean(row.newsletter_opt_in),
    notes: row.notes || undefined,
  };
}

export function mapDbCategory(row: DbCategory): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    image: getPublicProductImageUrl(row.image || ''),
    accentNote: row.accent_note || '',
    subcategories: Array.isArray(row.subcategories) ? row.subcategories : [],
  };
}

export function mapDbProductImage(row: DbProductImage): ProductImageRecord {
  return {
    id: row.id,
    productId: row.product_id,
    storagePath: row.storage_path,
    url: getPublicProductImageUrl(row.url || row.storage_path),
    altText: row.alt_text || '',
    isPrimary: Boolean(row.is_primary),
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
  };
}

export function mapDbProduct(row: DbProduct, images: ProductImageRecord[]): Product {
  const ordered = [...images].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a.sortOrder - b.sortOrder;
  });
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    categoryId: row.category_id || '',
    subcategoryId: row.subcategory_id || '',
    price: Number(row.price),
    compareAtPrice: row.compare_at_price != null ? Number(row.compare_at_price) : undefined,
    stock: Number(row.stock),
    status: row.status,
    shortDescription: row.short_description || '',
    description: row.description || '',
    materials: Array.isArray(row.materials) ? row.materials : [],
    dimensions: row.dimensions || '',
    careInstructions: row.care_instructions || '',
    originNote: row.origin_note || '',
    occasions: Array.isArray(row.occasions) ? row.occasions : [],
    images: ordered.map((img) => img.url),
    imageRecords: ordered,
    variants: Array.isArray(row.variants) ? row.variants : [],
    personalizable: Boolean(row.personalizable),
    personalizationLabel: row.personalization_label || undefined,
    featured: Boolean(row.featured),
    bestseller: Boolean(row.bestseller),
    kicker: row.kicker || undefined,
    createdAt: (row.created_at || new Date().toISOString()).slice(0, 10),
    rating: row.rating != null ? Number(row.rating) : 5.0,
    reviewCount: row.review_count != null ? Number(row.review_count) : 0,
    viewCount: row.view_count != null ? Number(row.view_count) : 0,
  };
}

export function mapDbOrder(row: DbOrder): Order {
  const items: OrderItemSnapshot[] = (row.order_items || []).map((it) => ({
    productId: it.product_id || '',
    sku: it.sku,
    name: it.name,
    slug: it.slug,
    image: getPublicProductImageUrl(it.image || ''),
    variantLabel: it.variant_label || undefined,
    quantity: Number(it.quantity),
    unitPrice: Number(it.unit_price),
    personalizationText: it.personalization_text || undefined,
    giftNote: it.gift_note || undefined,
  }));

  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.user_id || '',
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone || '',
    shippingAddress: row.shipping_address || {
      line1: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'Pakistan',
    },
    items,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    couponCode: row.coupon_code || undefined,
    shippingCost: Number(row.shipping_cost),
    shippingMethod: row.shipping_method,
    wrappingOption: row.wrapping_option,
    wrappingCost: Number(row.wrapping_cost),
    tax: Number(row.tax),
    total: Number(row.total),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    orderGiftMessage: row.order_gift_message || undefined,
    status: row.status,
    trackingNumber: row.tracking_number || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchMyProfile(userId: string): Promise<Customer | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return mapDbProfileToCustomer(data as DbProfile);
}

export async function verifyIsAdminRpc(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase.rpc('is_admin');
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function fetchCatalogFromSupabase(): Promise<{
  categories: Category[];
  products: Product[];
  images: ProductImageRecord[];
  hasData: boolean;
}> {
  if (!supabase) {
    return { categories: [], products: [], images: [], hasData: false };
  }

  const [catRes, prodRes, imgRes] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order', { ascending: true }).order('name'),
    supabase.from('products').select('*').order('created_at', { ascending: false }),
    supabase.from('product_images').select('*').order('sort_order', { ascending: true }),
  ]);

  if (catRes.error) throw new Error(catRes.error.message);
  if (prodRes.error) throw new Error(prodRes.error.message);
  if (imgRes.error) throw new Error(imgRes.error.message);

  const images = ((imgRes.data || []) as DbProductImage[]).map(mapDbProductImage);
  const byProduct = new Map<string, ProductImageRecord[]>();
  for (const img of images) {
    const arr = byProduct.get(img.productId) || [];
    arr.push(img);
    byProduct.set(img.productId, arr);
  }

  const categories = ((catRes.data || []) as DbCategory[]).map(mapDbCategory);
  const products = ((prodRes.data || []) as DbProduct[]).map((row) =>
    mapDbProduct(row, byProduct.get(row.id) || [])
  );

  return {
    categories,
    products,
    images,
    hasData: categories.length > 0 || products.length > 0,
  };
}

export async function fetchCustomerData(userId: string): Promise<{
  cart: CartItem[];
  wishlist: string[];
  orders: Order[];
}> {
  if (!supabase) return { cart: [], wishlist: [], orders: [] };

  const [cartRes, wishRes, ordRes] = await Promise.all([
    supabase.from('cart_items').select('*').eq('user_id', userId),
    supabase.from('wishlist').select('product_id').eq('user_id', userId),
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  const cart: CartItem[] = ((cartRes.data || []) as DbCartItem[]).map((c) => ({
    key: c.item_key,
    productId: c.product_id,
    variantId: c.variant_id || undefined,
    variantLabel: c.variant_label || undefined,
    quantity: Number(c.quantity),
    unitPrice: Number(c.unit_price),
    personalizationText: c.personalization_text || undefined,
    giftNote: c.gift_note || undefined,
  }));

  const wishlist = ((wishRes.data || []) as { product_id: string }[]).map((w) => w.product_id);
  const orders = ((ordRes.data || []) as DbOrder[]).map(mapDbOrder);

  return { cart, wishlist, orders };
}

async function assertAuthenticatedAdmin(): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error('Administrator sign-in required.');
  }
  const profile = await fetchMyProfile(userData.user.id);
  const isAdmin = profile?.role === 'admin' || (await verifyIsAdminRpc());
  if (!isAdmin) {
    throw new Error('Access denied. Store owner administrator privileges are required.');
  }
}

export async function fetchAdminDashboardData(): Promise<{
  customers: Customer[];
  orders: Order[];
  images: ProductImageRecord[];
}> {
  if (!supabase) return { customers: [], orders: [], images: [] };
  await assertAuthenticatedAdmin();

  const [profRes, ordRes, imgRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false }),
    supabase.from('product_images').select('*').order('created_at', { ascending: false }),
  ]);

  if (profRes.error) throw new Error(profRes.error.message);
  if (ordRes.error) throw new Error(ordRes.error.message);
  if (imgRes.error) throw new Error(imgRes.error.message);

  return {
    customers: ((profRes.data || []) as DbProfile[]).map(mapDbProfileToCustomer),
    orders: ((ordRes.data || []) as DbOrder[]).map(mapDbOrder),
    images: ((imgRes.data || []) as DbProductImage[]).map(mapDbProductImage),
  };
}

export interface AdminMonthlyRevenuePoint {
  key: string; // YYYY-MM
  label: string; // e.g. 'Dec'
  revenue: number;
  paidCount: number;
}

export interface AdminStats {
  totalUploadedImages: number;
  linkedImageRecords: number;
  totalProducts: number;
  totalCategories: number;
  activeProducts: number;
  lowStockProducts: number;
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalCustomers: number;
  totalTransactions: number;
  paidTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  refundedTransactions: number;
  cancelledTransactions: number;
  receivedRevenue: number;
  pendingRevenue: number;
  totalRefunds: number;
  avgPaidOrderValue: number;
  monthlyRevenue: AdminMonthlyRevenuePoint[];
  lastUpdatedAt: string;
}

async function listBucketImagePaths(
  prefix = '',
  depth = 0,
  collected: Set<string> = new Set()
): Promise<Set<string>> {
  if (!supabase || depth > 5) return collected;

  const limit = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .list(prefix, { limit, offset, sortBy: { column: 'name', order: 'asc' } });

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    for (const entry of data) {
      if (!entry.name || entry.name === '.emptyFolderPlaceholder') continue;
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      // In Supabase Storage, virtual folders have id === null and metadata === null
      if (entry.id === null) {
        await listBucketImagePaths(fullPath, depth + 1, collected);
      } else {
        collected.add(fullPath);
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return collected;
}

interface StatOrderRow {
  id: string;
  total: number | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: Order['paymentStatus'];
  payment_reference?: string | null;
  payment_confirmed_at?: string | null;
  created_at: string;
}

export async function fetchAdminStatsFromSupabase(): Promise<AdminStats> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  await assertAuthenticatedAdmin();

  const [storagePaths, imgCountRes, productsRes, categoriesCountRes, customersCountRes, ordersRes, settingsRes] =
    await Promise.all([
      listBucketImagePaths(''),
      supabase.from('product_images').select('id', { count: 'exact', head: true }),
      supabase.from('products').select('id, status, stock'),
      supabase.from('categories').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer'),
      supabase.from('orders').select('*'),
      supabase.from('store_settings').select('low_stock_threshold').eq('id', 1).maybeSingle(),
    ]);

  if (imgCountRes.error) throw new Error(imgCountRes.error.message);
  if (productsRes.error) throw new Error(productsRes.error.message);
  if (customersCountRes.error) throw new Error(customersCountRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);

  const thresholdRow = settingsRes.data as { low_stock_threshold?: number | null } | null;
  const lowStockThreshold =
    thresholdRow?.low_stock_threshold != null
      ? Math.max(0, Number(thresholdRow.low_stock_threshold))
      : 10;

  const productRows = (productsRes.data || []) as { id: string; status: ProductStatus; stock: number }[];
  const activeProducts = productRows.filter((p) => p.status === 'Active').length;
  const lowStockProducts = productRows.filter((p) => Number(p.stock) <= lowStockThreshold).length;

  // Build last 6 calendar months buckets (zero baseline — real paid data only)
  const now = new Date();
  const buckets: AdminMonthlyRevenuePoint[] = [];
  const bucketMap = new Map<string, AdminMonthlyRevenuePoint>();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    const point: AdminMonthlyRevenuePoint = { key, label, revenue: 0, paidCount: 0 };
    buckets.push(point);
    bucketMap.set(key, point);
  }

  const seenOrderIds = new Set<string>();
  const seenPaidRefs = new Set<string>();

  let totalOrders = 0;
  let pendingOrders = 0;
  let processingOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let paidTransactions = 0;
  let pendingTransactions = 0;
  let failedTransactions = 0;
  let refundedTransactions = 0;
  let cancelledTransactions = 0;
  let receivedRevenue = 0;
  let pendingRevenue = 0;
  let totalRefunds = 0;

  for (const row of (ordersRes.data || []) as StatOrderRow[]) {
    if (!row.id || seenOrderIds.has(row.id)) continue;
    seenOrderIds.add(row.id);
    totalOrders += 1;

    const amount = Math.max(0, Number(row.total) || 0);
    const payStatus = row.payment_status;
    const ordStatus = row.status;

    if (ordStatus === 'Pending') pendingOrders += 1;
    else if (ordStatus === 'Processing' || ordStatus === 'Packed' || ordStatus === 'Shipped') {
      processingOrders += 1;
    } else if (ordStatus === 'Delivered') deliveredOrders += 1;
    else if (ordStatus === 'Cancelled') cancelledOrders += 1;

    if (payStatus === 'Paid' && ordStatus !== 'Cancelled') {
      const refKey = (row.payment_reference || '').trim();
      if (refKey && seenPaidRefs.has(refKey)) {
        continue;
      }
      if (refKey) seenPaidRefs.add(refKey);

      paidTransactions += 1;
      receivedRevenue += amount;

      const ts = row.payment_confirmed_at || row.created_at;
      const dt = new Date(ts);
      if (!Number.isNaN(dt.getTime())) {
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const bucket = bucketMap.get(key);
        if (bucket) {
          bucket.revenue += amount;
          bucket.paidCount += 1;
        }
      }
    } else if (payStatus === 'Refunded' || payStatus === 'Partially Refunded') {
      refundedTransactions += 1;
      if (payStatus === 'Refunded') totalRefunds += amount;
    } else if (payStatus === 'Failed') {
      failedTransactions += 1;
    } else if (payStatus === 'Cancelled' || ordStatus === 'Cancelled') {
      cancelledTransactions += 1;
    } else if (payStatus === 'Pending Payment' || payStatus === 'Pending on Delivery') {
      pendingTransactions += 1;
      pendingRevenue += amount;
    }
  }

  // Prefer authoritative refund totals from transactions table when migration 004 is applied
  try {
    const txRes = await supabase
      .from('transactions')
      .select('payment_status, refund_amount, amount');
    if (!txRes.error && Array.isArray(txRes.data)) {
      let txRefundSum = 0;
      for (const tx of txRes.data as { payment_status: string; refund_amount: number | null }[]) {
        txRefundSum += Math.max(0, Number(tx.refund_amount) || 0);
      }
      totalRefunds = txRefundSum;
    }
  } catch {
    // Fallback to orders-derived totalRefunds
  }

  const totalTransactions =
    paidTransactions +
    pendingTransactions +
    failedTransactions +
    refundedTransactions +
    cancelledTransactions;

  return {
    totalUploadedImages: storagePaths.size,
    linkedImageRecords: imgCountRes.count ?? 0,
    totalProducts: productRows.length,
    totalCategories: categoriesCountRes.count ?? 0,
    activeProducts,
    lowStockProducts,
    totalOrders,
    pendingOrders,
    processingOrders,
    deliveredOrders,
    cancelledOrders,
    totalCustomers: customersCountRes.count ?? 0,
    totalTransactions,
    paidTransactions,
    pendingTransactions,
    failedTransactions,
    refundedTransactions,
    cancelledTransactions,
    receivedRevenue,
    pendingRevenue,
    totalRefunds,
    avgPaidOrderValue: paidTransactions > 0 ? receivedRevenue / paidTransactions : 0,
    monthlyRevenue: buckets,
    lastUpdatedAt: new Date().toISOString(),
  };
}

export async function upsertCategoryDb(cat: Category, sortOrder = 0): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('categories').upsert({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    image: cat.image,
    accent_note: cat.accentNote,
    subcategories: cat.subcategories,
    sort_order: sortOrder,
  });
  if (error) throw new Error(error.message);
}

export async function upsertProductDb(product: Product): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('products').upsert({
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    category_id: product.categoryId || null,
    subcategory_id: product.subcategoryId || null,
    price: Math.round(product.price),
    compare_at_price:
      product.compareAtPrice != null ? Math.round(product.compareAtPrice) : null,
    stock: Math.max(0, Math.round(product.stock)),
    status: product.status,
    short_description: product.shortDescription,
    description: product.description,
    materials: product.materials,
    dimensions: product.dimensions,
    care_instructions: product.careInstructions,
    origin_note: product.originNote,
    occasions: product.occasions,
    variants: product.variants,
    personalizable: product.personalizable,
    personalization_label: product.personalizationLabel || null,
    featured: product.featured,
    bestseller: product.bestseller,
    kicker: product.kicker || null,
    rating: product.rating,
    review_count: product.reviewCount,
  });
  if (error) throw new Error(error.message);
}

export async function insertProductImageDb(input: {
  productId: string;
  storagePath: string;
  url: string;
  altText?: string;
  isPrimary?: boolean;
  sortOrder?: number;
}): Promise<ProductImageRecord> {
  if (!supabase) throw new Error('Supabase is not configured.');

  if (input.isPrimary) {
    await supabase
      .from('product_images')
      .update({ is_primary: false })
      .eq('product_id', input.productId);
  }

  const { data, error } = await supabase
    .from('product_images')
    .insert({
      product_id: input.productId,
      storage_path: input.storagePath,
      url: input.url,
      alt_text: input.altText || '',
      is_primary: Boolean(input.isPrimary),
      sort_order: input.sortOrder ?? 0,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to save product image record.');
  return mapDbProductImage(data as DbProductImage);
}

export async function syncCartItemDb(userId: string, item: CartItem): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('cart_items').upsert(
    {
      user_id: userId,
      item_key: item.key,
      product_id: item.productId,
      variant_id: item.variantId || null,
      variant_label: item.variantLabel || null,
      quantity: item.quantity,
      unit_price: Math.round(item.unitPrice),
      personalization_text: item.personalizationText || null,
      gift_note: item.giftNote || null,
    },
    { onConflict: 'user_id,item_key' }
  );
  if (error) throw new Error(error.message);
}

export async function deleteCartItemDb(userId: string, itemKey: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('cart_items').delete().eq('user_id', userId).eq('item_key', itemKey);
}

export async function clearCartDb(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('cart_items').delete().eq('user_id', userId);
}

export async function setWishlistDb(
  userId: string,
  productId: string,
  saved: boolean
): Promise<void> {
  if (!supabase) return;
  if (saved) {
    await supabase
      .from('wishlist')
      .upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id' });
  } else {
    await supabase.from('wishlist').delete().eq('user_id', userId).eq('product_id', productId);
  }
}

/**
 * Idempotently migrates the existing Alder & Moss categories, products, and bundled
 * studio images into Supabase tables and the `product-images` Storage bucket.
 * Must only be invoked by an authenticated admin.
 */
export async function migrateExistingCatalogToSupabase(
  categories: Category[],
  products: Product[],
  onProgress?: (msg: string) => void
): Promise<{
  imagesUploaded: number;
  categoriesSynced: number;
  productsSynced: number;
  imageRecordsSynced: number;
}> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  // 1. Collect unique bundled /src/assets/images/* URLs and upload to Storage
  const bundledUrls = new Set<string>();
  categories.forEach((c) => {
    if (c.image && c.image.startsWith('/src/')) bundledUrls.add(c.image);
  });
  products.forEach((p) => {
    p.images.forEach((img) => {
      if (img && img.startsWith('/src/')) bundledUrls.add(img);
    });
  });

  const urlMap = new Map<string, { storagePath: string; publicUrl: string }>();
  let imagesUploaded = 0;

  for (const localUrl of bundledUrls) {
    const fileName = localUrl.split('/').pop() || `studio-${Date.now()}.jpg`;
    const storagePath = `seed/${fileName}`;
    onProgress?.(`Uploading studio image ${fileName}...`);

    try {
      const response = await fetch(localUrl);
      if (response.ok) {
        const blob = await response.blob();
        const { error: uploadError } = await supabase.storage
          .from(PRODUCT_IMAGES_BUCKET)
          .upload(storagePath, blob, {
            contentType: blob.type || 'image/jpeg',
            cacheControl: '31536000',
            upsert: true,
          });
        if (!uploadError) {
          imagesUploaded += 1;
        }
      }
      const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(storagePath);
      urlMap.set(localUrl, { storagePath, publicUrl: data.publicUrl });
    } catch {
      // Fallback: keep local path if browser cannot fetch asset
      urlMap.set(localUrl, { storagePath: localUrl, publicUrl: localUrl });
    }
  }

  // 2. Upsert categories
  onProgress?.(`Syncing ${categories.length} categories...`);
  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    const mappedImg = urlMap.get(cat.image)?.publicUrl || cat.image;
    await upsertCategoryDb({ ...cat, image: mappedImg }, i);
  }

  // 3. Upsert products
  onProgress?.(`Syncing ${products.length} products...`);
  for (const prod of products) {
    await upsertProductDb(prod);
  }

  // 4. Sync product_images rows (only insert missing paths so we don't duplicate)
  onProgress?.('Linking product images in database...');
  const { data: existingImgs } = await supabase
    .from('product_images')
    .select('product_id, storage_path');
  const existingKeys = new Set(
    ((existingImgs || []) as { product_id: string; storage_path: string }[]).map(
      (r) => `${r.product_id}::${r.storage_path}`
    )
  );

  let imageRecordsSynced = 0;
  for (const prod of products) {
    for (let idx = 0; idx < prod.images.length; idx += 1) {
      const raw = prod.images[idx];
      const mapped = urlMap.get(raw) || {
        storagePath: raw,
        publicUrl: getPublicProductImageUrl(raw),
      };
      const key = `${prod.id}::${mapped.storagePath}`;
      if (existingKeys.has(key)) continue;
      await insertProductImageDb({
        productId: prod.id,
        storagePath: mapped.storagePath,
        url: mapped.publicUrl,
        altText: prod.name,
        isPrimary: idx === 0,
        sortOrder: idx,
      });
      existingKeys.add(key);
      imageRecordsSynced += 1;
    }
  }

  onProgress?.('Migration complete.');
  return {
    imagesUploaded,
    categoriesSynced: categories.length,
    productsSynced: products.length,
    imageRecordsSynced,
  };
}

// -----------------------------------------------------------------------------
// Persistent Store Settings (public read, admin-only write via RLS)
// -----------------------------------------------------------------------------
const VALID_PAYMENT_METHODS: PaymentMethod[] = ['EasyPaisa', 'Bank Transfer', 'COD', 'Card'];

interface DbStoreSettingsRow {
  id: number;
  store_name?: string | null;
  tagline?: string | null;
  logo_url?: string | null;
  logo_storage_path?: string | null;
  announcement_text?: string | null;
  announcement_enabled?: boolean | null;
  support_email?: string | null;
  support_phone?: string | null;
  whatsapp_number?: string | null;
  studio_address?: string | null;
  studio_hours?: string | null;
  store_description?: string | null;
  about_store?: string | null;
  business_info?: string | null;
  support_info?: string | null;
  currency?: string | null;
  enabled_payment_methods?: unknown;
  bank_transfer_details?: string | null;
  free_shipping_threshold?: number | null;
  standard_shipping_rate?: number | null;
  express_shipping_rate?: number | null;
  keepsake_box_price?: number | null;
  tax_rate_percent?: number | null;
  low_stock_threshold?: number | null;
}

function normalizeEnabledPaymentMethods(raw: unknown): PaymentMethod[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const filtered = raw.filter((v): v is PaymentMethod =>
    typeof v === 'string' && (VALID_PAYMENT_METHODS as string[]).includes(v)
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : undefined;
}

export async function fetchStoreSettingsFromSupabase(): Promise<Partial<StoreSettings> | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as DbStoreSettingsRow;
  const result: Partial<StoreSettings> = {};

  if (typeof row.store_name === 'string') result.storeName = row.store_name;
  if (typeof row.tagline === 'string') result.tagline = row.tagline;
  if (typeof row.logo_url === 'string') {
    result.logoUrl = row.logo_url ? getPublicProductImageUrl(row.logo_url) : '';
  }
  if (typeof row.logo_storage_path === 'string') result.logoStoragePath = row.logo_storage_path;
  if (typeof row.announcement_text === 'string') result.announcementText = row.announcement_text;
  if (typeof row.announcement_enabled === 'boolean') {
    result.announcementEnabled = row.announcement_enabled;
  }
  if (typeof row.support_email === 'string') result.supportEmail = row.support_email;
  if (typeof row.support_phone === 'string') result.supportPhone = row.support_phone;
  if (typeof row.whatsapp_number === 'string') result.whatsappNumber = row.whatsapp_number;
  if (typeof row.studio_address === 'string') result.studioAddress = row.studio_address;
  if (typeof row.studio_hours === 'string') result.studioHours = row.studio_hours;
  if (typeof row.store_description === 'string') result.storeDescription = row.store_description;
  if (typeof row.about_store === 'string') result.aboutStore = row.about_store;
  if (typeof row.business_info === 'string') result.businessInfo = row.business_info;
  if (typeof row.support_info === 'string') result.supportInfo = row.support_info;
  if (typeof row.currency === 'string' && row.currency.trim()) {
    result.currency = row.currency.trim().toUpperCase();
  }
  const methods = normalizeEnabledPaymentMethods(row.enabled_payment_methods);
  if (methods) result.enabledPaymentMethods = methods;
  if (typeof row.bank_transfer_details === 'string') {
    result.bankTransferDetails = row.bank_transfer_details;
  }
  if (row.free_shipping_threshold != null && Number.isFinite(Number(row.free_shipping_threshold))) {
    result.freeShippingThreshold = Math.max(0, Number(row.free_shipping_threshold));
  }
  if (row.standard_shipping_rate != null && Number.isFinite(Number(row.standard_shipping_rate))) {
    result.standardShippingRate = Math.max(0, Number(row.standard_shipping_rate));
  }
  if (row.express_shipping_rate != null && Number.isFinite(Number(row.express_shipping_rate))) {
    result.expressShippingRate = Math.max(0, Number(row.express_shipping_rate));
  }
  if (row.keepsake_box_price != null && Number.isFinite(Number(row.keepsake_box_price))) {
    result.keepsakeBoxPrice = Math.max(0, Number(row.keepsake_box_price));
  }
  if (row.tax_rate_percent != null && Number.isFinite(Number(row.tax_rate_percent))) {
    result.taxRatePercent = Math.min(100, Math.max(0, Number(row.tax_rate_percent)));
  }
  if (row.low_stock_threshold != null && Number.isFinite(Number(row.low_stock_threshold))) {
    result.lowStockThreshold = Math.max(0, Math.round(Number(row.low_stock_threshold)));
  }

  return result;
}

export async function saveStoreSettingsToSupabase(settings: StoreSettings): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  await assertAuthenticatedAdmin();

  const methods = normalizeEnabledPaymentMethods(settings.enabledPaymentMethods);
  if (!methods || methods.length === 0) {
    throw new Error('Enable at least one payment method.');
  }

  const { error } = await supabase.from('store_settings').upsert(
    {
      id: 1,
      store_name: settings.storeName.trim(),
      tagline: settings.tagline.trim(),
      logo_url: settings.logoUrl.trim(),
      logo_storage_path: settings.logoStoragePath.trim(),
      announcement_text: settings.announcementText.trim(),
      announcement_enabled: Boolean(settings.announcementEnabled),
      support_email: settings.supportEmail.trim(),
      support_phone: settings.supportPhone.trim(),
      whatsapp_number: settings.whatsappNumber.trim(),
      studio_address: settings.studioAddress.trim(),
      studio_hours: settings.studioHours.trim(),
      store_description: settings.storeDescription.trim(),
      about_store: settings.aboutStore.trim(),
      business_info: settings.businessInfo.trim(),
      support_info: settings.supportInfo.trim(),
      currency: (settings.currency || 'PKR').trim().toUpperCase(),
      enabled_payment_methods: methods,
      bank_transfer_details: settings.bankTransferDetails.trim(),
      free_shipping_threshold: Math.max(0, Math.round(Number(settings.freeShippingThreshold) || 0)),
      standard_shipping_rate: Math.max(0, Math.round(Number(settings.standardShippingRate) || 0)),
      express_shipping_rate: Math.max(0, Math.round(Number(settings.expressShippingRate) || 0)),
      keepsake_box_price: Math.max(0, Math.round(Number(settings.keepsakeBoxPrice) || 0)),
      tax_rate_percent: Math.min(100, Math.max(0, Number(settings.taxRatePercent) || 0)),
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(error.message || 'Unable to save store settings to Supabase.');
  }
}

// -----------------------------------------------------------------------------
// Admin Notifications (strict admin-only RLS)
// -----------------------------------------------------------------------------
interface DbAdminNotificationRow {
  id: string;
  type: 'order' | 'inquiry' | 'stock' | 'system';
  title: string;
  message: string;
  related_order_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

function mapDbNotification(row: DbAdminNotificationRow): AdminNotification {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message || '',
    relatedOrderId: row.related_order_id || undefined,
    isRead: Boolean(row.is_read),
    readAt: row.read_at || undefined,
    createdAt: row.created_at,
  };
}

export async function fetchAdminNotificationsFromSupabase(): Promise<AdminNotification[]> {
  if (!supabase) return [];
  await assertAuthenticatedAdmin();

  const { data, error } = await supabase
    .from('admin_notifications')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load notifications.');
  }

  return ((data || []) as DbAdminNotificationRow[]).map(mapDbNotification);
}

export async function markNotificationReadDb(notificationId: string): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await assertAuthenticatedAdmin();

  const readAt = new Date().toISOString();
  const { error } = await supabase
    .from('admin_notifications')
    .update({ is_read: true, read_at: readAt })
    .eq('id', notificationId);

  if (error) {
    throw new Error(error.message || 'Unable to mark notification as read.');
  }
  return readAt;
}

export async function markAllNotificationsReadDb(): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await assertAuthenticatedAdmin();

  const readAt = new Date().toISOString();
  const { error } = await supabase
    .from('admin_notifications')
    .update({ is_read: true, read_at: readAt })
    .eq('is_read', false);

  if (error) {
    throw new Error(error.message || 'Unable to mark all notifications as read.');
  }
  return readAt;
}

