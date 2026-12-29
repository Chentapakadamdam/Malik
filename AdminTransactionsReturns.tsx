import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Landmark,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  ReturnRefundRecord,
  ReturnStatus,
  TransactionPaymentStatus,
  TransactionRecord,
} from '../../types/store';
import {
  confirmReturnRefundDb,
  createReturnRequestDb,
  downloadCsvFile,
  fetchGatewayStatusFromEdgeFunction,
  updateReturnStatusDb,
  verifyPaymentSecurelyDb,
  type GatewayStatusSnapshot,
} from '../../lib/adminOpsData';
import { formatMoney, formatShortDate } from '../../components/ui/IconHelpers';

const PAGE_SIZE = 10;

function txStatusClass(status: TransactionPaymentStatus): string {
  switch (status) {
    case 'Successful':
      return 'bg-[#E7F0EB] text-[#245C45] border-[#B6D2C2]';
    case 'Pending':
      return 'bg-[#FBF1D6] text-[#8F6510] border-[#E5B653]';
    case 'Failed':
      return 'bg-[#FBECEC] text-[#962828] border-[#E5B8B8]';
    case 'Refunded':
    case 'Partially Refunded':
      return 'bg-[#F6EAE5] text-[#B85636] border-[#DFB9AA]';
    default:
      return 'bg-[#F6ECE0] text-[#565A54] border-[#D6C3AC]';
  }
}

function returnStatusClass(status: ReturnStatus): string {
  switch (status) {
    case 'Refunded':
    case 'Completed':
      return 'bg-[#E7F0EB] text-[#245C45] border-[#B6D2C2]';
    case 'Approved':
    case 'Processing':
      return 'bg-[#FBF1D6] text-[#8F6510] border-[#E5B653]';
    case 'Rejected':
      return 'bg-[#FBECEC] text-[#962828] border-[#E5B8B8]';
    default:
      return 'bg-[#F6ECE0] text-[#565A54] border-[#D6C3AC]';
  }
}

function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPage,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPage: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;
  return (
    <div className="flex items-center justify-between pt-3 text-xs text-[#565A54]">
      <span className="tabular-nums">
        Page {page} of {totalPages} · {totalItems} records
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="px-3 py-1.5 border border-[#D6C3AC] bg-white disabled:opacity-40 hover:border-[#245C45]"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="px-3 py-1.5 border border-[#D6C3AC] bg-white disabled:opacity-40 hover:border-[#245C45]"
        >
          Next
        </button>
      </div>
    </div>
  );
}

type QuickFilter = 'All' | 'Pending' | 'Paid' | 'Failed' | 'Refunded' | 'COD';

