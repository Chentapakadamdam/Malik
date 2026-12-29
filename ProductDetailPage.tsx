import { useEffect, useState, type FormEvent } from 'react';
import { Check, Gift, Heart, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/ui/SmartImage';
import { RatingStars, formatMoney } from '../components/ui/IconHelpers';
import { ProductCard } from '../components/store/ProductCard';
import { trackProductViewDb } from '../lib/adminOpsData';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { state, currentCustomer, navigate, addToCart, toggleWishlist, submitReview } = useStore();
  const product = state.products.find((p) => p.slug === slug);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [personalizationText, setPersonalizationText] = useState('');
  const [activeTab, setActiveTab] = useState<'materials' | 'care' | 'shipping'>('materials');

  // Review form state
  const [revName, setRevName] = useState(currentCustomer?.name || '');
  const [revLocation, setRevLocation] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revSubmitted, setRevSubmitted] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    setPersonalizationText('');
    setSelectedVariantId(product?.variants[0]?.id || '');
    if (product?.id) {
      void trackProductViewDb(product.id);
    }
  }, [slug, product?.id]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#292D2A] mb-3">Piece not found</h1>
        <p className="text-sm text-[#565A54] mb-6">
          This handmade item may have sold through or moved in our catalog.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'shop' })}
          className="px-5 py-2.5 text-sm font-medium bg-[#245C45] text-white"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const category = state.categories.find((c) => c.id === product.categoryId);
  const subcategory = category?.subcategories.find((s) => s.id === product.subcategoryId);
  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const displayPrice = product.price + (activeVariant?.priceDelta ?? 0);
  const isSaved = state.wishlist.includes(product.id);
  const outOfStock = product.stock <= 0;

  const productReviews = state.reviews.filter(
    (r) => r.productId === product.id && r.status === 'Approved'
  );
  const related = state.products
    .filter((p) => p.status === 'Active' && p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 3);
  const fallbackRelated =
    related.length >= 3
      ? related
      : [
          ...related,
          ...state.products.filter(
            (p) => p.status === 'Active' && p.id !== product.id && !related.some((r) => r.id === p.id)
          ),
        ].slice(0, 3);

  const handleAdd = (buyNow = false) => {
    addToCart(product, {
      variantId: activeVariant?.id,
      quantity,
      personalizationText: personalizationText.trim() || undefined,
      openDrawer: !buyNow,
    });
    if (buyNow) navigate({ page: 'checkout' });
  };

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revTitle.trim() || !revComment.trim()) return;
    submitReview({
      productId: product.id,
      authorName: revName,
      location: revLocation,
      rating: revRating,
      title: revTitle,
      comment: revComment,
    });
    setRevTitle('');
    setRevComment('');
    setRevLocation('');
    setRevRating(5);
    setRevSubmitted(true);
  };

  return (
    <div className="bg-[#FFF8F0] pb-20 lg:pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 lg:pt-10">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 text-xs text-[#6F726C] mb-7">
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="hover:text-[#292D2A]"
          >
            Home
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => navigate({ page: 'shop', category: category?.slug })}
            className="hover:text-[#292D2A]"
          >
            {category?.name || 'Shop'}
          </button>
          {subcategory && (
            <>
              <span>/</span>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    page: 'shop',
                    category: category?.slug,
                    subcategory: subcategory.slug,
                  })
                }
                className="hover:text-[#292D2A]"
              >
                {subcategory.name}
              </button>
            </>
          )}
          <span>/</span>
          <span className="text-[#292D2A]">{product.name}</span>
        </nav>

        {/* Contiguous Gallery + Sticky Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-28">
            <div className="aspect-[4/3] bg-[#F0E4D5] overflow-hidden">
              <SmartImage
                src={product.images[selectedImageIdx] || product.images[0]}
                alt={product.name}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(i)}
                    className={`aspect-[4/3] bg-[#F0E4D5] overflow-hidden border transition-colors ${
                      selectedImageIdx === i ? 'border-[#245C45]' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SmartImage src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purchase Module */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F726C] mb-2">
                <span>{subcategory?.name || category?.name}</span>
                <span>·</span>
                <span className="font-mono">{product.sku}</span>
                {product.kicker && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#E5B653] text-[#292D2A]">
                    {product.kicker}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] leading-tight">
                {product.name}
              </h1>

              <div className="flex items-center justify-between gap-4 mt-3">
                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span
                    className={`text-2xl font-medium ${
                      product.compareAtPrice && product.compareAtPrice > displayPrice
                        ? 'text-[#B85636]'
                        : 'text-[#292D2A]'
                    }`}
                  >
                    {formatMoney(displayPrice)}
                  </span>
                  {product.compareAtPrice && product.compareAtPrice > displayPrice && (
                    <>
                      <span className="text-sm text-[#6F726C] line-through">
                        {formatMoney(product.compareAtPrice)}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#D97757] text-[#292D2A]">
                        Offer
                      </span>
                    </>
                  )}
                </div>
                <a
                  href="#reviews"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-[#565A54] hover:text-[#292D2A]"
                >
                  <RatingStars rating={product.rating} />
                  <span className="tabular-nums">
                    {product.rating.toFixed(1)} ({product.reviewCount})
                  </span>
                </a>
              </div>
            </div>

            <p className="text-sm text-[#565A54] leading-relaxed">{product.shortDescription}</p>

            {/* Stock availability line */}
            <div className="text-xs">
              {outOfStock ? (
                <span className="text-[#962828] font-medium">Currently sold out — next batch firing soon</span>
              ) : product.stock <= 10 ? (
                <span className="text-[#8C5A12] font-medium tabular-nums">
                  Only {product.stock} left in this studio batch
                </span>
              ) : (
                <span className="text-[#245C45] font-medium inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  In stock · Ships in 1–2 business days
                </span>
              )}
            </div>

            {/* Variants */}
            {product.variants.length > 0 && (
              <div className="pt-4 border-t border-[#E8DAC8]">
                <p className="text-xs font-medium text-[#292D2A] mb-2.5">
                  Finish / Edition:{' '}
                  <span className="font-normal text-[#565A54]">{activeVariant?.label}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const selected = v.id === activeVariant?.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`inline-flex items-center gap-2 px-3 py-2 text-xs border transition-colors ${
                          selected
                            ? 'border-[#245C45] bg-[#E7F0EB] text-[#292D2A] font-medium'
                            : 'border-[#D6C3AC] bg-white text-[#565A54] hover:border-[#292D2A]'
                        }`}
                      >
                        {v.swatchHex && (
                          <span
                            className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: v.swatchHex }}
                          />
                        )}
                        <span>{v.label}</span>
                        {v.priceDelta > 0 && (
                          <span className="tabular-nums text-[#6F726C]">
                            +PKR {v.priceDelta.toLocaleString('en-US')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Personalization / Gift Note */}
            <div className="pt-4 border-t border-[#E8DAC8]">
              <label className="block text-xs font-medium text-[#292D2A] mb-1.5">
                {product.personalizable
                  ? product.personalizationLabel || 'Personalization or handwritten note'
                  : 'Optional handwritten gift card message'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={personalizationText}
                onChange={(e) => setPersonalizationText(e.target.value)}
                placeholder={
                  product.personalizable
                    ? 'Enter initials or short message (complimentary)...'
                    : 'Leave blank if no card needed...'
                }
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#D6C3AC] text-[#292D2A] placeholder:text-[#6F726C]"
              />
            </div>

            {/* Quantity + Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-stretch gap-3">
                <div className="inline-flex items-center border border-[#D6C3AC] bg-white shrink-0">
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-10 h-12 flex items-center justify-center text-[#292D2A] hover:bg-[#F6ECE0] disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-9 text-center text-sm font-medium tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setQuantity((q) => Math.min(product.stock || 99, q + 1))}
                    aria-label="Increase quantity"
                    className="w-10 h-12 flex items-center justify-center text-[#292D2A] hover:bg-[#F6ECE0] disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleAdd(false)}
                  className="flex-1 h-12 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors disabled:bg-[#B8A894] disabled:cursor-not-allowed"
                >
                  {outOfStock ? 'Out of Stock' : `Add to Bag · ${formatMoney(displayPrice * quantity)}`}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                  className={`w-12 h-12 flex items-center justify-center border transition-colors shrink-0 ${
                    isSaved
                      ? 'border-[#245C45] bg-[#E7F0EB] text-[#245C45]'
                      : 'border-[#D6C3AC] bg-white text-[#292D2A] hover:border-[#292D2A]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#245C45]' : ''}`} strokeWidth={1.75} />
                </button>
              </div>

              {!outOfStock && (
                <button
                  type="button"
                  onClick={() => handleAdd(true)}
                  className="w-full h-11 text-sm font-medium border border-[#292D2A] text-[#292D2A] bg-white hover:bg-[#292D2A] hover:text-white transition-colors"
                >
                  Buy Now
                </button>
              )}
            </div>

            {/* Trust notes */}
            <div className="pt-4 border-t border-[#E8DAC8] space-y-2.5 text-xs text-[#565A54]">
              <div className="flex items-center gap-2.5">
                <Gift className="w-4 h-4 text-[#245C45] shrink-0" strokeWidth={1.6} />
                <span>Complimentary linen wrap &amp; no price slips on any gift order</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#245C45] shrink-0" strokeWidth={1.6} />
                <span>
                  Free standard shipping on orders over PKR{' '}
                  {state.settings.freeShippingThreshold.toLocaleString('en-US')}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#245C45] shrink-0" strokeWidth={1.6} />
                <span>30-day returns &amp; instant breakage replacement guarantee</span>
              </div>
            </div>

            {/* Full description & tabbed specs */}
            <div className="pt-6 border-t border-[#E8DAC8]">
              <p className="text-sm text-[#292D2A] leading-relaxed mb-6">{product.description}</p>

              <div className="flex border-b border-[#E8DAC8] gap-6 text-xs font-medium">
                {[
                  { id: 'materials', label: 'Materials' },
                  { id: 'care', label: 'Dimensions & Care' },
                  { id: 'shipping', label: 'Shipping & Wrap' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                    className={`pb-2.5 -mb-px border-b transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'border-[#245C45] text-[#292D2A]'
                        : 'border-transparent text-[#6F726C] hover:text-[#292D2A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="py-4 text-sm text-[#565A54] leading-relaxed space-y-2">
                {activeTab === 'materials' && (
                  <>
                    <ul className="list-disc pl-5 space-y-1">
                      {product.materials.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-[#6F726C] pt-1">{product.originNote}</p>
                  </>
                )}
                {activeTab === 'care' && (
                  <>
                    <p>
                      <span className="font-medium text-[#292D2A]">Dimensions:</span>{' '}
                      {product.dimensions}
                    </p>
                    <p>
                      <span className="font-medium text-[#292D2A]">Care:</span>{' '}
                      {product.careInstructions}
                    </p>
                  </>
                )}
                {activeTab === 'shipping' && (
                  <>
                    <p>
                      In-stock pieces ship within 1–2 business days from Brattleboro, Vermont.
                      Express 2-day delivery is available at checkout for{' '}
                      {formatMoney(state.settings.expressShippingRate)}.
                    </p>
                    <p>
                      Complimentary linen gift wrap is applied by default; upgrade to a rigid
                      ivory keepsake box for {formatMoney(state.settings.keepsakeBoxPrice)} in your
                      bag.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Customer Reviews */}
        <section id="reviews" className="mt-16 pt-14 border-t border-[#E8DAC8]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#292D2A] mb-2">
                  Customer Reviews
                </h2>
                <div className="flex items-center gap-3">
                  <span className="font-display text-4xl text-[#292D2A] tabular-nums">
                    {product.rating.toFixed(1)}
                  </span>
                  <div>
                    <RatingStars rating={product.rating} size="md" />
                    <p className="text-xs text-[#565A54] mt-1 tabular-nums">
                      Based on {productReviews.length} review{productReviews.length === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Write a review form */}
              <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E8DAC8] p-5 space-y-3">
                <h3 className="font-sans text-sm font-semibold text-[#292D2A]">Write a review</h3>
                {revSubmitted && (
                  <p className="text-xs text-[#245C45]">Thank you — your review is now published.</p>
                )}
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">Rating</label>
                  <select
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-[#FFF8F0] border border-[#D6C3AC]"
                  >
                    <option value={5}>5 Stars — Loved it</option>
                    <option value={4}>4 Stars — Very good</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Needs improvement</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Your name"
                    className="px-3 py-2 text-xs bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                  <input
                    type="text"
                    value={revLocation}
                    onChange={(e) => setRevLocation(e.target.value)}
                    placeholder="City, State"
                    className="px-3 py-2 text-xs bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Headline for your review"
                  className="w-full px-3 py-2 text-xs bg-[#FFF8F0] border border-[#D6C3AC]"
                />
                <textarea
                  rows={3}
                  required
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share how it felt to give or receive..."
                  className="w-full px-3 py-2 text-xs bg-[#FFF8F0] border border-[#D6C3AC]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 text-xs font-medium bg-[#292D2A] text-white hover:bg-[#245C45] transition-colors"
                >
                  Publish Review
                </button>
              </form>
            </div>

            <div className="lg:col-span-8 space-y-6">
              {productReviews.length === 0 ? (
                <p className="text-sm text-[#565A54] py-8">
                  No reviews for this piece yet. Be the first to share your thoughts.
                </p>
              ) : (
                productReviews.map((rev) => (
                  <article key={rev.id} className="pb-6 border-b border-[#E8DAC8]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <RatingStars rating={rev.rating} />
                      <span className="text-xs text-[#6F726C] tabular-nums">{rev.createdAt}</span>
                    </div>
                    <h3 className="font-sans text-[15px] font-semibold text-[#292D2A]">
                      {rev.title}
                    </h3>
                    <p className="text-sm text-[#565A54] leading-relaxed mt-1.5">{rev.comment}</p>
                    <p className="text-xs text-[#6F726C] mt-2.5">
                      {rev.authorName} · {rev.location}
                      {rev.verifiedPurchase ? ' · Verified Buyer' : ''}
                    </p>
                    {rev.studioReply && (
                      <div className="mt-3 p-3.5 bg-[#F6ECE0] text-xs text-[#292D2A]">
                        <span className="font-semibold">Alder &amp; Moss Studio:</span>{' '}
                        {rev.studioReply}
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Related Products */}
        <section className="mt-16 pt-14 border-t border-[#E8DAC8]">
          <h2 className="font-display text-2xl font-medium text-[#292D2A] mb-8">
            Pair Well Together
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
            {fallbackRelated.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>
      </div>

      {/* Slim Mobile Sticky Buy Bar */}
      {!outOfStock && (
        <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white border-t border-[#E8DAC8] px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#565A54] truncate">{product.name}</p>
            <p className="text-sm font-semibold text-[#292D2A] tabular-nums">
              {formatMoney(displayPrice)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAdd(false)}
            className="px-5 py-2.5 text-xs font-medium bg-[#245C45] text-white whitespace-nowrap shrink-0"
          >
            Add to Bag
          </button>
        </div>
      )}
    </div>
  );
}
