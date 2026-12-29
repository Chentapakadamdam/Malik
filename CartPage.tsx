import { useState, type FormEvent } from 'react';
import { Gift, Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/ui/SmartImage';
import { formatMoney } from '../components/ui/IconHelpers';

export function CartPage() {
  const {
    state,
    cartTotals,
    updateCartQuantity,
    removeFromCart,
    setWrappingOption,
    applyCoupon,
    removeCoupon,
    navigate,
  } = useStore();

  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleApplyPromo = (e: FormEvent) => {
    e.preventDefault();
    const res = applyCoupon(promoInput);
    setPromoFeedback(res);
    if (res.ok) setPromoInput('');
  };

  if (state.cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#292D2A] mb-3">Your bag is empty</h1>
        <p className="text-sm text-[#565A54] mb-7">
          Discover wheel-thrown ceramics, botanical candles, and ready-to-gift keepsake boxes.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'shop' })}
          className="px-6 py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
        >
          Browse Handmade Gifts
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] mb-8">
        Shopping Bag ({cartTotals.itemCount})
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="border-t border-[#E8DAC8]">
            {state.cart.map((item) => {
              const prod = state.products.find((p) => p.id === item.productId);
              if (!prod) return null;
              return (
                <div
                  key={item.key}
                  className="py-6 border-b border-[#E8DAC8] flex flex-col sm:flex-row gap-5"
                >
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'product', slug: prod.slug })}
                    className="w-full sm:w-28 aspect-[4/3] bg-[#F0E4D5] shrink-0 overflow-hidden"
                  >
                    <SmartImage src={prod.images[0]} alt={prod.name} className="w-full h-full object-cover" />
                  </button>

                  <div className="flex-1 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'product', slug: prod.slug })}
                          className="font-sans text-base font-semibold text-[#292D2A] hover:text-[#245C45] text-left"
                        >
                          {prod.name}
                        </button>
                        <p className="text-xs text-[#565A54] mt-1">
                          {item.variantLabel || 'Standard Edition'} · {formatMoney(item.unitPrice)} each
                        </p>
                        {item.personalizationText && (
                          <p className="text-xs text-[#245C45] mt-1.5">
                            Personalization / Card Note: “{item.personalizationText}”
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="text-xs text-[#6F726C] hover:text-[#962828] inline-flex items-center gap-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D6C3AC] bg-white">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="w-8 h-8 flex items-center justify-center hover:bg-[#F6ECE0]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="w-8 h-8 flex items-center justify-center hover:bg-[#F6ECE0]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-base font-medium text-[#292D2A] tabular-nums">
                        {formatMoney(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gift wrapping selector */}
          <div className="bg-[#F6ECE0] p-5 border border-[#E8DAC8]">
            <div className="flex items-center gap-2 text-sm font-medium text-[#292D2A] mb-3">
              <Gift className="w-4 h-4 text-[#245C45]" strokeWidth={1.75} />
              <span>Choose Gift Presentation</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setWrappingOption('standard_linen')}
                className={`p-4 text-left border transition-colors ${
                  state.wrappingOption === 'standard_linen'
                    ? 'border-[#245C45] bg-white'
                    : 'border-[#D6C3AC] bg-white/60 hover:border-[#292D2A]'
                }`}
              >
                <div className="flex justify-between text-sm font-medium text-[#292D2A]">
                  <span>Signature Linen Wrap</span>
                  <span>Free</span>
                </div>
                <p className="text-xs text-[#565A54] mt-1">
                  Unbleached tissue, cotton twine, and handwritten card.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setWrappingOption('keepsake_box')}
                className={`p-4 text-left border transition-colors ${
                  state.wrappingOption === 'keepsake_box'
                    ? 'border-[#245C45] bg-white'
                    : 'border-[#D6C3AC] bg-white/60 hover:border-[#292D2A]'
                }`}
              >
                <div className="flex justify-between text-sm font-medium text-[#292D2A]">
                  <span>Rigid Ivory Keepsake Box</span>
                  <span className="tabular-nums">
                    +{formatMoney(state.settings.keepsakeBoxPrice)}
                  </span>
                </div>
                <p className="text-xs text-[#565A54] mt-1">
                  Archival linen box tied in pine ribbon with dried botanical sprig.
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-4 bg-white border border-[#E8DAC8] p-6 space-y-5 lg:sticky lg:top-28">
          <h2 className="font-display text-xl font-medium text-[#292D2A]">Order Summary</h2>

          {/* Promo Code */}
          <div>
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <div className="flex-1 flex items-center gap-2 border border-[#D6C3AC] px-3 bg-[#FFF8F0]">
                <Tag className="w-3.5 h-3.5 text-[#6F726C] shrink-0" />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code (e.g. WELCOME10)"
                  className="flex-1 py-2 text-xs bg-transparent focus:outline-none min-w-0 uppercase"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#245C45] text-white hover:bg-[#1B4735] whitespace-nowrap shrink-0 transition-colors"
              >
                Apply
              </button>
            </form>
            {promoFeedback && (
              <p className={`text-xs mt-1.5 ${promoFeedback.ok ? 'text-[#245C45]' : 'text-[#962828]'}`}>
                {promoFeedback.message}
              </p>
            )}
            {cartTotals.appliedCoupon && (
              <div className="flex items-center justify-between mt-2 text-xs bg-[#FCECE6] text-[#B85636] font-medium px-3 py-1.5">
                <span>
                  {cartTotals.appliedCoupon.code} applied
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  aria-label="Remove promo code"
                  className="hover:opacity-70"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5 text-sm border-t border-[#E8DAC8] pt-4">
            <div className="flex justify-between text-[#565A54]">
              <span>Subtotal</span>
              <span className="tabular-nums text-[#292D2A]">{formatMoney(cartTotals.subtotal)}</span>
            </div>
            {cartTotals.discount > 0 && (
              <div className="flex justify-between font-medium text-[#B85636]">
                <span>Promo discount</span>
                <span className="tabular-nums">-{formatMoney(cartTotals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#565A54]">
              <span>Gift presentation</span>
              <span className="tabular-nums text-[#292D2A]">
                {cartTotals.wrappingCost === 0 ? 'Free' : formatMoney(cartTotals.wrappingCost)}
              </span>
            </div>
            <div className="flex justify-between text-[#565A54]">
              <span>Standard shipping</span>
              <span className="tabular-nums text-[#292D2A]">
                {cartTotals.shippingStandard === 0
                  ? 'Free'
                  : formatMoney(cartTotals.shippingStandard)}
              </span>
            </div>
            <div className="flex justify-between text-[#565A54]">
              <span>Estimated tax ({state.settings.taxRatePercent}%)</span>
              <span className="tabular-nums text-[#292D2A]">
                {formatMoney(cartTotals.estimatedTax)}
              </span>
            </div>
          </div>

          <div className="flex justify-between text-base font-semibold text-[#292D2A] border-t border-[#E8DAC8] pt-4 tabular-nums">
            <span>Estimated Total</span>
            <span>
              {formatMoney(
                cartTotals.subtotal -
                  cartTotals.discount +
                  cartTotals.wrappingCost +
                  cartTotals.shippingStandard +
                  cartTotals.estimatedTax
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate({ page: 'checkout' })}
            className="w-full py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors"
          >
            Proceed to Checkout
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'shop' })}
            className="w-full text-xs text-[#565A54] hover:text-[#292D2A] underline underline-offset-2"
          >
            Continue shopping
          </button>
        </aside>
      </div>
    </div>
  );
}
