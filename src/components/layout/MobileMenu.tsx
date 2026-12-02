import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Heart, LayoutDashboard, Search, ShoppingBag, User, X } from 'lucide-react';
import { CATEGORY_TAXONOMY } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { CategorySlug } from '../../types/store';
import { PWAInstallButton } from '../pwa/PWAInstallComponents';

export const MobileMenu: React.FC = () => {
  const {
    isMobileMenuOpen,
    setMobileMenuOpen,
    navigateToHome,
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

  const primaryLinks: Array<{ label: string; action: () => void }> = [
    { label: 'Home', action: navigateToHome },
    { label: 'Stitched Suits', action: () => navigateToCategory('stitched-suits') },
    { label: 'Unstitched Suits', action: () => navigateToCategory('unstitched-suits') },
    { label: 'Indo-Western', action: () => navigateToCategory('indo-western') },
    { label: 'New Arrivals', action: () => navigateToCategory('new-arrivals') },
    { label: 'Atelier Journal', action: navigateToBlogs },
    { label: 'About Us', action: navigateToAbout },
    { label: 'Contact Us', action: navigateToContact },
  ];

  const categoryQuickLinks: Array<{ label: string; slug: CategorySlug }> = [
    { label: 'Designer Suits', slug: 'designer-suits' },
    { label: 'Party Wear', slug: 'party-wear' },
    { label: 'Festive Collection', slug: 'festive-collection' },
    { label: 'Casual Wear', slug: 'casual-wear' },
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
            className="relative w-full max-w-[340px] h-full bg-[#FAF7F2] border-r border-[#E5DACB] flex flex-col overflow-y-auto z-10"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#E5DACB]">
              <span className="font-serif text-2xl font-semibold tracking-[0.14em] text-[#5A1424]">
                SWARGRANI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-11 h-11 -mr-2 inline-flex items-center justify-center rounded-full text-[#1F1718] hover:bg-[#F3EDE2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 space-y-7">
              <nav className="space-y-1">
                {primaryLinks.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className="w-full flex items-center justify-between py-3 px-2 text-left text-[15px] font-medium text-[#1F1718] hover:text-[#5A1424] border-b border-[#E9DFD0] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-[#C8A464]" />
                  </button>
                ))}
              </nav>

              {/* Subcategories quick jump */}
              <div>
                <p className="text-xs tracking-[0.12em] uppercase text-[#6B5D5F] mb-2.5 px-1">
                  Popular Subcategories
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_TAXONOMY['stitched-suits'].subcategories.slice(1, 5).map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => navigateToCategory('stitched-suits', sub)}
                      className="px-2.5 py-1.5 rounded-md bg-[#F3EDE2] text-[11px] font-medium text-[#1F1718]"
                    >
                      {sub}
                    </button>
                  ))}
                  {CATEGORY_TAXONOMY['unstitched-suits'].subcategories.slice(0, 3).map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => navigateToCategory('unstitched-suits', sub)}
                      className="px-2.5 py-1.5 rounded-md bg-[#F3EDE2] text-[11px] font-medium text-[#1F1718]"
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs tracking-[0.12em] uppercase text-[#6B5D5F] mb-3 px-1">
                  Shop By Edit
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
                  <span>My Orders</span>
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
                <span>Admin Products &amp; Orders</span>
              </button>
            </div>

            <div className="px-6 py-4 bg-[#F3EDE2] border-t border-[#E5DACB] text-xs text-[#6B5D5F]">
              Elegance in Every Thread · SWARGRANI.com
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
