import { CATEGORIES } from '../data/seedCatalog';
import { CategorySlug, FilterCriteria, Product } from '../types/store';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const catalogService = {
  filterAndSortProducts(allProducts: Product[], criteria: FilterCriteria): Product[] {
    const q = criteria.searchQuery.trim().toLowerCase();

    const filtered = allProducts.filter((p) => {
      // Category matching
      if (criteria.category !== 'all') {
        if (criteria.category === 'new-arrivals') {
          if (!p.isNewArrival) return false;
        } else if (criteria.category === 'best-sellers') {
          if (!p.bestSeller) return false;
        } else if (criteria.category === 'indo-western') {
          if (
            p.category !== 'indo-western' &&
            p.productType !== 'Indo-Western' &&
            p.category !== 'designer-suits'
          ) {
            return false;
          }
        } else if (criteria.category === 'festive-collection') {
          if (
            p.category !== 'festive-collection' &&
            p.occasion.toLowerCase() !== 'festive' &&
            p.occasion.toLowerCase() !== 'wedding'
          ) {
            return false;
          }
        } else if (criteria.category === 'party-wear') {
          if (p.category !== 'party-wear' && p.occasion.toLowerCase() !== 'party') {
            return false;
          }
        } else if (criteria.category === 'designer-suits') {
          if (
            p.category !== 'designer-suits' &&
            !p.subcategory.toLowerCase().includes('designer') &&
            p.productType !== 'Indo-Western'
          ) {
            return false;
          }
        } else if (criteria.category === 'casual-wear') {
          if (p.category !== 'casual-wear' && p.occasion.toLowerCase() !== 'casual') {
            return false;
          }
        } else if (p.category !== criteria.category) {
          return false;
        }
      }

      // Subcategory
      if (criteria.subcategory && criteria.subcategory !== 'All') {
        if (p.subcategory.toLowerCase() !== criteria.subcategory.toLowerCase()) {
          return false;
        }
      }

      // Smart Search (name, fabric, colour, occasion, suit type, SKU, subcategory)
      if (q) {
        const matchesQuery =
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.occasion.toLowerCase().includes(q) ||
          p.productType.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          p.colors.some((c) => c.name.toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }

      // Price range
      if (criteria.minPrice !== null && p.discountPrice < criteria.minPrice) return false;
      if (criteria.maxPrice !== null && p.discountPrice > criteria.maxPrice) return false;

      // Size
      if (criteria.size && criteria.size !== 'All') {
        const hasSize = p.sizes.some((s) =>
          criteria.size === 'Unstitched'
            ? s.toLowerCase().includes('unstitched')
            : s.toUpperCase() === criteria.size.toUpperCase()
        );
        if (!hasSize) return false;
      }

      // Colour
      if (criteria.color && criteria.color !== 'All') {
        const hasColor = p.colors.some((c) =>
          c.name.toLowerCase().includes(criteria.color.toLowerCase())
        );
        if (!hasColor) return false;
      }

      // Fabric
      if (criteria.fabric && criteria.fabric !== 'All') {
        if (!p.fabric.toLowerCase().includes(criteria.fabric.toLowerCase())) return false;
      }

      // Occasion
      if (criteria.occasion && criteria.occasion !== 'All') {
        if (p.occasion.toLowerCase() !== criteria.occasion.toLowerCase()) return false;
      }

      // Work Type
      if (criteria.workType && criteria.workType !== 'All') {
        if (!p.workType.toLowerCase().includes(criteria.workType.toLowerCase())) return false;
      }

      // Availability
      if (criteria.inStockOnly && p.stockQuantity <= 0) return false;

      // Minimum Discount
      if (criteria.minDiscount > 0 && p.discountPercent < criteria.minDiscount) return false;

      return true;
    });

    const sorted = [...filtered];
    switch (criteria.sortBy) {
      case 'price-asc':
        return sorted.sort((a, b) => a.discountPrice - b.discountPrice);
      case 'price-desc':
        return sorted.sort((a, b) => b.discountPrice - a.discountPrice);
      case 'best-selling':
        return sorted.sort((a, b) => b.salesCount - a.salesCount);
      case 'most-popular':
        return sorted.sort((a, b) => b.reviewCount - a.reviewCount);
      case 'highest-rated':
        return sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      case 'newest':
      default:
        return sorted.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
    }
  },

  searchProducts(allProducts: Product[], queryStr: string): Product[] {
    const trimmed = queryStr.trim().toLowerCase();
    if (!trimmed) return allProducts.slice(0, 6);
    return allProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(trimmed) ||
        p.subtitle.toLowerCase().includes(trimmed) ||
        p.sku.toLowerCase().includes(trimmed) ||
        p.categoryLabel.toLowerCase().includes(trimmed) ||
        p.subcategory.toLowerCase().includes(trimmed) ||
        p.fabric.toLowerCase().includes(trimmed) ||
        p.occasion.toLowerCase().includes(trimmed) ||
        p.productType.toLowerCase().includes(trimmed) ||
        p.colors.some((c) => c.name.toLowerCase().includes(trimmed))
    );
  },

  getCategoryMeta(slug: CategorySlug) {
    if (slug === 'all') {
      return {
        title: 'Complete Atelier Catalogue',
        subtitle:
          'Every ready-to-wear stitched suit, unstitched dress material, and Indo-Western silhouette.',
      };
    }
    if (slug === 'new-arrivals') {
      return {
        title: 'New Arrivals',
        subtitle: 'Freshly crafted seasonal silhouettes in ivory, champagne gold, blush, and deep maroon.',
      };
    }
    if (slug === 'best-sellers') {
      return {
        title: 'Best Sellers',
        subtitle: 'Most-loved silhouettes chosen by SWARGRANI patrons across India.',
      };
    }
    if (slug === 'indo-western') {
      return {
        title: 'Indo-Western Couture',
        subtitle:
          'Indo-Western sets, fusion wear, designer kurta sets, festive wear & wedding couture.',
      };
    }
    const found = CATEGORIES.find((c) => c.slug === slug);
    return {
      title: found?.title ?? 'Curated Collection',
      subtitle: found?.subtitle ?? 'Timeless craftsmanship designed for modern Indian elegance.',
    };
  },

  checkDeliveryByPincode(pin: string): { valid: boolean; message: string; etaDays?: string } {
    const cleaned = pin.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
      return {
        valid: false,
        message: 'Please enter a valid 6-digit Indian PIN code (e.g. 400001 or 302001).',
      };
    }
    const firstDigit = cleaned[0];
    if (firstDigit === '1' || firstDigit === '3' || firstDigit === '4') {
      return {
        valid: true,
        etaDays: '2–3 Business Days',
        message: `Express insured delivery available to ${cleaned} · Estimated arrival in 2–3 business days. COD eligible.`,
      };
    }
    if (firstDigit === '2' || firstDigit === '5' || firstDigit === '6') {
      return {
        valid: true,
        etaDays: '3–4 Business Days',
        message: `Standard insured air delivery available to ${cleaned} · Estimated arrival in 3–4 business days. COD eligible.`,
      };
    }
    return {
      valid: true,
      etaDays: '4–6 Business Days',
      message: `Pan-India insured delivery available to ${cleaned} · Estimated arrival in 4–6 business days.`,
    };
  },

  async subscribeNewsletter(email: string): Promise<{ ok: boolean; message: string }> {
    await wait(450);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return {
        ok: false,
        message: 'Please enter a valid email address (for example, name@example.com).',
      };
    }
    return {
      ok: true,
      message: `Welcome to the SWARGRANI Inner Circle. Lookbook invitations will arrive at ${email.trim()}.`,
    };
  },

  async submitContactInquiry(payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<{ ok: boolean; message: string }> {
    await wait(450);
    if (!payload.name.trim() || !payload.email.trim() || !payload.message.trim()) {
      return { ok: false, message: 'Please fill in your name, email address, and message.' };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(payload.email.trim())) {
      return { ok: false, message: 'Please provide a valid email address so our stylist can reply.' };
    }
    return {
      ok: true,
      message: 'Thank you. Our Kolkata atelier concierge (order@swargrani.com) will respond within 24 hours.',
    };
  },
};
