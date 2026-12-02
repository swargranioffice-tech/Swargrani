/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/layout/Header';
import { MobileMenu } from './components/layout/MobileMenu';
import { Footer } from './components/layout/Footer';
import { HeroSection } from './components/home/HeroSection';
import { CategoryGridSection } from './components/home/CategoryGridSection';
import { FeaturedCollectionSection } from './components/home/FeaturedCollectionSection';
import { CollectionsShowcaseSection } from './components/home/CollectionsShowcaseSection';
import { WhySwargraniSection } from './components/home/WhySwargraniSection';
import { SocialVideoGallerySection } from './components/home/SocialVideoGallerySection';
import { TestimonialsSection } from './components/home/TestimonialsSection';
import { NewsletterSection } from './components/home/NewsletterSection';
import { AeoFaqSection } from './components/seo/AeoFaqSection';
import { HOMEPAGE_AEO_FAQS } from './data/aeoContent';
import { PWAProvider } from './hooks/usePWA';
import { PWAStatusOverlays } from './components/pwa/PWAInstallComponents';
import { CategoryPageView } from './components/views/CategoryPageView';
import { ProductDetailView } from './components/views/ProductDetailView';
import { AboutPageView } from './components/views/AboutPageView';
import { ContactPageView } from './components/views/ContactPageView';
import { AuthView } from './components/views/AuthView';
import { CheckoutView } from './components/views/CheckoutView';
import { CustomerDashboardView } from './components/views/CustomerDashboardView';
import { AdminDashboardView } from './components/views/AdminDashboardView';
import { AdminLoginView } from './components/views/AdminLoginView';
import { BlogView } from './components/views/BlogView';
import { SearchOverlay } from './components/overlays/SearchOverlay';
import { BagDrawer } from './components/overlays/BagDrawer';
import { WishlistDrawer } from './components/overlays/WishlistDrawer';
import { QuickViewModal } from './components/overlays/QuickViewModal';
import { AccountModal } from './components/overlays/AccountModal';
import { PolicyModal } from './components/overlays/PolicyModal';
import { ToastBanner } from './components/overlays/ToastBanner';

const StorefrontRouter: React.FC = () => {
  const { activeView } = useStore();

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

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1F1718]">
      <Header />
      <MobileMenu />

      <main className="flex-1">
        {activeView.type === 'home' && (
          <>
            <HeroSection />
            <CategoryGridSection />
            <FeaturedCollectionSection />
            <CollectionsShowcaseSection />
            <WhySwargraniSection />
            <SocialVideoGallerySection />
            <TestimonialsSection />
            <AeoFaqSection
              eyebrow="Frequently Asked Questions"
              heading="Everything to Know About SWARGRANI"
              intro="Clear answers on our Kolkata flagship atelier, ready-to-wear stitched suits, unstitched Banarasi & Chanderi fabrics, custom tailoring, pan-India shipping, and 7-day returns."
              faqs={HOMEPAGE_AEO_FAQS}
              showQuickFacts
            />
            <NewsletterSection />
          </>
        )}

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
    <PWAProvider>
      <StoreProvider>
        <StorefrontRouter />
        <PWAStatusOverlays />
      </StoreProvider>
    </PWAProvider>
  );
}
