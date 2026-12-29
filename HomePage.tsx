import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MEDIA } from '../data/media';
import { ProductCard } from '../components/store/ProductCard';
import { SmartImage } from '../components/ui/SmartImage';
import { RatingStars } from '../components/ui/IconHelpers';

export function HomePage() {
  const { state, navigate } = useStore();
  const activeProducts = state.products.filter((p) => p.status === 'Active');
  const featured = activeProducts.filter((p) => p.featured).slice(0, 6);
  const heroProducts = featured.length >= 6 ? featured : activeProducts.slice(0, 6);

  const testimonials = [
    {
      name: 'Claire Bennett',
      meta: 'Cambridge, MA · Housewarming Box',
      quote:
        'Sent the Slow Morning Box to a close friend moving into her first apartment. She kept the linen ribbon and pressed lavender on her kitchen shelf for weeks.',
      rating: 5,
    },
    {
      name: 'Marcus Patel',
      meta: 'New York, NY · Linen Journal & Wax Seal',
      quote:
        'Rare to find gifts where the packaging feels as considered as the piece inside. Our clients immediately wrote back asking who made them.',
      rating: 5,
    },
    {
      name: 'Hannah Lindholm',
      meta: 'Portland, OR · Cedar & White Tea Candle',
      quote:
        'Clean burn from rim to rim, subtle cedar scent, and once it finished we rinsed out the stoneware vessel and still use it for morning espresso.',
      rating: 5,
    },
  ];

  return (
    <div className="bg-[#FFF8F0]">
      {/* 1. Editorial Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-2 lg:py-8">
            <p className="inline-flex items-center gap-2 text-xs font-medium text-[#B85636] tracking-wide mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5B653]" aria-hidden="true" />
              Brattleboro, Vermont · Small-Batch Studio
            </p>
            <h1
              className="font-display font-medium text-[#292D2A] leading-[1.08] tracking-tight mb-5"
              style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.6rem)' }}
            >
              Thoughtful gifts shaped by hand, wrapped to keep.
            </h1>
            <p className="text-[15px] sm:text-base text-[#565A54] leading-relaxed max-w-md mb-8">
              Wheel-thrown stoneware, botanical soy candles, heavyweight Belgian linens, and cotton
              stationery — crafted directly in our single studio and dispatched with handwritten
              enclosure notes.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate({ page: 'shop' })}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors whitespace-nowrap"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'shop', category: 'curated-gift-boxes' })}
                className="text-sm font-medium text-[#245C45] border-b border-[#D97757] pb-0.5 hover:text-[#B85636] hover:border-[#B85636] transition-colors whitespace-nowrap"
              >
                Shop Gift Boxes
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[260px] sm:min-h-[380px] lg:min-h-[460px] bg-[#F0E4D5] overflow-hidden border border-[#E8DAC8]">
            <SmartImage
              src={MEDIA.hero}
              alt="Curated handmade stoneware mug, soy candle, flax linen cloth, and wax-sealed greeting card on a pale limestone table"
              loading="eager"
              className="w-full h-full object-cover object-center lg:h-full"
            />
          </div>
        </div>

        {/* Full-width quiet studio commitments strip */}
        <div className="mt-10 pt-7 border-t border-[#E8DAC8] grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div>
            <p className="font-medium text-[#292D2A]">Made in small batches</p>
            <p className="text-[#565A54] text-[13px] mt-1">
              Every object is produced in-house in runs of 15–40 pieces for quiet, lasting quality.
            </p>
          </div>
          <div>
            <p className="font-medium text-[#292D2A]">Plastic-free linen wrapping</p>
            <p className="text-[#565A54] text-[13px] mt-1">
              Complimentary cotton ribbon wrap and a handwritten deckle-edge card on every order.
            </p>
          </div>
          <div>
            <p className="font-medium text-[#292D2A]">Dispatched in 48 hours</p>
            <p className="text-[#565A54] text-[13px] mt-1">
              Free standard shipping on orders over PKR{' '}
              {state.settings.freeShippingThreshold.toLocaleString('en-US')}, with zero pricing
              slips included.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="border-t border-[#E8DAC8] bg-[#F6ECE0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A]">
                Browse by Craft
              </h2>
              <p className="text-sm text-[#565A54] mt-1.5">
                Six studio disciplines with {state.categories.reduce((s, c) => s + c.subcategories.length, 0)} curated subcategories.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'categories' })}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#292D2A] hover:text-[#245C45] transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              <span>View all categories</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {state.categories.map((cat) => {
              const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate({ page: 'shop', category: cat.slug })}
                  className="group text-left flex flex-col bg-white border border-[#E8DAC8] p-3 transition-all hover:border-[#D6C3AC] hover:shadow-[0_6px_24px_rgba(41,45,42,0.06)]"
                >
                  <div className="aspect-[4/3] w-full bg-[#F0E4D5] overflow-hidden mb-3">
                    <SmartImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-baseline justify-between gap-3 px-0.5">
                    <h3 className="font-sans text-[15px] font-semibold text-[#292D2A] group-hover:text-[#245C45] transition-colors">
                      {cat.name}
                    </h3>
                    <span className="text-xs font-medium text-[#292D2A] bg-[#FBF1D6] px-2 py-0.5 tabular-nums shrink-0">
                      {count} items
                    </span>
                  </div>
                  <p className="text-xs text-[#565A54] mt-1 px-0.5 line-clamp-1">{cat.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Featured Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A]">
              Featured Handmade Pieces
            </h2>
            <p className="text-sm text-[#565A54] mt-1.5">
              Our most-gifted stoneware, botanical candles, linens, and keepsake boxes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'shop' })}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#292D2A] hover:text-[#245C45] transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <span>Shop all {activeProducts.length} pieces</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10 lg:gap-x-8">
          {heroProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. Craft Story & Social Proof */}
      <section className="border-t border-[#E8DAC8] bg-[#F6ECE0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch mb-16">
            <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto bg-[#E8DAC8] overflow-hidden">
              <SmartImage
                src={MEDIA.giftBox}
                alt="Minimalist keepsake gift box packed with ceramic tumbler, oat soap bar, flax linen pouch, and dried lavender"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="inline-flex items-center gap-2 text-xs font-medium text-[#B85636] mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5B653]" aria-hidden="true" />
                Ready-to-Gift Presentation
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.2rem] font-medium text-[#292D2A] leading-tight mb-4">
                Every parcel opens like a personal letter.
              </h2>
              <p className="text-[15px] text-[#565A54] leading-relaxed mb-6 max-w-lg">
                Whether you are welcoming friends into a new home or sending a quiet thank-you
                across the country, we wrap each piece in recyclable tissue, tie it with cotton
                twill ribbon, and pen your enclosure note by hand in archival ink.
              </p>
              <div className="grid grid-cols-2 gap-6 py-5 border-y border-[#DAC7B0] mb-7 max-w-md">
                <div>
                  <p className="font-display text-2xl text-[#245C45] tabular-nums">100%</p>
                  <p className="text-xs text-[#565A54] mt-0.5">Plastic-free studio packaging</p>
                </div>
                <div>
                  <p className="font-display text-2xl text-[#B85636] tabular-nums">4.9 / 5</p>
                  <p className="text-xs text-[#565A54] mt-0.5">Average across verified gifts</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'gifting' })}
                  className="px-5 py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors"
                >
                  Explore Gifting Services
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'about' })}
                  className="text-sm font-medium text-[#245C45] hover:text-[#B85636] transition-colors"
                >
                  Read our studio story →
                </button>
              </div>
            </div>
          </div>

          {/* Attributable Testimonials */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-[#DAC7B0]">
            {testimonials.map((t) => (
              <blockquote key={t.name} className="flex flex-col justify-between gap-4">
                <div>
                  <RatingStars rating={t.rating} />
                  <p className="text-sm text-[#292D2A] leading-relaxed mt-3">“{t.quote}”</p>
                </div>
                <footer className="text-xs text-[#565A54]">
                  <span className="font-medium text-[#292D2A]">{t.name}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{t.meta}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
