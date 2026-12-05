import React, { useState } from 'react';
import { Globe, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { LanguagePreference, SUPPORTED_LANGUAGES } from '../../data/translations';
import { PWAInstallButton } from '../pwa/PWAInstallComponents';
import { BrandLogo } from '../ui/BrandLogo';

export const Header: React.FC = () => {
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const {
    activeView,
    navigateToHome,
    navigateToWholesaleInfo,
    navigateToBlogs,
    navigateToAbout,
    navigateToContact,
    bagCount,
    wishlist,
    userProfile,
    storeSettings,
    setSearchOpen,
    setBagOpen,
    setWishlistOpen,
    setAccountOpen,
    setMobileMenuOpen,
  } = useStore();
  const { lang, preference, detectedLang, setLang, t } = useLanguage();
  const detectedLangLabel =
    SUPPORTED_LANGUAGES.find((item) => item.code === detectedLang)?.nativeLabel || 'English';

  const navItems: Array<{
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'products',
      label: t('navProducts'),
      active: activeView.type === 'home' || activeView.type === 'category',
      onClick: navigateToHome,
    },
    {
      id: 'wholesale-info',
      label: t('navWholesaleInfo'),
      active: activeView.type === 'wholesaleInfo',
      onClick: navigateToWholesaleInfo,
    },
    {
      id: 'about',
      label: t('navAbout'),
      active: activeView.type === 'about',
      onClick: navigateToAbout,
    },
    {
      id: 'journal',
      label: t('navJournal'),
      active: activeView.type === 'blogs' || activeView.type === 'blogDetail',
      onClick: navigateToBlogs,
    },
    {
      id: 'contact',
      label: t('navContact'),
      active: activeView.type === 'contact',
      onClick: navigateToContact,
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E5DACB]">
      {/* 1. Wholesale-Only Announcement Bar */}
      {showAnnouncement && storeSettings.announcementEnabled && (
        <div className="bg-[#5A1424] text-[#FAF7F2] px-4 py-1.5 text-center relative flex items-center justify-center min-h-[34px]">
          <p className="text-[12px] tracking-[0.04em] font-medium pr-8 truncate">
            {t('announcementWholesale')}
          </p>
          <button
            type="button"
            onClick={() => setShowAnnouncement(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#FAF7F2]/80 hover:text-[#FAF7F2] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Clean 3-Zone Navigation Bar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-3 lg:gap-6">
        {/* Left: Mobile Menu + Brand Wordmark + Language Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 -ml-1.5 text-[#1F1718] hover:text-[#5A1424] transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={navigateToHome}
            aria-label={`${lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName')}.com Home`}
            className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424] rounded-sm"
          >
            <BrandLogo
              brandName={lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName')}
              lang={lang}
              theme="light"
              size="md"
            />
          </button>

          {/* Language Switcher with Auto visitor language detection */}
          <label className="inline-flex items-center gap-1 h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-md border border-[#E5DACB] bg-white text-[#1F1718] hover:border-[#5A1424] transition-colors shrink-0">
            <Globe className="w-3.5 h-3.5 text-[#5A1424] shrink-0" aria-hidden="true" />
            <span className="sr-only">{t('languageLabel')}</span>
            <select
              value={preference}
              onChange={(e) => setLang(e.target.value as LanguagePreference)}
              aria-label={t('languageLabel')}
              className="bg-transparent text-[11px] sm:text-xs font-semibold text-[#1F1718] focus:outline-none cursor-pointer pr-0.5 max-w-[116px] sm:max-w-none"
            >
              <option value="auto">
                {t('languageAutoLabel')} ({detectedLangLabel})
              </option>
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.nativeLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Center: 5 Single-Line Dedicated Page Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center justify-center gap-6 xl:gap-8"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative py-1.5 text-[13px] font-medium tracking-[0.02em] whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424] rounded-sm ${
                item.active ? 'text-[#5A1424]' : 'text-[#3B2E30] hover:text-[#5A1424]'
              }`}
            >
              {item.label}
              <span
                aria-hidden="true"
                className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#C8A464] transition-transform duration-200 origin-left ${
                  item.active ? 'scale-x-100' : 'scale-x-0 hover:scale-x-100'
                }`}
              />
            </button>
          ))}
        </nav>

        {/* Right: Utility Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search wholesale catalogue"
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label={userProfile.isSignedIn ? `Account: ${userProfile.name}` : 'Open account'}
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors relative"
          >
            <User className="w-[18px] h-[18px]" />
            {userProfile.isSignedIn && (
              <span
                aria-hidden="true"
                className="absolute bottom-2 right-2 w-2 h-2 rounded-full bg-[#C8A464] ring-2 ring-[#FAF7F2]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setWishlistOpen(true)}
            aria-label={`Open wishlist (${wishlist.length} items)`}
            className="hidden sm:inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors relative"
          >
            <Heart className="w-[18px] h-[18px]" />
            {wishlist.length > 0 && (
              <span className="absolute top-1 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EBD2D4] text-[#5A1424] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            aria-label={`Open wholesale bag (${bagCount} pcs)`}
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors relative"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {bagCount > 0 && (
              <span className="absolute top-1 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#5A1424] text-[#FAF7F2] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
