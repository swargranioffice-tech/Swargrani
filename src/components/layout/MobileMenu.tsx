import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  Globe,
  Heart,
  LayoutDashboard,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { SUPPORTED_LANGUAGES } from '../../data/translations';
import { BrandLogo } from '../ui/BrandLogo';
import { CategorySlug } from '../../types/store';
import { PWAInstallButton } from '../pwa/PWAInstallComponents';

export const MobileMenu: React.FC = () => {
  const {
    isMobileMenuOpen,
    setMobileMenuOpen,
    navigateToHome,
    navigateToWholesaleInfo,
    navigateToCategory,
    navigateToBlogs,
    navigateToAbout,
    navigateToContact,
    navigateToDashboard,
    navigateToAdmin,
    setSearchOpen,
    setWishlistOpen,
    setBagOpen,
    wishlist,
    bagCount,
  } = useStore();
  const { lang, preference, detectedLang, setLang, t } = useLanguage();
  const detectedLangLabel =
    SUPPORTED_LANGUAGES.find((item) => item.code === detectedLang)?.nativeLabel || 'English';

  const primaryLinks: Array<{ id: string; label: string; action: () => void }> = [
    { id: 'products', label: t('navProducts'), action: navigateToHome },
    { id: 'wholesale-info', label: t('navWholesaleInfo'), action: navigateToWholesaleInfo },
    { id: 'about', label: t('navAbout'), action: navigateToAbout },
    { id: 'journal', label: t('navJournal'), action: navigateToBlogs },
    { id: 'contact', label: t('navContact'), action: navigateToContact },
  ];

  const categoryQuickLinks: Array<{ label: string; slug: CategorySlug }> = [
    { label: t('catStitched'), slug: 'stitched-suits' },
    { label: t('catUnstitched'), slug: 'unstitched-suits' },
    { label: t('catIndoWestern'), slug: 'indo-western' },
    { label: t('catDesigner'), slug: 'designer-suits' },
    { label: t('catParty'), slug: 'party-wear' },
    { label: t('catFestive'), slug: 'festive-collection' },
  ];

  return (
    <AnimatePresence>
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/45 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Mobile navigation"
            className="relative w-full max-w-[340px] h-[100dvh] pb-safe bg-[#FAF7F2] border-r border-[#E5DACB] flex flex-col overflow-y-auto z-10"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#E5DACB]">
              <BrandLogo
                brandName={t('brandName')}
                lang={lang}
                theme="light"
                size="sm"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-10 h-10 -mr-2 inline-flex items-center justify-center rounded-full text-[#1F1718] hover:bg-[#F3EDE2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 space-y-6">
              {/* Language Switcher with Auto visitor detection */}
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.1em] uppercase text-[#6B5D5F]">
                  <Globe className="w-3.5 h-3.5 text-[#5A1424]" />
                  <span>{t('languageLabel')}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setLang('auto')}
                  className={`w-full px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${
                    preference === 'auto'
                      ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                      : 'bg-white text-[#1F1718] border-[#E5DACB]'
                  }`}
                >
                  {t('languageAutoLabel')} ({detectedLangLabel})
                </button>
                <div className="grid grid-cols-2 gap-2">
                  {SUPPORTED_LANGUAGES.map((item) => {
                    const active = preference === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => setLang(item.code)}
                        className={`px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                            : 'bg-white text-[#1F1718] border-[#E5DACB]'
                        }`}
                      >
                        {item.nativeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary Pages */}
              <nav className="space-y-1">
                {primaryLinks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="w-full flex items-center justify-between py-3 px-2 text-left text-[15px] font-medium text-[#1F1718] hover:text-[#5A1424] border-b border-[#E9DFD0] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-[#C8A464]" />
                  </button>
                ))}
              </nav>

              {/* Wholesale Categories */}
              <div>
                <p className="text-xs tracking-[0.12em] uppercase text-[#6B5D5F] mb-3 px-1">
                  {t('footerCollections')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {categoryQuickLinks.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => navigateToCategory(cat.slug)}
                      className="text-left px-3 py-2.5 rounded-md bg-[#F3EDE2] hover:bg-[#EBD2D4]/60 text-xs font-medium text-[#1F1718] transition-colors"
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSearchOpen(true);
                  }}
                  className="flex items-center gap-2 px-3.5 py-3 rounded-md border border-[#E5DACB] text-xs font-medium text-[#1F1718]"
                >
                  <Search className="w-4 h-4 text-[#5A1424]" />
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToDashboard('orders');
                  }}
                  className="flex items-center gap-2 px-3.5 py-3 rounded-md border border-[#E5DACB] text-xs font-medium text-[#1F1718]"
                >
                  <User className="w-4 h-4 text-[#5A1424]" />
                  <span>{t('navOrders')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setWishlistOpen(true);
                  }}
                  className="flex items-center gap-2 px-3.5 py-3 rounded-md border border-[#E5DACB] text-xs font-medium text-[#1F1718]"
                >
                  <Heart className="w-4 h-4 text-[#5A1424]" />
                  <span>Wishlist ({wishlist.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setBagOpen(true);
                  }}
                  className="flex items-center gap-2 px-3.5 py-3 rounded-md bg-[#5A1424] text-[#FAF7F2] text-xs font-medium"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Bag ({bagCount})</span>
                </button>
              </div>

              <PWAInstallButton
                variant="mobile"
                onAfterClick={() => setMobileMenuOpen(false)}
              />

              <button
                type="button"
                onClick={() => navigateToAdmin()}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-md border border-[#C8A464]/60 text-xs font-semibold text-[#5A1424]"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>{t('navAdmin')}</span>
              </button>
            </div>

            <div className="px-6 py-4 bg-[#F3EDE2] border-t border-[#E5DACB] text-xs text-[#554749]">
              {t('footerWholesaleNotice')}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
