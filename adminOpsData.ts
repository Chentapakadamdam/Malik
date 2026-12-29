import type {
  ActivityCategory,
  AdminActivityLog,
  CartEventItemSnapshot,
  CartEventRecord,
  InventoryMovement,
  ReturnRefundRecord,
  ReturnStatus,
  TransactionPaymentStatus,
  TransactionRecord,
} from '../types/store';
import { supabase } from './supabase';
import { fetchMyProfile, verifyIsAdminRpc } from './supabaseData';

const ANON_CART_SESSION_KEY = 'am_cart_session_key_v1';

/** Returns a random anonymous cart session identifier (no PII stored). */
export function getOrCreateCartSessionKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    let key = window.localStorage.getItem(ANON_CART_SESSION_KEY);
    if (!key || key.length < 8) {
      key = `sess_${crypto.randomUUID().replace(/-/g, '')}`;
      window.localStorage.setItem(ANON_CART_SESSION_KEY, key);
    }
    return key;
  } catch {
    return '';
  }
}

async function ensureAdmin(): Promise<{ userId: string; email: string }> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Administrator sign-in required.');
  const profile = await fetchMyProfile(data.user.id);
  const ok = profile?.role === 'admin' || (await verifyIsAdminRpc());
  if (!ok) throw new Error('Access denied. Administrator privileges are required.');
  return { userId: data.user.id, email: profile?.email || data.user.email || '' };
}

/** Neutralizes spreadsheet formula injection before exporting CSV cells. */
export function escapeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// -----------------------------------------------------------------------------
// Public Storefront Tracking (privacy-safe RPCs)
// -----------------------------------------------------------------------------
export async function trackProductViewDb(productId: string): Promise<void> {
  if (!supabase || !productId) return;
  try {
    await supabase.rpc('increment_product_view', { p_product_id: productId });
  } catch {
    // Non-blocking: silently ignore if migration 004 has not been applied yet
  }
}

export async function trackCartEventDb(
  items: CartEventItemSnapshot[],
  cartValue: number,
  checkoutStarted = false
): Promise<void> {
  if (!supabase) return;
  const sessionKey = getOrCreateCartSessionKey();
  if (!sessionKey) return;
  try {
    await supabase.rpc('upsert_cart_event', {
      p_session_key: sessionKey,
      p_items: items,
      p_cart_value: Math.max(0, Math.round(cartValue)),
      p_checkout_started: Boolean(checkoutStarted),
    });
  } catch {
    // Non-blocking
  }
}

export async function markCartOrderCompletedDb(orderId: string): Promise<void> {
  if (!supabase || !orderId) return;
  const sessionKey = getOrCreateCartSessionKey();
  if (!sessionKey) return;
  try {
    await supabase.rpc('mark_cart_order_completed', {
      p_session_key: sessionKey,
      p_order_id: orderId,
    });
  } catch {
    // Non-blocking
  }
}

// -----------------------------------------------------------------------------
// Transactions (admin-only)
// -----------------------------------------------------------------------------
export async function fetchTransactionsFromSupabase(): Promise<TransactionRecord[]> {
  if (!supabase) return [];
  await ensureAdmin();
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    transactionNumber: String(r.transaction_number || ''),
    orderId: String(r.order_id || ''),
    orderNumber: String(r.order_number || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    customerName: String(r.customer_name || ''),
    customerEmail: String(r.customer_email || ''),
    amount: Number(r.amount) || 0,
    currency: String(r.currency || 'PKR'),
    paymentMethod: (r.payment_method as TransactionRecord['paymentMethod']) || 'COD',
    paymentGateway: String(r.payment_gateway || 'Not Configured'),
    paymentStatus: (r.payment_status as TransactionPaymentStatus) || 'Pending',
    gatewayReference: r.gateway_reference ? String(r.gateway_reference) : undefined,
    webhookEventId: r.webhook_event_id ? String(r.webhook_event_id) : undefined,
    refundAmount: Number(r.refund_amount) || 0,
    refundStatus: (r.refund_status as TransactionRecord['refundStatus']) || 'None',
    verifiedAt: r.verified_at ? String(r.verified_at) : undefined,
    confirmedBy: r.confirmed_by ? String(r.confirmed_by) : undefined,
    notes: String(r.notes || ''),
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
  }));
}

