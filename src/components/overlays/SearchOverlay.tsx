import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { formatInr } from '../../data/seedCatalog';
import { catalogService } from '../../services/catalogService';
import { useStore } from '../../context/StoreContext';
import { ResilientImage } from '../ui/ResilientImage';

const SUGGESTED_TERMS = [
  'Zardozi',
  'Banarasi',
  'Sharara',
  'Georgette',
  'Maroon',
  'SWG-ST-102',
  'Wedding',
  'Unstitched',
];

export const SearchOverlay: React.FC = () => {
  const { isSearchOpen, setSearchOpen, publishedProducts, navigateToProduct, navigateToCategory } =
    useStore();
  const [query, setQuery] = useState('');

  const results = useMemo(
    () => catalogService.searchProducts(publishedProducts, query),
    [publishedProducts, query]
  );

  const handleViewAllInCatalogue = () => {
    setSearchOpen(false);
    navigateToCategory('all', undefined, query.trim());
  };

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-3 sm:pt-14 px-2.5 sm:px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/50 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Search SWARGRANI ensembles"
            className="relative z-10 w-full max-w-3xl bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl overflow-hidden"
          >
            {/* Search Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleViewAllInCatalogue();
              }}
              className="flex items-center gap-3 px-5 py-4 border-b border-[#E5DACB]"
            >
              <Search className="w-5 h-5 text-[#5A1424] shrink-0" />
              <label htmlFor="swargrani-search-input" className="sr-only">
                Search by product name, fabric, colour, occasion, suit type, or SKU
              </label>
              <input
                id="swargrani-search-input"
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, fabric, colour, occasion, suit type, or SKU..."
                className="flex-1 bg-transparent text-sm sm:text-base text-[#1F1718] placeholder:text-[#6B5D5F]/75 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
              >
                <X className="w-5 h-5" />
              </button>
            </form>

            {/* Quick Suggestion Terms */}
            <div className="px-4 sm:px-5 py-3 bg-[#F3EDE2]/60 border-b border-[#E9DFD0] flex items-center gap-2 overflow-x-auto no-scrollbar">
              <span className="text-[11px] uppercase tracking-wider text-[#6B5D5F] shrink-0">
                Try:
              </span>
              {SUGGESTED_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="px-2.5 py-1 rounded-md bg-[#FAF7F2] border border-[#E5DACB] hover:border-[#5A1424] text-xs text-[#1F1718] whitespace-nowrap shrink-0 transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>

            {/* Search Results */}
            <div className="max-h-[58vh] overflow-y-auto p-5">
              {results.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="font-serif text-xl font-semibold text-[#1F1718]">
                    No ensembles matched “{query}”
                  </p>
                  <p className="text-xs text-[#6B5D5F]">
                    Try searching for “Chanderi”, “Maroon”, “Zardozi”, “Wedding”, or SKU “SWG-ST-102”.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {results.slice(0, 6).map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => navigateToProduct(product.slug)}
                        className="flex items-center gap-3.5 p-2.5 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] bg-[#FAF7F2] hover:bg-[#F3EDE2]/50 text-left transition-colors group"
                      >
                        <div className="w-16 h-20 rounded-md overflow-hidden bg-[#F3EDE2] shrink-0">
                          <ResilientImage
                            src={product.images[0]}
                            alt={product.name}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] text-[#6B5D5F] truncate">
                            {product.sku} · {product.fabric} · {product.occasion}
                          </p>
                          <p className="font-serif text-base font-semibold text-[#1F1718] truncate group-hover:text-[#5A1424]">
                            {product.name}
                          </p>
                          <p className="text-xs font-semibold text-[#5A1424] tabular-nums mt-1">
                            {formatInr(product.discountPrice)}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#C8A464] shrink-0 mr-1" />
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[#E9DFD0] flex items-center justify-between gap-3">
                    <p className="text-xs text-[#6B5D5F] tabular-nums">
                      Showing {Math.min(6, results.length)} of {results.length} matching ensemble(s)
                    </p>
                    <button
                      type="button"
                      onClick={handleViewAllInCatalogue}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Filter Results in Catalogue</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