export function AdminTransactions({
  transactions,
  loading,
  error,
  onRefresh,
}: {
  transactions: TransactionRecord[];
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
}) {
  const { showToast, refreshAdminData } = useStore();
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('All');
  const [methodFilter, setMethodFilter] = useState<
    'All' | 'Online' | 'EasyPaisa' | 'Bank Transfer' | 'COD' | 'Card'
  >('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatusSnapshot | null>(null);
  const [gatewayChecking, setGatewayChecking] = useState(false);

  const [selected, setSelected] = useState<TransactionRecord | null>(null);
  const [refInput, setRefInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [confirmAction, setConfirmAction] = useState<'Successful' | 'Failed' | 'Pending' | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const checkGatewayReadiness = async () => {
    setGatewayChecking(true);
    try {
      const status = await fetchGatewayStatusFromEdgeFunction();
      setGatewayStatus(status);
    } finally {
      setGatewayChecking(false);
    }
  };

  useEffect(() => {
    void checkGatewayReadiness();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (quickFilter === 'Pending' && tx.paymentStatus !== 'Pending') return false;
      if (quickFilter === 'Paid' && tx.paymentStatus !== 'Successful') return false;
      if (quickFilter === 'Failed' && tx.paymentStatus !== 'Failed') return false;
      if (
        quickFilter === 'Refunded' &&
        tx.paymentStatus !== 'Refunded' &&
        tx.paymentStatus !== 'Partially Refunded'
      ) {
        return false;
      }
      if (quickFilter === 'COD' && tx.paymentMethod !== 'COD') return false;

      if (methodFilter === 'Online' && tx.paymentMethod === 'COD') return false;
      if (
        methodFilter !== 'All' &&
        methodFilter !== 'Online' &&
        tx.paymentMethod !== methodFilter
      ) {
        return false;
      }

      if (dateFrom && tx.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && tx.createdAt.slice(0, 10) > dateTo) return false;
      if (q) {
        const hay = [
          tx.transactionNumber,
          tx.orderNumber,
          tx.customerName,
          tx.customerEmail,
          tx.paymentGateway,
          tx.gatewayReference || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, quickFilter, methodFilter, dateFrom, dateTo]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const summary = useMemo(() => {
    const total = transactions.length;
    const paid = transactions.filter((t) => t.paymentStatus === 'Successful').length;
    const pending = transactions.filter((t) => t.paymentStatus === 'Pending').length;
    const failed = transactions.filter((t) => t.paymentStatus === 'Failed').length;
    const refunded = transactions.filter(
      (t) => t.paymentStatus === 'Refunded' || t.paymentStatus === 'Partially Refunded'
    ).length;
    const refundedAmount = transactions.reduce((s, t) => s + Math.max(0, t.refundAmount || 0), 0);

    const onlineTxs = transactions.filter((t) => t.paymentMethod !== 'COD');
    const codTxs = transactions.filter((t) => t.paymentMethod === 'COD');
    const onlinePaidAmount = onlineTxs
      .filter((t) => t.paymentStatus === 'Successful')
      .reduce((s, t) => s + t.amount, 0);
    const codPendingAmount = codTxs
      .filter((t) => t.paymentStatus === 'Pending')
      .reduce((s, t) => s + t.amount, 0);

    return {
      total,
      paid,
      pending,
      failed,
      refunded,
      refundedAmount,
      onlineCount: onlineTxs.length,
      onlinePaidAmount,
      codCount: codTxs.length,
      codPendingAmount,
    };
  }, [transactions]);

  const handleExportCsv = () => {
    const headers = [
      'Transaction ID',
      'Order ID',
      'Customer Name',
      'Customer Email',
      'Amount',
      'Currency',
      'Payment Method',
      'Payment Gateway',
      'Channel',
      'Payment Status',
      'Gateway Reference',
      'Transaction Date',
      'Refund Amount',
      'Refund Status',
    ];
    const rows = filtered.map((t) => [
      t.transactionNumber,
      t.orderNumber,
      t.customerName,
      t.customerEmail,
      t.amount,
      t.currency,
      t.paymentMethod,
      t.paymentGateway,
      t.paymentMethod === 'COD' ? 'Offline (COD)' : 'Online / Bank',
      t.paymentStatus,
      t.gatewayReference || '',
      t.createdAt,
      t.refundAmount,
      t.refundStatus,
    ]);
    downloadCsvFile(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    showToast(`Exported ${filtered.length} transaction(s) to CSV`, 'success');
  };

  const openModal = (tx: TransactionRecord) => {
    setSelected(tx);
    setRefInput(tx.gatewayReference || '');
    setNoteInput(tx.notes || '');
    setActionError('');
    setConfirmAction(null);
  };

  const handleUpdatePayment = async (nextStatus: 'Successful' | 'Failed' | 'Pending') => {
    if (!selected) return;
    setActionError('');
    if (
      nextStatus === 'Successful' &&
      (selected.paymentMethod === 'Bank Transfer' ||
        selected.paymentMethod === 'EasyPaisa' ||
        selected.paymentMethod === 'Card') &&
      !refInput.trim()
    ) {
      setActionError(
        selected.paymentMethod === 'Bank Transfer'
          ? 'Enter the bank transfer reference number before verifying payment.'
          : 'Enter a verified EasyPaisa transaction reference before confirming payment.'
      );
      return;
    }

    setBusy(true);
    try {
      const result = await verifyPaymentSecurelyDb({
        transactionId: selected.id,
        newStatus: nextStatus,
        gatewayReference: refInput,
        notes: noteInput,
      });
      const label =
        nextStatus === 'Successful'
          ? selected.paymentMethod === 'Bank Transfer'
            ? 'Bank Transfer verified'
            : selected.paymentMethod === 'COD'
              ? 'COD payment collected'
              : 'Payment verified'
          : `marked ${nextStatus}`;
      showToast(
        `${selected.transactionNumber} ${label}${
          result.verifiedVia === 'edge_function' ? ' via Edge Function' : ''
        }`,
        'success'
      );
      setSelected(null);
      setConfirmAction(null);
      await Promise.all([onRefresh(), refreshAdminData()]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to verify transaction.');
    } finally {
      setBusy(false);
    }
  };

  const quickFilters: { id: QuickFilter; label: string; count: number }[] = [
    { id: 'All', label: 'All', count: summary.total },
    { id: 'Pending', label: 'Pending', count: summary.pending },
    { id: 'Paid', label: 'Paid', count: summary.paid },
    { id: 'Failed', label: 'Failed', count: summary.failed },
    { id: 'Refunded', label: 'Refunded', count: summary.refunded },
    { id: 'COD', label: 'COD', count: summary.codCount },
  ];

  const easypaisaReady = Boolean(gatewayStatus?.providers.easypaisa.configured);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">Transactions &amp; Payment Verification</h2>
          <p className="text-xs text-[#565A54] mt-0.5">
            Live Supabase payment ledger. EasyPaisa is the sole online gateway, COD stays separate, and delivery status stays independent of payment status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={loading || gatewayChecking}
            onClick={() => {
              void onRefresh();
              void checkGatewayReadiness();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6C3AC] bg-white hover:border-[#245C45] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || gatewayChecking ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#245C45] text-white font-medium hover:bg-[#1B4735] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FBECEC] border border-[#E5B8B8] text-xs text-[#962828]">{error}</div>
      )}

      {/* Payment Channels & EasyPaisa Edge Function Readiness */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="bg-white border border-[#E8DAC8] p-4 flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-[#245C45] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#292D2A]">EasyPaisa Online Payment</p>
              <span
                className={`text-[10px] font-medium ${
                  easypaisaReady ? 'text-[#245C45]' : 'text-[#8F6510]'
                }`}
              >
                {easypaisaReady
                  ? `Configured (${gatewayStatus?.mode || 'sandbox'})`
                  : 'Awaiting Secrets'}
              </span>
            </div>
            <p className="text-[11px] text-[#565A54] mt-0.5">
              {easypaisaReady
                ? 'Server-side HMAC-SHA256 verification active via Supabase Edge Functions.'
                : 'Set EASYPAISA_STORE_ID & EASYPAISA_HASH_KEY in Supabase Edge Function Secrets.'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E8DAC8] p-4 flex items-start gap-3">
          <Landmark className="w-4 h-4 text-[#245C45] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#292D2A]">Bank Transfer</p>
              <span className="text-[10px] font-medium text-[#245C45]">Active</span>
            </div>
            <p className="text-[11px] text-[#565A54] mt-0.5">
              Manual admin verification via bank transaction reference number.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E8DAC8] p-4 flex items-start gap-3">
          <Truck className="w-4 h-4 text-[#8F6510] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#292D2A]">Cash on Delivery (COD)</p>
              <span className="text-[10px] font-medium text-[#8F6510]">Separate</span>
            </div>
            <p className="text-[11px] text-[#565A54] mt-0.5 tabular-nums">
              {summary.codCount} order(s) · {formatMoney(summary.codPendingAmount)} pending on delivery
            </p>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Total Transactions</p>
          <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">{summary.total}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Paid (Online &amp; Verified)</p>
          <p className="font-display text-2xl text-[#245C45] tabular-nums mt-1">{summary.paid}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Pending</p>
          <p className="font-display text-2xl text-[#8F6510] tabular-nums mt-1">{summary.pending}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Failed</p>
          <p className="font-display text-2xl text-[#962828] tabular-nums mt-1">{summary.failed}</p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Online Paid Total</p>
          <p className="font-display text-xl text-[#245C45] tabular-nums mt-1 truncate">
            {formatMoney(summary.onlinePaidAmount)}
          </p>
        </div>
        <div className="bg-white border border-[#E8DAC8] p-4">
          <p className="text-[11px] text-[#6F726C]">Total Refunded</p>
          <p className="font-display text-xl text-[#B85636] tabular-nums mt-1 truncate">
            {formatMoney(summary.refundedAmount)}
          </p>
        </div>
      </div>

      {/* Requested Quick Filters: All, Pending, Paid, Failed, Refunded, COD */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {quickFilters.map((f) => {
          const active = quickFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setQuickFilter(f.id);
                setPage(1);
              }}
              className={`px-3.5 py-2 border transition-colors ${
                active
                  ? 'bg-[#245C45] border-[#245C45] text-white font-medium'
                  : 'bg-white border-[#D6C3AC] text-[#565A54] hover:border-[#245C45] hover:text-[#292D2A]'
              }`}
            >
              {f.label}{' '}
              <span className={`tabular-nums ${active ? 'text-white/85' : 'text-[#6F726C]'}`}>
                ({f.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Channel / Method & Date Range Filters */}
      <div className="bg-white border border-[#E8DAC8] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-[#6F726C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search TX ID, Order ID, customer, gateway reference…"
            className="w-full pl-8 pr-3 py-2 border border-[#D6C3AC]"
          />
        </div>
        <select
          value={methodFilter}
          onChange={(e) => {
            setMethodFilter(
              e.target.value as 'All' | 'Online' | 'EasyPaisa' | 'Bank Transfer' | 'COD' | 'Card'
            );
            setPage(1);
          }}
          className="px-3 py-2 border border-[#D6C3AC] bg-white"
        >
          <option value="All">All Channels</option>
          <option value="EasyPaisa">EasyPaisa Online Payment</option>
          <option value="Bank Transfer">Bank Transfer</option>
          <option value="Online">All Online / Bank (excl. COD)</option>
          <option value="COD">Cash on Delivery (COD)</option>
          <option value="Card">Historical Card Records</option>
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="px-2 py-2 border border-[#D6C3AC]"
          />
          <input
            type="date"
            aria-label="To date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="px-2 py-2 border border-[#D6C3AC]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[960px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-3 font-medium">Transaction ID</th>
              <th className="py-3 px-3 font-medium">Order ID</th>
              <th className="py-3 px-3 font-medium">Customer</th>
              <th className="py-3 px-3 font-medium">Payment Method</th>
              <th className="py-3 px-3 font-medium text-right">Amount</th>
              <th className="py-3 px-3 font-medium">Payment Status</th>
              <th className="py-3 px-3 font-medium">Reference</th>
              <th className="py-3 px-3 font-medium">Date</th>
              <th className="py-3 px-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {loading && transactions.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-[#565A54]">
                  <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#245C45]" />
                  Loading transactions from Supabase…
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-[#6F726C]">
                  {transactions.length === 0
                    ? 'No real payment transactions recorded yet. Transactions appear automatically from real customer orders.'
                    : 'No transactions match your current filters.'}
                </td>
              </tr>
            ) : (
              paged.map((tx) => {
                const isCod = tx.paymentMethod === 'COD';
                const displayStatus = tx.paymentStatus === 'Successful' ? 'Paid' : tx.paymentStatus;
                return (
                  <tr key={tx.id} className="hover:bg-[#FFF8F0]">
                    <td className="py-3 px-3 font-mono text-[#292D2A]">{tx.transactionNumber}</td>
                    <td className="py-3 px-3 font-mono text-[#565A54]">{tx.orderNumber}</td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#292D2A]">{tx.customerName || '—'}</div>
                      <div className="text-[11px] text-[#6F726C]">{tx.customerEmail}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 text-[#292D2A]">
                        <span>{tx.paymentMethod}</span>
                        {isCod && (
                          <span className="text-[10px] px-1.5 py-0.5 border border-[#E5B653] bg-[#FBF1D6] text-[#8F6510]">
                            Offline
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#6F726C]">{tx.paymentGateway}</div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium text-[#292D2A]">
                      {tx.currency} {Math.round(tx.amount).toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 border text-[11px] font-medium ${txStatusClass(
                          tx.paymentStatus
                        )}`}
                      >
                        {displayStatus}
                      </span>
                      {tx.refundAmount > 0 && (
                        <div className="text-[10px] text-[#B85636] tabular-nums mt-0.5">
                          Refund: {formatMoney(tx.refundAmount)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#565A54]">
                      {tx.gatewayReference || '—'}
                    </td>
                    <td className="py-3 px-3 tabular-nums text-[#565A54]">
                      {formatShortDate(tx.createdAt)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openModal(tx)}
                        className="text-[#245C45] font-medium hover:underline"
                      >
                        {tx.paymentMethod === 'Bank Transfer' && tx.paymentStatus === 'Pending'
                          ? 'Verify'
                          : 'Details'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar page={page} totalItems={filtered.length} pageSize={PAGE_SIZE} onPage={setPage} />

      <p className="text-[11px] text-[#6F726C]">
        EasyPaisa credentials, Hash Keys, card numbers, and PINs are never collected or stored in
        Supabase tables or frontend code. All automated EasyPaisa signature checks run inside
        server-side Supabase Edge Functions.
      </p>

      {/* Transaction Details & Verification Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#292D2A]/45" onClick={() => setSelected(null)} />
          <div className="relative z-10 bg-white border border-[#E8DAC8] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <div>
                <p className="text-[11px] text-[#6F726C]">
                  {selected.paymentMethod === 'COD'
                    ? 'Cash on Delivery Record (Offline)'
                    : 'Online / Bank Payment Record'}
                </p>
                <h3 className="font-mono text-lg text-[#292D2A]">{selected.transactionNumber}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1 text-[#565A54]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[#6F726C]">Order Number</p>
                <p className="font-mono text-[#292D2A] mt-0.5">{selected.orderNumber}</p>
              </div>
              <div>
                <p className="text-[#6F726C]">Amount &amp; Currency</p>
                <p className="font-semibold text-[#292D2A] tabular-nums mt-0.5">
                  {selected.currency} {Math.round(selected.amount).toLocaleString('en-US')}
                </p>
              </div>
              <div>
                <p className="text-[#6F726C]">Customer</p>
                <p className="text-[#292D2A] mt-0.5">{selected.customerName || '—'}</p>
                <p className="text-[#6F726C]">{selected.customerEmail}</p>
              </div>
              <div>
                <p className="text-[#6F726C]">Method / Gateway</p>
                <p className="text-[#292D2A] mt-0.5">{selected.paymentMethod}</p>
                <p className="text-[#6F726C]">{selected.paymentGateway}</p>
              </div>
              <div>
                <p className="text-[#6F726C]">Current Payment Status</p>
                <span
                  className={`inline-block mt-1 px-2 py-0.5 border font-medium ${txStatusClass(
                    selected.paymentStatus
                  )}`}
                >
                  {selected.paymentStatus === 'Successful' ? 'Paid' : selected.paymentStatus}
                </span>
              </div>
              <div>
                <p className="text-[#6F726C]">Refund Summary</p>
                <p className="text-[#292D2A] mt-0.5 tabular-nums">
                  {formatMoney(selected.refundAmount)} ({selected.refundStatus})
                </p>
              </div>
              <div>
                <p className="text-[#6F726C]">Created</p>
                <p className="text-[#292D2A] mt-0.5 tabular-nums">
                  {new Date(selected.createdAt).toLocaleString('en-US', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <div>
                <p className="text-[#6F726C]">Verified At</p>
                <p className="text-[#292D2A] mt-0.5 tabular-nums">
                  {selected.verifiedAt
                    ? new Date(selected.verifiedAt).toLocaleString('en-US', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : 'Not yet verified'}
                </p>
              </div>
            </div>

            {selected.paymentStatus !== 'Refunded' && selected.paymentStatus !== 'Partially Refunded' && (
              <div className="p-4 bg-[#FFF8F0] border border-[#E8DAC8] space-y-3">
                <p className="font-semibold text-[#292D2A]">
                  {selected.paymentMethod === 'Bank Transfer'
                    ? 'Verify Bank Transfer Payment'
                    : selected.paymentMethod === 'COD'
                      ? 'Record Cash on Delivery Collection'
                      : 'Verify EasyPaisa Payment'}
                </p>
                <p className="text-[#565A54]">
                  Updates both this transaction and the linked order’s <strong>payment status</strong>{' '}
                  only. Delivery/fulfillment status remains strictly independent.
                </p>

                <div>
                  <label className="block text-[#565A54] mb-1">
                    {selected.paymentMethod === 'Bank Transfer'
                      ? 'Bank Transaction Reference Number (required)'
                      : selected.paymentMethod === 'COD'
                        ? 'Receipt / Rider Reference (optional)'
                        : 'EasyPaisa Transaction Reference / TID (required to confirm)'}
                  </label>
                  <input
                    type="text"
                    value={refInput}
                    onChange={(e) => setRefInput(e.target.value)}
                    placeholder={
                      selected.paymentMethod === 'Bank Transfer'
                        ? 'e.g. IBFT-98421044'
                        : selected.paymentMethod === 'COD'
                          ? 'e.g. COD-SLIP-102'
                          : 'e.g. EP-88291044'
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D6C3AC] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Verification Notes</label>
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Optional receipt or reconciliation note..."
                    className="w-full px-3 py-2 bg-white border border-[#D6C3AC]"
                  />
                </div>

                {actionError && <p className="text-[#962828] font-medium">{actionError}</p>}

                {confirmAction ? (
                  <div className="p-3 bg-white border border-[#245C45] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span>
                      Confirm marking this transaction as{' '}
                      <strong>{confirmAction === 'Successful' ? 'Paid' : confirmAction}</strong>?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleUpdatePayment(confirmAction)}
                        className="px-3 py-1.5 bg-[#245C45] text-white font-medium disabled:opacity-50"
                      >
                        {busy ? 'Verifying…' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmAction(null)}
                        className="px-3 py-1.5 border border-[#D6C3AC] bg-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selected.paymentStatus !== 'Successful' && (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('Successful')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#245C45] text-white font-medium hover:bg-[#1B4735]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {selected.paymentMethod === 'Bank Transfer'
                            ? 'Verify Bank Transfer'
                            : selected.paymentMethod === 'COD'
                              ? 'Mark Cash Collected'
                              : 'Confirm Payment Paid'}
                        </span>
                      </button>
                    )}
                    {selected.paymentStatus !== 'Failed' && (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('Failed')}
                        className="px-3.5 py-2 border border-[#E5B8B8] bg-white text-[#962828] hover:bg-[#FBECEC]"
                      >
                        Mark Failed
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminReturnsRefunds({
  returnsList,
  transactions,
  loading,
  error,
  onRefresh,
}: {
  returnsList: ReturnRefundRecord[];
  transactions: TransactionRecord[];
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
}) {
  const { state, showToast, refreshAdminData } = useStore();
  const [statusFilter, setStatusFilter] = useState<'All' | ReturnStatus>('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Create return modal
  const [showCreate, setShowCreate] = useState(false);
  const [orderId, setOrderId] = useState(state.orders[0]?.id || '');
  const [productName, setProductName] = useState('');
  const [reason, setReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState('Manual Bank Transfer');
  const [createBusy, setCreateBusy] = useState(false);

  // Confirm refund modal
  const [confirmRefundTarget, setConfirmRefundTarget] = useState<ReturnRefundRecord | null>(null);
  const [confirmAmount, setConfirmAmount] = useState('');
  const [confirmRef, setConfirmRef] = useState('');
  const [confirmRestock, setConfirmRestock] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returnsList.filter((r) => {
      if (statusFilter !== 'All' && r.returnStatus !== statusFilter) return false;
      if (q) {
        const hay = [r.returnNumber, r.orderNumber, r.customerName, r.productName, r.returnReason]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [returnsList, statusFilter, search]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const ord = state.orders.find((o) => o.id === orderId);
    if (!ord) {
      showToast('Select an existing order for this return request.', 'error');
      return;
    }
    const tx = transactions.find((t) => t.orderId === ord.id);
    const firstItem = ord.items[0];
    setCreateBusy(true);
    try {
      await createReturnRequestDb({
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        transactionId: tx?.id,
        userId: ord.customerId || undefined,
        customerName: ord.customerName,
        customerEmail: ord.customerEmail,
        productId: firstItem?.productId || undefined,
        productName: productName.trim() || firstItem?.name || 'Order items',
        returnReason: reason.trim() || 'Customer requested return',
        refundAmount: Number(refundAmount) || ord.total,
        refundMethod,
      });
      showToast('Return request created', 'success');
      setShowCreate(false);
      setProductName('');
      setReason('');
      setRefundAmount('');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create return request.', 'error');
    } finally {
      setCreateBusy(false);
    }
  };

  const handleStatusStep = async (row: ReturnRefundRecord, nextStatus: Exclude<ReturnStatus, 'Refunded'>) => {
    try {
      await updateReturnStatusDb(row.id, row.returnNumber, nextStatus);
      showToast(`Return ${row.returnNumber} marked ${nextStatus}`, 'success');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update return status.', 'error');
    }
  };

  const handleConfirmRefund = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmRefundTarget) return;
    setConfirmError('');
    const amt = Math.round(Number(confirmAmount) || 0);
    if (amt <= 0) {
      setConfirmError('Refund amount must be greater than PKR 0.');
      return;
    }
    setConfirmBusy(true);
    try {
      await confirmReturnRefundDb({
        returnId: confirmRefundTarget.id,
        refundAmount: amt,
        refundReference: confirmRef,
        restock: confirmRestock,
      });
      showToast(`Refund of ${formatMoney(amt)} confirmed`, 'success');
      setConfirmRefundTarget(null);
      await Promise.all([onRefresh(), refreshAdminData()]);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'Refund confirmation failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">Returns &amp; Refunds</h2>
          <p className="text-xs text-[#565A54] mt-0.5">
            Refunds are marked Refunded only after explicit gateway or authorized manual confirmation.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6C3AC] bg-white hover:border-[#245C45]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={state.orders.length === 0}
            onClick={() => {
              setOrderId(state.orders[0]?.id || '');
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#245C45] text-white font-medium hover:bg-[#1B4735] disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Return Request</span>
          </button>
        </div>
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
            placeholder="Search Return ID, Order ID, customer, product…"
            className="w-full pl-8 pr-3 py-2 bg-white border border-[#D6C3AC]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'Requested', 'Approved', 'Rejected', 'Processing', 'Refunded', 'Completed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(s);
                setPage(1);
              }}
              className={`px-3 py-1.5 border ${
                statusFilter === s
                  ? 'bg-[#245C45] border-[#245C45] text-white'
                  : 'bg-white border-[#D6C3AC] text-[#565A54]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[960px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-3 font-medium">Return ID</th>
              <th className="py-3 px-3 font-medium">Order ID</th>
              <th className="py-3 px-3 font-medium">Customer</th>
              <th className="py-3 px-3 font-medium">Product</th>
              <th className="py-3 px-3 font-medium">Reason</th>
              <th className="py-3 px-3 font-medium">Status</th>
              <th className="py-3 px-3 font-medium text-right">Refund</th>
              <th className="py-3 px-3 font-medium">Method</th>
              <th className="py-3 px-3 font-medium">Requested / Done</th>
              <th className="py-3 px-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-[#6F726C]">
                  {loading
                    ? 'Loading returns & refunds…'
                    : 'No return or refund requests recorded yet.'}
                </td>
              </tr>
            ) : (
              paged.map((r) => (
                <tr key={r.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-3 font-mono text-[#292D2A]">{r.returnNumber}</td>
                  <td className="py-3 px-3 font-mono text-[#565A54]">{r.orderNumber}</td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-[#292D2A]">{r.customerName}</div>
                    <div className="text-[11px] text-[#6F726C]">{r.customerEmail}</div>
                  </td>
                  <td className="py-3 px-3 text-[#292D2A] max-w-[160px] truncate">{r.productName}</td>
                  <td className="py-3 px-3 text-[#565A54] max-w-[160px] truncate">{r.returnReason}</td>
                  <td className="py-3 px-3">
                    <span className={`inline-block px-2 py-0.5 border text-[11px] font-medium ${returnStatusClass(r.returnStatus)}`}>
                      {r.returnStatus}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-medium text-[#292D2A]">
                    {formatMoney(r.refundAmount)}
                  </td>
                  <td className="py-3 px-3 text-[#565A54]">{r.refundMethod}</td>
                  <td className="py-3 px-3 tabular-nums text-[11px] text-[#565A54]">
                    <div>{formatShortDate(r.requestedAt)}</div>
                    <div className="text-[#6F726C]">
                      {r.completedAt ? `Done ${formatShortDate(r.completedAt)}` : 'Open'}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap space-x-2">
                    {r.returnStatus === 'Requested' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleStatusStep(r, 'Approved')}
                          className="text-[#245C45] font-medium hover:underline"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStatusStep(r, 'Rejected')}
                          className="text-[#962828] hover:underline"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {r.returnStatus === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusStep(r, 'Processing')}
                        className="text-[#8F6510] font-medium hover:underline"
                      >
                        Process
                      </button>
                    )}
                    {(r.returnStatus === 'Approved' || r.returnStatus === 'Processing') && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRefundTarget(r);
                          setConfirmAmount(String(r.refundAmount));
                          setConfirmRef('');
                          setConfirmRestock(false);
                          setConfirmError('');
                        }}
                        className="text-[#245C45] font-semibold hover:underline"
                      >
                        Confirm Refund
                      </button>
                    )}
                    {r.returnStatus === 'Refunded' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusStep(r, 'Completed')}
                        className="text-[#245C45] hover:underline"
                      >
                        Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar page={page} totalItems={filtered.length} pageSize={PAGE_SIZE} onPage={setPage} />

      {/* Create return modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#292D2A]/45" onClick={() => setShowCreate(false)} />
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="relative z-10 bg-white border border-[#E8DAC8] max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <h3 className="font-display text-xl text-[#292D2A]">New Return Request</h3>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[#565A54] mb-1">Order</label>
              <select
                value={orderId}
                onChange={(e) => {
                  setOrderId(e.target.value);
                  const ord = state.orders.find((o) => o.id === e.target.value);
                  if (ord) {
                    setProductName(ord.items[0]?.name || '');
                    setRefundAmount(String(ord.total));
                  }
                }}
                className="w-full px-3 py-2 border border-[#D6C3AC] bg-white"
              >
                {state.orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.customerName} ({formatMoney(o.total)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#565A54] mb-1">Product Name</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Product being returned"
                className="w-full px-3 py-2 border border-[#D6C3AC]"
              />
            </div>
            <div>
              <label className="block text-[#565A54] mb-1">Return Reason *</label>
              <textarea
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Damaged in transit, wrong item, etc."
                className="w-full px-3 py-2 border border-[#D6C3AC]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#565A54] mb-1">Refund Amount (PKR)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Refund Method</label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC] bg-white"
                >
                  <option>Manual Bank Transfer</option>
                  <option>Cash Refund</option>
                  <option>Original Payment Method</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={createBusy}
                className="px-5 py-2 bg-[#245C45] text-white font-medium disabled:opacity-50"
              >
                {createBusy ? 'Saving…' : 'Create Return'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 border border-[#D6C3AC] bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Refund modal */}
      {confirmRefundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#292D2A]/45" onClick={() => setConfirmRefundTarget(null)} />
          <form
            onSubmit={(e) => void handleConfirmRefund(e)}
            className="relative z-10 bg-white border border-[#E8DAC8] max-w-md w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <h3 className="font-display text-xl text-[#292D2A]">Confirm Refund</h3>
              <button type="button" onClick={() => setConfirmRefundTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#565A54] leading-relaxed">
              Only confirm after the refund has been verified through the payment gateway or sent manually. Return <span className="font-mono text-[#292D2A]">{confirmRefundTarget.returnNumber}</span> (Order <span className="font-mono text-[#292D2A]">{confirmRefundTarget.orderNumber}</span>).
            </p>
            <div>
              <label className="block text-[#565A54] mb-1">Confirmed Refund Amount (PKR)</label>
              <input
                type="number"
                min={1}
                required
                value={confirmAmount}
                onChange={(e) => setConfirmAmount(e.target.value)}
                className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[#565A54] mb-1">Gateway / Bank Refund Reference</label>
              <input
                type="text"
                value={confirmRef}
                onChange={(e) => setConfirmRef(e.target.value)}
                placeholder="e.g. RFD-2026-0041"
                className="w-full px-3 py-2 border border-[#D6C3AC] font-mono"
              />
            </div>
            {confirmRefundTarget.productId && (
              <label className="flex items-center gap-2 text-[#292D2A]">
                <input
                  type="checkbox"
                  checked={confirmRestock}
                  onChange={(e) => setConfirmRestock(e.target.checked)}
                  className="accent-[#245C45]"
                />
                <span>Restock 1 unit of "{confirmRefundTarget.productName}"</span>
              </label>
            )}
            {confirmError && <p className="text-[#962828] font-medium">{confirmError}</p>}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={confirmBusy}
                className="px-5 py-2 bg-[#245C45] text-white font-medium disabled:opacity-50"
              >
                {confirmBusy ? 'Confirming…' : 'Confirm Refund Processed'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmRefundTarget(null)}
                className="px-4 py-2 border border-[#D6C3AC] bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