export async function adminUpdateTransactionPaymentDb(input: {
  transactionId: string;
  newStatus: 'Successful' | 'Failed' | 'Pending';
  gatewayReference?: string;
  notes?: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await ensureAdmin();
  const { error } = await supabase.rpc('admin_update_transaction_payment', {
    p_transaction_id: input.transactionId,
    p_new_status: input.newStatus,
    p_gateway_reference: input.gatewayReference?.trim() || '',
    p_notes: input.notes?.trim() || '',
  });
  if (error) throw new Error(error.message);
}

export interface GatewayProviderStatus {
  configured: boolean;
  mode: string;
  integrationType?: string;
  label?: string;
  requiredSecrets?: string[];
}

export interface GatewayStatusSnapshot {
  edgeFunctionDeployed: boolean;
  mode: 'sandbox' | 'live' | 'unverified';
  providers: {
    easypaisa: GatewayProviderStatus;
    bankTransfer: GatewayProviderStatus;
    cod: GatewayProviderStatus;
  };
  checkedAt?: string;
  error?: string;
}

const DEFAULT_GATEWAY_STATUS: GatewayStatusSnapshot = {
  edgeFunctionDeployed: false,
  mode: 'unverified',
  providers: {
    easypaisa: {
      configured: false,
      mode: 'sandbox',
      integrationType: 'hosted_checkout',
      requiredSecrets: ['EASYPAISA_STORE_ID', 'EASYPAISA_HASH_KEY'],
    },
    bankTransfer: {
      configured: true,
      mode: 'manual_reference',
      label: 'Bank Transfer (Manual Reference Verification)',
    },
    cod: {
      configured: true,
      mode: 'offline_separate',
      label: 'Cash on Delivery (Separate from Online Payments)',
    },
  },
};

export async function fetchGatewayStatusFromEdgeFunction(): Promise<GatewayStatusSnapshot> {
  if (!supabase) return DEFAULT_GATEWAY_STATUS;
  try {
    await ensureAdmin();
    const { data, error } = await supabase.functions.invoke('payment-gateway-status', {
      method: 'POST',
      body: {},
    });
    if (error || !data || typeof data !== 'object') {
      return {
        ...DEFAULT_GATEWAY_STATUS,
        error: error?.message || 'Edge Function not deployed yet.',
      };
    }
    const payload = data as Partial<GatewayStatusSnapshot> & {
      edgeFunctionReady?: boolean;
      providers?: GatewayStatusSnapshot['providers'];
    };
    return {
      edgeFunctionDeployed: Boolean(payload.edgeFunctionReady),
      mode: payload.mode === 'live' ? 'live' : 'sandbox',
      providers: payload.providers || DEFAULT_GATEWAY_STATUS.providers,
      checkedAt: payload.checkedAt,
    };
  } catch (err) {
    return {
      ...DEFAULT_GATEWAY_STATUS,
      error: err instanceof Error ? err.message : 'Unable to reach payment status Edge Function.',
    };
  }
}

/**
 * Verifies a transaction using the secure `verify-payment` Supabase Edge Function.
 * If the Edge Function has not been deployed yet, falls back safely to the existing
 * admin-only Postgres RPC `public.admin_update_transaction_payment` from migration 004
 * so Bank Transfer and COD verification work immediately without interruption.
 */
export async function verifyPaymentSecurelyDb(input: {
  transactionId: string;
  newStatus: 'Successful' | 'Failed' | 'Pending';
  gatewayReference?: string;
  paymentGateway?: string;
  notes?: string;
}): Promise<{ verifiedVia: 'edge_function' | 'database_rpc' }> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await ensureAdmin();

  const payload = {
    transactionId: input.transactionId,
    newStatus: input.newStatus,
    gatewayReference: input.gatewayReference?.trim() || '',
    paymentGateway: input.paymentGateway?.trim() || '',
    notes: input.notes?.trim() || '',
  };

  try {
    const { data, error } = await supabase.functions.invoke('verify-payment', {
      method: 'POST',
      body: payload,
    });
    if (!error && data && (data as { ok?: boolean }).ok) {
      return { verifiedVia: 'edge_function' };
    }
    // If the Edge Function returned a genuine validation error (400/403/409), surface it directly
    const errMsg = error?.message || (data as { error?: string } | null)?.error || '';
    const isNotDeployed =
      !errMsg ||
      /Failed to send a request|404|not found|FunctionsFetchError|Relay Error/i.test(errMsg);
    if (!isNotDeployed) {
      throw new Error(errMsg);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const isNotDeployed =
      !msg || /Failed to send a request|404|not found|FunctionsFetchError|Relay Error/i.test(msg);
    if (!isNotDeployed) throw err;
  }

  // Fallback to migration 004's existing privileged admin RPC
  await adminUpdateTransactionPaymentDb({
    transactionId: input.transactionId,
    newStatus: input.newStatus,
    gatewayReference: input.gatewayReference,
    notes: input.notes,
  });
  return { verifiedVia: 'database_rpc' };
}

// -----------------------------------------------------------------------------
// Returns & Refunds (admin-only)
// -----------------------------------------------------------------------------
export async function fetchReturnsRefundsFromSupabase(): Promise<ReturnRefundRecord[]> {
  if (!supabase) return [];
  await ensureAdmin();
  const { data, error } = await supabase
    .from('returns_refunds')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  return (data || []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    returnNumber: String(r.return_number || ''),
    orderId: String(r.order_id || ''),
    orderNumber: String(r.order_number || ''),
    transactionId: r.transaction_id ? String(r.transaction_id) : undefined,
    userId: r.user_id ? String(r.user_id) : undefined,
    customerName: String(r.customer_name || ''),
    customerEmail: String(r.customer_email || ''),
    productId: r.product_id ? String(r.product_id) : undefined,
    productName: String(r.product_name || ''),
    returnReason: String(r.return_reason || ''),
    returnStatus: (r.return_status as ReturnStatus) || 'Requested',
    refundAmount: Number(r.refund_amount) || 0,
    currency: String(r.currency || 'PKR'),
    refundMethod: String(r.refund_method || 'Manual Bank Transfer'),
    refundGatewayReference: r.refund_gateway_reference
      ? String(r.refund_gateway_reference)
      : undefined,
    refundConfirmedBy: r.refund_confirmed_by ? String(r.refund_confirmed_by) : undefined,
    refundConfirmedAt: r.refund_confirmed_at ? String(r.refund_confirmed_at) : undefined,
    restockProduct: Boolean(r.restock_product),
    notes: String(r.notes || ''),
    requestedAt: String(r.requested_at || r.created_at || ''),
    completedAt: r.completed_at ? String(r.completed_at) : undefined,
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
  }));
}

