import { useMemo, useState } from 'react';
import { BarChart3, Download, RefreshCw, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  ActivityCategory,
  AdminActivityLog,
  CartEventRecord,
  InventoryMovement,
  TransactionRecord,
} from '../../types/store';
import { downloadCsvFile, updateLowStockThresholdDb } from '../../lib/adminOpsData';
import { SmartImage } from '../../components/ui/SmartImage';
import { formatMoney, formatShortDate } from '../../components/ui/IconHelpers';

const PAGE_SIZE = 10;

type DatePreset = 'today' | '7d' | '30d' | 'this_month' | 'last_month' | 'custom';
type Granularity = 'daily' | 'weekly' | 'monthly';

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function getPresetRange(preset: DatePreset, customFrom: string, customTo: string): { from: Date; to: Date } {
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  switch (preset) {
    case 'today':
      return { from: startOfDay(now), to: endOfToday };
    case '7d': {
      const f = new Date(now);
      f.setDate(now.getDate() - 6);
      return { from: startOfDay(f), to: endOfToday };
    }
    case '30d': {
      const f = new Date(now);
      f.setDate(now.getDate() - 29);
      return { from: startOfDay(f), to: endOfToday };
    }
    case 'this_month':
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: endOfToday };
    case 'last_month':
      return {
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
      };
    case 'custom': {
      const f = customFrom ? new Date(`${customFrom}T00:00:00`) : new Date(now.getFullYear(), now.getMonth(), 1);
      const t = customTo ? new Date(`${customTo}T23:59:59`) : endOfToday;
      return { from: f, to: t };
    }
  }
}

