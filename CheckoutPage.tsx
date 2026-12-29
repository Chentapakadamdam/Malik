import { useEffect, useState, type FormEvent } from 'react';
import { Landmark, Lock, Smartphone, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PaymentMethod } from '../types/store';
import { SmartImage } from '../components/ui/SmartImage';
import { formatMoney } from '../components/ui/IconHelpers';
import { trackCartEventDb } from '../lib/adminOpsData';

export function CheckoutPage() {
  const { state, currentCustomer, cartTotals, placeOrder, navigate, showToast } = useStore();

  const configuredMethods: PaymentMethod[] =
    state.settings.enabledPaymentMethods && state.settings.enabledPaymentMethods.length > 0
      ? state.settings.enabledPaymentMethods
      : ['EasyPaisa', 'Bank Transfer', 'COD'];

  // Checkout offers EasyPaisa Online Payment, Bank Transfer, and COD only (excludes legacy Card)
  const enabledMethods: PaymentMethod[] = configuredMethods.filter((m) => m !== 'Card');
  const activeMethods: PaymentMethod[] =
    enabledMethods.length > 0 ? enabledMethods : ['EasyPaisa', 'Bank Transfer', 'COD'];

  const savedAddresses = currentCustomer
    ? state.addresses.filter((a) => a.customerId === currentCustomer.id)
    : [];
  const defaultAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];

  const [fullName, setFullName] = useState(defaultAddr?.fullName || currentCustomer?.name || '');
  const [email, setEmail] = useState(currentCustomer?.email || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || currentCustomer?.phone || '');
  const [line1, setLine1] = useState(defaultAddr?.line1 || '');
  const [line2, setLine2] = useState(defaultAddr?.line2 || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [stateCode, setStateCode] = useState(defaultAddr?.state || '');
  const [postalCode, setPostalCode] = useState(defaultAddr?.postalCode || '');
  const [country, setCountry] = useState(defaultAddr?.country || 'United States');
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(activeMethods[0] || 'COD');
  const [orderGiftMessage, setOrderGiftMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!activeMethods.includes(paymentMethod)) {
      setPaymentMethod(activeMethods[0] || 'COD');
    }
  }, [activeMethods, paymentMethod]);

  useEffect(() => {
    if (state.cart.length === 0) return;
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
    void trackCartEventDb(snapshots, cartValue, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state.cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#292D2A] mb-3">Nothing to check out yet</h1>
        <p className="text-sm text-[#565A54] mb-6">Add handmade gifts to your bag before continuing.</p>
        <button
          type="button"
          onClick={() => navigate({ page: 'shop' })}
          className="px-6 py-3 text-sm font-medium bg-[#245C45] text-white"
        >
          Shop Collection
        </button>
      </div>
    );
  }

  const shippingCost =
    shippingMethod === 'express' ? cartTotals.shippingExpress : cartTotals.shippingStandard;
  const grandTotal = Math.round(
    cartTotals.subtotal -
      cartTotals.discount +
      shippingCost +
      cartTotals.wrappingCost +
      cartTotals.estimatedTax
  );

  const fillAddress = (addrId: string) => {
    const a = savedAddresses.find((x) => x.id === addrId);
    if (!a) return;
    setFullName(a.fullName);
    setPhone(a.phone);
    setLine1(a.line1);
    setLine2(a.line2 || '');
    setCity(a.city);
    setStateCode(a.state);
    setPostalCode(a.postalCode);
    setCountry(a.country);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !email.includes('@') || !phone.trim() || !line1.trim() || !city.trim() || !stateCode.trim() || !postalCode.trim()) {
      setError('Please complete all required contact and shipping fields.');
      return;
    }

    if (!enabledMethods.includes(paymentMethod)) {
      setError('The selected payment method is currently unavailable.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        fullName,
        email,
        phone,
        line1,
        line2,
        city,
        state: stateCode,
        postalCode,
        country,
        shippingMethod,
        paymentMethod,
        orderGiftMessage,
      });

      if (order) {
        showToast(`Order ${order.orderNumber} confirmed`, 'success');
        navigate({ page: 'order-confirmed', orderNumber: order.orderNumber });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="mb-8 pb-5 border-b border-[#E8DAC8] flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium text-[#292D2A]">Checkout</h1>
        <span className="inline-flex items-center gap-1.5 text-xs text-[#565A54]">
          <Lock className="w-3.5 h-3.5" />
          Server-verified pricing &amp; totals
        </span>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Saved address quick picker */}
          {savedAddresses.length > 0 && (
            <div className="p-4 bg-[#F6ECE0] border border-[#E8DAC8]">
              <p className="text-xs font-medium text-[#292D2A] mb-2">Use a saved address</p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => fillAddress(addr.id)}
                    className="px-3 py-1.5 text-xs bg-white border border-[#D6C3AC] hover:border-[#245C45] text-[#292D2A]"
                  >
                    {addr.label}: {addr.line1}, {addr.city}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1. Contact & Shipping */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-medium text-[#292D2A]">
              1. Contact &amp; Shipping Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Full name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Email address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Phone number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Country</label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#565A54] mb-1">Street address *</label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Apt / Suite</label>
                <input
                  type="text"
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    placeholder="VT"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">Postal *</label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Delivery Method */}
          <section className="space-y-3 pt-6 border-t border-[#E8DAC8]">
            <h2 className="font-display text-xl font-medium text-[#292D2A]">2. Delivery Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShippingMethod('standard')}
                className={`p-4 text-left border transition-colors ${
                  shippingMethod === 'standard'
                    ? 'border-[#245C45] bg-[#E7F0EB]'
                    : 'border-[#D6C3AC] bg-white hover:border-[#292D2A]'
                }`}
              >
                <div className="flex justify-between text-sm font-medium text-[#292D2A]">
                  <span>Standard Ground</span>
                  <span className="tabular-nums">
                    {cartTotals.shippingStandard === 0
                      ? 'Free'
                      : formatMoney(cartTotals.shippingStandard)}
                  </span>
                </div>
                <p className="text-xs text-[#565A54] mt-1">3–5 business days from Vermont</p>
              </button>

              <button
                type="button"
                onClick={() => setShippingMethod('express')}
                className={`p-4 text-left border transition-colors ${
                  shippingMethod === 'express'
                    ? 'border-[#245C45] bg-[#E7F0EB]'
                    : 'border-[#D6C3AC] bg-white hover:border-[#292D2A]'
                }`}
              >
                <div className="flex justify-between text-sm font-medium text-[#292D2A]">
                  <span>Express 2-Day Air</span>
                  <span className="tabular-nums">{formatMoney(cartTotals.shippingExpress)}</span>
                </div>
                <p className="text-xs text-[#565A54] mt-1">Dispatched same day if ordered before 1 PM</p>
              </button>
            </div>
          </section>

          {/* 3. Payment Method */}
          <section className="space-y-4 pt-6 border-t border-[#E8DAC8]">
            <h2 className="font-display text-xl font-medium text-[#292D2A]">3. Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeMethods.includes('EasyPaisa') && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('EasyPaisa')}
                  className={`p-4 text-left border flex items-center gap-3 transition-colors ${
                    paymentMethod === 'EasyPaisa'
                      ? 'border-[#245C45] bg-[#E7F0EB]'
                      : 'border-[#D6C3AC] bg-white'
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-[#245C45] shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-[#292D2A]">EasyPaisa Online Payment</p>
                    <p className="text-xs text-[#565A54]">Verified server-side via EasyPaisa</p>
                  </div>
                </button>
              )}

              {activeMethods.includes('Bank Transfer') && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Bank Transfer')}
                  className={`p-4 text-left border flex items-center gap-3 transition-colors ${
                    paymentMethod === 'Bank Transfer'
                      ? 'border-[#245C45] bg-[#E7F0EB]'
                      : 'border-[#D6C3AC] bg-white'
                  }`}
                >
                  <Landmark className="w-4 h-4 text-[#245C45] shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-[#292D2A]">Bank Transfer</p>
                    <p className="text-xs text-[#565A54]">Manual transfer · Pending Payment</p>
                  </div>
                </button>
              )}

              {activeMethods.includes('COD') && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('COD')}
                  className={`p-4 text-left border flex items-center gap-3 transition-colors ${
                    paymentMethod === 'COD'
                      ? 'border-[#245C45] bg-[#E7F0EB]'
                      : 'border-[#D6C3AC] bg-white'
                  }`}
                >
                  <Truck className="w-4 h-4 text-[#245C45] shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-[#292D2A]">Cash on Delivery (COD)</p>
                    <p className="text-xs text-[#565A54]">Pay exact total upon arrival</p>
                  </div>
                </button>
              )}
            </div>

            {paymentMethod === 'EasyPaisa' ? (
              <div className="bg-[#E7F0EB] border border-[#B6D2C2] p-4 text-xs text-[#292D2A] leading-relaxed space-y-1.5">
                <p className="font-semibold">EasyPaisa Online Payment</p>
                <p className="text-[#565A54]">
                  No PIN, password, or card details are ever collected on this page. Your order is
                  saved as <span className="font-semibold text-[#292D2A]">Pending Payment</span>{' '}
                  until verified securely through the server-side EasyPaisa integration.
                </p>
              </div>
            ) : paymentMethod === 'Bank Transfer' ? (
              <div className="bg-[#F6ECE0] border border-[#E8DAC8] p-4 text-xs text-[#565A54] leading-relaxed space-y-1.5">
                <p className="font-semibold text-[#292D2A]">Bank Transfer Instructions</p>
                {state.settings.bankTransferDetails ? (
                  <p className="whitespace-pre-line text-[#292D2A]">
                    {state.settings.bankTransferDetails}
                  </p>
                ) : (
                  <p>
                    After placing your order, please contact our studio
                    {state.settings.supportEmail ? ` at ${state.settings.supportEmail}` : ''} for
                    bank transfer details.
                  </p>
                )}
                <p>
                  Total due:{' '}
                  <span className="font-semibold text-[#292D2A] tabular-nums">
                    {formatMoney(grandTotal)}
                  </span>
                  . Your order will be saved as{' '}
                  <span className="font-semibold text-[#292D2A]">Pending Payment</span> until
                  verified.
                </p>
              </div>
            ) : (
              <div className="bg-[#F6ECE0] border border-[#E8DAC8] p-4 text-xs text-[#565A54] leading-relaxed">
                With Cash on Delivery, your order will be verified by phone/email before dispatch.
                Please have <span className="font-semibold text-[#292D2A] tabular-nums">{formatMoney(grandTotal)}</span> ready upon delivery.
              </div>
            )}
          </section>

          {/* 4. Order-wide gift note */}
          <section className="space-y-2 pt-6 border-t border-[#E8DAC8]">
            <label className="block font-display text-xl font-medium text-[#292D2A]">
              4. Handwritten Enclosure Note (Optional)
            </label>
            <textarea
              rows={3}
              value={orderGiftMessage}
              onChange={(e) => setOrderGiftMessage(e.target.value)}
              placeholder="Write a note for our studio to pen onto a deckle-edge cotton card..."
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC]"
            />
          </section>

          {error && <p className="text-sm text-[#962828] font-medium">{error}</p>}
        </div>

        {/* Right summary */}
        <aside className="lg:col-span-5 bg-white border border-[#E8DAC8] p-6 space-y-5 lg:sticky lg:top-28">
          <h2 className="font-display text-xl font-medium text-[#292D2A]">
            Order Summary ({cartTotals.itemCount})
          </h2>

          <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
            {state.cart.map((item) => {
              const p = state.products.find((prod) => prod.id === item.productId);
              if (!p) return null;
              return (
                <div key={item.key} className="flex items-center gap-3 text-sm">
                  <div className="w-14 h-12 bg-[#F0E4D5] shrink-0 overflow-hidden">
                    <SmartImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#292D2A] truncate">{p.name}</p>
                    <p className="text-xs text-[#565A54]">
                      Qty {item.quantity}
                      {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                    </p>
                  </div>
                  <span className="tabular-nums text-[#292D2A] shrink-0">
                    {formatMoney(item.unitPrice * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[#E8DAC8] pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#565A54]">
              <span>Subtotal</span>
              <span className="tabular-nums text-[#292D2A]">{formatMoney(cartTotals.subtotal)}</span>
            </div>
            {cartTotals.discount > 0 && (
              <div className="flex justify-between text-[#245C45]">
                <span>Discount ({cartTotals.appliedCoupon?.code})</span>
                <span className="tabular-nums">-{formatMoney(cartTotals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#565A54]">
              <span>Gift wrap</span>
              <span className="tabular-nums text-[#292D2A]">
                {cartTotals.wrappingCost === 0 ? 'Complimentary' : formatMoney(cartTotals.wrappingCost)}
              </span>
            </div>
            <div className="flex justify-between text-[#565A54]">
              <span>Shipping ({shippingMethod === 'express' ? 'Express' : 'Standard'})</span>
              <span className="tabular-nums text-[#292D2A]">
                {shippingCost === 0 ? 'Free' : formatMoney(shippingCost)}
              </span>
            </div>
            <div className="flex justify-between text-[#565A54]">
              <span>Tax ({state.settings.taxRatePercent}%)</span>
              <span className="tabular-nums text-[#292D2A]">{formatMoney(cartTotals.estimatedTax)}</span>
            </div>
          </div>

          <div className="border-t border-[#E8DAC8] pt-4 flex justify-between text-base font-semibold text-[#292D2A] tabular-nums">
            <span>Total</span>
            <span>{formatMoney(grandTotal)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors disabled:opacity-60"
          >
            {submitting ? 'Placing order…' : `Place Order · ${formatMoney(grandTotal)}`}
          </button>
        </aside>
      </form>
    </div>
  );
}
