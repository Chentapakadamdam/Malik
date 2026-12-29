import { useState, type FormEvent } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export function Footer() {
  const { state, navigate, subscribeNewsletter, isAdminAuthenticated } = useStore();
  const [email, setEmail] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = subscribeNewsletter(email);
    setFeedback(res);
    if (res.ok) setEmail('');
  };

  return (
    <footer className="bg-[#F6ECE0] border-t border-[#E8DAC8] text-[#292D2A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-4 space-y-4">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                navigate({ page: 'home' });
              }}
              className="inline-flex items-center gap-2.5 font-display text-2xl font-medium tracking-tight text-[#292D2A]"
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
            <p className="text-sm text-[#565A54] leading-relaxed max-w-sm">
              {state.settings.storeDescription ||
                `${state.settings.tagline}. Every piece is thrown, poured, sewn, or packed in our Brattleboro workshop — never drop-shipped or outsourced.`}
            </p>

            <div className="pt-2">
              <p className="text-xs font-medium text-[#292D2A] mb-2">
                Seasonal studio letters &amp; early kiln drops
              </p>
              <form onSubmit={handleSubmit} className="flex gap-2 max-w-sm">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-label="Email address for newsletter"
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-[#D6C3AC] text-[#292D2A] placeholder:text-[#6F726C]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-[#245C45] text-white hover:bg-[#1B4735] transition-colors whitespace-nowrap shrink-0"
                >
                  Subscribe
                </button>
              </form>
              {feedback && (
                <p
                  className={`text-xs mt-2 ${
                    feedback.ok ? 'text-[#245C45]' : 'text-[#962828]'
                  }`}
                >
                  {feedback.message}
                </p>
              )}
            </div>
          </div>

          {/* Shop */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-sans text-xs font-semibold text-[#292D2A]">Shop</h3>
            <ul className="space-y-2 text-sm text-[#565A54]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'shop' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  All Handmade Gifts
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'categories' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Browse All Categories
                </button>
              </li>
              {state.categories.slice(0, 4).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'shop', category: cat.slug })}
                    className="hover:text-[#245C45] transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Studio */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-sans text-xs font-semibold text-[#292D2A]">Studio</h3>
            <ul className="space-y-2 text-sm text-[#565A54]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'about' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Our Story
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'gifting' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Gift Wrapping &amp; Bulk
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'journal' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Studio Journal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'faq' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  FAQ &amp; Care Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'contact' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Contact Us
                </button>
              </li>
            </ul>
          </div>

          {/* Account & Visit */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-sans text-xs font-semibold text-[#292D2A]">Account &amp; Visit</h3>
            <ul className="space-y-2 text-sm text-[#565A54]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'account', tab: 'orders' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Track an Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'account', tab: 'wishlist' })}
                  className="hover:text-[#245C45] transition-colors"
                >
                  Saved Wishlist
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'admin', tab: 'overview' })}
                  className="hover:text-[#245C45] transition-colors inline-flex items-center gap-1.5"
                >
                  {isAdminAuthenticated ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#245C45]" strokeWidth={1.75} />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-[#6F726C]" strokeWidth={1.75} />
                  )}
                  <span>Admin Dashboard</span>
                </button>
              </li>
            </ul>
            <div className="pt-3 text-xs text-[#565A54] leading-relaxed space-y-1">
              {state.settings.studioAddress && <p>{state.settings.studioAddress}</p>}
              {state.settings.studioHours && <p>{state.settings.studioHours}</p>}
              {state.settings.supportEmail && <p>{state.settings.supportEmail}</p>}
              {state.settings.supportPhone && (
                <p className="tabular-nums">{state.settings.supportPhone}</p>
              )}
              {state.settings.whatsappNumber && (
                <p className="tabular-nums">WhatsApp: {state.settings.whatsappNumber}</p>
              )}
              {state.settings.businessInfo && (
                <p className="pt-1 text-[#6F726C]">{state.settings.businessInfo}</p>
              )}
            </div>
          </div>
        </div>

        {/* Quiet bottom line */}
        <div className="mt-12 pt-6 border-t border-[#E2D3BF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#565A54]">
          <p>© {new Date().getFullYear()} {state.settings.storeName}.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigate({ page: 'policy', section: 'shipping' })}
              className="hover:text-[#292D2A]"
            >
              Shipping &amp; Returns
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'policy', section: 'privacy' })}
              className="hover:text-[#292D2A]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'policy', section: 'terms' })}
              className="hover:text-[#292D2A]"
            >
              Terms of Service
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
