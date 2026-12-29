import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/ui/SmartImage';

export function CategoriesPage() {
  const { state, navigate } = useStore();
  const activeProducts = state.products.filter((p) => p.status === 'Active');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-2xl mb-12 pb-8 border-b border-[#E8DAC8]">
        <p className="text-xs text-[#565A54] mb-2">Studio Directory</p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] mb-3">
          Categories &amp; Subcategories
        </h1>
        <p className="text-[15px] text-[#565A54] leading-relaxed">
          Explore our full single-studio catalog organized across {state.categories.length} core
          crafts and {state.categories.reduce((s, c) => s + c.subcategories.length, 0)}{' '}
          subcategories. Every item is made, inspected, and wrapped in our Brattleboro workshop.
        </p>
      </div>

      <div className="space-y-14">
        {state.categories.map((cat, idx) => {
          const catProducts = activeProducts.filter((p) => p.categoryId === cat.id);
          return (
            <section
              key={cat.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-14 border-b border-[#E8DAC8] last:border-b-0"
            >
              <div
                className={`lg:col-span-5 aspect-[4/3] lg:aspect-auto bg-[#F0E4D5] overflow-hidden ${
                  idx % 2 === 1 ? 'lg:order-2' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => navigate({ page: 'shop', category: cat.slug })}
                  className="block w-full h-full"
                >
                  <SmartImage
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                  />
                </button>
              </div>

              <div
                className={`lg:col-span-7 flex flex-col justify-center ${
                  idx % 2 === 1 ? 'lg:order-1' : ''
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-[#6F726C] mb-2">
                  <span className="tabular-nums">0{idx + 1}.</span>
                  <span aria-hidden="true">·</span>
                  <span>{cat.accentNote}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{catProducts.length} pieces</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-3">
                  {cat.name}
                </h2>
                <p className="text-sm text-[#565A54] leading-relaxed max-w-xl mb-6">
                  {cat.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-7">
                  {cat.subcategories.map((sub) => {
                    const subCount = catProducts.filter((p) => p.subcategoryId === sub.id).length;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          navigate({ page: 'shop', category: cat.slug, subcategory: sub.slug })
                        }
                        className="p-4 text-left bg-white border border-[#E8DAC8] hover:border-[#245C45] transition-colors flex flex-col justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#292D2A] leading-snug">
                            {sub.name}
                          </p>
                          <p className="text-xs text-[#565A54] mt-1 leading-relaxed">
                            {sub.description}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-[#245C45] tabular-nums">
                          {subCount} item{subCount === 1 ? '' : 's'} →
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'shop', category: cat.slug })}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#292D2A] border-b border-[#292D2A] pb-0.5 hover:text-[#245C45] hover:border-[#245C45] transition-colors"
                  >
                    <span>Shop all {cat.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