function bucketKeyForDate(dt: Date, granularity: Granularity): string {
  if (granularity === 'daily') {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  if (granularity === 'monthly') {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  }
  const copy = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const day = copy.getDay();
  copy.setDate(copy.getDate() - day);
  return `Wk ${copy.getMonth() + 1}/${copy.getDate()}`;
}

function MiniBarChart({
  title,
  subtitle,
  items,
  colorClass,
  formatVal,
}: {
  title: string;
  subtitle: string;
  items: { key: string; label: string; value: number }[];
  colorClass: string;
  formatVal?: (n: number) => string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="bg-white border border-[#E8DAC8] p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-display text-base text-[#292D2A]">{title}</h3>
          <p className="text-[11px] text-[#6F726C]">{subtitle}</p>
        </div>
        <BarChart3 className="w-4 h-4 text-[#6F726C]" />
      </div>
      {items.length === 0 || items.every((i) => i.value === 0) ? (
        <div className="h-36 flex items-center justify-center text-xs text-[#6F726C]">
          No recorded activity in this date range.
        </div>
      ) : (
        <div className="h-36 flex items-end justify-between gap-2 pt-3">
          {items.map((item) => {
            const pct = item.value > 0 ? Math.max(8, Math.round((item.value / max) * 100)) : 2;
            return (
              <div key={item.key} className="flex-1 min-w-0 flex flex-col items-center gap-1.5">
                <span className="text-[10px] text-[#565A54] tabular-nums truncate max-w-full">
                  {item.value > 0 ? (formatVal ? formatVal(item.value) : item.value) : '0'}
                </span>
                <div className="w-full h-24 bg-[#F6ECE0] flex items-end">
                  <div
                    className={`w-full ${item.value > 0 ? colorClass : 'bg-[#E8DAC8]'}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-[#6F726C] truncate max-w-full">{item.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Reports & Analytics
// -----------------------------------------------------------------------------
export function AdminReportsAnalytics({ transactions }: { transactions: TransactionRecord[] }) {
  const { state } = useStore();
  const [preset, setPreset] = useState<DatePreset>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [granularity, setGranularity] = useState<Granularity>('daily');

  const range = useMemo(() => getPresetRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const metrics = useMemo(() => {
    const inRange = (iso: string) => {
      const t = new Date(iso).getTime();
      return !Number.isNaN(t) && t >= range.from.getTime() && t <= range.to.getTime();
    };

    const ordersInRange = state.orders.filter((o) => inRange(o.createdAt));
    const txInRange = transactions.filter((t) => inRange(t.createdAt));
    const customersInRange = state.customers.filter(
      (c) => c.role === 'customer' && inRange(c.joinedAt)
    );

    const grossSales = ordersInRange
      .filter((o) => o.status !== 'Cancelled')
      .reduce((s, o) => s + o.total, 0);

    const successfulPayments =
      txInRange.length > 0
        ? txInRange
            .filter((t) => t.paymentStatus === 'Successful' || t.paymentStatus === 'Partially Refunded')
            .reduce((s, t) => s + t.amount, 0)
        : ordersInRange
            .filter((o) => (o.paymentStatus === 'Paid' || o.paymentStatus === 'Partially Refunded') && o.status !== 'Cancelled')
            .reduce((s, o) => s + o.total, 0);

    const successfulCount =
      txInRange.length > 0
        ? txInRange.filter((t) => t.paymentStatus === 'Successful').length
        : ordersInRange.filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled').length;

    const pendingCount =
      txInRange.length > 0
        ? txInRange.filter((t) => t.paymentStatus === 'Pending').length
        : ordersInRange.filter(
            (o) =>
              o.status !== 'Cancelled' &&
              (o.paymentStatus === 'Pending Payment' || o.paymentStatus === 'Pending on Delivery')
          ).length;

    const refundedAmount =
      txInRange.length > 0
        ? txInRange.reduce((s, t) => s + Math.max(0, t.refundAmount || 0), 0)
        : ordersInRange
            .filter((o) => o.paymentStatus === 'Refunded')
            .reduce((s, o) => s + o.total, 0);

    const netRevenue = Math.max(0, successfulPayments - refundedAmount);
    const cancelledOrders = ordersInRange.filter((o) => o.status === 'Cancelled').length;
    const avgOrderValue = successfulCount > 0 ? netRevenue / successfulCount : 0;

    // Best-selling products (non-cancelled orders in range)
    const soldMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const ord of ordersInRange) {
      if (ord.status === 'Cancelled') continue;
      for (const it of ord.items) {
        const key = it.productId || it.name;
        const curr = soldMap.get(key) || { name: it.name, qty: 0, revenue: 0 };
        curr.qty += it.quantity;
        curr.revenue += it.unitPrice * it.quantity;
        soldMap.set(key, curr);
      }
    }
    const bestSellers = Array.from(soldMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    const mostViewed = [...state.products]
      .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
      .slice(0, 6);

    // Chart buckets
    const revBuckets = new Map<string, number>();
    const ordBuckets = new Map<string, number>();
    const custBuckets = new Map<string, number>();

    for (const o of ordersInRange) {
      const k = bucketKeyForDate(new Date(o.createdAt), granularity);
      ordBuckets.set(k, (ordBuckets.get(k) || 0) + 1);
      if (o.paymentStatus === 'Paid' && o.status !== 'Cancelled') {
        revBuckets.set(k, (revBuckets.get(k) || 0) + o.total);
      }
    }
    for (const c of customersInRange) {
      const k = bucketKeyForDate(new Date(c.joinedAt), granularity);
      custBuckets.set(k, (custBuckets.get(k) || 0) + 1);
    }

    const sortEntries = (m: Map<string, number>) =>
      Array.from(m.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-10)
        .map(([key, value]) => ({
          key,
          label: granularity === 'daily' ? key.slice(5) : key,
          value,
        }));

    return {
      grossSales,
      successfulPayments,
      successfulCount,
      pendingCount,
      refundedAmount,
      netRevenue,
      totalOrders: ordersInRange.length,
      cancelledOrders,
      avgOrderValue,
      newCustomers: customersInRange.length,
      bestSellers,
      mostViewed,
      revSeries: sortEntries(revBuckets),
      ordSeries: sortEntries(ordBuckets),
      custSeries: sortEntries(custBuckets),
    };
  }, [state.orders, state.customers, state.products, transactions, range, granularity]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">Reports &amp; Analytics</h2>
          <p className="text-xs text-[#565A54] mt-0.5">
            Strict accounting: cancelled and unpaid orders are excluded from completed revenue.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsvFile(
              `report-${preset}-${new Date().toISOString().slice(0, 10)}.csv`,
              ['Metric', 'Value'],
              [
                ['Gross Sales (Non-Cancelled)', metrics.grossSales],
                ['Successful Payments', metrics.successfulPayments],
                ['Refunded Amount', metrics.refundedAmount],
                ['Net Revenue', metrics.netRevenue],
                ['Total Orders', metrics.totalOrders],
                ['Cancelled Orders', metrics.cancelledOrders],
                ['Pending Payments', metrics.pendingCount],
                ['Average Paid Order Value', Math.round(metrics.avgOrderValue)],
                ['New Customers', metrics.newCustomers],
              ]
            )
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-[#245C45] text-white font-medium hover:bg-[#1B4735]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Summary CSV</span>
        </button>
      </div>

      {/* Date Filters */}
      <div className="bg-white border border-[#E8DAC8] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'this_month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' },
              { id: 'custom', label: 'Custom Range' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3 py-1.5 border ${
                preset === p.id
                  ? 'bg-[#245C45] border-[#245C45] text-white'
                  : 'bg-white border-[#D6C3AC] text-[#565A54]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {preset === 'custom' && (
            <>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2 py-1.5 border border-[#D6C3AC]"
              />
              <span className="text-[#6F726C]">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2 py-1.5 border border-[#D6C3AC]"
              />
            </>
          )}
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as Granularity)}
            className="px-2.5 py-1.5 border border-[#D6C3AC] bg-white"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
      </div>

      {/* Revenue Clarity Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Gross Sales (Excl. Cancelled)</p>
          <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
            {formatMoney(metrics.grossSales)}
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Successful Payments</p>
          <p className="font-display text-2xl text-[#245C45] tabular-nums mt-1">
            {formatMoney(metrics.successfulPayments)}
          </p>
          <p className="text-[11px] text-[#565A54] mt-0.5 tabular-nums">
            {metrics.successfulCount} paid transaction(s)
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Refunded Amount</p>
          <p className="font-display text-2xl text-[#B85636] tabular-nums mt-1">
            {formatMoney(metrics.refundedAmount)}
          </p>
        </div>
        <div className="bg-white border border-[#245C45] p-4">
          <p className="text-[11px] text-[#245C45] font-medium">Net Revenue</p>
          <p className="font-display text-2xl text-[#245C45] tabular-nums mt-1">
            {formatMoney(metrics.netRevenue)}
          </p>
          <p className="text-[11px] text-[#565A54] mt-0.5">Successful − Refunded</p>
        </div>
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Total Orders</p>
          <p className="text-xl font-semibold text-[#292D2A] tabular-nums mt-0.5">{metrics.totalOrders}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Avg. Paid Order Value</p>
          <p className="text-xl font-semibold text-[#292D2A] tabular-nums mt-0.5">
            {formatMoney(metrics.avgOrderValue)}
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Pending Payments</p>
          <p className="text-xl font-semibold text-[#8F6510] tabular-nums mt-0.5">{metrics.pendingCount}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Cancelled Orders</p>
          <p className="text-xl font-semibold text-[#962828] tabular-nums mt-0.5">{metrics.cancelledOrders}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">New Customers</p>
          <p className="text-xl font-semibold text-[#292D2A] tabular-nums mt-0.5">{metrics.newCustomers}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <MiniBarChart
          title="Revenue"
          subtitle={`Paid revenue (${granularity})`}
          items={metrics.revSeries}
          colorClass="bg-[#245C45]"
          formatVal={(v) => `Rs ${(v / 1000).toFixed(0)}k`}
        />
        <MiniBarChart
          title="Orders"
          subtitle={`Orders placed (${granularity})`}
          items={metrics.ordSeries}
          colorClass="bg-[#D97757]"
        />
        <MiniBarChart
          title="Customer Growth"
          subtitle={`New registrations (${granularity})`}
          items={metrics.custSeries}
          colorClass="bg-[#E5B653]"
        />
      </div>

      {/* Best-selling & Most viewed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-white border border-[#E8DAC8] p-5">
          <h3 className="font-display text-lg text-[#292D2A] mb-3">Best-Selling Products</h3>
          {metrics.bestSellers.length === 0 ? (
            <p className="text-[#6F726C]">No completed product sales in this period.</p>
          ) : (
            <div className="divide-y divide-[#E8DAC8]">
              {metrics.bestSellers.map((p) => (
                <div key={p.name} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[#292D2A] truncate font-medium">{p.name}</span>
                  <span className="tabular-nums text-[#565A54] shrink-0">
                    {p.qty} sold · {formatMoney(p.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="bg-white border border-[#E8DAC8] p-5">
          <h3 className="font-display text-lg text-[#292D2A] mb-3">Most Viewed Products</h3>
          {metrics.mostViewed.every((p) => (p.viewCount || 0) === 0) ? (
            <p className="text-[#6F726C]">
              No product views recorded yet. Views start tracking automatically once migration 004 is applied.
            </p>
          ) : (
            <div className="divide-y divide-[#E8DAC8]">
              {metrics.mostViewed.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[#292D2A] truncate font-medium">{p.name}</span>
                  <span className="tabular-nums text-[#565A54] shrink-0">
                    {p.viewCount || 0} views
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Inventory Management (reuses existing products.stock — zero duplicates)
// -----------------------------------------------------------------------------
export function AdminInventory({
  movements,
  onRefreshMovements,
}: {
  movements: InventoryMovement[];
  onRefreshMovements: () => Promise<void>;
}) {
  const { state, adjustProductStock, showToast } = useStore();
  const [thresholdInput, setThresholdInput] = useState(String(state.settings.lowStockThreshold ?? 10));
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out' | 'in'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const threshold = Math.max(0, Number(state.settings.lowStockThreshold ?? 10));

  const soldByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of state.orders) {
      if (o.status === 'Cancelled') continue;
      for (const it of o.items) {
        if (it.productId) {
          map.set(it.productId, (map.get(it.productId) || 0) + it.quantity);
        }
      }
    }
    return map;
  }, [state.orders]);

  const catById = useMemo(() => new Map(state.categories.map((c) => [c.id, c.name])), [state.categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (stockFilter === 'low' && (p.stock === 0 || p.stock > threshold)) return false;
      if (stockFilter === 'in' && p.stock <= threshold) return false;
      if (q) {
        const hay = `${p.id} ${p.sku} ${p.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.products, stockFilter, threshold, search]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSaveThreshold = async () => {
    setSavingThreshold(true);
    try {
      await updateLowStockThresholdDb(Number(thresholdInput));
      showToast('Low-stock alert threshold saved', 'success');
      await onRefreshMovements();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save threshold.', 'error');
    } finally {
      setSavingThreshold(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">Inventory Management</h2>
          <p className="text-xs text-[#565A54] mt-0.5">
            Live stock synced directly with <span className="font-mono">public.products.stock</span> (no duplicate stock records).
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label className="text-[#565A54]">Low-stock alert ≤</label>
          <input
            type="number"
            min={0}
            value={thresholdInput}
            onChange={(e) => setThresholdInput(e.target.value)}
            className="w-20 px-2.5 py-1.5 border border-[#D6C3AC] bg-white tabular-nums"
          />
          <button
            type="button"
            disabled={savingThreshold}
            onClick={() => void handleSaveThreshold()}
            className="px-3.5 py-1.5 bg-[#245C45] text-white font-medium disabled:opacity-50"
          >
            {savingThreshold ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#6F726C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Product ID, SKU, or name…"
            className="w-full pl-8 pr-3 py-2 bg-white border border-[#D6C3AC]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'All Stock' },
              { id: 'low', label: 'Low Stock' },
              { id: 'out', label: 'Out of Stock' },
              { id: 'in', label: 'In Stock' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setStockFilter(f.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 border ${
                stockFilter === f.id
                  ? 'bg-[#245C45] border-[#245C45] text-white'
                  : 'bg-white border-[#D6C3AC] text-[#565A54]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[820px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-3 font-medium">Product</th>
              <th className="py-3 px-3 font-medium">Product ID</th>
              <th className="py-3 px-3 font-medium">Category</th>
              <th className="py-3 px-3 font-medium text-right">Available</th>
              <th className="py-3 px-3 font-medium text-right">Units Sold</th>
              <th className="py-3 px-3 font-medium">Status</th>
              <th className="py-3 px-3 font-medium text-right">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {paged.map((p) => {
              const out = p.stock <= 0;
              const low = !out && p.stock <= threshold;
              return (
                <tr key={p.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-3 flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#F0E4D5] shrink-0 overflow-hidden">
                      {p.images[0] && (
                        <SmartImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <span className="font-medium text-[#292D2A]">{p.name}</span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#565A54]">{p.id}</td>
                  <td className="py-3 px-3 text-[#565A54]">{catById.get(p.categoryId) || '—'}</td>
                  <td className="py-3 px-3 text-right tabular-nums font-semibold text-[#292D2A]">
                    {p.stock}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-[#565A54]">
                    {soldByProduct.get(p.id) || 0}
                  </td>
                  <td className="py-3 px-3">
                    {out ? (
                      <span className="px-2 py-0.5 border border-[#E5B8B8] bg-[#FBECEC] text-[#962828] font-medium">
                        Out of Stock
                      </span>
                    ) : low ? (
                      <span className="px-2 py-0.5 border border-[#E5B653] bg-[#FBF1D6] text-[#8F6510] font-medium">
                        Low Stock
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 border border-[#B6D2C2] bg-[#E7F0EB] text-[#245C45] font-medium">
                        In Stock
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => void adjustProductStock(p.id, Math.max(0, p.stock - 1))}
                      className="px-2 py-1 border border-[#D6C3AC] bg-white hover:border-[#245C45]"
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      onClick={() => void adjustProductStock(p.id, p.stock + 10)}
                      className="px-2 py-1 border border-[#D6C3AC] bg-white hover:border-[#245C45]"
                    >
                      +10
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-[#565A54]">
          <span>
            Page {page} of {Math.ceil(filtered.length / PAGE_SIZE)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="px-3 py-1.5 border border-[#D6C3AC] bg-white disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= Math.ceil(filtered.length / PAGE_SIZE)}
              onClick={() => setPage(page + 1)}
              className="px-3 py-1.5 border border-[#D6C3AC] bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Recent stock movement ledger */}
      <div className="bg-white border border-[#E8DAC8] p-5 text-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg text-[#292D2A]">Recent Inventory Movements</h3>
          <button
            type="button"
            onClick={() => void onRefreshMovements()}
            className="inline-flex items-center gap-1 text-[#245C45] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
        {movements.length === 0 ? (
          <p className="text-[#6F726C]">No stock changes logged yet.</p>
        ) : (
          <div className="divide-y divide-[#E8DAC8] max-h-60 overflow-y-auto">
            {movements.slice(0, 20).map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-medium text-[#292D2A]">{m.productName || m.productId}</span>{' '}
                  <span className="text-[#6F726C]">({m.reason.replace(/_/g, ' ')})</span>
                </div>
                <div className="tabular-nums shrink-0 text-right">
                  <span className={m.delta >= 0 ? 'text-[#245C45] font-medium' : 'text-[#962828] font-medium'}>
                    {m.delta >= 0 ? `+${m.delta}` : m.delta}
                  </span>{' '}
                  <span className="text-[#6F726C]">
                    ({m.previousStock} → {m.newStock}) · {formatShortDate(m.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Abandoned Cart Analytics (privacy-respecting)
// -----------------------------------------------------------------------------
export function AdminAbandonedCarts({
  cartEvents,
  loading,
  error,
  onRefresh,
}: {
  cartEvents: CartEventRecord[];
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
}) {
  const [view, setView] = useState<'abandoned' | 'completed'>('abandoned');
  const rows = cartEvents.filter((c) => (view === 'abandoned' ? !c.orderCompleted : c.orderCompleted));
  const abandonedValue = cartEvents
    .filter((c) => !c.orderCompleted)
    .reduce((s, c) => s + c.cartValue, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">Abandoned Cart Analytics</h2>
          <p className="text-xs text-[#565A54] mt-0.5">
            Privacy-safe cart tracking using anonymous session IDs for guests and Customer IDs for signed-in shoppers.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#D6C3AC] bg-white hover:border-[#245C45]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FBECEC] border border-[#E5B8B8] text-xs text-[#962828]">{error}</div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Abandoned Carts</p>
          <p className="font-display text-2xl text-[#B85636] tabular-nums mt-1">
            {cartEvents.filter((c) => !c.orderCompleted).length}
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Potential Abandoned Value</p>
          <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
            {formatMoney(abandonedValue)}
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Checkouts Started (Open)</p>
          <p className="font-display text-2xl text-[#8F6510] tabular-nums mt-1">
            {cartEvents.filter((c) => !c.orderCompleted && c.checkoutStarted).length}
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[#6F726C]">Orders Completed</p>
          <p className="font-display text-2xl text-[#245C45] tabular-nums mt-1">
            {cartEvents.filter((c) => c.orderCompleted).length}
          </p>
        </div>
      </div>

      <div className="flex gap-2 text-xs">
        <button
          type="button"
          onClick={() => setView('abandoned')}
          className={`px-3.5 py-1.5 border ${
            view === 'abandoned'
              ? 'bg-[#245C45] border-[#245C45] text-white'
              : 'bg-white border-[#D6C3AC] text-[#565A54]'
          }`}
        >
          Abandoned Carts ({cartEvents.filter((c) => !c.orderCompleted).length})
        </button>
        <button
          type="button"
          onClick={() => setView('completed')}
          className={`px-3.5 py-1.5 border ${
            view === 'completed'
              ? 'bg-[#245C45] border-[#245C45] text-white'
              : 'bg-white border-[#D6C3AC] text-[#565A54]'
          }`}
        >
          Completed Orders ({cartEvents.filter((c) => c.orderCompleted).length})
        </button>
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[780px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-3 font-medium">Customer / Session</th>
              <th className="py-3 px-3 font-medium">Cart Products</th>
              <th className="py-3 px-3 font-medium text-right">Cart Value</th>
              <th className="py-3 px-3 font-medium">Checkout Started</th>
              <th className="py-3 px-3 font-medium">Order Completed</th>
              <th className="py-3 px-3 font-medium">Last Activity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#6F726C]">
                  {loading ? 'Loading cart analytics…' : `No ${view} carts recorded yet.`}
                </td>
              </tr>
            ) : (
              rows.map((c) => (
                <tr key={c.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-3 font-mono text-[11px] text-[#292D2A]">
                    {c.userId ? `Customer ${c.userId.slice(0, 8)}…` : `Guest ${c.sessionKey.slice(0, 12)}…`}
                  </td>
                  <td className="py-3 px-3 text-[#565A54]">
                    {c.items.length === 0
                      ? '—'
                      : c.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-medium text-[#292D2A]">
                    {formatMoney(c.cartValue)}
                  </td>
                  <td className="py-3 px-3">{c.checkoutStarted ? 'Yes' : 'No'}</td>
                  <td className="py-3 px-3">{c.orderCompleted ? 'Yes' : 'No'}</td>
                  <td className="py-3 px-3 tabular-nums text-[#565A54]">
                    {new Date(c.lastActivityAt).toLocaleString('en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Admin Activity Logs (append-only)
// -----------------------------------------------------------------------------
export function AdminActivityLogsTab({
  logs,
  loading,
  error,
  onRefresh,
}: {
  logs: AdminActivityLog[];
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
}) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ActivityCategory>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (categoryFilter !== 'all' && l.category !== categoryFilter) return false;
      if (q) {
        const hay = `${l.id} ${l.adminEmail} ${l.action} ${l.relatedRecordId} ${l.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, categoryFilter, search]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">Admin Activity Logs</h2>
          <p className="text-xs text-[#565A54] mt-0.5">
            Append-only audit trail accessible strictly to authorized administrators.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#D6C3AC] bg-white hover:border-[#245C45]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FBECEC] border border-[#E5B8B8] text-xs text-[#962828]">{error}</div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#6F726C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search action, record ID, admin, or details…"
            className="w-full pl-8 pr-3 py-2 bg-white border border-[#D6C3AC]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as 'all' | ActivityCategory);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-[#D6C3AC]"
        >
          <option value="all">All Categories</option>
          <option value="product">Products</option>
          <option value="order">Orders</option>
          <option value="transaction">Transactions</option>
          <option value="refund">Returns &amp; Refunds</option>
          <option value="customer">Customers</option>
          <option value="coupon">Coupons</option>
          <option value="inventory">Inventory</option>
          <option value="settings">Settings</option>
        </select>
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[820px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-3 font-medium">Activity ID</th>
              <th className="py-3 px-3 font-medium">Admin</th>
              <th className="py-3 px-3 font-medium">Action</th>
              <th className="py-3 px-3 font-medium">Record ID</th>
              <th className="py-3 px-3 font-medium">Summary</th>
              <th className="py-3 px-3 font-medium">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#6F726C]">
                  {loading ? 'Loading activity logs…' : 'No admin activity logged yet.'}
                </td>
              </tr>
            ) : (
              paged.map((l) => (
                <tr key={l.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-3 font-mono text-[11px] text-[#565A54]">
                    {l.id.slice(0, 8)}
                  </td>
                  <td className="py-3 px-3 text-[#292D2A]">
                    <div>{l.adminEmail || '—'}</div>
                    {l.adminId && (
                      <div className="font-mono text-[10px] text-[#6F726C]">
                        {l.adminId.slice(0, 8)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-medium text-[#292D2A]">{l.action}</span>
                    <div className="text-[10px] uppercase tracking-wider text-[#6F726C]">
                      {l.category}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#565A54]">
                    {l.relatedRecordId || '—'}
                  </td>
                  <td className="py-3 px-3 text-[#565A54] max-w-[260px]">{l.summary}</td>
                  <td className="py-3 px-3 tabular-nums text-[#565A54] whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString('en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-[#565A54]">
          <span>
            Page {page} of {Math.ceil(filtered.length / PAGE_SIZE)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="px-3 py-1.5 border border-[#D6C3AC] bg-white disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= Math.ceil(filtered.length / PAGE_SIZE)}
              onClick={() => setPage(page + 1)}
              className="px-3 py-1.5 border border-[#D6C3AC] bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
