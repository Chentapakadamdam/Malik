import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { hasStoredSupabaseSession } from './lib/supabase';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { CartDrawer } from './components/layout/CartDrawer';
import { ToastContainer } from './components/ui/ToastContainer';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmedPage } from './pages/OrderConfirmedPage';
import { AboutPage } from './pages/AboutPage';
import { GiftingPage } from './pages/GiftingPage';
import { JournalPage } from './pages/JournalPage';
import { FaqPage } from './pages/FaqPage';
import { ContactPage } from './pages/ContactPage';
import { PolicyPage } from './pages/PolicyPage';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';

function AppShell() {
  const { route, authLoading, currentCustomer, isAdminAuthenticated, navigate, showToast } =
    useStore();
  const [hadPersistedSession] = useState(() => hasStoredSupabaseSession());

  useEffect(() => {
    if (route.page === 'admin' && !authLoading && currentCustomer && !isAdminAuthenticated) {
      showToast(
        'Access denied. The Admin Dashboard is restricted to the authorized store owner.',
        'error'
      );
      navigate({ page: 'home' });
    }
  }, [route.page, authLoading, currentCustomer, isAdminAuthenticated, navigate, showToast]);

  const renderPage = () => {
    // Wait for session verification on returning tabs before rendering Homepage so
    // authenticated admins land straight in the Admin Dashboard without flashing.
    if (authLoading && route.page === 'home' && hadPersistedSession) {
      return (
        <div className="max-w-md mx-auto px-4 py-20 lg:py-28 text-center">
          <p className="text-sm text-[#565A54]">Restoring your session…</p>
        </div>
      );
    }

    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'shop':
        return <ShopPage key={`${route.category || ''}-${route.subcategory || ''}-${route.occasion || ''}-${route.q || ''}`} />;
      case 'categories':
        return <CategoriesPage />;
      case 'product':
        return <ProductDetailPage slug={route.slug} />;
      case 'cart':
        return <CartPage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'order-confirmed':
        return <OrderConfirmedPage orderNumber={route.orderNumber} />;
      case 'about':
        return <AboutPage />;
      case 'gifting':
        return <GiftingPage />;
      case 'journal':
        return <JournalPage slug={route.slug} />;
      case 'faq':
        return <FaqPage />;
      case 'contact':
        return <ContactPage />;
      case 'policy':
        return <PolicyPage section={route.section} />;
      case 'account':
        return <CustomerDashboard key={route.tab || 'overview'} initialTab={route.tab} />;
      case 'admin':
        if (authLoading) {
          return (
            <div className="max-w-md mx-auto px-4 py-16 lg:py-24 text-center">
              <p className="text-sm text-[#565A54]">Verifying administrator access…</p>
            </div>
          );
        }
        if (currentCustomer && !isAdminAuthenticated) {
          return (
            <div className="max-w-md mx-auto px-4 py-16 lg:py-24 text-center">
              <p className="text-sm text-[#565A54]">Redirecting to homepage…</p>
            </div>
          );
        }
        return <AdminDashboard key={route.tab || 'overview'} initialTab={route.tab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8F0] text-[#292D2A]">
      <Header />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <CartDrawer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
