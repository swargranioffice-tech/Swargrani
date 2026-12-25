import React, { useState } from 'react';
import { Globe, Heart, Menu, Phone, Search, ShoppingBag, User, X } from 'lucide-react';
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
  const supportPhone = (storeSettings.supportPhone || '+91 8479006624').trim();
  const supportTelHref = `tel:${supportPhone.replace(/[^+\d]/g, '')}`;

  const navItems: Array<{
    id: string;
    label: string;
    href: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'products',
      label: t('navProducts'),
      href: '/',
      active: activeView.type === 'home' || activeView.type === 'category',
      onClick: navigateToHome,
    },
    {
      id: 'wholesale-info',
      label: t('navWholesaleInfo'),
      href: '/wholesale-info',
      active: activeView.type === 'wholesaleInfo',
      onClick: navigateToWholesaleInfo,
    },
    {
      id: 'about',
      label: t('navAbout'),
      href: '/about',
      active: activeView.type === 'about',
      onClick: navigateToAbout,
    },
    {
      id: 'journal',
      label: t('navJournal'),
      href: '/blog',
      active: activeView.type === 'blogs' || activeView.type === 'blogDetail',
      onClick: navigateToBlogs,
    },
    {
      id: 'contact',
      label: t('navContact'),
      href: '/contact',
      active: activeView.type === 'contact',
      onClick: navigateToContact,
    },
  ];

  const handleSpaLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, action: () => void) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      action();
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E5DACB]">
      {/* 1. Wholesale-Only Announcement Bar + Direct Call Button */}
      {showAnnouncement && storeSettings.announcementEnabled && (
        <div className="w-full max-w-full overflow-hidden bg-[#5A1424] text-[#FAF7F2] px-2 sm:px-4 py-1 flex items-center gap-1.5 sm:gap-2 min-h-[34px] sm:min-h-[36px]">
          <p className="flex-1 min-w-0 text-left sm:text-center text-[11px] sm:text-[12px] tracking-[0.02em] font-medium truncate">
            {t('announcementWholesale')}
          </p>
          <a
            href={supportTelHref}
            aria-label={`Call ${supportPhone}`}
            className="inline-flex items-center gap-1 sm:gap-1.5 h-6 sm:h-7 px-2 sm:px-2.5 rounded-full bg-[#C8A464] hover:bg-[#DFBC74] text-[#230B12] text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap shrink-0 active:scale-95 transition-colors"
          >
            <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Call</span>
            <span className="hidden sm:inline tabular-nums">Call {supportPhone}</span>
          </a>
          <button
            type="button"
            onClick={() => setShowAnnouncement(false)}
            aria-label="Dismiss announcement"
            className="w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-full text-[#FAF7F2]/85 hover:text-[#FAF7F2] hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Clean 3-Zone Navigation Bar (zero-overflow fit from 320px phones to 1440px desktop) */}
      <div className="w-full max-w-[1440px] mx-auto px-2 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-6 min-w-0">
        {/* Left: Mobile/Tablet Menu + Brand Wordmark + Compact Language Switcher */}
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 flex-1 lg:flex-initial">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 -ml-1 text-[#1F1718] hover:text-[#5A1424] active:scale-95 transition-all shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <a
            href="/"
            onClick={(e) => handleSpaLinkClick(e, navigateToHome)}
            aria-label={`${lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName')}.com Home`}
            className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424] rounded-sm"
          >
            <BrandLogo
              brandName={lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName')}
              lang={lang}
              theme="light"
              size="md"
              logoUrl={storeSettings.logoUrl}
            />
          </a>

          {/* Compact Mobile Language Pill (opens full native picker) / Full Select on Tablet+ */}
          <label className="relative inline-flex items-center gap-1 h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-md border border-[#E5DACB] bg-white text-[#1F1718] hover:border-[#5A1424] transition-colors shrink-0 cursor-pointer">
            <Globe className="w-3.5 h-3.5 text-[#5A1424] shrink-0" aria-hidden="true" />
            <span className="sr-only">{t('languageLabel')}</span>
            {/* Ultra-compact visual label on phones (<640px) so header never overflows */}
            <span className="sm:hidden text-[11px] font-semibold text-[#1F1718] uppercase leading-none">
              {lang}
            </span>
            <select
              value={preference}
              onChange={(e) => setLang(e.target.value as LanguagePreference)}
              aria-label={t('languageLabel')}
              className="absolute inset-0 w-full h-full opacity-0 sm:static sm:w-auto sm:h-auto sm:opacity-100 bg-transparent text-xs font-semibold text-[#1F1718] focus:outline-none cursor-pointer sm:pr-0.5 sm:max-w-[130px] md:max-w-none truncate"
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
            <a
              key={item.id}
              href={item.href}
              onClick={(e) => handleSpaLinkClick(e, item.onClick)}
              aria-current={item.active ? 'page' : undefined}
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
            </a>
          ))}
        </nav>

        {/* Right: Utility Actions (streamlined on phones since MobileBottomNav covers Saved/Account) */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search wholesale catalogue"
            className="inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] active:scale-95 transition-all"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label={userProfile.isSignedIn ? `Account: ${userProfile.name}` : 'Open account'}
            className="hidden md:inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] active:scale-95 transition-all relative"
          >
            <User className="w-[18px] h-[18px]" />
            {userProfile.isSignedIn && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-[#C8A464] ring-2 ring-[#FAF7F2]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setWishlistOpen(true)}
            aria-label={`Open wishlist (${wishlist.length} items)`}
            className="hidden md:inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] active:scale-95 transition-all relative"
          >
            <Heart className="w-[18px] h-[18px]" />
            {wishlist.length > 0 && (
              <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EBD2D4] text-[#5A1424] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            aria-label={`Open wholesale bag (${bagCount} pcs)`}
            className="inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] active:scale-95 transition-all relative"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {bagCount > 0 && (
              <span className="absolute top-1 right-0.5 sm:top-1.5 sm:right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#5A1424] text-[#FAF7F2] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
