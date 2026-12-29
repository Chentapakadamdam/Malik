import { useStore } from '../context/StoreContext';
import { MEDIA } from '../data/media';
import { SmartImage } from '../components/ui/SmartImage';

export function AboutPage() {
  const { state, navigate } = useStore();

  const timeline = [
    {
      year: '2019',
      title: 'Two pottery wheels in a converted mill',
      body: 'Elena Brooks began throwing speckled stoneware mugs and dipping small beeswax tapers for neighboring farmstands along the Connecticut River.',
    },
    {
      year: '2022',
      title: 'Adding linen sewing and letterpress',
      body: 'We restored a 1954 tabletop letterpress and added two heavy sewing tables so every gift box could carry matching textiles and cotton stationery.',
    },
    {
      year: '2026',
      title: 'One roof, six disciplines, zero middlemen',
      body: 'Today our six-person studio handles every step from mixing clay glazes to handwriting cards — shipping directly to homes across the United States.',
    },
  ];

  return (
    <div className="bg-[#FFF8F0]">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs text-[#565A54] mb-3">
              {state.settings.storeName} · Est. 2019
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-medium text-[#292D2A] leading-tight mb-5">
              Made slowly under one Vermont roof.
            </h1>
            {state.settings.aboutStore ? (
              <p className="text-[15px] text-[#565A54] leading-relaxed mb-4 whitespace-pre-line">
                {state.settings.aboutStore}
              </p>
            ) : (
              <p className="text-[15px] text-[#565A54] leading-relaxed mb-4">
                {state.settings.storeName} is an independent handmade gift studio — never a
                marketplace or reseller. Every ceramic vessel, botanical soy candle, Belgian flax
                throw, and cotton journal leaves our Brattleboro mill only after someone on our team
                has inspected, wrapped, and signed off on it.
              </p>
            )}
            <p className="text-[15px] text-[#565A54] leading-relaxed mb-8">
              {state.settings.businessInfo ||
                'We believe useful objects outlast novelty. That means muted mineral glazes that quietly anchor a kitchen shelf, plant-based scents that never overwhelm a room, and wrapping materials sturdy enough to reuse.'}
            </p>
            <div>
              <button
                type="button"
                onClick={() => navigate({ page: 'shop' })}
                className="px-6 py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors"
              >
                Explore the Collection
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 aspect-[4/3] lg:aspect-auto bg-[#F0E4D5] overflow-hidden">
            <SmartImage
              src={MEDIA.ceramics}
              alt="Wheel-thrown stoneware ceramic mugs cooling on pale stone in the Alder & Moss studio"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="border-t border-[#E8DAC8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-10">
            Studio Commitments
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <div className="pt-5 border-t border-[#245C45]">
              <h3 className="font-sans text-base font-semibold text-[#292D2A] mb-2">
                01. Natural, Traceable Materials
              </h3>
              <p className="text-sm text-[#565A54] leading-relaxed">
                Iron-rich domestic clay, 100% American-grown soy wax, OEKO-TEX certified European
                flax, and recycled cotton rag paper. No synthetic glitter or plastic fillers.
              </p>
            </div>
            <div className="pt-5 border-t border-[#245C45]">
              <h3 className="font-sans text-base font-semibold text-[#292D2A] mb-2">
                02. Single-Studio Craftsmanship
              </h3>
              <p className="text-sm text-[#565A54] leading-relaxed">
                We do not drop-ship or host third-party sellers. Keeping every discipline inside
                one workshop lets us guarantee glaze safety, ribbon colors, and 48-hour dispatch.
              </p>
            </div>
            <div className="pt-5 border-t border-[#245C45]">
              <h3 className="font-sans text-base font-semibold text-[#292D2A] mb-2">
                03. Built for Everyday Gifting
              </h3>
              <p className="text-sm text-[#565A54] leading-relaxed">
                No inflated gift-wrap surcharges or printed barcodes on packing slips. Just calm
                linen presentation ready to place straight onto the recipient’s table.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A]">
              A Brief Timeline
            </h2>
          </div>
          <div className="lg:col-span-8 divide-y divide-[#E8DAC8]">
            {timeline.map((item) => (
              <div key={item.year} className="py-6 first:pt-0 grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-2 font-mono text-sm text-[#245C45] tabular-nums">
                  {item.year}
                </div>
                <div className="sm:col-span-10">
                  <h3 className="font-sans text-base font-semibold text-[#292D2A] mb-1">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#565A54] leading-relaxed">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
