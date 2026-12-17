import { CategorySlug, Product, StoreSettings } from '../types/store';

export interface AeoFaqItem {
  question: string;
  answer: string;
}

export const HOMEPAGE_AEO_FAQS: AeoFaqItem[] = [
  {
    question: 'What is SWARGRANI.com known for?',
    answer:
      'SWARGRANI is a luxury Indian women’s fashion house headquartered at Globe Shopping Mall, 7E, Nellie Sen Gupta Sarani, Shop No. 142, 1st Floor, Kolkata - 700087. We craft ready-to-wear stitched suits, heirloom unstitched Banarasi and Chanderi dress materials, and contemporary Indo-Western fusion ensembles finished with authentic handloom weaves and artisan zardozi embroidery.',
  },
  {
    question: 'What is the difference between Stitched Suits, Unstitched Suits, and Indo-Western sets at SWARGRANI?',
    answer:
      'Stitched Suits are ready-to-wear Anarkali, Palazzo, Sharara, and Straight-Cut sets tailored in sizes XS to XXL. Unstitched Suits provide 2-piece or 3-piece designer kurta, bottom, and dupatta fabrics for custom tailoring. Indo-Western sets blend draped capes, jackets, and structured kurtas for modern festive and wedding styling.',
  },
  {
    question: 'Does SWARGRANI offer custom tailoring and bespoke sizing?',
    answer:
      'Yes. Select couture stitched suits and Indo-Western sets include custom-size enquiry support directly from the product page. Our Kolkata atelier stylists also assist with custom measurements and bridal trousseau fittings via +91 8479006624 or order@swargrani.com.',
  },
  {
    question: 'Does SWARGRANI ship across India and support Cash on Delivery (COD)?',
    answer:
      'Yes. SWARGRANI provides insured pan-India delivery with complimentary shipping on orders above ₹4,999. Customers can pay securely via Razorpay (UPI, Credit & Debit Cards, Net Banking, Wallets) or choose Cash on Delivery (COD) for eligible orders up to ₹50,000.',
  },
  {
    question: 'What is SWARGRANI’s return and size exchange policy?',
    answer:
      'Unworn, unwashed garments with original SWARGRANI atelier tags intact are eligible for hassle-free size exchange or return within 7 days of delivery. Return requests can be raised directly from your Customer Dashboard, with refunds credited back to your original payment source.',
  },
  {
    question: 'How should I care for SWARGRANI Banarasi silk, Chanderi, and hand-embroidered ensembles?',
    answer:
      'To preserve zari lustre, zardozi motifs, and handloom texture, we recommend professional dry cleaning for all silk, Banarasi, organza, and embroidered ensembles. Store garments wrapped in breathable muslin cloth away from direct sunlight and moisture.',
  },
];

