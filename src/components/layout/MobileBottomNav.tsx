import React from 'react';
import { Heart, Home, Search, ShoppingBag, User } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';

/**
 * Ergonomic thumb-zone fixed bottom navigation bar for smartphones (< 768px).
 * Automatically hides on Product Detail (which renders its own Sticky Buy Bar)
 * and Checkout views so sticky bars never stack beyond the 15% mobile height cap.
 */
export const MobileBottomNav: React.FC = () => {
  const {
    activeView,
    navigateToHome,
    bagCount,
    wishlist,
    userProfile,
    setSearchOpen,
    setWishlistOpen,
    setBagOpen,
    setAccountOpen,
  } = useStore();
  const { t } = useLanguage();

  // Hide on views with their own dedicated bottom action bars
  if (activeView.type === 'product' || activeView.type === 'checkout') {
    return null;
  }

  const isHomeActive = activeView.type === 'home' || activeView.type === 'category';
  const isAccountActive = activeView.type === 'dashboard' || activeView.type === 'auth';

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF7F2]/96 backdrop-blur-md border-t border-[#E5DACB] shadow-[0_-4px_18px_-8px_rgba(31,23,24,0.12)] pb-safe"
    >
      <div className="grid grid-cols-5 items-center h-[58px] px-1">
        {/* 1. Catalogue Home */}
        <button
          type="button"
          onClick={navigateToHome}
          aria-current={isHomeActive ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 transition-colors active:scale-95 ${
            isHomeActive ? 'text-[#5A1424]' : 'text-[#6B5D5F]'
          }`}
        >
          <Home className={`w-5 h-5 ${isHomeActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
          <span className="text-[10px] font-semibold tracking-tight truncate max-w-[64px]">
            {t('allCategories').split(' ')[0]}
          </span>
        </button>

        {/* 2. Search */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 text-[#6B5D5F] active:text-[#5A1424] active:scale-95 transition-all"
        >
          <Search className="w-5 h-5 stroke-[1.8]" />
          <span className="text-[10px] font-medium tracking-tight">Search</span>
        </button>

        {/* 3. Wishlist */}
        <button
          type="button"
          onClick={() => setWishlistOpen(true)}
          aria-label={`Wishlist (${wishlist.length})`}
          className="relative flex flex-col items-center justify-center min-h-[48px] gap-0.5 text-[#6B5D5F] active:text-[#5A1424] active:scale-95 transition-all"
        >
          <span className="relative">
            <Heart className="w-5 h-5 stroke-[1.8]" />
            {wishlist.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EBD2D4] text-[#5A1424] text-[9px] font-bold tabular-nums flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </span>
          <span className="text-[10px] font-medium tracking-tight">Saved</span>
        </button>

        {/* 4. Wholesale Bag */}
        <button
          type="button"
          onClick={() => setBagOpen(true)}
          aria-label={`Wholesale Bag (${bagCount} pcs)`}
          className="relative flex flex-col items-center justify-center min-h-[48px] gap-0.5 text-[#5A1424] active:scale-95 transition-all"
        >
          <span className="relative">
            <ShoppingBag className="w-5 h-5 stroke-[2.1]" />
            {bagCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#5A1424] text-[#FAF7F2] text-[9px] font-bold tabular-nums flex items-center justify-center">
                {bagCount}
              </span>
            )}
          </span>
          <span className="text-[10px] font-semibold tracking-tight">Bag</span>
        </button>

        {/* 5. Account / Orders */}
        <button
          type="button"
          onClick={() => setAccountOpen(true)}
          aria-current={isAccountActive ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center min-h-[48px] gap-0.5 active:scale-95 transition-all ${
            isAccountActive ? 'text-[#5A1424]' : 'text-[#6B5D5F]'
          }`}
        >
          <span className="relative">
            <User className={`w-5 h-5 ${isAccountActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
            {userProfile.isSignedIn && (
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#C8A464] ring-1 ring-[#FAF7F2]"
              />
            )}
          </span>
          <span className="text-[10px] font-medium tracking-tight">
            {userProfile.isSignedIn ? 'Orders' : 'Account'}
          </span>
        </button>
      </div>
    </nav>
  );
};
