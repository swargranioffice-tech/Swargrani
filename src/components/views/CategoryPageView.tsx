import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_TAXONOMY } from '../../data/seedCatalog';
import { catalogService } from '../../services/catalogService';
import { useStore } from '../../context/StoreContext';
import { CategorySlug, FilterCriteria, SortOption } from '../../types/store';
import { ProductCard } from '../product/ProductCard';
import { RecommendationsSection } from '../product/RecommendationsSection';
import { AeoFaqSection } from '../seo/AeoFaqSection';
import { getCategoryAeoFaqs } from '../../data/aeoContent';

interface CategoryPageViewProps {
  slug: CategorySlug;
  initialSubcategory?: string;
  initialQuery?: string;
}

const PRICE_PRESETS: Array<{ label: string; min: number | null; max: number | null }> = [
  { label: 'All Prices', min: null, max: null },
  { label: 'Under ₹7,500', min: null, max: 7500 },
  { label: '₹7,500 – ₹14,000', min: 7500, max: 14000 },
  { label: 'Above ₹14,000', min: 14000, max: null },
];

export const CategoryPageView: React.FC<CategoryPageViewProps> = ({
  slug,
  initialSubcategory = 'All',
  initialQuery = '',
}) => {
  const {
    publishedProducts,
    productsLoading,
    navigateToHome,
    navigateToCategory,
  } = useStore();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [filters, setFilters] = useState<FilterCriteria>({
    category: slug,
    subcategory: initialSubcategory || 'All',
    searchQuery: initialQuery || '',
    minPrice: null,
    maxPrice: null,
    size: 'All',
    color: 'All',
    fabric: 'All',
    occasion: 'All',
    workType: 'All',
    inStockOnly: false,
    minDiscount: 0,
    sortBy: 'newest',
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      category: slug,
      subcategory: initialSubcategory || 'All',
      searchQuery: initialQuery ?? prev.searchQuery,
    }));
  }, [slug, initialSubcategory, initialQuery]);

  const meta = catalogService.getCategoryMeta(filters.category);

  // Derive available facet options from live products
  const facetOptions = useMemo(() => {
    const colors = Array.from(
      new Set(publishedProducts.flatMap((p) => p.colors.map((c) => c.name)))
    ).sort();
    const fabrics = Array.from(new Set(publishedProducts.map((p) => p.fabric))).sort();
    const occasions = Array.from(new Set(publishedProducts.map((p) => p.occasion))).sort();
    const workTypes = Array.from(new Set(publishedProducts.map((p) => p.workType))).sort();
    const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unstitched'];
    return { colors, fabrics, occasions, workTypes, sizes };
  }, [publishedProducts]);

  const taxonomySubcategories = useMemo(() => {
    if (filters.category in CATEGORY_TAXONOMY) {
      return CATEGORY_TAXONOMY[filters.category as keyof typeof CATEGORY_TAXONOMY].subcategories;
    }
    return [];
  }, [filters.category]);

  const filteredProducts = useMemo(
    () => catalogService.filterAndSortProducts(publishedProducts, filters),
    [publishedProducts, filters]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.subcategory !== 'All') count++;
    if (filters.minPrice !== null || filters.maxPrice !== null) count++;
    if (filters.size !== 'All') count++;
    if (filters.color !== 'All') count++;
    if (filters.fabric !== 'All') count++;
    if (filters.occasion !== 'All') count++;
    if (filters.workType !== 'All') count++;
    if (filters.inStockOnly) count++;
    if (filters.minDiscount > 0) count++;
    if (filters.searchQuery.trim()) count++;
    return count;
  }, [filters]);

  const resetAllFilters = () => {
    setFilters({
      category: slug,
      subcategory: 'All',
      searchQuery: '',
      minPrice: null,
      maxPrice: null,
      size: 'All',
      color: 'All',
      fabric: 'All',
      occasion: 'All',
      workType: 'All',
      inStockOnly: false,
      minDiscount: 0,
      sortBy: 'newest',
    });
  };

  const FilterPanelBody = () => (
    <div className="space-y-6 text-sm">
      {/* Category */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A1424]">Category</p>
        <div className="flex flex-col gap-1">
          {[
            { slug: 'all' as CategorySlug, label: 'All Ensembles' },
            { slug: 'stitched-suits' as CategorySlug, label: 'Stitched Suits' },
            { slug: 'unstitched-suits' as CategorySlug, label: 'Unstitched Suits' },
            { slug: 'indo-western' as CategorySlug, label: 'Indo-Western' },
            { slug: 'new-arrivals' as CategorySlug, label: 'New Arrivals' },
            { slug: 'best-sellers' as CategorySlug, label: 'Best Sellers' },
          ].map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => navigateToCategory(c.slug)}
              className={`text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filters.category === c.slug
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'text-[#3B2E30] hover:bg-[#F3EDE2]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A1424]">Price Range</p>
        <div className="space-y-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active = filters.minPrice === preset.min && filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    minPrice: preset.min,
                    maxPrice: preset.max,
                  }))
                }
                className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                  active
                    ? 'bg-[#EBD2D4]/60 text-[#5A1424] font-semibold'
                    : 'text-[#3B2E30] hover:bg-[#F3EDE2]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Size */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5A1424]">Size</p>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...facetOptions.sizes].map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, size: sz }))}
              className={`px-2.5 py-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                filters.size === sz
                  ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                  : 'bg-[#FAF7F2] border-[#E5DACB] text-[#1F1718] hover:border-[#5A1424]'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Colour */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <label
          htmlFor="filter-color"
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A1424]"
        >
          Colour
        </label>
        <select
          id="filter-color"
          value={filters.color}
          onChange={(e) => setFilters((prev) => ({ ...prev, color: e.target.value }))}
          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#E5DACB] bg-[#FAF7F2] text-xs text-[#1F1718]"
        >
          <option value="All">All Colours</option>
          {facetOptions.colors.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Fabric */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <label
          htmlFor="filter-fabric"
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A1424]"
        >
          Fabric
        </label>
        <select
          id="filter-fabric"
          value={filters.fabric}
          onChange={(e) => setFilters((prev) => ({ ...prev, fabric: e.target.value }))}
          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#E5DACB] bg-[#FAF7F2] text-xs text-[#1F1718]"
        >
          <option value="All">All Fabrics</option>
          {facetOptions.fabrics.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      {/* Occasion */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <label
          htmlFor="filter-occasion"
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A1424]"
        >
          Occasion
        </label>
        <select
          id="filter-occasion"
          value={filters.occasion}
          onChange={(e) => setFilters((prev) => ({ ...prev, occasion: e.target.value }))}
          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#E5DACB] bg-[#FAF7F2] text-xs text-[#1F1718]"
        >
          <option value="All">All Occasions</option>
          {facetOptions.occasions.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>

      {/* Work Type */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <label
          htmlFor="filter-work"
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A1424]"
        >
          Work Type
        </label>
        <select
          id="filter-work"
          value={filters.workType}
          onChange={(e) => setFilters((prev) => ({ ...prev, workType: e.target.value }))}
          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#E5DACB] bg-[#FAF7F2] text-xs text-[#1F1718]"
        >
          <option value="All">All Craftsmanship</option>
          {facetOptions.workTypes.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      </div>

      {/* Discount */}
      <div className="space-y-2.5 pt-4 border-t border-[#E9DFD0]">
        <label
          htmlFor="filter-discount"
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A1424]"
        >
          Discount
        </label>
        <select
          id="filter-discount"
          value={filters.minDiscount}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, minDiscount: Number(e.target.value) }))
          }
          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#E5DACB] bg-[#FAF7F2] text-xs text-[#1F1718]"
        >
          <option value={0}>Any Discount</option>
          <option value={15}>15% Off & Above</option>
          <option value={20}>20% Off & Above</option>
        </select>
      </div>

      {/* Availability */}
      <div className="pt-4 border-t border-[#E9DFD0]">
        <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-[#1F1718]">
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(e) => setFilters((prev) => ({ ...prev, inStockOnly: e.target.checked }))}
            className="w-4 h-4 accent-[#5A1424] rounded"
          />
          <span>In Stock Only</span>
        </label>
      </div>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-md border border-[#5A1424]/40 text-xs font-semibold text-[#5A1424] hover:bg-[#EBD2D4]/40 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset All Filters</span>
        </button>
      )}
    </div>
  );

  return (
    <section className="py-8 sm:py-12 lg:py-14 bg-[#FAF7F2] min-h-[75vh]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Breadcrumb & Count */}
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#E5DACB]">
          <button
            type="button"
            onClick={navigateToHome}
            className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#5A1424] hover:text-[#440D19] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <p className="text-xs text-[#6B5D5F] tabular-nums">
            {productsLoading
              ? 'Syncing catalogue...'
              : `${filteredProducts.length} of ${publishedProducts.length} Ensembles`}
          </p>
        </div>

        {/* Page Title + Search + Sort Bar */}
        <div className="py-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
              SWARGRANI Catalogue
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1F1718] mt-1.5 [text-wrap:balance]">
              {meta.title}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#554749] mt-2">{meta.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Inline Search */}
            <div className="relative flex-1 sm:flex-initial sm:w-64">
              <Search className="w-4 h-4 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={filters.searchQuery}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
                }
                placeholder="Search SKU, fabric, colour..."
                aria-label="Filter catalogue by keyword or SKU"
                className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-[#F3EDE2]/60 border border-[#E5DACB] focus:border-[#5A1424] rounded-lg text-xs text-[#1F1718] focus:outline-none"
              />
            </div>

            {/* Mobile Filter Trigger */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold active:scale-[0.98] transition-transform"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            {/* Sort Selector */}
            <div className="inline-flex items-center gap-2 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg px-3 min-h-[44px]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5A1424]" />
              <label htmlFor="catalogue-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="catalogue-sort"
                value={filters.sortBy}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, sortBy: e.target.value as SortOption }))
                }
                className="bg-transparent text-xs font-medium text-[#1F1718] focus:outline-none"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="best-selling">Best Selling</option>
                <option value="most-popular">Most Popular</option>
                <option value="highest-rated">Highest Rated</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Quick Pills + Subcategory Selector */}
        <div className="space-y-3 pb-6 mb-8 border-b border-[#E9DFD0]">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => navigateToCategory('all')}
              className={`min-h-[40px] px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filters.category === 'all'
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'bg-[#F3EDE2] text-[#1F1718] hover:bg-[#EBD2D4]/60'
              }`}
            >
              All Collections
            </button>
            <button
              type="button"
              onClick={() => navigateToCategory('indo-western')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filters.category === 'indo-western'
                  ? 'bg-[#5A1424] text-[#FAF7F2]'
                  : 'bg-[#F3EDE2] text-[#1F1718] hover:bg-[#EBD2D4]/60'
              }`}
            >
              Indo-Western
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigateToCategory(cat.slug)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  filters.category === cat.slug
                    ? 'bg-[#5A1424] text-[#FAF7F2]'
                    : 'bg-[#F3EDE2] text-[#1F1718] hover:bg-[#EBD2D4]/60'
                }`}
              >
                {cat.title}
              </button>
            ))}
          </div>

          {taxonomySubcategories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-[11px] uppercase tracking-wider text-[#6B5D5F] shrink-0 mr-1">
                Subcategories:
              </span>
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, subcategory: 'All' }))}
                className={`px-3 py-1 rounded-md border text-xs whitespace-nowrap shrink-0 transition-colors ${
                  filters.subcategory === 'All'
                    ? 'border-[#5A1424] bg-[#EBD2D4]/55 text-[#5A1424] font-semibold'
                    : 'border-[#E5DACB] text-[#554749] hover:border-[#C8A464]'
                }`}
              >
                All
              </button>
              {taxonomySubcategories.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, subcategory: sub }))}
                  className={`px-3 py-1 rounded-md border text-xs whitespace-nowrap shrink-0 transition-colors ${
                    filters.subcategory.toLowerCase() === sub.toLowerCase()
                      ? 'border-[#5A1424] bg-[#EBD2D4]/55 text-[#5A1424] font-semibold'
                      : 'border-[#E5DACB] text-[#554749] hover:border-[#C8A464]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Main Content: Left Desktop Sidebar Filters + Right 2-col Mobile / 4-col Desktop Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 p-5 rounded-xl bg-[#F3EDE2]/55 border border-[#E5DACB] sticky top-28">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E5DACB]">
              <h2 className="font-serif text-xl font-semibold text-[#1F1718]">Refine Selection</h2>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] font-semibold text-[#5A1424] hover:underline"
                >
                  Clear ({activeFilterCount})
                </button>
              )}
            </div>
            <FilterPanelBody />
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {productsLoading ? (
              <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#5A1424]">
                <Loader2 className="w-7 h-7 animate-spin" />
                <p className="text-sm font-medium">Loading catalogue from Firestore...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-16 px-6 text-center bg-[#F3EDE2]/60 border border-[#E5DACB] rounded-xl max-w-xl mx-auto">
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">
                  No ensembles matched your filters
                </h2>
                <p className="text-sm text-[#6B5D5F] mt-2">
                  Try widening your price range, clearing colour/fabric filters, or viewing all
                  collections.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-5 px-5 py-2.5 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} compact />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Category AEO Buying Guide & FAQs */}
        <AeoFaqSection
          eyebrow={`${meta.title} Buying Guide`}
          heading={`Common Questions About ${meta.title}`}
          intro={`Fabric, sizing, tailoring, and delivery answers curated for SWARGRANI ${meta.title.toLowerCase()}.`}
          faqs={getCategoryAeoFaqs(filters.category)}
          compact
        />

        {/* Recommendations Band */}
        <div className="mt-16 pt-14 border-t border-[#E5DACB]">
          <RecommendationsSection showTabs />
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 bg-[#1F1718]/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Mobile Product Filters"
              className="relative z-10 w-full max-w-[320px] h-full bg-[#FAF7F2] border-r border-[#E5DACB] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#E5DACB] flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">Filters</h2>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center hover:bg-[#F3EDE2]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                <FilterPanelBody />
              </div>
              <div className="p-4 border-t border-[#E5DACB] bg-[#F3EDE2]/70">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-full min-h-[44px] bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md"
                >
                  Show {filteredProducts.length} Results
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
