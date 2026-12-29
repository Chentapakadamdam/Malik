import { Minus, Plus, ShoppingBag, Trash2, X, Gift } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { SmartImage } from '../ui/SmartImage';
import { formatMoney } from '../ui/IconHelpers';

export function CartDrawer() {
  const {
    state,
    cartOpen,
    setCartOpen,
    cartTotals,
    updateCartQuantity,
    removeFromCart,
    setWrappingOption,
    navigate,
  } = useStore();

  if (!cartOpen) return null;

  const progress = Math.min(
    100,
    (cartTotals.subtotal / Math.max(1, state.settings.freeShippingThreshold)) * 100
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#292D2A]/40 animate-fade-in"
        onClick={() => setCartOpen(false)}
      />
      <aside
        className="relative z-10 w-full max-w-md bg-[#FFF8F0] h-full flex flex-col border-l border-[#E8DAC8] animate-drawer-right"
        aria-label="Shopping bag"
      >
        {/* Header */}
        <div className="px-6 h-16 flex items-center justify-between border-b border-[#E8DAC8] bg-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#245C45]" strokeWidth={1.75} />
            <h2 className="font-display text-lg font-medium text-[#292D2A]">
              Your Bag ({cartTotals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 -mr-2 text-[#565A54] hover:text-[#292D2A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping progress */}
        {state.cart.length > 0 && (
          <div className="px-6 py-3 bg-[#F6ECE0] border-b border-[#E8DAC8]">
            <p className={`text-xs mb-2 ${cartTotals.freeShippingUnlocked ? 'font-medium text-[#B85636]' : 'text-[#292D2A]'}`}>
              {cartTotals.freeShippingUnlocked
                ? 'Complimentary standard shipping unlocked.'
                : `Add ${formatMoney(cartTotals.amountToFreeShipping)} more for free standard shipping.`}
            </p>
            <div className="h-1 bg-[#DFCEB8] w-full overflow-hidden">
              <div
                className="h-full bg-[#245C45] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {state.cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-8 h-8 text-[#B8A894] mb-3" strokeWidth={1.25} />
              <p className="font-display text-lg text-[#292D2A] mb-1">Your bag is empty</p>
              <p className="text-sm text-[#565A54] mb-6 max-w-[16rem]">
                Explore wheel-thrown ceramics, botanical candles, and ready-to-gift keepsake boxes.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate({ page: 'shop' });
                }}
                className="px-5 py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {state.cart.map((item) => {
                const product = state.products.find((p) => p.id === item.productId);
                if (!product) return null;
                return (
                  <div
                    key={item.key}
                    className="flex gap-4 pb-5 border-b border-[#E8DAC8] last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        navigate({ page: 'product', slug: product.slug });
                      }}
                      className="w-20 h-20 bg-[#F0E4D5] shrink-0 overflow-hidden"
                    >
                      <SmartImage
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCartOpen(false);
                              navigate({ page: 'product', slug: product.slug });
                            }}
                            className="text-sm font-medium text-[#292D2A] text-left leading-snug hover:text-[#245C45]"
                          >
                            {product.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            aria-label={`Remove ${product.name}`}
                            className="text-[#6F726C] hover:text-[#962828] p-0.5 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {item.variantLabel && (
                          <p className="text-xs text-[#565A54] mt-0.5">{item.variantLabel}</p>
                        )}
                        {item.personalizationText && (
                          <p className="text-xs text-[#245C45] mt-1">
                            Note: “{item.personalizationText}”
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#D6C3AC] bg-white">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#292D2A] hover:bg-[#F6ECE0]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 flex items-center justify-center text-[#292D2A] hover:bg-[#F6ECE0]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-medium text-[#292D2A] tabular-nums">
                          {formatMoney(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Gift wrapping selector */}
              <div className="pt-4 border-t border-[#E8DAC8]">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#292D2A] mb-2.5">
                  <Gift className="w-3.5 h-3.5 text-[#245C45]" strokeWidth={1.75} />
                  <span>Gift Presentation</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWrappingOption('standard_linen')}
                    className={`p-2.5 text-left border text-xs transition-colors ${
                      state.wrappingOption === 'standard_linen'
                        ? 'border-[#245C45] bg-[#E7F0EB] text-[#292D2A]'
                        : 'border-[#D6C3AC] bg-white text-[#565A54] hover:border-[#292D2A]'
                    }`}
                  >
                    <div className="font-medium text-[#292D2A]">Linen Wrap</div>
                    <div className="text-[11px] mt-0.5">Complimentary</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWrappingOption('keepsake_box')}
                    className={`p-2.5 text-left border text-xs transition-colors ${
                      state.wrappingOption === 'keepsake_box'
                        ? 'border-[#245C45] bg-[#E7F0EB] text-[#292D2A]'
                        : 'border-[#D6C3AC] bg-white text-[#565A54] hover:border-[#292D2A]'
                    }`}
                  >
                    <div className="font-medium text-[#292D2A]">Keepsake Box</div>
                    <div className="text-[11px] mt-0.5 tabular-nums">
                      +{formatMoney(state.settings.keepsakeBoxPrice)}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {state.cart.length > 0 && (
          <div className="p-6 bg-white border-t border-[#E8DAC8] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#565A54]">
                <span>Subtotal</span>
                <span className="tabular-nums text-[#292D2A]">
                  {formatMoney(cartTotals.subtotal)}
                </span>
              </div>
              {cartTotals.discount > 0 && (
                <div className="flex justify-between text-[#245C45]">
                  <span>Discount ({cartTotals.appliedCoupon?.code})</span>
                  <span className="tabular-nums">-{formatMoney(cartTotals.discount)}</span>
                </div>
              )}
              {cartTotals.wrappingCost > 0 && (
                <div className="flex justify-between text-[#565A54]">
                  <span>Keepsake Box</span>
                  <span className="tabular-nums text-[#292D2A]">
                    {formatMoney(cartTotals.wrappingCost)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#565A54]">
                <span>Shipping</span>
                <span className="tabular-nums text-[#292D2A]">
                  {cartTotals.shippingStandard === 0
                    ? 'Free'
                    : formatMoney(cartTotals.shippingStandard)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate({ page: 'checkout' })}
              className="w-full py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors"
            >
              Proceed to Checkout · {formatMoney(cartTotals.subtotal - cartTotals.discount + cartTotals.wrappingCost + cartTotals.shippingStandard)}
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'cart' })}
              className="w-full py-2.5 text-xs font-medium text-[#292D2A] border border-[#D6C3AC] hover:border-[#292D2A] transition-colors"
            >
              View Full Bag &amp; Apply Promo Code
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
