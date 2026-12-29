import { useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Order, OrderStatus } from '../../types/store';
import { formatMoney, formatShortDate, getOrderStatusStyle } from '../../components/ui/IconHelpers';

export function AdminOrders() {
  const { state, updateOrderStatus } = useStore();
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [nextStatus, setNextStatus] = useState<OrderStatus>('Processing');

  const filtered =
    statusFilter === 'All'
      ? state.orders
      : state.orders.filter((o) => o.status === statusFilter);

  const openOrder = (ord: Order) => {
    setSelectedOrder(ord);
    setNextStatus(ord.status);
    setTrackingInput(ord.trackingNumber || '');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl text-[#292D2A]">
          Orders ({state.orders.length})
        </h2>
        <p className="text-xs text-[#565A54]">
          Review gift notes, update fulfillment status, and assign tracking numbers.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['All', 'Pending', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs border ${
              statusFilter === s
                ? 'bg-[#245C45] border-[#245C45] text-white'
                : 'bg-white border-[#D6C3AC] text-[#565A54]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[700px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-4 font-medium">Order</th>
              <th className="py-3 px-3 font-medium">Customer</th>
              <th className="py-3 px-3 font-medium">Date</th>
              <th className="py-3 px-3 font-medium">Payment</th>
              <th className="py-3 px-3 font-medium text-right">Total</th>
              <th className="py-3 px-3 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {filtered.map((ord) => {
              const st = getOrderStatusStyle(ord.status);
              return (
                <tr key={ord.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-4 font-mono text-[#292D2A]">{ord.orderNumber}</td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-[#292D2A]">{ord.customerName}</div>
                    <div className="text-[11px] text-[#6F726C]">{ord.customerEmail}</div>
                  </td>
                  <td className="py-3 px-3 tabular-nums text-[#565A54]">
                    {formatShortDate(ord.createdAt)}
                  </td>
                  <td className="py-3 px-3 text-[#565A54]">
                    {ord.paymentMethod} · {ord.paymentStatus}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-medium text-[#292D2A]">
                    {formatMoney(ord.total)}
                  </td>
                  <td className={`py-3 px-3 font-medium ${st.colorClass}`}>{ord.status}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(ord)}
                      className="text-[#245C45] font-medium hover:underline"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Order detail drawer/modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#292D2A]/45" onClick={() => setSelectedOrder(null)} />
          <div className="relative z-10 bg-white border border-[#E8DAC8] max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <h3 className="font-display text-xl text-[#292D2A]">
                Order <span className="font-mono text-base">{selectedOrder.orderNumber}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-[#565A54]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#6F726C] mb-1">Customer &amp; Contact</p>
                <p className="font-medium text-[#292D2A]">{selectedOrder.customerName}</p>
                <p className="text-[#565A54]">{selectedOrder.customerEmail}</p>
                <p className="text-[#565A54] tabular-nums">{selectedOrder.customerPhone}</p>
              </div>
              <div>
                <p className="text-[#6F726C] mb-1">Shipping Address</p>
                <p className="text-[#292D2A]">
                  {selectedOrder.shippingAddress.line1}
                  {selectedOrder.shippingAddress.line2
                    ? `, ${selectedOrder.shippingAddress.line2}`
                    : ''}
                </p>
                <p className="text-[#565A54]">
                  {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state}{' '}
                  {selectedOrder.shippingAddress.postalCode}
                </p>
              </div>
            </div>

            {selectedOrder.orderGiftMessage && (
              <div className="p-3 bg-[#F6ECE0] text-xs">
                <span className="text-[#6F726C]">Enclosure Card: </span>
                <span className="italic text-[#292D2A]">“{selectedOrder.orderGiftMessage}”</span>
              </div>
            )}

            <div className="divide-y divide-[#E8DAC8] text-xs">
              {selectedOrder.items.map((it, i) => (
                <div key={i} className="py-2.5 flex justify-between gap-4">
                  <div>
                    <p className="font-medium text-[#292D2A]">
                      {it.quantity} × {it.name}
                    </p>
                    <p className="text-[#565A54]">
                      {it.variantLabel || 'Standard'}
                      {it.personalizationText ? ` · Note: "${it.personalizationText}"` : ''}
                    </p>
                  </div>
                  <span className="tabular-nums font-medium">
                    {formatMoney(it.unitPrice * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 bg-[#FFF8F0] border border-[#E8DAC8] space-y-3 text-xs">
              <p className="font-semibold text-[#292D2A]">Update Fulfillment Status</p>
              <p className="text-[11px] text-[#6F726C]">
                Fulfillment status does not modify payment status. Manage payments and refunds
                independently under <strong>Transactions</strong> and <strong>Returns &amp; Refunds</strong>.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#565A54] mb-1">Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 bg-white border border-[#D6C3AC]"
                  >
                    {['Pending', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'].map(
                      (s) => (
                        <option key={s}>{s}</option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Tracking Number</label>
                  <input
                    type="text"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value)}
                    placeholder="e.g. 1Z999AA1..."
                    className="w-full px-3 py-2 bg-white border border-[#D6C3AC] font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(selectedOrder.id, nextStatus, trackingInput);
                  setSelectedOrder(null);
                }}
                className="px-4 py-2 font-medium bg-[#245C45] text-white"
              >
                Save Order Update
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminCustomers() {
  const { state, updateCustomerNote } = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const customers = state.customers.filter((c) => c.role === 'customer');
  const selected = customers.find((c) => c.id === selectedId);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl text-[#292D2A]">
          Customers ({customers.length})
        </h2>
        <p className="text-xs text-[#565A54]">
          Single-studio customer directory with purchase history and wrapping preferences.
        </p>
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[640px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-3 font-medium">Phone</th>
              <th className="py-3 px-3 font-medium">Joined</th>
              <th className="py-3 px-3 font-medium text-right">Orders</th>
              <th className="py-3 px-3 font-medium text-right">Lifetime Spend</th>
              <th className="py-3 px-4 font-medium text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {customers.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-[#6F726C]">
                  No registered customers yet.
                </td>
              </tr>
            )}
            {customers.map((c) => {
              const ords = state.orders.filter(
                (o) =>
                  o.customerId === c.id ||
                  o.customerEmail.toLowerCase() === c.email.toLowerCase()
              );
              const spent = ords
                .filter((o) => o.status !== 'Cancelled')
                .reduce((s, o) => s + o.total, 0);
              return (
                <tr key={c.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#292D2A]">{c.name}</p>
                    <p className="text-[11px] text-[#6F726C]">{c.email}</p>
                  </td>
                  <td className="py-3 px-3 text-[#565A54] tabular-nums">{c.phone}</td>
                  <td className="py-3 px-3 text-[#565A54] tabular-nums">{c.joinedAt}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-[#292D2A]">
                    {ords.length}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-medium text-[#292D2A]">
                    {formatMoney(spent)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setNoteInput(c.notes || '');
                      }}
                      className="text-[#245C45] font-medium hover:underline"
                    >
                      View
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="bg-white border border-[#245C45] p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg text-[#292D2A]">{selected.name}</h3>
              <p className="text-[#565A54]">{selected.email}</p>
              {(selected.address || selected.city || selected.country) && (
                <p className="text-[#565A54] mt-1">
                  {[selected.address, selected.city, selected.state, selected.postalCode, selected.country]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              )}
            </div>
            <button type="button" onClick={() => setSelectedId(null)} className="p-1 text-[#565A54]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div>
            <label className="block text-[#565A54] mb-1">Studio Note / Preference</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="e.g. Prefers unbleached flax ribbon..."
                className="flex-1 px-3 py-2 border border-[#D6C3AC]"
              />
              <button
                type="button"
                onClick={() => updateCustomerNote(selected.id, noteInput)}
                className="px-4 py-2 font-medium bg-[#245C45] text-white"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
