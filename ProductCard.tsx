import { Heart, Plus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types/store';
import { SmartImage } from '../ui/SmartImage';
import { formatMoney } from '../ui/IconHelpers';

export function ProductCard({ product }: { product: Product }) {
  const { state, navigate, addToCart, toggleWishlist } = useStore();
  const category = state.categories.find((c) => c.id === product.categoryId);
  const isSaved = state.wishlist.includes(product.id);
  const outOfStock = product.stock <= 0;

  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);

  return (
    <article className="group flex flex-col h-full bg-white border border-[#E8DAC8] p-3.5 transition-all hover:border-[#D6C3AC] hover:shadow-[0_6px_24px_rgba(41,45,42,0.06)]">
      {/* Uniform 4:3 image container */}
      <div className="relative aspect-[4/3] bg-[#F0E4D5] overflow-hidden mb-3.5">
        <button
          type="button"
          onClick={() => navigate({ page: 'product', slug: product.slug })}
          className="block w-full h-full text-left"
          aria-label={`View ${product.name}`}
        >
          <SmartImage
            src={product.images[0]}
            alt={product.name}
            fallbackTitle={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {/* Corner badge: offer (Terracotta) or kicker (Mustard Gold) */}
        {(hasDiscount || product.kicker) && (
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
            {hasDiscount && (
              <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#D97757] text-[#292D2A]">
                Offer
              </span>
            )}
            {product.kicker && !hasDiscount && (
              <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-[#E5B653] text-[#292D2A]">
                {product.kicker}
              </span>
            )}
          </div>
        )}

        {/* Wishlist toggle */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center bg-white/95 hover:bg-white text-[#292D2A] border border-[#E8DAC8]/70 transition-colors"
        >
          <Heart
            className={`w-4 h-4 ${isSaved ? 'fill-[#D97757] text-[#D97757]' : ''}`}
            strokeWidth={1.6}
          />
        </button>

        {/* Quick add button on hover / mobile */}
        {!outOfStock && (
          <button
            type="button"
            onClick={() => addToCart(product, { openDrawer: true })}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-all sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Quick Add</span>
          </button>
        )}
      </div>

      {/* Metadata & Title */}
      <div className="flex flex-col flex-1 justify-between gap-2 px-0.5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#6F726C] mb-1">
            <span className="truncate">{category?.name || 'Handmade'}</span>
            {product.kicker && hasDiscount && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#8F6510] font-medium whitespace-nowrap">
                  {product.kicker}
                </span>
              </>
            )}
            {outOfStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#962828] font-medium whitespace-nowrap">Sold out</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'product', slug: product.slug })}
            className="text-left font-sans text-[15px] font-semibold text-[#292D2A] group-hover:text-[#245C45] transition-colors leading-snug line-clamp-2"
          >
            {product.name}
          </button>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-[#F0E4D5]">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span
              className={`text-[15px] font-semibold ${
                hasDiscount ? 'text-[#B85636]' : 'text-[#292D2A]'
              }`}
            >
              {formatMoney(product.price)}
            </span>
            {hasDiscount && product.compareAtPrice && (
              <span className="text-xs text-[#6F726C] line-through">
                {formatMoney(product.compareAtPrice)}
              </span>
            )}
          </div>
          <span className="text-xs text-[#565A54] tabular-nums inline-flex items-center gap-1">
            <span className="text-[#E5B653]" aria-hidden="true">★</span>
            {product.rating.toFixed(1)} ({product.reviewCount})
          </span>
        </div>
      </div>
    </article>
  );
}
