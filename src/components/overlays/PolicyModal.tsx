import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PolicyTopic } from '../../types/store';

const POLICY_CONTENT: Record<
  PolicyTopic,
  { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }
> = {
  shipping: {
    title: 'Shipping Policy',
    subtitle: 'Insured Pan-India & International Couture Dispatch',
    sections: [
      {
        heading: 'Dispatch Timelines',
        body: 'Ready-to-wear Stitched Suits and Unstitched Dress Materials ship within 2–4 business days. Hand-embroidered Designer Couture pieces dispatch within 3–5 business days after atelier quality inspection.',
      },
      {
        heading: 'Complimentary Shipping',
        body: 'Orders above ₹4,999 qualify for complimentary insured express delivery across India. Orders below ₹4,999 carry a flat ₹250 insured courier charge.',
      },
    ],
  },
  returns: {
    title: 'Returns & Exchanges',
    subtitle: '7-Day Hassle-Free Size Exchange & Return Assurance',
    sections: [
      {
        heading: 'Eligibility',
        body: 'Unworn ensembles with original tags, untouched zari borders, and keepsake packaging may be exchanged for size or returned within 7 days of delivery.',
      },
      {
        heading: 'Custom & Altered Pieces',
        body: 'Bespoke stitched orders tailored to custom body measurements are eligible for complimentary studio alterations rather than standard returns.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Respecting Your Patron Privacy',
    sections: [
      {
        heading: 'Data Protection',
        body: 'SWARGRANI collects only the contact and shipping details needed to fulfill orders, personalise sizing assistance, and send requested lookbook updates. We never sell or rent patron records.',
      },
      {
        heading: 'Payment Security',
        body: 'All future online transactions are processed via PCI-DSS compliant encrypted gateways without storing raw card credentials.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'SWARGRANI.com Storefront Guidelines',
    sections: [
      {
        heading: 'Craftsmanship Variance',
        body: 'Because many SWARGRANI textiles are handwoven on traditional looms and hand-embroidered, subtle irregularities in slub texture or zari sheen are hallmarks of authentic artistry.',
      },
      {
        heading: 'Pricing & Taxes',
        body: 'All prices listed on SWARGRANI.com are in Indian Rupees (INR) and are inclusive of applicable GST.',
      },
    ],
  },
};

export const PolicyModal: React.FC = () => {
  const { activePolicy, setActivePolicy, storeSettings } = useStore();
  if (!activePolicy) return null;

  const base = POLICY_CONTENT[activePolicy];
  const dynamicBodyMap: Partial<Record<PolicyTopic, string>> = {
    shipping: `Orders above ₹${storeSettings.freeShippingThresholdInr.toLocaleString('en-IN')} qualify for complimentary insured express delivery across India. Orders below carry a flat ₹${storeSettings.flatShippingFeeInr} courier charge. Courier Partners: ${storeSettings.courierPartners.join(', ')}.`,
    returns: storeSettings.returnPolicyText,
    privacy: storeSettings.privacyPolicyText,
    terms: storeSettings.termsText,
  };
  const customOverride = dynamicBodyMap[activePolicy];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setActivePolicy(null)}
          className="fixed inset-0 bg-[#1F1718]/50 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          role="dialog"
          aria-modal="true"
          aria-label={base.title}
          className="relative z-10 w-full max-w-lg bg-[#FAF7F2] border border-[#C8A464]/50 rounded-xl shadow-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5DACB]">
            <div>
              <h2 className="font-serif text-3xl font-semibold text-[#1F1718]">{base.title}</h2>
              <p className="text-xs text-[#6B5D5F] mt-1">{base.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePolicy(null)}
              aria-label="Close policy dialog"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F1718] hover:bg-[#F3EDE2]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {customOverride && (
              <div className="space-y-1 p-3.5 rounded-lg bg-[#F3EDE2]/60 border border-[#E5DACB]">
                <h3 className="text-sm font-semibold text-[#5A1424]">Active Policy Summary</h3>
                <p className="text-sm text-[#3B2E30] leading-relaxed">{customOverride}</p>
              </div>
            )}
            {base.sections.map((sec) => (
              <div key={sec.heading} className="space-y-1">
                <h3 className="text-sm font-semibold text-[#5A1424]">{sec.heading}</h3>
                <p className="text-sm text-[#3B2E30] leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActivePolicy(null)}
            className="w-full min-h-[42px] px-5 py-2.5 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold tracking-wider uppercase rounded-md"
          >
            Close
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
