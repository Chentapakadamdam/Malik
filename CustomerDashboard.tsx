import { useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Star,
  Trash2,
  User,
  LayoutDashboard,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Address, GiftOccasion, GiftReminder, Order, OrderStatus } from '../types/store';
import { SmartImage } from '../components/ui/SmartImage';
import {
  RatingStars,
  formatMoney,
  formatShortDate,
  getOrderStatusStyle,
} from '../components/ui/IconHelpers';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'My Orders', icon: Package },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'reminders', label: 'Gift Reminders', icon: Calendar },
  { id: 'reviews', label: 'My Reviews', icon: Star },
  { id: 'profile', label: 'Profile', icon: User },
] as const;

const TRACKING_STEPS: OrderStatus[] = ['Pending', 'Processing', 'Packed', 'Shipped', 'Delivered'];

export function CustomerDashboard({ initialTab = 'overview' }: { initialTab?: string }) {
  const {
    state,
    supabaseReady,
    authLoading,
    passwordRecoveryMode,
    currentCustomer,
    navigate,
    signInCustomer,
    registerCustomer,
    signOutCustomer,
    sendPasswordReset,
    completePasswordReset,
    updateCustomerProfile,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
    saveReminder,
    deleteReminder,
    cancelCustomerOrder,
    reorderItems,
    addToCart,
    toggleWishlist,
  } = useStore();

  const [tab, setTab] = useState<string>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );

  // Auth view state
  const [authMode, setAuthMode] = useState<'signin' | 'register' | 'forgot'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authAddress, setAuthAddress] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Password recovery state
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');

  // Orders view
  const [orderFilter, setOrderFilter] = useState<string>('All');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Address form
  const [addrFormOpen, setAddrFormOpen] = useState(false);
  const [editingAddr, setEditingAddr] = useState<Partial<Address> | null>(null);

  // Reminder form
  const [remFormOpen, setRemFormOpen] = useState(false);
  const [editingRem, setEditingRem] = useState<Partial<GiftReminder> | null>(null);

  // Profile form
  const [profName, setProfName] = useState(currentCustomer?.name || '');
  const [profPhone, setProfPhone] = useState(currentCustomer?.phone || '');
  const [profAddress, setProfAddress] = useState(currentCustomer?.address || '');
  const [profCity, setProfCity] = useState(currentCustomer?.city || '');
  const [profState, setProfState] = useState(currentCustomer?.state || '');
  const [profPostal, setProfPostal] = useState(currentCustomer?.postalCode || '');
  const [profCountry, setProfCountry] = useState(currentCustomer?.country || 'Pakistan');
  const [profNews, setProfNews] = useState(currentCustomer?.newsletterOptIn ?? true);

  useEffect(() => {
    if (!currentCustomer) return;
    setProfName(currentCustomer.name);
    setProfPhone(currentCustomer.phone);
    setProfAddress(currentCustomer.address || '');
    setProfCity(currentCustomer.city || '');
    setProfState(currentCustomer.state || '');
    setProfPostal(currentCustomer.postalCode || '');
    setProfCountry(currentCustomer.country || 'Pakistan');
    setProfNews(currentCustomer.newsletterOptIn);
  }, [currentCustomer]);

  const selectTab = (id: string) => {
    setTab(id);
    if (id === 'profile' && currentCustomer) {
      setProfName(currentCustomer.name);
      setProfPhone(currentCustomer.phone);
      setProfAddress(currentCustomer.address || '');
      setProfCity(currentCustomer.city || '');
      setProfState(currentCustomer.state || '');
      setProfPostal(currentCustomer.postalCode || '');
      setProfCountry(currentCustomer.country || 'Pakistan');
      setProfNews(currentCustomer.newsletterOptIn);
    }
    navigate({ page: 'account', tab: id });
  };

  // Password Reset Recovery View (triggered from Supabase reset email link)
  if (passwordRecoveryMode || initialTab === 'reset-password') {
    const handleResetSubmit = async (e: FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setAuthNotice('');
      if (newPassword.length < 8) {
        setAuthError('Password must be at least 8 characters.');
        return;
      }
      if (newPassword !== newPasswordConfirm) {
        setAuthError('Passwords do not match.');
        return;
      }
      setAuthSubmitting(true);
      const res = await completePasswordReset(newPassword);
      setAuthSubmitting(false);
      if (!res.ok) {
        setAuthError(res.message);
      } else if (res.isAdmin) {
        setAuthNotice('Password updated! Opening your Admin Dashboard.');
        navigate({ page: 'admin', tab: 'overview' });
      } else {
        setAuthNotice('Password updated! You can continue to your account.');
        navigate({ page: 'account', tab: 'overview' });
      }
    };

    return (
      <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
        <div className="bg-white border border-[#E8DAC8] p-7 sm:p-9">
          <p className="text-xs text-[#6F726C] mb-1">Account Recovery</p>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-2">
            Set a new password
          </h1>
          <p className="text-xs text-[#565A54] mb-6 leading-relaxed">
            Enter a new password (minimum 8 characters) for your Alder &amp; Moss account.
          </p>
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-[#565A54] mb-1">New password *</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#565A54] mb-1">Confirm new password *</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            {authError && <p className="text-xs text-[#962828]">{authError}</p>}
            {authNotice && <p className="text-xs text-[#245C45]">{authNotice}</p>}
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
            >
              {authSubmitting ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <p className="text-sm text-[#565A54]">Checking your account session…</p>
      </div>
    );
  }

  // Sign-In / Register / Forgot Password screen when signed out
  if (!currentCustomer) {
    const handleAuth = async (e: FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setAuthNotice('');

      if (authMode === 'forgot') {
        setAuthSubmitting(true);
        const res = await sendPasswordReset(authEmail);
        setAuthSubmitting(false);
        if (!res.ok) setAuthError(res.message);
        else setAuthNotice(res.message);
        return;
      }

      if (authMode === 'signin') {
        setAuthSubmitting(true);
        const res = await signInCustomer(authEmail, authPassword);
        setAuthSubmitting(false);
        if (!res.ok) {
          setAuthError(res.message);
        } else {
          setTab('overview');
          navigate({ page: 'account', tab: 'overview' });
        }
        return;
      }

      // Register
      if (!authName.trim() || !authEmail.includes('@')) {
        setAuthError('Please enter your full name and a valid email.');
        return;
      }
      if (authPassword.length < 8) {
        setAuthError('Password must be at least 8 characters.');
        return;
      }
      if (authPassword !== authConfirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }

      setAuthSubmitting(true);
      const res = await registerCustomer({
        name: authName,
        email: authEmail,
        password: authPassword,
        phone: authPhone,
        address: authAddress,
      });
      setAuthSubmitting(false);

      if (!res.ok) {
        setAuthError(res.message);
      } else if (res.needsConfirmation) {
        setAuthNotice(res.message);
        setAuthPassword('');
        setAuthConfirmPassword('');
      } else {
        setTab('overview');
        navigate({ page: 'account', tab: 'overview' });
      }
    };

    return (
      <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
        <div className="bg-white border border-[#E8DAC8] p-7 sm:p-9">
          <p className="text-xs text-[#6F726C] mb-1">Customer Portal</p>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-2">
            {authMode === 'signin'
              ? 'Sign in to your account'
              : authMode === 'register'
                ? 'Create your account'
                : 'Reset your password'}
          </h1>
          <p className="text-xs text-[#565A54] mb-6 leading-relaxed">
            {authMode === 'forgot'
              ? 'Enter the email linked to your account and we will send you a password reset link.'
              : 'Track handmade orders, save shipping addresses, manage your wishlist, and keep gift reminders.'}
          </p>

          {!supabaseReady && (
            <div className="mb-5 p-3.5 bg-[#FBF1D6] border border-[#E5B653] text-xs text-[#8C5A12] leading-relaxed">
              Supabase connection variables are not configured yet. Add{' '}
              <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
              <span className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</span> in Settings → Secrets
              to enable customer sign-in and registration.
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Full name *</label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-[#565A54] mb-1">Email address *</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            {authMode !== 'forgot' && (
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={authMode === 'register' ? 8 : undefined}
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
            )}
            {authMode === 'register' && (
              <>
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">Confirm password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={authConfirmPassword}
                    onChange={(e) => setAuthConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">Phone number</label>
                  <input
                    type="tel"
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">Address (optional)</label>
                  <input
                    type="text"
                    value={authAddress}
                    onChange={(e) => setAuthAddress(e.target.value)}
                    placeholder="Street, city"
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
              </>
            )}

            {authError && <p className="text-xs text-[#962828]">{authError}</p>}
            {authNotice && (
              <p className="text-xs text-[#245C45] bg-[#E7F0EB] p-3 leading-relaxed">
                {authNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting || !supabaseReady}
              className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
            >
              {authSubmitting
                ? 'Please wait…'
                : authMode === 'signin'
                  ? 'Sign In'
                  : authMode === 'register'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-[#E8DAC8] flex flex-col gap-2 text-center text-xs text-[#565A54]">
            {authMode === 'signin' && (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthNotice('');
                  setAuthMode('forgot');
                }}
                className="hover:text-[#292D2A] underline underline-offset-2"
              >
                Forgot your password?
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAuthError('');
                setAuthNotice('');
                setAuthMode(authMode === 'register' ? 'signin' : 'register');
              }}
              className="underline underline-offset-2 hover:text-[#292D2A]"
            >
              {authMode === 'register' ? 'Have an account? Sign in' : 'New here? Create an account'}
            </button>
            {authMode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthNotice('');
                  setAuthMode('signin');
                }}
                className="hover:text-[#292D2A]"
              >
                ← Back to sign in
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const myOrders = state.orders.filter((o) => o.customerId === currentCustomer.id);
  const filteredOrders =
    orderFilter === 'All' ? myOrders : myOrders.filter((o) => o.status === orderFilter);
  const myAddresses = state.addresses.filter((a) => a.customerId === currentCustomer.id);
  const myReminders = state.reminders.filter((r) => r.customerId === currentCustomer.id);
  const myReviews = state.reviews.filter((r) => r.customerId === currentCustomer.id);
  const wishlistProducts = state.wishlist
    .map((id) => state.products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const activeOrderCount = myOrders.filter(
    (o) => !['Delivered', 'Cancelled'].includes(o.status)
  ).length;
  const lifetimeSpent = myOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((s, o) => s + o.total, 0);

  const handleSaveAddress = (e: FormEvent) => {
    e.preventDefault();
    if (!editingAddr?.fullName || !editingAddr?.line1 || !editingAddr?.city) return;
    saveAddress({
      id: editingAddr.id,
      label: editingAddr.label || 'Saved Address',
      fullName: editingAddr.fullName,
      phone: editingAddr.phone || currentCustomer.phone,
      line1: editingAddr.line1,
      line2: editingAddr.line2 || '',
      city: editingAddr.city,
      state: editingAddr.state || '',
      postalCode: editingAddr.postalCode || '',
      country: editingAddr.country || 'United States',
      isDefault: Boolean(editingAddr.isDefault),
    });
    setAddrFormOpen(false);
    setEditingAddr(null);
  };

  const handleSaveReminder = (e: FormEvent) => {
    e.preventDefault();
    if (!editingRem?.recipientName || !editingRem?.date) return;
    saveReminder({
      id: editingRem.id,
      recipientName: editingRem.recipientName,
      occasion: (editingRem.occasion || 'Birthday') as GiftReminder['occasion'],
      date: editingRem.date,
      budgetNote: editingRem.budgetNote || 'PKR 14,000 – 28,000',
      giftIdea: editingRem.giftIdea || '',
    });
    setRemFormOpen(false);
    setEditingRem(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E8DAC8] mb-8">
        <div>
          <p className="text-xs text-[#6F726C] mb-1">Customer Account</p>
          <h1 className="font-display text-3xl font-medium text-[#292D2A]">
            Welcome, {currentCustomer.name.split(' ')[0]}
          </h1>
        </div>
        <button
          type="button"
          onClick={signOutCustomer}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#565A54] hover:text-[#292D2A] self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar nav */}
        <aside className="lg:col-span-3">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm whitespace-nowrap shrink-0 transition-colors text-left ${
                    active
                      ? 'bg-[#245C45] text-white font-medium'
                      : 'text-[#565A54] hover:bg-[#F6ECE0] hover:text-[#292D2A]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 min-w-0">
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E8DAC8] p-5">
                  <p className="text-xs text-[#6F726C]">Active Orders</p>
                  <p className="font-display text-3xl text-[#292D2A] tabular-nums mt-1">
                    {activeOrderCount}
                  </p>
                </div>
                <div className="bg-white border border-[#E8DAC8] p-5">
                  <p className="text-xs text-[#6F726C]">Total Orders</p>
                  <p className="font-display text-3xl text-[#292D2A] tabular-nums mt-1">
                    {myOrders.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E8DAC8] p-5">
                  <p className="text-xs text-[#6F726C]">Saved Wishlist</p>
                  <p className="font-display text-3xl text-[#292D2A] tabular-nums mt-1">
                    {wishlistProducts.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E8DAC8] p-5">
                  <p className="text-xs text-[#6F726C]">Lifetime Spent</p>
                  <p className="font-display text-3xl text-[#292D2A] tabular-nums mt-1">
                    {formatMoney(lifetimeSpent)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E8DAC8] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xl text-[#292D2A]">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => selectTab('orders')}
                    className="text-xs font-medium text-[#245C45] hover:underline"
                  >
                    View all →
                  </button>
                </div>
                {myOrders.length === 0 ? (
                  <p className="text-sm text-[#565A54] py-4">
                    You have not placed an order yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8DAC8]">
                    {myOrders.slice(0, 3).map((ord) => {
                      const st = getOrderStatusStyle(ord.status);
                      return (
                        <div
                          key={ord.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#292D2A]">
                              <span className="font-mono">{ord.orderNumber}</span> ·{' '}
                              <span className={st.colorClass}>{ord.status}</span>
                            </p>
                            <p className="text-xs text-[#565A54] mt-0.5 tabular-nums">
                              {formatShortDate(ord.createdAt)} · {ord.items.length} item(s)
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="text-sm font-medium text-[#292D2A] tabular-nums">
                              {formatMoney(ord.total)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(ord)}
                              className="text-xs font-medium text-[#245C45] underline underline-offset-2"
                            >
                              Receipt
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {myReminders.length > 0 && (
                <div className="bg-[#F6ECE0] border border-[#E8DAC8] p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-lg text-[#292D2A]">Upcoming Gift Dates</h2>
                    <button
                      type="button"
                      onClick={() => selectTab('reminders')}
                      className="text-xs font-medium text-[#245C45]"
                    >
                      Manage →
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {myReminders.slice(0, 2).map((rem) => (
                      <div key={rem.id} className="bg-white border border-[#E8DAC8] p-4">
                        <p className="text-xs text-[#6F726C] tabular-nums">
                          {rem.occasion} · {rem.date}
                        </p>
                        <p className="text-sm font-medium text-[#292D2A] mt-1">
                          {rem.recipientName}
                        </p>
                        <p className="text-xs text-[#565A54] mt-1">{rem.giftIdea}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Pending', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'].map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setOrderFilter(f)}
                      className={`px-3 py-1.5 text-xs border transition-colors ${
                        orderFilter === f
                          ? 'bg-[#245C45] border-[#245C45] text-white'
                          : 'bg-white border-[#D6C3AC] text-[#565A54] hover:border-[#292D2A]'
                      }`}
                    >
                      {f}
                    </button>
                  )
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-[#E8DAC8] p-10 text-center text-sm text-[#565A54]">
                  No orders match this status.
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredOrders.map((ord) => {
                    const st = getOrderStatusStyle(ord.status);
                    const stepIdx = TRACKING_STEPS.indexOf(ord.status);
                    return (
                      <article key={ord.id} className="bg-white border border-[#E8DAC8] p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E8DAC8]">
                          <div>
                            <p className="text-sm font-semibold text-[#292D2A]">
                              Order <span className="font-mono">{ord.orderNumber}</span>
                            </p>
                            <p className="text-xs text-[#565A54] mt-0.5 tabular-nums">
                              Placed {formatShortDate(ord.createdAt)} · {ord.paymentMethod} ({ord.paymentStatus})
                            </p>
                          </div>
                          <div className="text-right">
                            <p className={`text-xs font-medium ${st.colorClass}`}>{st.label}</p>
                            <p className="text-base font-semibold text-[#292D2A] tabular-nums mt-0.5">
                              {formatMoney(ord.total)}
                            </p>
                          </div>
                        </div>

                        {/* Tracking Stepper */}
                        {ord.status !== 'Cancelled' && (
                          <div className="grid grid-cols-5 gap-1.5 py-1">
                            {TRACKING_STEPS.map((step, i) => {
                              const done = i <= stepIdx;
                              return (
                                <div key={step} className="space-y-1.5">
                                  <div
                                    className={`h-1.5 w-full ${
                                      done ? 'bg-[#245C45]' : 'bg-[#E8DAC8]'
                                    }`}
                                  />
                                  <p
                                    className={`text-[11px] truncate ${
                                      done ? 'text-[#292D2A] font-medium' : 'text-[#6F726C]'
                                    }`}
                                  >
                                    {step}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {ord.trackingNumber && (
                          <p className="text-xs text-[#565A54]">
                            Tracking number:{' '}
                            <span className="font-mono text-[#292D2A]">{ord.trackingNumber}</span>
                          </p>
                        )}

                        <div className="space-y-3">
                          {ord.items.map((item, idx) => (
                            <div key={`${item.productId}-${idx}`} className="flex items-center gap-3 text-sm">
                              <img
                                src={item.image}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-14 h-12 object-cover bg-[#F0E4D5] shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-[#292D2A] truncate">{item.name}</p>
                                <p className="text-xs text-[#565A54]">
                                  Qty {item.quantity}
                                  {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                                </p>
                              </div>
                              <span className="tabular-nums text-[#292D2A]">
                                {formatMoney(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-2.5 pt-3 border-t border-[#E8DAC8]">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(ord)}
                            className="px-3.5 py-1.5 text-xs font-medium border border-[#D6C3AC] text-[#292D2A] hover:border-[#292D2A]"
                          >
                            View Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderItems(ord)}
                            className="px-3.5 py-1.5 text-xs font-medium bg-[#292D2A] text-white hover:bg-[#245C45]"
                          >
                            Reorder Items
                          </button>
                          {(ord.status === 'Pending' || ord.status === 'Processing') && (
                            <button
                              type="button"
                              onClick={() => cancelCustomerOrder(ord.id)}
                              className="px-3.5 py-1.5 text-xs font-medium text-[#962828] border border-[#E5C5C5] hover:bg-[#FFF5F5]"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="space-y-5">
              <h2 className="font-display text-2xl text-[#292D2A]">
                Saved Wishlist ({wishlistProducts.length})
              </h2>
              {wishlistProducts.length === 0 ? (
                <div className="bg-white border border-[#E8DAC8] p-10 text-center">
                  <p className="text-sm text-[#565A54] mb-4">Your wishlist is currently empty.</p>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'shop' })}
                    className="px-5 py-2.5 text-xs font-medium bg-[#245C45] text-white"
                  >
                    Explore Handmade Gifts
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlistProducts.map((p) => (
                    <div key={p.id} className="bg-white border border-[#E8DAC8] flex flex-col">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'product', slug: p.slug })}
                        className="aspect-[4/3] bg-[#F0E4D5] overflow-hidden"
                      >
                        <SmartImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                      </button>
                      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-[#292D2A]">{p.name}</p>
                          <p className="text-sm text-[#565A54] tabular-nums mt-0.5">
                            {formatMoney(p.price)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => addToCart(p, { openDrawer: true })}
                            className="flex-1 py-2 text-xs font-medium bg-[#245C45] text-white"
                          >
                            Move to Bag
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(p.id)}
                            aria-label="Remove"
                            className="px-2.5 py-2 border border-[#D6C3AC] text-[#565A54] hover:text-[#962828]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl text-[#292D2A]">Saved Addresses</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddr({ country: 'United States', isDefault: myAddresses.length === 0 });
                    setAddrFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#245C45] text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Address</span>
                </button>
              </div>

              {addrFormOpen && editingAddr && (
                <form
                  onSubmit={handleSaveAddress}
                  className="bg-white border border-[#245C45] p-5 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Label (e.g. Home, Mom's House)"
                      value={editingAddr.label || ''}
                      onChange={(e) => setEditingAddr({ ...editingAddr, label: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Full recipient name"
                      value={editingAddr.fullName || ''}
                      onChange={(e) => setEditingAddr({ ...editingAddr, fullName: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <input
                      type="tel"
                      placeholder="Phone number"
                      value={editingAddr.phone || ''}
                      onChange={(e) => setEditingAddr({ ...editingAddr, phone: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Street address"
                      value={editingAddr.line1 || ''}
                      onChange={(e) => setEditingAddr({ ...editingAddr, line1: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={editingAddr.city || ''}
                      onChange={(e) => setEditingAddr({ ...editingAddr, city: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="State"
                        value={editingAddr.state || ''}
                        onChange={(e) => setEditingAddr({ ...editingAddr, state: e.target.value })}
                        className="px-3 py-2 text-sm border border-[#D6C3AC]"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Postal Code"
                        value={editingAddr.postalCode || ''}
                        onChange={(e) =>
                          setEditingAddr({ ...editingAddr, postalCode: e.target.value })
                        }
                        className="px-3 py-2 text-sm border border-[#D6C3AC]"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#292D2A]">
                    <input
                      type="checkbox"
                      checked={Boolean(editingAddr.isDefault)}
                      onChange={(e) =>
                        setEditingAddr({ ...editingAddr, isDefault: e.target.checked })
                      }
                      className="accent-[#245C45]"
                    />
                    <span>Set as default shipping address</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium bg-[#245C45] text-white"
                    >
                      Save Address
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddrFormOpen(false);
                        setEditingAddr(null);
                      }}
                      className="px-4 py-2 text-xs border border-[#D6C3AC]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myAddresses.map((addr) => (
                  <div key={addr.id} className="bg-white border border-[#E8DAC8] p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-semibold text-[#292D2A]">{addr.label}</p>
                        {addr.isDefault && (
                          <span className="text-[11px] font-medium text-[#245C45]">Default</span>
                        )}
                      </div>
                      <p className="text-sm text-[#565A54]">{addr.fullName}</p>
                      <p className="text-sm text-[#565A54]">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}
                      </p>
                      <p className="text-sm text-[#565A54]">
                        {addr.city}, {addr.state} {addr.postalCode}
                      </p>
                      <p className="text-xs text-[#6F726C] mt-1 tabular-nums">{addr.phone}</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs pt-3 border-t border-[#E8DAC8]">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => setDefaultAddress(addr.id)}
                          className="text-[#245C45] font-medium"
                        >
                          Make Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAddr(addr);
                          setAddrFormOpen(true);
                        }}
                        className="text-[#292D2A] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAddress(addr.id)}
                        className="text-[#962828] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reminders' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl text-[#292D2A]">Gift Reminders</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRem({ occasion: 'Birthday', budgetNote: 'PKR 14,000 – 28,000' });
                    setRemFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#245C45] text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Reminder</span>
                </button>
              </div>

              {remFormOpen && editingRem && (
                <form
                  onSubmit={handleSaveReminder}
                  className="bg-white border border-[#245C45] p-5 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Recipient name"
                      value={editingRem.recipientName || ''}
                      onChange={(e) =>
                        setEditingRem({ ...editingRem, recipientName: e.target.value })
                      }
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <select
                      value={editingRem.occasion || 'Birthday'}
                      onChange={(e) =>
                        setEditingRem({
                          ...editingRem,
                          occasion: e.target.value as GiftOccasion | 'Holiday',
                        })
                      }
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    >
                      <option>Birthday</option>
                      <option>Anniversary</option>
                      <option>Housewarming</option>
                      <option>Wedding</option>
                      <option>Thank You</option>
                      <option>Holiday</option>
                    </select>
                    <input
                      type="date"
                      required
                      value={editingRem.date || ''}
                      onChange={(e) => setEditingRem({ ...editingRem, date: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                    <input
                      type="text"
                      placeholder="Budget note (e.g. PKR 20,000 – 35,000)"
                      value={editingRem.budgetNote || ''}
                      onChange={(e) =>
                        setEditingRem({ ...editingRem, budgetNote: e.target.value })
                      }
                      className="px-3 py-2 text-sm border border-[#D6C3AC]"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Gift idea note..."
                    value={editingRem.giftIdea || ''}
                    onChange={(e) => setEditingRem({ ...editingRem, giftIdea: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6C3AC]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium bg-[#245C45] text-white"
                    >
                      Save Reminder
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRemFormOpen(false);
                        setEditingRem(null);
                      }}
                      className="px-4 py-2 text-xs border border-[#D6C3AC]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#E8DAC8] bg-white border border-[#E8DAC8]">
                {myReminders.length === 0 ? (
                  <p className="p-6 text-sm text-[#565A54]">
                    No upcoming occasions saved yet. Add a birthday or anniversary so you never miss a handmade gift.
                  </p>
                ) : (
                  myReminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs text-[#6F726C] tabular-nums">
                          {rem.date} · {rem.occasion} · {rem.budgetNote}
                        </p>
                        <p className="text-sm font-semibold text-[#292D2A] mt-0.5">
                          {rem.recipientName}
                        </p>
                        {rem.giftIdea && (
                          <p className="text-xs text-[#565A54] mt-1">{rem.giftIdea}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            navigate({
                              page: 'shop',
                              occasion:
                                rem.occasion === 'Holiday' ? undefined : (rem.occasion as GiftOccasion),
                            })
                          }
                          className="text-[#245C45] font-medium"
                        >
                          Shop ideas →
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteReminder(rem.id)}
                          className="text-[#962828]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-5">
              <h2 className="font-display text-2xl text-[#292D2A]">My Reviews</h2>
              {myReviews.length === 0 ? (
                <p className="text-sm text-[#565A54] bg-white border border-[#E8DAC8] p-6">
                  You have not submitted any product reviews yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {myReviews.map((rev) => {
                    const p = state.products.find((x) => x.id === rev.productId);
                    return (
                      <div key={rev.id} className="bg-white border border-[#E8DAC8] p-5 space-y-2">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => p && navigate({ page: 'product', slug: p.slug })}
                            className="text-xs font-medium text-[#245C45] hover:underline"
                          >
                            {p?.name || 'Product'}
                          </button>
                          <span className="text-xs text-[#6F726C] tabular-nums">{rev.createdAt}</span>
                        </div>
                        <RatingStars rating={rev.rating} />
                        <p className="text-sm font-semibold text-[#292D2A]">{rev.title}</p>
                        <p className="text-sm text-[#565A54]">{rev.comment}</p>
                        {rev.studioReply && (
                          <div className="p-3 bg-[#F6ECE0] text-xs text-[#292D2A]">
                            <strong>Studio reply:</strong> {rev.studioReply}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void updateCustomerProfile({
                  name: profName,
                  phone: profPhone,
                  address: profAddress,
                  city: profCity,
                  state: profState,
                  postalCode: profPostal,
                  country: profCountry,
                  newsletterOptIn: profNews,
                });
              }}
              className="bg-white border border-[#E8DAC8] p-6 sm:p-8 max-w-xl space-y-4"
            >
              <h2 className="font-display text-2xl text-[#292D2A] mb-2">Profile &amp; Preferences</h2>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Email address</label>
                <input
                  type="email"
                  disabled
                  value={currentCustomer.email}
                  className="w-full px-3 py-2.5 text-sm bg-[#F6ECE0] border border-[#D6C3AC] text-[#565A54]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Phone number</label>
                <input
                  type="tel"
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Street address</label>
                <input
                  type="text"
                  value={profAddress}
                  onChange={(e) => setProfAddress(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">City</label>
                  <input
                    type="text"
                    value={profCity}
                    onChange={(e) => setProfCity(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">State / Province</label>
                  <input
                    type="text"
                    value={profState}
                    onChange={(e) => setProfState(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#565A54] mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={profPostal}
                    onChange={(e) => setProfPostal(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Country</label>
                <input
                  type="text"
                  value={profCountry}
                  onChange={(e) => setProfCountry(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-[#292D2A] pt-2">
                <input
                  type="checkbox"
                  checked={profNews}
                  onChange={(e) => setProfNews(e.target.checked)}
                  className="accent-[#245C45]"
                />
                <span>Receive seasonal kiln-drop letters and gift previews</span>
              </label>
              <button
                type="submit"
                className="px-6 py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
              >
                Save Changes
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#292D2A]/45"
            onClick={() => setReceiptOrder(null)}
          />
          <div className="relative z-10 bg-white border border-[#E8DAC8] max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <h3 className="font-display text-xl text-[#292D2A]">
                Receipt · <span className="font-mono text-base">{receiptOrder.orderNumber}</span>
              </h3>
              <button type="button" onClick={() => setReceiptOrder(null)} className="p-1 text-[#565A54]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#565A54] space-y-0.5">
              <p>{formatShortDate(receiptOrder.createdAt)} · Status: {receiptOrder.status}</p>
              <p>
                {receiptOrder.shippingAddress.line1}, {receiptOrder.shippingAddress.city},{' '}
                {receiptOrder.shippingAddress.state} {receiptOrder.shippingAddress.postalCode}
              </p>
            </div>
            <div className="divide-y divide-[#E8DAC8] text-sm">
              {receiptOrder.items.map((it, idx) => (
                <div key={idx} className="py-2.5 flex justify-between gap-4">
                  <span>
                    {it.quantity} × {it.name}
                  </span>
                  <span className="tabular-nums">{formatMoney(it.unitPrice * it.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#E8DAC8] space-y-1 text-sm tabular-nums">
              <div className="flex justify-between text-[#565A54]">
                <span>Subtotal</span>
                <span>{formatMoney(receiptOrder.subtotal)}</span>
              </div>
              {receiptOrder.discount > 0 && (
                <div className="flex justify-between text-[#245C45]">
                  <span>Discount</span>
                  <span>-{formatMoney(receiptOrder.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#565A54]">
                <span>Shipping</span>
                <span>{receiptOrder.shippingCost === 0 ? 'Free' : formatMoney(receiptOrder.shippingCost)}</span>
              </div>
              <div className="flex justify-between text-[#565A54]">
                <span>Tax</span>
                <span>{formatMoney(receiptOrder.tax)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#292D2A] pt-2 border-t border-[#E8DAC8]">
                <span>Total</span>
                <span>{formatMoney(receiptOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
