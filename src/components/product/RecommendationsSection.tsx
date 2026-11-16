import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product } from '../../types/store';
import { ProductCard } from './ProductCard';

interface RecommendationsSectionProps {
  currentProduct?: Product;
  title?: string;
  showTabs?: boolean;
}

type RecTab = 'related' | 'similar' | 'best-sellers' | 'new-arrivals' | 'recently-viewed';

export const RecommendationsSection: React.FC<RecommendationsSectionProps> = ({
  currentProduct,
  showTabs = true,
}) => {
  const { publishedProducts, recentlyViewedProducts, navigateToCategory } = useStore();
  const [activeTab, setActiveTab] = useState<RecTab>(currentProduct ? 'related' : 'best-sellers');

  const relatedList = currentProduct
    ? publishedProducts
        .filter(
          (p) =>
            p.id !== currentProduct.id &&
            (p.category === currentProduct.category || p.occasion === currentProduct.occasion)
        )
        .slice(0, 4)
    : [];

  const similarList = currentProduct
    ? publishedProducts
        .filter(
          (p) =>
            p.id !== currentProduct.id &&
            (p.workType === currentProduct.workType ||
              p.productType === currentProduct.productType ||
              p.fabric === currentProduct.fabric)
        )
        .slice(0, 4)
    : [];

  const bestSellersList = publishedProducts
    .filter((p) => p.bestSeller && p.id !== currentProduct?.id)
    .slice(0, 4);

  const newArrivalsList = publishedProducts
    .filter((p) => p.isNewArrival && p.id !== currentProduct?.id)
    .slice(0, 4);

  const recentList = recentlyViewedProducts
    .filter((p) => p.id !== currentProduct?.id)
    .slice(0, 4);

  const tabs: Array<{ id: RecTab; label: string; items: Product[] }> = [
    ...(currentProduct
      ? [
          { id: 'related' as const, label: 'Related Products', items: relatedList },
          { id: 'similar' as const, label: 'Similar Designs', items: similarList },
        ]
      : []),
    { id: 'best-sellers', label: 'Best Sellers', items: bestSellersList },
    { id: 'new-arrivals', label: 'New Arrivals', items: newArrivalsList },
    ...(recentList.length > 0
      ? [{ id: 'recently-viewed' as const, label: 'Recently Viewed', items: recentList }]
      : []),
  ];

  const currentTabObj = tabs.find((t) => t.id === activeTab) ?? tabs[0];
  const displayItems = currentTabObj?.items.length
    ? currentTabObj.items
    : publishedProducts.slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5DACB]">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#5A1424] font-medium">
            Curated Recommendations
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#1F1718] mt-1">
            {currentTabObj?.label ?? 'Recommended Ensembles'}
          </h2>
        </div>

        {showTabs && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F3EDE2] border border-[#E5DACB] rounded-lg">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  currentTabObj?.id === tab.id
                    ? 'bg-[#5A1424] text-[#FAF7F2]'
                    : 'text-[#554749] hover:text-[#1F1718]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
        {displayItems.map((item) => (
          <ProductCard key={item.id} product={item} compact />
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            navigateToCategory(
              activeTab === 'best-sellers'
                ? 'best-sellers'
                : activeTab === 'new-arrivals'
                  ? 'new-arrivals'
                  : 'all'
            )
          }
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.12em] uppercase text-[#5A1424] border-b border-[#C8A464] pb-1 hover:text-[#440D19]"
        >
          <span>Explore More</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
