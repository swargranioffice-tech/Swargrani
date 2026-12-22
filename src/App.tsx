/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { MobileMenu } from './components/layout/MobileMenu';
import { Footer } from './components/layout/Footer';
import { WholesaleCatalogueHome } from './components/home/WholesaleCatalogueHome';
import { SocialVideoGallerySection } from './components/home/SocialVideoGallerySection';
import { PWAProvider } from './hooks/usePWA';
import { PWAStatusOverlays } from './components/pwa/PWAInstallComponents';
import { CategoryPageView } from './components/views/CategoryPageView';
import { ProductDetailView } from './components/views/ProductDetailView';
import { WholesaleInfoView } from './components/views/WholesaleInfoView';
import { AboutPageView } from './components/views/AboutPageView';
import { ContactPageView } from './components/views/ContactPageView';
import { PolicyPageView } from './components/views/PolicyPageView';
import { AuthView } from './components/views/AuthView';
import { CheckoutView } from './components/views/CheckoutView';
import { CustomerDashboardView } from './components/views/CustomerDashboardView';
import { AdminDashboardView } from './components/views/AdminDashboardView';
import { AdminLoginView } from './components/views/AdminLoginView';
import { StockUpdatePageView } from './components/views/StockUpdatePageView';
import { BlogView } from './components/views/BlogView';
import { SearchOverlay } from './components/overlays/SearchOverlay';
import { BagDrawer } from './components/overlays/BagDrawer';
import { WishlistDrawer } from './components/overlays/WishlistDrawer';
import { QuickViewModal } from './components/overlays/QuickViewModal';
import { AccountModal } from './components/overlays/AccountModal';
import { PolicyModal } from './components/overlays/PolicyModal';
import { ToastBanner } from './components/overlays/ToastBanner';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { WebMCPRegistrar } from './utils/webmcp';

const StorefrontRouter: React.FC = () => {
  const { activeView, isStockUpdateMode } = useStore();

  if (activeView.type === 'adminLogin') {
    return (
      <>
        <AdminLoginView />
        <ToastBanner />
      </>
    );
  }

  if (activeView.type === 'admin') {
    return (
      <>
        <AdminDashboardView initialSection={activeView.initialSection} />
        <ToastBanner />
      </>
    );
  }

  if (isStockUpdateMode) {
    return (
      <>
        <StockUpdatePageView />
        <ToastBanner />
      </>
    );
  }

  const hasMobileBottomNav = activeView.type !== 'product' && activeView.type !== 'checkout';

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#FAF7F2] text-[#1F1718] ${
        hasMobileBottomNav ? 'pb-[64px] md:pb-0' : ''
      }`}
    >
      <Header />
      <MobileMenu />

      <main className="flex-1 min-w-0">
        {/* Page 1: All Wholesale Products + Dedicated Instagram / Facebook Embed Showcase */}
        {activeView.type === 'home' && (
          <>
            <WholesaleCatalogueHome />
            <SocialVideoGallerySection />
          </>
        )}

        {/* Separate Dedicated Information & Store Pages */}
        {activeView.type === 'wholesaleInfo' && <WholesaleInfoView />}
        {activeView.type === 'category' && (
          <CategoryPageView
            slug={activeView.slug}
            initialSubcategory={activeView.subcategory}
            initialQuery={activeView.initialQuery}
          />
        )}
        {activeView.type === 'product' && <ProductDetailView slug={activeView.slug} />}
        {activeView.type === 'blogs' && <BlogView />}
        {activeView.type === 'blogDetail' && <BlogView slug={activeView.slug} />}
        {activeView.type === 'about' && <AboutPageView />}
        {activeView.type === 'contact' && <ContactPageView />}
        {activeView.type === 'policy' && <PolicyPageView topic={activeView.topic} />}
        {activeView.type === 'auth' && <AuthView initialTab={activeView.initialTab} />}
        {activeView.type === 'checkout' && <CheckoutView />}
        {activeView.type === 'dashboard' && (
          <CustomerDashboardView
            initialTab={activeView.tab}
            focusOrderId={activeView.focusOrderId}
          />
        )}
      </main>

      <Footer />
      <MobileBottomNav />

      {/* Global Interactive Overlays */}
      <SearchOverlay />
      <BagDrawer />
      <WishlistDrawer />
      <QuickViewModal />
      <AccountModal />
      <PolicyModal />
      <ToastBanner />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <PWAProvider>
          <StoreProvider>
            <WebMCPRegistrar />
            <StorefrontRouter />
            <PWAStatusOverlays />
          </StoreProvider>
        </PWAProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
