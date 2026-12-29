import { CheckCircle2, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney, formatShortDate } from '../components/ui/IconHelpers';

export function OrderConfirmedPage({ orderNumber }: { orderNumber: string }) {
  const { state, navigate } = useStore();
  const order = state.orders.find((o) => o.orderNumber === orderNumber) || state.orders[0];

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#292D2A] mb-3">Order not found</h1>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="px-6 py-2.5 text-sm font-medium bg-[#245C45] text-white"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
      <div className="bg-white border border-[#E8DAC8] p-6 sm:p-10 space-y-8">
        <div className="space-y-2 pb-6 border-b border-[#E8DAC8]">
          <div className={`inline-flex items-center gap-2 text-sm font-medium mb-1 ${order.paymentStatus === 'Pending Payment' ? 'text-[#8F6510]' : 'text-[#245C45]'}`}>
            <CheckCircle2 className="w-5 h-5" strokeWidth={1.75} />
            <span>
              {order.paymentStatus === 'Pending Payment'
                ? 'Order Received — Awaiting Payment'
                : 'Order Received'}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A]">
            {order.paymentStatus === 'Pending Payment'
              ? `Order #${order.orderNumber} Saved — Pending Payment`
              : `Order #${order.orderNumber} Confirmed`}
          </h1>
          <p className="text-sm text-[#565A54] leading-relaxed">
            Thank you, {order.customerName}. A confirmation note has been recorded for{' '}
            <span className="font-medium text-[#292D2A]">{order.customerEmail}</span> on{' '}
            {formatShortDate(order.createdAt)}.{' '}
            {order.paymentStatus === 'Pending Payment'
              ? 'Your order will move to studio preparation once payment is confirmed.'
              : 'Your order is queued for confirmation and hand-wrapping in our studio.'}
          </p>
        </div>

        {/* Details grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs text-[#6F726C] mb-1">Shipping To</p>
            <p className="font-medium text-[#292D2A]">{order.customerName}</p>
            <p className="text-[#565A54]">
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
            </p>
            <p className="text-[#565A54]">
              {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
              {order.shippingAddress.postalCode}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6F726C] mb-1">Payment &amp; Fulfillment</p>
            <p className="text-[#292D2A]">
              {order.paymentMethod === 'COD'
                ? 'Cash on Delivery (COD)'
                : order.paymentMethod === 'Bank Transfer'
                  ? 'Bank Transfer'
                  : order.paymentMethod === 'EasyPaisa'
                    ? 'EasyPaisa Online Payment'
                    : 'Card payment'}{' '}
              · {order.paymentStatus}
            </p>
            <p className="text-[#565A54] mt-0.5">
              {order.shippingMethod === 'express' ? 'Express 2-Day Air' : 'Standard Ground (3–5 days)'}
            </p>
            <p className="text-[#565A54] mt-0.5">
              Presentation:{' '}
              {order.wrappingOption === 'keepsake_box'
                ? 'Rigid Ivory Keepsake Box'
                : 'Complimentary Linen Wrap'}
            </p>
          </div>
        </div>

        {order.orderGiftMessage && (
          <div className="p-4 bg-[#F6ECE0] text-sm">
            <p className="text-xs text-[#6F726C] mb-1">Handwritten Enclosure Card</p>
            <p className="text-[#292D2A] italic">“{order.orderGiftMessage}”</p>
          </div>
        )}

        {/* Itemized list */}
        <div className="border-t border-[#E8DAC8] pt-5 space-y-3">
          {order.items.map((item, idx) => (
            <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium text-[#292D2A]">
                  {item.quantity} × {item.name}
                </p>
                {item.variantLabel && (
                  <p className="text-xs text-[#565A54]">{item.variantLabel}</p>
                )}
              </div>
              <span className="tabular-nums text-[#292D2A]">
                {formatMoney(item.unitPrice * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-[#E8DAC8] pt-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-[#565A54]">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatMoney(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-[#245C45]">
              <span>Discount ({order.couponCode})</span>
              <span className="tabular-nums">-{formatMoney(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#565A54]">
            <span>Shipping</span>
            <span className="tabular-nums">
              {order.shippingCost === 0 ? 'Free' : formatMoney(order.shippingCost)}
            </span>
          </div>
          {order.wrappingCost > 0 && (
            <div className="flex justify-between text-[#565A54]">
              <span>Keepsake Box</span>
              <span className="tabular-nums">{formatMoney(order.wrappingCost)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#565A54]">
            <span>Tax</span>
            <span className="tabular-nums">{formatMoney(order.tax)}</span>
          </div>
          <div className="flex justify-between text-base font-semibold text-[#292D2A] pt-2 border-t border-[#E8DAC8] tabular-nums">
            <span>Total</span>
            <span>{formatMoney(order.total)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate({ page: 'account', tab: 'orders' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
          >
            <span>Track in Account</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'shop' })}
            className="px-5 py-2.5 text-sm font-medium border border-[#D6C3AC] text-[#292D2A] hover:border-[#292D2A]"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
