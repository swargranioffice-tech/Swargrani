import {
  buildProductAeoFaqs,
  getCategoryAeoFaqs,
  HOMEPAGE_AEO_FAQS,
} from '../data/aeoContent';
import {
  ActiveView,
  BlogPost,
  CategorySlug,
  Product,
  SocialVideoItem,
  StoreSettings,
} from '../types/store';
import { parseOfficialMetaVideoUrl } from './socialVideoEmbed';

export interface RouteSeoPayload {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'product' | 'article';
  ogImage: string;
  ogImageAlt: string;
  isNoIndex: boolean;
  jsonLdGraph: Record<string, unknown>;
}

const CATEGORY_TITLES: Record<CategorySlug, string> = {
  all: 'All Ensembles',
  'stitched-suits': 'Stitched Suits',
  'unstitched-suits': 'Unstitched Suits',
  'indo-western': 'Indo-Western Couture',
  'new-arrivals': 'New Arrivals',
  'best-sellers': 'Best Sellers',
  'designer-suits': 'Designer Suits',
  'party-wear': 'Party Wear',
  'festive-collection': 'Festive Collection',
  'casual-wear': 'Casual Wear',
};

function toAbsoluteUrl(origin: string, rawUrl?: string): string {
  if (!rawUrl || rawUrl.startsWith('data:')) return `${origin}/pwa-512x512.png`;
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  return `${origin}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
}

function buildFaqSchema(
  id: string,
  faqs: Array<{ question: string; answer: string }>
): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    '@id': id,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function buildBreadcrumbSchema(
  id: string,
  items: Array<{ name: string; url: string }>
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    '@id': id,
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildRouteSeoPayload(params: {
  origin: string;
  canonicalPath: string;
  activeView: ActiveView;
  publishedProducts: Product[];
  publishedBlogs: BlogPost[];
  publishedVideos: SocialVideoItem[];
  storeSettings: StoreSettings;
}): RouteSeoPayload {
  const {
    origin,
    canonicalPath,
    activeView,
    publishedProducts,
    publishedBlogs,
    publishedVideos,
    storeSettings,
  } = params;

  const canonicalUrl = `${origin}${canonicalPath}`;
  const isNoIndex =
    activeView.type === 'admin' ||
    activeView.type === 'adminLogin' ||
    activeView.type === 'auth' ||
    activeView.type === 'checkout' ||
    activeView.type === 'dashboard';

  const brandName = storeSettings.brandName || 'SWARGRANI';
  const defaultOgImage = `${origin}/pwa-512x512.png`;
  const sameAsLinks = Array.from(
    new Set(
      [
        storeSettings.instagramUrl || 'https://instagram.com/swargrani',
        storeSettings.facebookUrl || 'https://facebook.com/swargrani',
        'https://pinterest.com/swargrani',
      ].filter(Boolean)
    )
  );
  const pricedValues = publishedProducts
    .map((p) => Number(p.discountPrice))
    .filter((n) => Number.isFinite(n) && n > 0);
  const livePriceRange =
    pricedValues.length > 0
      ? `₹${Math.min(...pricedValues).toLocaleString('en-IN')} - ₹${Math.max(...pricedValues).toLocaleString('en-IN')}`
      : '₹250 - ₹50,000';

  // Core global entities shared across every indexable route
  const organizationNode: Record<string, unknown> = {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: brandName,
    alternateName: 'SWARGRANI.com',
    slogan: storeSettings.tagline || 'Elegance in Every Thread',
    url: `${origin}/`,
    logo: {
      '@type': 'ImageObject',
      url: defaultOgImage,
      width: 512,
      height: 512,
    },
    email: storeSettings.supportEmail || 'order@swargrani.com',
    telephone: storeSettings.supportPhone || '+91 8479006624',
    address: {
      '@type': 'PostalAddress',
      streetAddress: storeSettings.businessAddress || 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087',
      addressLocality: 'Kolkata',
      addressRegion: 'West Bengal',
      postalCode: '700087',
      addressCountry: 'IN',
    },
    areaServed: {
      '@type': 'Country',
      name: 'India',
    },
    sameAs: sameAsLinks,
  };

  const clothingStoreNode: Record<string, unknown> = {
    '@type': 'ClothingStore',
    '@id': `${origin}/#store`,
    name: `${brandName} Flagship Boutique`,
    url: `${origin}/`,
    image: defaultOgImage,
    telephone: storeSettings.supportPhone || '+91 8479006624',
    email: storeSettings.supportEmail || 'order@swargrani.com',
    priceRange: livePriceRange,
    currenciesAccepted: 'INR',
    paymentAccepted:
      storeSettings.codEnabled !== false
        ? 'UPI, Credit Card, Debit Card, Net Banking, Wallets, Cash on Delivery'
        : 'UPI, Credit Card, Debit Card, Net Banking, Wallets',
    address: {
      '@type': 'PostalAddress',
      streetAddress: storeSettings.businessAddress || 'Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087',
      addressLocality: 'Kolkata',
      addressRegion: 'West Bengal',
      postalCode: '700087',
      addressCountry: 'IN',
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '10:00',
        closes: '19:00',
      },
    ],
    sameAs: sameAsLinks,
    parentOrganization: { '@id': `${origin}/#organization` },
  };

  const webSiteNode: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    name: brandName,
    url: `${origin}/`,
    inLanguage: 'en-IN',
    publisher: { '@id': `${origin}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${origin}/collections/all?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  const graph: Array<Record<string, unknown>> = [
    organizationNode,
    clothingStoreNode,
    webSiteNode,
  ];

  let title = `${brandName} — New Market Kolkata Wholesale Catalogue | B2B Indo-Western Fashion`;
  let description =
    'SWARGRANI.com — Strictly wholesale B2B Indo-Western, stitched, and unstitched women fashion catalogue from New Market, Kolkata. No single-piece retail sale.';
  let ogType: 'website' | 'product' | 'article' = 'website';
  let ogImage = defaultOgImage;
  let ogImageAlt = `${brandName} — Wholesale Indian Indo-Western Fashion`;

  if (activeView.type === 'wholesaleInfo') {
    title = `Wholesale Terms, MOQ & Trade Info — ${brandName}`;
    description =
      'Complete wholesale buying guide, minimum order quantities (MOQ), GST invoicing, transport dispatch, and FAQs for SWARGRANI New Market Kolkata.';
    graph.push(buildFaqSchema(`${origin}/wholesale-info#faq`, HOMEPAGE_AEO_FAQS));
  } else if (activeView.type === 'home') {
    const heroProd = publishedProducts[0];
    if (heroProd?.images?.[0]) {
      const heroImg = heroProd.images[0];
      ogImage = heroImg.startsWith('data:')
        ? `${origin}/api/product-image/${encodeURIComponent(heroProd.slug)}.jpg`
        : toAbsoluteUrl(origin, heroImg);
      ogImageAlt = `${heroProd.name} — ${brandName}`;
    }

    graph.push({
      '@type': 'WebPage',
      '@id': `${origin}/#webpage`,
      url: `${origin}/`,
      name: title,
      description,
      isPartOf: { '@id': `${origin}/#website` },
      about: { '@id': `${origin}/#organization` },
      inLanguage: 'en-IN',
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', '[data-speakable="true"]'],
      },
    });

    if (publishedProducts.length > 0) {
      graph.push({
        '@type': 'ItemList',
        '@id': `${origin}/#featured-catalog`,
        name: `${brandName} Signature Collection`,
        numberOfItems: Math.min(publishedProducts.length, 12),
        itemListElement: publishedProducts.slice(0, 12).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${origin}/product/${p.slug}`,
          name: p.name,
          item: {
            '@type': 'Product',
            name: p.name,
            sku: p.sku,
            url: `${origin}/product/${p.slug}`,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: p.discountPrice,
              availability:
                p.stockQuantity > 0
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
            },
          },
        })),
      });
    }

    graph.push(buildFaqSchema(`${origin}/#faq`, HOMEPAGE_AEO_FAQS));

    // VideoObject JSON-LD for published Instagram Reels & Facebook Videos
    for (const video of publishedVideos.slice(0, 10)) {
      const parsed = parseOfficialMetaVideoUrl(video.videoUrl, video.platform);
      graph.push({
        '@type': 'VideoObject',
        '@id': `${origin}/#video-${video.id}`,
        name: video.title,
        description:
          video.description ||
          `Official ${video.platform === 'instagram' ? 'Instagram Reel' : 'Facebook Video'} showcase from ${brandName}.`,
        thumbnailUrl: [defaultOgImage],
        uploadDate: new Date(video.createdAtMs || video.updatedAtMs || Date.now()).toISOString(),
        contentUrl: parsed.canonicalUrl || video.videoUrl,
        embedUrl: parsed.embedSrc || video.videoUrl,
        publisher: { '@id': `${origin}/#organization` },
      });
    }
  } else if (activeView.type === 'product') {
    const prod = publishedProducts.find((p) => p.slug === activeView.slug);
    if (prod) {
      title = `${prod.name} — ${prod.categoryLabel} | ${brandName}`;
      description = (
        prod.subtitle ||
        `Buy ${prod.name} (${prod.fabric}, ${prod.workType}) for ₹${prod.discountPrice.toLocaleString('en-IN')} at ${brandName}. Pan-India shipping & 7-day returns.`
      ).slice(0, 158);
      ogType = 'product';
      const primaryImg = prod.images[0] || '';
      const productProxyImg = `${origin}/api/product-image/${encodeURIComponent(prod.slug)}.jpg`;
      ogImage = primaryImg.startsWith('data:')
        ? productProxyImg
        : primaryImg
          ? toAbsoluteUrl(origin, primaryImg)
          : defaultOgImage;
      ogImageAlt = `${prod.name} in ${prod.colors[0]?.name || 'Signature Hue'} — ${brandName}`;

      const prodImages = prod.images
        .filter((img) => Boolean(img && img.trim()))
        .map((img, idx) =>
          img.startsWith('data:')
            ? `${origin}/api/product-image/${encodeURIComponent(prod.slug)}/${idx}.jpg`
            : toAbsoluteUrl(origin, img)
        );

      const productNode: Record<string, unknown> = {
        '@type': 'Product',
        '@id': `${canonicalUrl}#product`,
        name: prod.name,
        sku: prod.sku,
        mpn: prod.sku,
        category: `${prod.categoryLabel} > ${prod.subcategory}`,
        material: prod.fabric,
        pattern: prod.workType,
        color: prod.colors.map((c) => c.name).join(', '),
        description: prod.description.slice(0, 500),
        image: prodImages.length > 0 ? prodImages : [defaultOgImage],
        brand: {
          '@type': 'Brand',
          name: brandName,
        },
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          priceCurrency: 'INR',
          price: prod.discountPrice,
          itemCondition: 'https://schema.org/NewCondition',
          availability:
            prod.stockQuantity > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          seller: { '@id': `${origin}/#organization` },
          hasMerchantReturnPolicy: {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'IN',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: 7,
            returnMethod: 'https://schema.org/ReturnByMail',
          },
          shippingDetails: {
            '@type': 'OfferShippingDetails',
            shippingDestination: {
              '@type': 'DefinedRegion',
              addressCountry: 'IN',
            },
            shippingRate: {
              '@type': 'MonetaryAmount',
              value:
                prod.discountPrice >= (storeSettings.freeShippingThresholdInr || 4999)
                  ? 0
                  : 199,
              currency: 'INR',
            },
            deliveryTime: {
              '@type': 'ShippingDeliveryTime',
              handlingTime: {
                '@type': 'QuantitativeValue',
                minValue: 1,
                maxValue: 2,
                unitCode: 'DAY',
              },
              transitTime: {
                '@type': 'QuantitativeValue',
                minValue: 3,
                maxValue: 7,
                unitCode: 'DAY',
              },
            },
          },
        },
      };

      if (prod.reviewCount > 0 && prod.rating > 0) {
        productNode.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: Number(prod.rating.toFixed(1)),
          reviewCount: prod.reviewCount,
          bestRating: 5,
          worstRating: 1,
        };
      }

      graph.push(productNode);
      graph.push(
        buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
          { name: 'Home', url: `${origin}/` },
          { name: prod.categoryLabel, url: `${origin}/category/${prod.category}` },
          { name: prod.name, url: canonicalUrl },
        ])
      );
      graph.push(
        buildFaqSchema(`${canonicalUrl}#faq`, buildProductAeoFaqs(prod, storeSettings))
      );
    }
  } else if (activeView.type === 'category') {
    const label = CATEGORY_TITLES[activeView.slug] || 'Luxury Collection';
    title = `${label} — Buy Online in India | ${brandName}`;
    description = `Explore ${label.toLowerCase()} in authentic Banarasi silk, Chanderi, organza, and zardozi craftsmanship with pan-India delivery & COD from ${brandName}.`.slice(
      0,
      158
    );

    const matching = publishedProducts.filter((p) => {
      if (activeView.slug === 'all') return true;
      if (activeView.slug === 'new-arrivals') return p.isNewArrival;
      if (activeView.slug === 'best-sellers') return p.bestSeller;
      return p.category === activeView.slug;
    });
    if (matching[0]?.images?.[0]) {
      ogImage = toAbsoluteUrl(origin, matching[0].images[0]);
      ogImageAlt = `${label} — ${brandName}`;
    }

    graph.push({
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#collection`,
      url: canonicalUrl,
      name: `${label} | ${brandName}`,
      description,
      isPartOf: { '@id': `${origin}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: matching.length,
        itemListElement: matching.slice(0, 16).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${origin}/product/${p.slug}`,
          name: p.name,
        })),
      },
    });
    graph.push(
      buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
        { name: 'Home', url: `${origin}/` },
        { name: label, url: canonicalUrl },
      ])
    );
    graph.push(buildFaqSchema(`${canonicalUrl}#faq`, getCategoryAeoFaqs(activeView.slug)));
  } else if (activeView.type === 'blogs') {
    title = `The ${brandName} Journal — Craftsmanship & Styling Guides`;
    description =
      'Explore editorial stories on Indo-Western cape tailoring, Banarasi and Chanderi handlooms, zardozi care, and festive wardrobe curation by SWARGRANI.';
    graph.push({
      '@type': 'Blog',
      '@id': `${canonicalUrl}#blog`,
      url: canonicalUrl,
      name: `The ${brandName} Journal`,
      description,
      publisher: { '@id': `${origin}/#organization` },
    });
    graph.push(
      buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
        { name: 'Home', url: `${origin}/` },
        { name: 'Journal', url: canonicalUrl },
      ])
    );
  } else if (activeView.type === 'blogDetail') {
    const post = publishedBlogs.find((b) => b.slug === activeView.slug);
    if (post) {
      title = `${post.title} | ${brandName} Journal`;
      description = post.excerpt.slice(0, 158);
      ogType = 'article';
      ogImage = toAbsoluteUrl(origin, post.coverImage);
      ogImageAlt = post.title;

      graph.push({
        '@type': 'BlogPosting',
        '@id': `${canonicalUrl}#article`,
        headline: post.title,
        description: post.excerpt,
        image: ogImage,
        articleSection: post.category,
        keywords: post.tags.join(', '),
        wordCount: post.content.split(/\s+/).filter(Boolean).length,
        author: { '@type': 'Person', name: post.author },
        publisher: { '@id': `${origin}/#organization` },
        datePublished: new Date(post.createdAtMs || Date.now()).toISOString(),
        dateModified: new Date(post.updatedAtMs || post.createdAtMs || Date.now()).toISOString(),
        mainEntityOfPage: canonicalUrl,
        speakable: {
          '@type': 'SpeakableSpecification',
          cssSelector: ['h1', 'article header p'],
        },
      });
      graph.push(
        buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
          { name: 'Home', url: `${origin}/` },
          { name: 'Journal', url: `${origin}/blog` },
          { name: post.title, url: canonicalUrl },
        ])
      );
    }
  } else if (activeView.type === 'about') {
    title = `About ${brandName} — Heritage Atelier & Craftsmanship`;
    description =
      'Discover SWARGRANI’s Kolkata flagship and heritage weaving partnerships across Chanderi, Varanasi, and Jaipur crafting stitched, unstitched, and Indo-Western couture.';
    graph.push({
      '@type': 'AboutPage',
      '@id': `${canonicalUrl}#about`,
      url: canonicalUrl,
      name: title,
      description,
      mainEntity: { '@id': `${origin}/#organization` },
    });
    graph.push(
      buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
        { name: 'Home', url: `${origin}/` },
        { name: 'About Us', url: canonicalUrl },
      ])
    );
  } else if (activeView.type === 'contact') {
    title = `Contact ${brandName} — Globe Shopping Mall, Kolkata Flagship & Styling`;
    description =
      'Reach SWARGRANI client concierge at Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087, +91 8479006624, or order@swargrani.com for custom tailoring, bridal styling, and order support.';
    graph.push({
      '@type': 'ContactPage',
      '@id': `${canonicalUrl}#contact`,
      url: canonicalUrl,
      name: title,
      description,
      mainEntity: { '@id': `${origin}/#store` },
    });
    graph.push(
      buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
        { name: 'Home', url: `${origin}/` },
        { name: 'Contact Us', url: canonicalUrl },
      ])
    );
  } else if (activeView.type === 'policy') {
    const policyTitles: Record<string, { title: string; description: string }> = {
      privacy: {
        title: `Privacy Policy — ${brandName}`,
        description: `How ${brandName} protects wholesale buyer contact records, GST details, and payment security.`,
      },
      terms: {
        title: `Wholesale Terms & Conditions — ${brandName}`,
        description: `B2B wholesale ordering terms, INR GST-inclusive pricing, MOQ guidelines, and cancellations for ${brandName}.`,
      },
      shipping: {
        title: `Shipping & Dispatch Policy — ${brandName}`,
        description: `Pan-India insured wholesale shipping rates (Free above ₹${storeSettings.freeShippingThresholdInr || 4999}, flat ₹${storeSettings.flatShippingFeeInr || 250} below) and dispatch timelines.`,
      },
      returns: {
        title: `Returns & Trade Claims Policy — ${brandName}`,
        description: `7-day exchange and quality claim policy for unworn wholesale lots with original tags and invoice copy.`,
      },
    };
    const meta = policyTitles[activeView.topic] || policyTitles.terms;
    title = meta.title;
    description = meta.description;
    graph.push({
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#policy`,
      url: canonicalUrl,
      name: title,
      description,
      isPartOf: { '@id': `${origin}/#website` },
      about: { '@id': `${origin}/#organization` },
      inLanguage: 'en-IN',
    });
    graph.push(
      buildBreadcrumbSchema(`${canonicalUrl}#breadcrumb`, [
        { name: 'Home', url: `${origin}/` },
        { name: title.replace(` — ${brandName}`, ''), url: canonicalUrl },
      ])
    );
  }

  return {
    title,
    description,
    canonicalUrl: isNoIndex ? `${origin}/` : canonicalUrl,
    ogType,
    ogImage,
    ogImageAlt,
    isNoIndex,
    jsonLdGraph: {
      '@context': 'https://schema.org',
      '@graph': graph,
    },
  };
}
