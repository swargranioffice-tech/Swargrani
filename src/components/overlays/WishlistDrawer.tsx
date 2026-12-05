import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { useStore } from '../../context/StoreContext';
import { getProductAvailability } from '../../utils/wholesale';
import { ResilientImage } from '../ui/ResilientImage';

export const WishlistDrawer: React.FC = () => {
  const {
    isWishlistOpen,
    setWishlistOpen,
    wishlist,
    toggleWishlist,
    addToBag,
    navigateToProduct,
    userProfile,
    googleAuthLoading,
    signInWithGoogle,
  } = useStore();

  return (
    <AnimatePresence>
      {isWishlistOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setWishlistOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/45 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Saved Wishlist"
            className="relative z-10 w-full max-w-md h-[100dvh] pb-safe bg-[#FAF7F2] border-l border-[#E5DACB] flex flex-col"
          >
            <div className="px-6 py-5 border-b border-[#E5DACB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Heart className="w-5 h-5 text-[#5A1424]" />
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  Saved Wishlist ({wishlist.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWishlistOpen(false)}
                aria-label="Close wishlist"
                className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!userProfile.isSignedIn && (
              <div className="px-6 py-3 bg-[#F3EDE2] border-b border-[#E5DACB] flex items-center justify-between gap-3 text-xs">
                <span className="text-[#554749]">Sign in to sync your wishlist across devices.</span>
                <button
                  type="button"
                  disabled={googleAuthLoading}
                  onClick={() => void signInWithGoogle()}
                  className="font-semibold text-[#5A1424] underline whitespace-nowrap disabled:opacity-55"
                >
                  {googleAuthLoading ? 'Signing in...' : 'Google Sign-In'}
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {wishlist.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <Heart className="w-10 h-10 mx-auto text-[#C8A464]" />
                  <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
                    No ensembles saved yet
                  </h3>
                  <p className="text-sm text-[#6B5D5F]">
                    Tap the heart icon on any suit or unstitched set to save it for later.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {wishlist.map((product) => {
                    const availability = getProductAvailability(product);
                    return (
                    <div key={product.id} className="flex gap-3.5 pb-4 border-b border-[#E9DFD0]">
                      <button
                        type="button"
                        onClick={() => {
                          setWishlistOpen(false);
                          navigateToProduct(product.slug);
                        }}
                        className="w-20 h-24 rounded-md overflow-hidden bg-[#F3EDE2] shrink-0"
                      >
                        <ResilientImage
                          src={product.images[0]}
                          alt={product.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </button>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setWishlistOpen(false);
                                navigateToProduct(product.slug);
                              }}
                              className="text-left font-serif text-base font-semibold text-[#1F1718] hover:text-[#5A1424]"
                            >
                              {product.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleWishlist(product)}
                              aria-label={`Remove ${product.name} from wishlist`}
                              className="text-[#6B5D5F] hover:text-[#8B1E2B] p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-[11px] text-[#6B5D5F]">{product.sku}</p>
                          <p className="text-xs font-semibold text-[#5A1424] tabular-nums mt-0.5">
                            {formatInr(product.discountPrice)}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={availability.isBlockedOutOfStock}
                          onClick={() => {
                            setWishlistOpen(false);
                            addToBag(product, product.sizes[0], product.colors[0], undefined, true);
                          }}
                          className={`mt-2 inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-[#FAF7F2] text-[11px] font-semibold tracking-wider uppercase rounded-md transition-colors ${
                            availability.isPreOrder
                              ? 'bg-[#8B5A12] hover:bg-[#6E460C]'
                              : 'bg-[#5A1424] hover:bg-[#440D19] disabled:bg-[#9E8B8E]'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>
                            {availability.isPreOrder
                              ? 'Pre-Order Set'
                              : availability.isBlockedOutOfStock
                                ? 'Out of Stock'
                                : 'Move to Bag'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
