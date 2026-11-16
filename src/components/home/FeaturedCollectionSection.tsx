import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCard } from '../product/ProductCard';

export const FeaturedCollectionSection: React.FC = () => {
  const { navigateToCategory, publishedProducts, storeSettings } = useStore();
  const limit = Math.max(1, storeSettings.featuredLimit || 6);
  const featuredProducts = publishedProducts
    .filter((p) => p.featuredStatus)
    .slice(0, limit);

  const displayList =
    featuredProducts.length > 0 ? featuredProducts : publishedProducts.slice(0, limit);

  return (
    <section className="py-16 sm:py-20 lg:py-24 bg-[#F3EDE2]/45 border-y border-[#E5DACB]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-[#E5DACB]">
          <div>
            <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
              Atelier Signature Pieces
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718] mt-1.5 [text-wrap:balance]">
              {storeSettings.featuredSectionTitle || 'Featured Collection'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigateToCategory('all')}
            className="self-start md:self-auto inline-flex items-center gap-2 text-xs font-semibold tracking-[0.12em] uppercase text-[#5A1424] hover:text-[#440D19] border-b border-[#C8A464] pb-1 transition-colors whitespace-nowrap"
          >
            <span>View Full Collection</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {displayList.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
};
