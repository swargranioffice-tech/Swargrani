import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CategorySlug } from '../../types/store';
import { PWAInstallButton } from '../pwa/PWAInstallComponents';

export const Header: React.FC = () => {
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const {
    activeView,
    navigateToHome,
    navigateToCategory,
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

  const isCategoryActive = (slug: CategorySlug) =>
    activeView.type === 'category' && activeView.slug === slug;

  const navItems: Array<{
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      label: 'Home',
      active: activeView.type === 'home',
      onClick: navigateToHome,
    },
    {
      label: 'Stitched Suits',
      active: isCategoryActive('stitched-suits'),
      onClick: () => navigateToCategory('stitched-suits'),
    },
    {
      label: 'Unstitched Suits',
      active: isCategoryActive('unstitched-suits'),
      onClick: () => navigateToCategory('unstitched-suits'),
    },
    {
      label: 'Indo-Western',
      active: isCategoryActive('indo-western'),
      onClick: () => navigateToCategory('indo-western'),
    },
    {
      label: 'New Arrivals',
      active: isCategoryActive('new-arrivals'),
      onClick: () => navigateToCategory('new-arrivals'),
    },
    {
      label: 'Journal',
      active: activeView.type === 'blogs' || activeView.type === 'blogDetail',
      onClick: navigateToBlogs,
    },
    {
      label: 'About Us',
      active: activeView.type === 'about',
      onClick: navigateToAbout,
    },
    {
      label: 'Contact Us',
      active: activeView.type === 'contact',
      onClick: navigateToContact,
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E5DACB]">
      {/* 1. Announcement Bar */}
      {showAnnouncement && storeSettings.announcementEnabled && (
        <div className="bg-[#5A1424] text-[#FAF7F2] px-4 py-1.5 text-center relative flex items-center justify-center min-h-[34px]">
          <p className="text-[12px] tracking-[0.06em] font-medium pr-8 truncate">
            {storeSettings.announcementText}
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

      {/* 2. Navigation Bar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Left: Mobile Menu + Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="xl:hidden inline-flex items-center justify-center w-11 h-11 -ml-2 text-[#1F1718] hover:text-[#5A1424] transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={navigateToHome}
            className="font-serif text-2xl sm:text-[28px] font-semibold tracking-[0.14em] text-[#5A1424] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424] rounded-sm"
          >
            {storeSettings.brandName}
          </button>
        </div>

        {/* Center: Primary Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden xl:flex items-center justify-center gap-6 2xl:gap-7"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`relative py-1.5 text-[13px] font-medium tracking-[0.03em] whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424] rounded-sm ${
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
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search ensembles"
            className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label={userProfile.isSignedIn ? `Account: ${userProfile.name}` : 'Open account'}
            className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors relative"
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
            className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors relative"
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
            aria-label={`Open shopping bag (${bagCount} items)`}
            className="inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[#1F1718] hover:text-[#5A1424] hover:bg-[#F3EDE2] transition-colors relative"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {bagCount > 0 && (
              <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#5A1424] text-[#FAF7F2] text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
