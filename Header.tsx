import { useState, type FormEvent } from 'react';
import { Menu, Search, ShoppingBag, User, X, ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export function Header() {
  const {
    state,
    route,
    navigate,
    cartTotals,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    announcementDismissed,
    dismissAnnouncement,
    isAdminAuthenticated,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const navItems = [
    { label: 'Shop', target: { page: 'shop' as const }, active: route.page === 'shop' },
    {
      label: 'Categories',
      target: { page: 'categories' as const },
      active: route.page === 'categories',
    },
    { label: 'Gifting', target: { page: 'gifting' as const }, active: route.page === 'gifting' },
    { label: 'Our Story', target: { page: 'about' as const }, active: route.page === 'about' },
    { label: 'Journal', target: { page: 'journal' as const }, active: route.page === 'journal' },
  ];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate({ page: 'shop', q: searchTerm.trim() || undefined });
    setSearchTerm('');
  };

  const quickMatches =
    searchTerm.trim().length > 1
      ? state.products
          .filter(
            (p) =>
              p.status === 'Active' &&
              (p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.shortDescription.toLowerCase().includes(searchTerm.toLowerCase()))
          )
          .slice(0, 4)
      : [];

  return (
    <header className="sticky top-0 z-40 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-[#E8DAC8]">
      {/* Slim dismissible top offer banner (<= 36px) */}
      {state.settings.announcementEnabled && !announcementDismissed && (
        <div className="bg-[#D97757] text-[#292D2A] h-9 px-4 flex items-center justify-center relative text-xs font-medium tracking-wide">
          <p className="truncate max-w-[85vw]">{state.settings.announcementText}</p>
          <button
            type="button"
            onClick={dismissAnnouncement}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#292D2A]/80 hover:text-[#292D2A] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-zone top bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Brand wordmark (single text element) + mobile menu trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="lg:hidden p-2 -ml-2 text-[#292D2A] hover:text-[#245C45] transition-colors"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} />
          </button>
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              navigate({ page: 'home' });
            }}
            className="inline-flex items-center gap-2.5 font-display text-xl sm:text-[1.35rem] font-medium tracking-tight text-[#245C45] whitespace-nowrap shrink-0"
          >
            {state.settings.logoUrl && (
              <img
                src={state.settings.logoUrl}
                alt={`${state.settings.storeName} logo`}
                className="h-8 w-8 object-contain shrink-0"
              />
            )}
            <span>{state.settings.storeName}</span>
          </a>
        </div>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#565A54]">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={`#/${item.label.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.target);
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                item.active
                  ? 'text-[#245C45] border-[#245C45]'
                  : 'border-transparent hover:text-[#245C45] hover:border-[#D6C3AC]'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Search, Account, Bag */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search handmade gifts"
            className="p-2 text-[#292D2A] hover:text-[#245C45] transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'account', tab: 'overview' })}
            aria-label="Customer account"
            className="p-2 text-[#292D2A] hover:text-[#245C45] transition-colors whitespace-nowrap shrink-0"
          >
            <User className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 ml-1 px-3.5 py-2 text-xs font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">Bag ({cartTotals.itemCount})</span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E8DAC8] bg-[#FFFFFF] animate-fade-in">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-3">
              <Search className="w-4 h-4 text-[#6F726C] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ceramics, cedar candles, linen throws, gift boxes..."
                className="flex-1 bg-transparent text-sm text-[#292D2A] placeholder:text-[#6F726C] focus:outline-none py-1.5"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-[#292D2A] text-white hover:bg-[#245C45] transition-colors whitespace-nowrap shrink-0"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-[#565A54] hover:text-[#292D2A]"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            {quickMatches.length > 0 && (
              <div className="mt-4 pt-3 border-t border-[#E8DAC8] grid sm:grid-cols-2 gap-3">
                {quickMatches.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      navigate({ page: 'product', slug: prod.slug });
                    }}
                    className="flex items-center gap-3 text-left p-2 hover:bg-[#F6ECE0] transition-colors"
                  >
                    <img
                      src={prod.images[0]}
                      alt={prod.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-10 object-cover bg-[#F0E4D5] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#292D2A] truncate">{prod.name}</p>
                      <p className="text-xs text-[#565A54] tabular-nums">
                        PKR {Math.round(prod.price).toLocaleString('en-US')}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#292D2A]/40 animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[82vw] max-w-xs bg-[#FFF8F0] h-full flex flex-col animate-drawer-left border-r border-[#E8DAC8]">
            <div className="flex items-center justify-between px-5 h-16 border-b border-[#E8DAC8]">
              <span className="inline-flex items-center gap-2 font-display text-lg font-medium text-[#292D2A]">
                {state.settings.logoUrl && (
                  <img
                    src={state.settings.logoUrl}
                    alt={`${state.settings.storeName} logo`}
                    className="h-7 w-7 object-contain shrink-0"
                  />
                )}
                <span>{state.settings.storeName}</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 -mr-2 text-[#292D2A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
              <div className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(item.target);
                    }}
                    className="w-full flex items-center justify-between py-2.5 text-left text-base font-medium text-[#292D2A] border-b border-[#E8DAC8]/70"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 text-[#6F726C]" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate({ page: 'contact' });
                  }}
                  className="w-full flex items-center justify-between py-2.5 text-left text-base font-medium text-[#292D2A] border-b border-[#E8DAC8]/70"
                >
                  <span>Contact</span>
                  <ArrowRight className="w-4 h-4 text-[#6F726C]" />
                </button>
              </div>

              <div>
                <p className="text-xs text-[#6F726C] mb-3">Shop by Category</p>
                <div className="space-y-2">
                  {state.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate({ page: 'shop', category: cat.slug });
                      }}
                      className="block w-full text-left text-sm text-[#565A54] hover:text-[#245C45] py-1"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            </nav>

            <div className="p-5 border-t border-[#E8DAC8] space-y-2.5 bg-[#F6ECE0]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate({ page: 'account', tab: 'overview' });
                }}
                className="w-full py-2.5 px-4 text-sm font-medium bg-[#292D2A] text-white"
              >
                Customer Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate({ page: 'admin', tab: 'overview' });
                }}
                className="w-full py-2 px-4 text-xs font-medium text-[#565A54] border border-[#D6C3AC] bg-white inline-flex items-center justify-center gap-1.5 hover:text-[#245C45] transition-colors"
              >
                {isAdminAuthenticated ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#245C45]" strokeWidth={1.75} />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#6F726C]" strokeWidth={1.75} />
                )}
                <span>Admin Dashboard</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
