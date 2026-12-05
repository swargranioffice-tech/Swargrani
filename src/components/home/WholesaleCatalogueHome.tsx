import React, { useMemo, useState } from 'react';
import {
  Clock,
  Film,
  PackageCheck,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { CategorySlug } from '../../types/store';
import { getProductAvailability } from '../../utils/wholesale';
import { ProductCard } from '../product/ProductCard';
import { MarketingBannerSlider } from './MarketingBannerSlider';

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popular';

export const WholesaleCatalogueHome: React.FC = () => {
  const {
    publishedProducts,
    productsLoading,
    userProfile,
    navigateToWholesaleInfo,
    navigateToAdmin,
    navigateToAdminLogin,
  } = useStore();
  const { t } = useLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | CategorySlug>('all');
  const [readyStockOnly, setReadyStockOnly] = useState(false);
  const [preOrderOnly, setPreOrderOnly] = useState(false);
  const [withVideoOnly, setWithVideoOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const categoryTabs: Array<{ id: 'all' | CategorySlug; label: string }> = [
    { id: 'all', label: t('allCategories') },
    { id: 'stitched-suits', label: t('catStitched') },
    { id: 'unstitched-suits', label: t('catUnstitched') },
    { id: 'indo-western', label: t('catIndoWestern') },
    { id: 'designer-suits', label: t('catDesigner') },
    { id: 'party-wear', label: t('catParty') },
    { id: 'festive-collection', label: t('catFestive') },
    { id: 'casual-wear', label: t('catCasual') },
  ];

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: publishedProducts.length };
    for (const product of publishedProducts) {
      counts[product.category] = (counts[product.category] || 0) + 1;
    }
    return counts;
  }, [publishedProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = publishedProducts.filter((product) => {
      if (selectedCategory !== 'all' && product.category !== selectedCategory) return false;
      const avail = getProductAvailability(product);
      if (readyStockOnly && !avail.hasReadyStock) return false;
      if (preOrderOnly && !avail.isPreOrder) return false;
      if (withVideoOnly && !product.videoUrl) return false;
      if (q) {
        const hay = [
          product.name,
          product.sku,
          product.subcategory,
          product.categoryLabel,
          product.fabric,
          product.workType,
          product.occasion,
          ...product.colors.map((c) => c.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.discountPrice - b.discountPrice);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.discountPrice - a.discountPrice);
    } else if (sortBy === 'popular') {
      sorted.sort(
        (a, b) => (b.salesCount ?? b.reviewCount ?? 0) - (a.salesCount ?? a.reviewCount ?? 0)
      );
    } else {
      sorted.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
    }
    return sorted;
  }, [publishedProducts, searchQuery, selectedCategory, readyStockOnly, preOrderOnly, withVideoOnly, sortBy]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'all' ||
    readyStockOnly ||
    preOrderOnly ||
    withVideoOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setReadyStockOnly(false);
    setPreOrderOnly(false);
    setWithVideoOnly(false);
    setSortBy('newest');
  };

  return (
    <section aria-label="SWARGRANI Products" className="bg-[#FAF7F2] border-b border-[#E5DACB]">
      {/* Auto-Sliding Multi-Image Marketing Banner Carousel */}
      <MarketingBannerSlider />

      {/* Main Live Catalogue Workspace */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-5">
        {/* Search, Toggles & Sort Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#6B5D5F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-white border border-[#E5DACB] rounded-md text-sm text-[#1F1718] placeholder:text-[#7D6E70] focus:outline-none focus:border-[#5A1424]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#6B5D5F] hover:bg-[#F3EDE2]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Wholesale Filter Toggles & Sort */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setReadyStockOnly((prev) => {
                  const next = !prev;
                  if (next) setPreOrderOnly(false);
                  return next;
                });
              }}
              aria-pressed={readyStockOnly}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                readyStockOnly
                  ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                  : 'bg-white text-[#1F1718] border-[#E5DACB] hover:border-[#5A1424]'
              }`}
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>{t('inStockOnly')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPreOrderOnly((prev) => {
                  const next = !prev;
                  if (next) setReadyStockOnly(false);
                  return next;
                });
              }}
              aria-pressed={preOrderOnly}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                preOrderOnly
                  ? 'bg-[#8B5A12] text-[#FAF7F2] border-[#8B5A12]'
                  : 'bg-white text-[#1F1718] border-[#E5DACB] hover:border-[#8B5A12]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{t('preOrderOnlyFilter')}</span>
            </button>

            <button
              type="button"
              onClick={() => setWithVideoOnly((prev) => !prev)}
              aria-pressed={withVideoOnly}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                withVideoOnly
                  ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                  : 'bg-white text-[#1F1718] border-[#E5DACB] hover:border-[#5A1424]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>{t('videoOnly')}</span>
            </button>

            <div className="inline-flex items-center gap-2 min-h-[42px] px-3 py-1.5 bg-white border border-[#E5DACB] rounded-md">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5A1424] shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort wholesale lots"
                className="bg-transparent text-xs font-medium text-[#1F1718] focus:outline-none cursor-pointer"
              >
                <option value="newest">{t('sortNewest')}</option>
                <option value="price-asc">{t('sortPriceAsc')}</option>
                <option value="price-desc">{t('sortPriceDesc')}</option>
                <option value="popular">{t('sortPopular')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Horizontal Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#E5DACB]">
          {categoryTabs.map((tab) => {
            const count = categoryCounts[tab.id] || 0;
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#5A1424] text-[#FAF7F2]'
                    : 'bg-[#F3EDE2]/75 text-[#3B2E30] hover:bg-[#EBD2D4]/60 hover:text-[#5A1424]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-[#E2CCA2]' : 'text-[#6B5D5F]'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Count + Clear Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#554749]">
          <p className="font-medium tabular-nums">
            {t('showingLots', { count: filteredProducts.length })}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#5A1424] hover:underline"
            >
              {t('clearFilters')}
            </button>
          )}
        </div>

        {/* Loading Skeleton */}
        {productsLoading && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="rounded-lg bg-white border border-[#E5DACB] overflow-hidden animate-pulse"
              >
                <div className="aspect-[3/4] bg-[#EFE8DC]" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 w-20 bg-[#EFE8DC] rounded" />
                  <div className="h-4 w-4/5 bg-[#EFE8DC] rounded" />
                  <div className="h-3 w-2/3 bg-[#EFE8DC] rounded" />
                  <div className="h-9 w-full bg-[#EFE8DC] rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State: No Fake Images Shown When Database Has 0 Real Products */}
        {!productsLoading && publishedProducts.length === 0 && (
          <div className="rounded-xl bg-white border border-[#E5DACB] p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#F3EDE2] border border-[#C8A464]/50 flex items-center justify-center mx-auto text-[#5A1424]">
              <Upload className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718]">
              {t('emptyCatalogTitle')}
            </h2>
            <p className="text-sm text-[#554749] leading-relaxed max-w-lg mx-auto">
              {t('emptyCatalogDesc')}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {userProfile.isAdmin ? (
                <button
                  type="button"
                  onClick={() => navigateToAdmin('products')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t('emptyCatalogAdminCta')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={navigateToAdminLogin}
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t('emptyCatalogLoginCta')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={navigateToWholesaleInfo}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 border border-[#5A1424]/30 hover:border-[#5A1424] text-[#5A1424] text-xs font-semibold uppercase tracking-wider rounded-md transition-colors"
              >
                <span>{t('navWholesaleInfo')}</span>
              </button>
            </div>
          </div>
        )}

        {/* No Matches for Current Filter */}
        {!productsLoading && publishedProducts.length > 0 && filteredProducts.length === 0 && (
          <div className="rounded-xl bg-white border border-[#E5DACB] p-8 sm:p-10 text-center max-w-xl mx-auto space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
              {t('noFilterMatchTitle')}
            </h2>
            <p className="text-sm text-[#554749]">{t('noFilterMatchDesc')}</p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center min-h-[42px] px-5 py-2 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider rounded-md"
            >
              {t('clearFilters')}
            </button>
          </div>
        )}

        {/* Responsive 2-Column Mobile / 4-Column Desktop Wholesale Product Grid */}
        {!productsLoading && filteredProducts.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
