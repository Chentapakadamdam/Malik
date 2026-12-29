import { useMemo, useState } from 'react';
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { GiftOccasion } from '../types/store';
import { ProductCard } from '../components/store/ProductCard';

const OCCASIONS: GiftOccasion[] = [
  'Housewarming',
  'Wedding',
  'Birthday',
  'Thank You',
  'Anniversary',
  'Self-Care',
];

type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'rating';

export function ShopPage() {
  const { state, route, navigate } = useStore();

  const currentCatSlug = route.page === 'shop' ? route.category : undefined;
  const currentSubSlug = route.page === 'shop' ? route.subcategory : undefined;
  const currentOccasion = route.page === 'shop' ? route.occasion : undefined;
  const initialQuery = route.page === 'shop' ? route.q || '' : '';

  const [query, setQuery] = useState(initialQuery);
  const [maxPrice, setMaxPrice] = useState<number>(55000);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [personalizableOnly, setPersonalizableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const selectedCategory = state.categories.find((c) => c.slug === currentCatSlug);
  const selectedSubcategory = selectedCategory?.subcategories.find(
    (s) => s.slug === currentSubSlug
  );

  // Sync URL query if route changes externally
  const activeQuery = query || (route.page === 'shop' && route.q && query === '' ? '' : query);

  const filteredProducts = useMemo(() => {
    const q = (route.page === 'shop' && route.q && query === initialQuery ? route.q : activeQuery)
      .trim()
      .toLowerCase();

    const list = state.products.filter((p) => {
      if (p.status !== 'Active') return false;
      if (selectedCategory && p.categoryId !== selectedCategory.id) return false;
      if (selectedSubcategory && p.subcategoryId !== selectedSubcategory.id) return false;
      if (currentOccasion && !p.occasions.includes(currentOccasion)) return false;
      if (p.price > maxPrice) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (personalizableOnly && !p.personalizable) return false;
      if (q) {
        const hay = `${p.name} ${p.shortDescription} ${p.description} ${p.sku} ${p.materials.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    switch (sortBy) {
      case 'price-asc':
        return [...list].sort((a, b) => a.price - b.price);
      case 'price-desc':
        return [...list].sort((a, b) => b.price - a.price);
      case 'newest':
        return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      case 'rating':
        return [...list].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      default:
        return [...list].sort(
          (a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestseller) - Number(a.bestseller)
        );
    }
  }, [
    state.products,
    selectedCategory,
    selectedSubcategory,
    currentOccasion,
    maxPrice,
    inStockOnly,
    personalizableOnly,
    sortBy,
    activeQuery,
    route,
    query,
    initialQuery,
  ]);

  const clearAllFilters = () => {
    setQuery('');
    setMaxPrice(55000);
    setInStockOnly(false);
    setPersonalizableOnly(false);
    setSortBy('featured');
    navigate({ page: 'shop' });
  };

  const hasActiveFilters = Boolean(
    selectedCategory ||
      selectedSubcategory ||
      currentOccasion ||
      query.trim() ||
      (route.page === 'shop' && route.q) ||
      maxPrice < 55000 ||
      inStockOnly ||
      personalizableOnly
  );

  const FilterPanel = (
    <div className="space-y-7 text-sm">
      {/* Category & Subcategory Tree */}
      <div>
        <h3 className="font-sans text-xs font-semibold text-[#292D2A] mb-3">
          Categories &amp; Subcategories
        </h3>
        <ul className="space-y-1">
          <li>
            <button
              type="button"
              onClick={() => navigate({ page: 'shop' })}
              className={`w-full flex items-center justify-between py-1.5 text-left transition-colors ${
                !selectedCategory
                  ? 'text-[#245C45] font-semibold'
                  : 'text-[#565A54] hover:text-[#292D2A]'
              }`}
            >
              <span>All Handmade Gifts</span>
              <span className="text-xs tabular-nums text-[#6F726C]">
                {state.products.filter((p) => p.status === 'Active').length}
              </span>
            </button>
          </li>
          {state.categories.map((cat) => {
            const catCount = state.products.filter(
              (p) => p.status === 'Active' && p.categoryId === cat.id
            ).length;
            const isActiveCat = selectedCategory?.id === cat.id;
            return (
              <li key={cat.id} className="pt-1">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'shop', category: cat.slug })}
                  className={`w-full flex items-center justify-between py-1 text-left transition-colors ${
                    isActiveCat && !selectedSubcategory
                      ? 'text-[#245C45] font-semibold'
                      : isActiveCat
                        ? 'text-[#292D2A] font-medium'
                        : 'text-[#565A54] hover:text-[#292D2A]'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="text-xs tabular-nums text-[#6F726C]">{catCount}</span>
                </button>
                {isActiveCat && (
                  <ul className="pl-3 mt-1 space-y-1 border-l border-[#E8DAC8]">
                    {cat.subcategories.map((sub) => {
                      const subCount = state.products.filter(
                        (p) => p.status === 'Active' && p.subcategoryId === sub.id
                      ).length;
                      const isActiveSub = selectedSubcategory?.id === sub.id;
                      return (
                        <li key={sub.id}>
                          <button
                            type="button"
                            onClick={() =>
                              navigate({ page: 'shop', category: cat.slug, subcategory: sub.slug })
                            }
                            className={`w-full flex items-center justify-between py-1 text-xs text-left transition-colors ${
                              isActiveSub
                                ? 'text-[#245C45] font-semibold'
                                : 'text-[#565A54] hover:text-[#292D2A]'
                            }`}
                          >
                            <span>{sub.name}</span>
                            <span className="tabular-nums text-[#6F726C]">{subCount}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Occasion filter */}
      <div className="pt-6 border-t border-[#E8DAC8]">
        <h3 className="font-sans text-xs font-semibold text-[#292D2A] mb-3">Gift Occasion</h3>
        <div className="flex flex-wrap gap-1.5">
          {OCCASIONS.map((occ) => {
            const active = currentOccasion === occ;
            return (
              <button
                key={occ}
                type="button"
                onClick={() =>
                  navigate({
                    page: 'shop',
                    category: currentCatSlug,
                    subcategory: currentSubSlug,
                    occasion: active ? undefined : occ,
                  })
                }
                className={`px-2.5 py-1 text-xs border transition-colors ${
                  active
                    ? 'bg-[#245C45] border-[#245C45] text-white'
                    : 'bg-white border-[#D6C3AC] text-[#565A54] hover:border-[#292D2A] hover:text-[#292D2A]'
                }`}
              >
                {occ}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price range */}
      <div className="pt-6 border-t border-[#E8DAC8]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-sans text-xs font-semibold text-[#292D2A]">Max Price</h3>
          <span className="text-xs font-medium text-[#292D2A] tabular-nums">
            PKR {maxPrice.toLocaleString('en-US')}
          </span>
        </div>
        <input
          type="range"
          min={5000}
          max={55000}
          step={1000}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#245C45]"
        />
        <div className="flex justify-between text-[11px] text-[#6F726C] tabular-nums mt-1">
          <span>PKR 5,000</span>
          <span>PKR 55,000</span>
        </div>
      </div>

      {/* Checkboxes */}
      <div className="pt-6 border-t border-[#E8DAC8] space-y-2.5">
        <label className="flex items-center gap-2.5 text-xs text-[#292D2A] cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="accent-[#245C45] w-3.5 h-3.5"
          />
          <span>In stock &amp; ready to ship</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-[#292D2A] cursor-pointer">
          <input
            type="checkbox"
            checked={personalizableOnly}
            onChange={(e) => setPersonalizableOnly(e.target.checked)}
            className="accent-[#245C45] w-3.5 h-3.5"
          />
          <span>Personalizable / custom note</span>
        </label>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearAllFilters}
          className="w-full py-2 text-xs font-medium text-[#292D2A] border border-[#D6C3AC] hover:border-[#292D2A] transition-colors"
        >
          Reset all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Page Title & Breadcrumb */}
      <div className="pb-8 border-b border-[#E8DAC8] mb-8">
        <div className="flex items-center gap-2 text-xs text-[#6F726C] mb-2">
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="hover:text-[#292D2A]"
          >
            Home
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => navigate({ page: 'shop' })}
            className="hover:text-[#292D2A]"
          >
            Shop
          </button>
          {selectedCategory && (
            <>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => navigate({ page: 'shop', category: selectedCategory.slug })}
                className="hover:text-[#292D2A]"
              >
                {selectedCategory.name}
              </button>
            </>
          )}
          {selectedSubcategory && (
            <>
              <span aria-hidden="true">/</span>
              <span className="text-[#292D2A]">{selectedSubcategory.name}</span>
            </>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A]">
              {selectedSubcategory?.name || selectedCategory?.name || 'All Handmade Gifts'}
            </h1>
            <p className="text-sm text-[#565A54] mt-2 max-w-2xl">
              {selectedSubcategory?.description ||
                selectedCategory?.description ||
                'Small-batch stoneware, botanical soy candles, Belgian linens, letterpress paper goods, and curated keepsake gift boxes.'}
            </p>
          </div>
          <span className="text-xs text-[#565A54] tabular-nums shrink-0">
            Showing {filteredProducts.length} item{filteredProducts.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Main layout: Sidebar + Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="hidden lg:block lg:col-span-3">{FilterPanel}</aside>

        <div className="lg:col-span-9">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-7">
            <div className="flex items-center gap-2 flex-1 max-w-md bg-white border border-[#D6C3AC] px-3 py-2">
              <Search className="w-4 h-4 text-[#6F726C] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by name, material, or SKU..."
                aria-label="Filter products"
                className="flex-1 text-sm bg-transparent text-[#292D2A] placeholder:text-[#6F726C] focus:outline-none min-w-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-[#6F726C] hover:text-[#292D2A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-[#D6C3AC] text-[#292D2A]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative flex-1 sm:flex-none">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  aria-label="Sort products"
                  className="w-full appearance-none bg-white border border-[#D6C3AC] pl-3 pr-8 py-2 text-xs font-medium text-[#292D2A]"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="newest">Sort: Newest</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#565A54] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* Active interactive filter buttons */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => navigate({ page: 'shop' })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#F6ECE0] text-[#292D2A] hover:bg-[#E8DAC8]"
                >
                  <span>{selectedCategory.name}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedSubcategory && (
                <button
                  type="button"
                  onClick={() =>
                    navigate({ page: 'shop', category: selectedCategory?.slug })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#F6ECE0] text-[#292D2A] hover:bg-[#E8DAC8]"
                >
                  <span>{selectedSubcategory.name}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {currentOccasion && (
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      page: 'shop',
                      category: currentCatSlug,
                      subcategory: currentSubSlug,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#F6ECE0] text-[#292D2A] hover:bg-[#E8DAC8]"
                >
                  <span>Occasion: {currentOccasion}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {maxPrice < 55000 && (
                <button
                  type="button"
                  onClick={() => setMaxPrice(55000)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#F6ECE0] text-[#292D2A] hover:bg-[#E8DAC8]"
                >
                  <span>Under PKR {maxPrice.toLocaleString('en-US')}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs text-[#245C45] underline underline-offset-2 ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="py-16 text-center bg-white border border-[#E8DAC8] px-6">
              <p className="font-display text-xl text-[#292D2A] mb-2">
                No pieces match those filters
              </p>
              <p className="text-sm text-[#565A54] mb-6 max-w-md mx-auto">
                Try broadening your price range, clearing the occasion filter, or browsing all six
                handmade categories.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-5 py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-[#292D2A]/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <aside className="relative z-10 w-[85vw] max-w-xs bg-[#FFF8F0] h-full flex flex-col border-l border-[#E8DAC8] animate-drawer-right">
            <div className="px-5 h-14 flex items-center justify-between border-b border-[#E8DAC8] bg-white">
              <span className="font-display text-lg text-[#292D2A]">Filter Catalog</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-[#565A54]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{FilterPanel}</div>
            <div className="p-4 border-t border-[#E8DAC8] bg-white">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white"
              >
                Show {filteredProducts.length} Results
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