export async function createReturnRequestDb(input: {
  orderId: string;
  orderNumber: string;
  transactionId?: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  productId?: string;
  productName: string;
  returnReason: string;
  refundAmount: number;
  refundMethod: string;
  notes?: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await ensureAdmin();
  const returnNumber = `RET-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  const { error } = await supabase.from('returns_refunds').insert({
    return_number: returnNumber,
    order_id: input.orderId,
    order_number: input.orderNumber,
    transaction_id: input.transactionId || null,
    user_id: input.userId || null,
    customer_name: input.customerName.trim(),
    customer_email: input.customerEmail.trim(),
    product_id: input.productId || null,
    product_name: input.productName.trim(),
    return_reason: input.returnReason.trim(),
    return_status: 'Requested',
    refund_amount: Math.max(0, Math.round(input.refundAmount)),
    currency: 'PKR',
    refund_method: input.refundMethod.trim() || 'Manual Bank Transfer',
    notes: input.notes?.trim() || '',
  });
  if (error) throw new Error(error.message);
  await logAdminActivity({
    action: 'Return request created',
    category: 'refund',
    relatedRecordId: returnNumber,
    summary: `Created return request for order ${input.orderNumber} (${input.productName})`,
  });
}

export async function updateReturnStatusDb(
  returnId: string,
  returnNumber: string,
  status: Exclude<ReturnStatus, 'Refunded'>,
  notes?: string
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await ensureAdmin();
  const payload: Record<string, unknown> = { return_status: status };
  if (notes !== undefined) payload.notes = notes.trim();
  if (status === 'Completed') payload.completed_at = new Date().toISOString();

  const { error } = await supabase.from('returns_refunds').update(payload).eq('id', returnId);
  if (error) throw new Error(error.message);
  await logAdminActivity({
    action: `Return marked ${status}`,
    category: 'refund',
    relatedRecordId: returnNumber,
    summary: `Updated return ${returnNumber} status to ${status}`,
  });
}

export async function confirmReturnRefundDb(input: {
  returnId: string;
  refundAmount: number;
  refundReference?: string;
  restock?: boolean;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await ensureAdmin();
  const { error } = await supabase.rpc('admin_confirm_refund', {
    p_return_id: input.returnId,
    p_refund_amount: Math.max(0, Math.round(input.refundAmount)),
    p_refund_reference: input.refundReference?.trim() || '',
    p_restock: Boolean(input.restock),
  });
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Inventory Movements & Low-Stock Threshold (admin-only)
// -----------------------------------------------------------------------------
export async function fetchInventoryMovementsFromSupabase(): Promise<InventoryMovement[]> {
  if (!supabase) return [];
  await ensureAdmin();
  const { data, error } = await supabase
    .from('inventory_movements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);

  return (data || []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    productId: String(r.product_id || ''),
    productName: String(r.product_name || ''),
    delta: Number(r.delta) || 0,
    previousStock: Number(r.previous_stock) || 0,
    newStock: Number(r.new_stock) || 0,
    reason: (r.reason as InventoryMovement['reason']) || 'manual_adjustment',
    relatedOrderId: r.related_order_id ? String(r.related_order_id) : undefined,
    actorId: r.actor_id ? String(r.actor_id) : undefined,
    notes: String(r.notes || ''),
    createdAt: String(r.created_at || ''),
  }));
}

export async function updateLowStockThresholdDb(threshold: number): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  await ensureAdmin();
  const safe = Math.max(0, Math.min(10000, Math.round(threshold)));
  const { error } = await supabase
    .from('store_settings')
    .update({ low_stock_threshold: safe })
    .eq('id', 1);
  if (error) throw new Error(error.message);
  await logAdminActivity({
    action: 'Low-stock threshold updated',
    category: 'inventory',
    relatedRecordId: 'store_settings:1',
    summary: `Set low-stock alert threshold to ${safe} units`,
  });
}

// -----------------------------------------------------------------------------
// Abandoned Cart Events (admin-only)
// -----------------------------------------------------------------------------
export async function fetchCartEventsFromSupabase(): Promise<CartEventRecord[]> {
  if (!supabase) return [];
  await ensureAdmin();
  const { data, error } = await supabase
    .from('cart_events')
    .select('*')
    .order('last_activity_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);

  return (data || []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    sessionKey: String(r.session_key || ''),
    userId: r.user_id ? String(r.user_id) : undefined,
    items: Array.isArray(r.items) ? (r.items as CartEventItemSnapshot[]) : [],
    cartValue: Number(r.cart_value) || 0,
    checkoutStarted: Boolean(r.checkout_started),
    checkoutStartedAt: r.checkout_started_at ? String(r.checkout_started_at) : undefined,
    orderCompleted: Boolean(r.order_completed),
    orderId: r.order_id ? String(r.order_id) : undefined,
    lastActivityAt: String(r.last_activity_at || r.updated_at || ''),
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
  }));
}

// -----------------------------------------------------------------------------
// Admin Activity Logs (append-only, strict admin-only RLS)
// -----------------------------------------------------------------------------
export async function fetchAdminActivityLogsFromSupabase(): Promise<AdminActivityLog[]> {
  if (!supabase) return [];
  await ensureAdmin();
  const { data, error } = await supabase
    .from('admin_activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);

  return (data || []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    adminId: r.admin_id ? String(r.admin_id) : undefined,
    adminEmail: String(r.admin_email || ''),
    action: String(r.action || ''),
    category: (r.category as ActivityCategory) || 'other',
    relatedRecordId: String(r.related_record_id || ''),
    summary: String(r.summary || ''),
    metadata:
      r.metadata && typeof r.metadata === 'object'
        ? (r.metadata as Record<string, unknown>)
        : undefined,
    createdAt: String(r.created_at || ''),
  }));
}

export async function logAdminActivity(input: {
  action: string;
  category: ActivityCategory;
  relatedRecordId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!supabase) return;
  try {
    const admin = await ensureAdmin();
    await supabase.from('admin_activity_logs').insert({
      admin_id: admin.userId,
      admin_email: admin.email,
      action: input.action,
      category: input.category,
      related_record_id: input.relatedRecordId || '',
      summary: input.summary,
      metadata: input.metadata || {},
    });
  } catch {
    // Do not block primary admin workflow if migration 004 has not been applied yet
  }
}