export function getCategoryAeoFaqs(slug: CategorySlug): AeoFaqItem[] {
  switch (slug) {
    case 'stitched-suits':
      return [
        {
          question: 'What sizes are available in SWARGRANI Stitched Suits?',
          answer:
            'SWARGRANI ready-to-wear stitched suits are tailored across standard Indian boutique sizes XS, S, M, L, XL, and XXL, with detailed chest, waist, hip, and length guides on every product page.',
        },
        {
          question: 'Which stitched suit silhouettes can I shop at SWARGRANI?',
          answer:
            'Our stitched collection spans flared Anarkali suits, fluid Palazzo suits, embroidered Sharara suits, tailored Straight-Cut kurta sets, evening Party Wear, and handcrafted Designer Suits.',
        },
        {
          question: 'Are stitched suits lined for all-day festive comfort?',
          answer:
            'Yes. SWARGRANI stitched suits use breathable cotton-voile or mulmul linings paired with artisan outer textiles so garments drape effortlessly through long celebrations.',
        },
      ];
    case 'unstitched-suits':
      return [
        {
          question: 'What fabric lengths are included in SWARGRANI Unstitched Suit sets?',
          answer:
            'Standard 3-piece unstitched dress materials typically include 2.5 metres for the kurta top, 2.5 metres for the bottom/salwar, and a 2.25–2.5 metre coordinated dupatta—sufficient for straight-cut, palazzo, or A-line tailoring.',
        },
        {
          question: 'Which fabrics are featured in SWARGRANI Unstitched Dress Materials?',
          answer:
            'We curate authentic handloom Banarasi silk, Chanderi silk-cotton, pure cotton dress materials, airy chiffon, fluid georgette, organza, and richly embroidered festive fabrics.',
        },
        {
          question: 'Can unstitched suits be tailored to plus sizes or custom necklines?',
          answer:
            'Yes. Unstitched dress materials allow your tailor to customize sleeve lengths, neckline depth, and silhouette fit to your exact measurements with generous fabric yardage.',
        },
      ];
    case 'indo-western':
      return [
        {
          question: 'What makes SWARGRANI Indo-Western sets ideal for weddings and receptions?',
          answer:
            'Our Indo-Western collection pairs contemporary silhouettes—such as draped capes, tailored longline jackets, and sculpted corseted kurtas—with heritage Indian zardozi, resham, and gota patti handwork.',
        },
        {
          question: 'How do I style Indo-Western fusion outfits for sangeet or cocktail nights?',
          answer:
            'Pair cape-draped Indo-Western sets with statement chandbalis or polki drops and metallic block heels; the sculpted layering removes the need to manage a loose dupatta during evening celebrations.',
        },
        {
          question: 'Are custom measurements supported for Indo-Western couture pieces?',
          answer:
            'Yes. Eligible Indo-Western designer sets feature a Custom-Size Enquiry option on the product page so our Kolkata atelier can coordinate tailored fit guidance.',
        },
      ];
    default:
      return [
        {
          question: 'How fast does SWARGRANI dispatch online orders across India?',
          answer:
            'Ready-to-ship ensembles are quality-checked and dispatched within 24–48 business hours from Kolkata, with standard insured delivery taking 3–7 business days across major Indian PIN codes.',
        },
        {
          question: 'Can I check PIN code delivery availability before ordering?',
          answer:
            'Yes. Every SWARGRANI product page includes an instant 6-digit Indian PIN code serviceability and estimated delivery date checker before you proceed to checkout.',
        },
        {
          question: 'Are SWARGRANI prices inclusive of authentic craft verification?',
          answer:
            'Yes. Every ensemble undergoes a multi-point fabric, weave, and embroidery inspection at our New Market, Kolkata atelier prior to sealed luxury packaging.',
        },
      ];
  }
}

export function buildProductAeoFaqs(
  product: Product,
  storeSettings: StoreSettings
): AeoFaqItem[] {
  const isUnstitched = product.productType === 'Unstitched';
  const threshold = storeSettings.freeShippingThresholdInr || 4999;
  const qualifiesFreeShipping = product.discountPrice >= threshold;

  return [
    {
      question: `What fabric and craftsmanship are used in the ${product.name}?`,
      answer: `${product.name} (SKU: ${product.sku}) is crafted in ${product.fabric} featuring ${product.workType} detailing, designed especially for ${product.occasion} occasions. Recommended care: ${product.specifications.care || 'Dry Clean Only'}.`,
    },
    {
      question: isUnstitched
        ? `What pieces and fabric lengths are included with ${product.name}?`
        : `What sizes and tailoring options are available for ${product.name}?`,
      answer: isUnstitched
        ? `${product.name} is an unstitched ${product.subcategory.toLowerCase()} set (${product.specifications.fabricLength || '2.5m Top, 2.5m Bottom, 2.25m Dupatta'}) ready to be tailored to your custom fit and preferred neckline.`
        : `${product.name} is a ready-to-wear stitched ${product.subcategory.toLowerCase()} available in sizes ${product.sizes.join(', ')}.${
            product.specifications.customTailoringSupported
              ? ' Custom tailoring measurement enquiries are also supported by our Kolkata atelier.'
              : ''
          }`,
    },
    {
      question: `Is Cash on Delivery (COD) and free shipping available for ${product.name}?`,
      answer: `${
        qualifiesFreeShipping
          ? `Yes, at ₹${product.discountPrice.toLocaleString('en-IN')}, ${product.name} qualifies for complimentary insured pan-India shipping.`
          : `Standard pan-India insured delivery applies (complimentary on orders above ₹${threshold.toLocaleString('en-IN')}).`
      } Online Razorpay payments (UPI, Cards, Net Banking) ${
        storeSettings.codEnabled !== false
          ? 'and Cash on Delivery (COD) are both supported.'
          : 'are supported.'
      }`,
    },
    {
      question: `Can I return or exchange ${product.name} if the fit is not right?`,
      answer: `Yes. Unworn ensembles with original SWARGRANI atelier tags intact are eligible for size exchange or return within 7 days of delivery. Contact ${storeSettings.supportEmail} or ${storeSettings.supportPhone} for concierge assistance.`,
    },
  ];
}
