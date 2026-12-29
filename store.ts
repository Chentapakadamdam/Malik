export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'EasyPaisa' | 'Bank Transfer' | 'COD' | 'Card';

export type ProductStatus = 'Active' | 'Draft' | 'Archived';

export type GiftOccasion =
  | 'Housewarming'
  | 'Wedding'
  | 'Birthday'
  | 'Thank You'
  | 'Anniversary'
  | 'Self-Care';

export type WrappingOption = 'standard_linen' | 'keepsake_box';

export interface Subcategory {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  accentNote: string;
  subcategories: Subcategory[];
}

export interface ProductVariant {
  id: string;
  label: string;
  swatchHex?: string;
  priceDelta: number;
  stock: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  categoryId: string;
  subcategoryId: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  status: ProductStatus;
  shortDescription: string;
  description: string;
  materials: string[];
  dimensions: string;
  careInstructions: string;
  originNote: string;
  occasions: GiftOccasion[];
  images: string[];
  variants: ProductVariant[];
  personalizable: boolean;
  personalizationLabel?: string;
  featured: boolean;
  bestseller: boolean;
  kicker?: string;
  createdAt: string;
  rating: number;
  reviewCount: number;
  viewCount?: number;
  imageRecords?: ProductImageRecord[];
}

export interface ProductImageRecord {
  id: string;
  productId: string;
  storagePath: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
  createdAt?: string;
}

export interface CartItem {
  key: string; // productId + variantId + personalization
  productId: string;
  variantId?: string;
  variantLabel?: string;
  quantity: number;
  unitPrice: number;
  personalizationText?: string;
  giftNote?: string;
}

export interface Address {
  id: string;
  customerId: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface GiftReminder {
  id: string;
  customerId: string;
  recipientName: string;
  occasion: GiftOccasion | 'Holiday';
  date: string; // YYYY-MM-DD
  budgetNote: string;
  giftIdea: string;
}

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  name: string;
  slug: string;
  image: string;
  variantLabel?: string;
  quantity: number;
  unitPrice: number;
  personalizationText?: string;
  giftNote?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items: OrderItemSnapshot[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  shippingCost: number;
  shippingMethod: 'standard' | 'express';
  wrappingOption: WrappingOption;
  wrappingCost: number;
  tax: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus:
    | 'Pending Payment'
    | 'Pending on Delivery'
    | 'Paid'
    | 'Failed'
    | 'Refunded'
    | 'Partially Refunded'
    | 'Cancelled';
  orderGiftMessage?: string;
  status: OrderStatus;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  customerId?: string;
  authorName: string;
  location: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  verifiedPurchase: boolean;
  status: 'Approved' | 'Pending' | 'Hidden';
  studioReply?: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: 'percent' | 'fixed' | 'free_shipping';
  value: number;
  minOrder: number;
  expiresAt: string;
  active: boolean;
  usageCount: number;
}

export interface ContactMessage {
  id: string;
  type: 'General Inquiry' | 'Custom / Bulk Gifting' | 'Order Support';
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  quantityEstimate?: string;
  eventDate?: string;
  createdAt: string;
  status: 'Unread' | 'Replied' | 'Archived';
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  joinedAt: string;
  role: 'customer' | 'admin';
  newsletterOptIn: boolean;
  notes?: string;
}

export interface JournalArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  readTime: string;
  publishedAt: string;
  excerpt: string;
  image: string;
  body: string[];
}

export interface AdminNotification {
  id: string;
  type: 'order' | 'inquiry' | 'stock' | 'system';
  title: string;
  message: string;
  relatedOrderId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  logoStoragePath: string;
  announcementText: string;
  announcementEnabled: boolean;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  studioAddress: string;
  studioHours: string;
  storeDescription: string;
  aboutStore: string;
  businessInfo: string;
  supportInfo: string;
  currency: string;
  enabledPaymentMethods: PaymentMethod[];
  bankTransferDetails: string;
  freeShippingThreshold: number;
  standardShippingRate: number;
  expressShippingRate: number;
  keepsakeBoxPrice: number;
  taxRatePercent: number;
  lowStockThreshold: number;
}

export type TransactionPaymentStatus =
  | 'Pending'
  | 'Successful'
  | 'Failed'
  | 'Refunded'
  | 'Partially Refunded';

export type RefundStatus =
  | 'None'
  | 'Pending'
  | 'Partially Refunded'
  | 'Refunded'
  | 'Failed';

export type ReturnStatus =
  | 'Requested'
  | 'Approved'
  | 'Rejected'
  | 'Processing'
  | 'Refunded'
  | 'Completed';

export interface TransactionRecord {
  id: string;
  transactionNumber: string;
  orderId: string;
  orderNumber: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentGateway: string;
  paymentStatus: TransactionPaymentStatus;
  gatewayReference?: string;
  webhookEventId?: string;
  refundAmount: number;
  refundStatus: RefundStatus;
  verifiedAt?: string;
  confirmedBy?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRefundRecord {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  transactionId?: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  productId?: string;
  productName: string;
  returnReason: string;
  returnStatus: ReturnStatus;
  refundAmount: number;
  currency: string;
  refundMethod: string;
  refundGatewayReference?: string;
  refundConfirmedBy?: string;
  refundConfirmedAt?: string;
  restockProduct: boolean;
  notes: string;
  requestedAt: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: 'manual_adjustment' | 'order_placed' | 'order_cancelled' | 'return_restock' | 'initial_sync';
  relatedOrderId?: string;
  actorId?: string;
  notes: string;
  createdAt: string;
}

export interface CartEventItemSnapshot {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface CartEventRecord {
  id: string;
  sessionKey: string;
  userId?: string;
  items: CartEventItemSnapshot[];
  cartValue: number;
  checkoutStarted: boolean;
  checkoutStartedAt?: string;
  orderCompleted: boolean;
  orderId?: string;
  lastActivityAt: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityCategory =
  | 'product'
  | 'order'
  | 'customer'
  | 'coupon'
  | 'refund'
  | 'transaction'
  | 'settings'
  | 'inventory'
  | 'other';

export interface AdminActivityLog {
  id: string;
  adminId?: string;
  adminEmail: string;
  action: string;
  category: ActivityCategory;
  relatedRecordId: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'default' | 'success' | 'error';
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'shop'; category?: string; subcategory?: string; occasion?: GiftOccasion; q?: string }
  | { page: 'categories' }
  | { page: 'product'; slug: string }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'order-confirmed'; orderNumber: string }
  | { page: 'about' }
  | { page: 'gifting' }
  | { page: 'journal'; slug?: string }
  | { page: 'faq' }
  | { page: 'contact' }
  | { page: 'policy'; section: 'privacy' | 'terms' | 'shipping' }
  | { page: 'account'; tab?: string }
  | { page: 'admin'; tab?: string };
