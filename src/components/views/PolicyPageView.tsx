import React from 'react';
import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PolicyTopic } from '../../types/store';

const POLICY_DETAILS: Record<
  PolicyTopic,
  { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }
> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How SWARGRANI.com protects your business and contact details',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'SWARGRANI collects only the name, phone number, email address, GST details (optional), and delivery address required to fulfil wholesale orders, issue invoices, and send order notifications. We never sell or rent customer data to third parties.',
      },
      {
        heading: 'Payment & Account Security',
        body: 'Online payments are processed securely through PCI-DSS compliant encrypted gateways (Razorpay). SWARGRANI never stores your raw card numbers, CVV, or banking passwords.',
      },
      {
        heading: 'Contact for Privacy Requests',
        body: 'To request updates or deletion of your stored profile or order contact records, email order@swargrani.com or reach our Kolkata trade desk.',
      },
    ],
  },
  terms: {
    title: 'Wholesale Terms & Conditions',
    subtitle: 'SWARGRANI.com B2B Trade & Ordering Guidelines',
    sections: [
      {
        heading: 'Wholesale-Only Supply',
        body: 'SWARGRANI.com operates as a wholesale B2B platform with no single-piece retail sales. Orders must meet each lot’s stated minimum order quantity (MOQ) and set pack multiples.',
      },
      {
        heading: 'Pricing, GST & Billing',
        body: 'All prices displayed on SWARGRANI.com are in Indian Rupees (INR) and are inclusive of applicable Indian apparel GST (CGST/SGST/IGST). Official GST invoices are provided with dispatched orders.',
      },
      {
        heading: 'Craftsmanship & Cancellations',
        body: 'Handwoven textiles and hand-embroidered ensembles may carry subtle artisanal variations. Pre-shipment cancellations automatically restock reserved inventory.',
      },
    ],
  },
  shipping: {
    title: 'Shipping & Dispatch Policy',
    subtitle: 'Insured Pan-India Wholesale Courier & Transport Dispatch',
    sections: [
      {
        heading: 'Dispatch Timelines',
        body: 'Ready-to-wear Stitched Suits and Unstitched Dress Materials generally dispatch within 2–4 business days from Kolkata. Designer embroidered lots dispatch within 3–5 business days after quality inspection.',
      },
      {
        heading: 'Shipping Rates & Thresholds',
        body: 'Orders above ₹4,999 qualify for complimentary insured express delivery across India. Orders below ₹4,999 carry a flat ₹250 insured courier charge. Cash on Delivery (COD) is available on eligible orders up to ₹50,000.',
      },
    ],
  },
  returns: {
    title: 'Returns & Trade Claims Policy',
    subtitle: '7-Day Exchange & Quality Claim Assurance',
    sections: [
      {
        heading: 'Eligibility',
        body: 'Unworn, unwashed wholesale lots with original tags, intact packaging, and invoice copy are eligible for size exchange or defect claim review within 7 days of delivery.',
      },
      {
        heading: 'Submitting a Claim',
        body: 'Submit return requests directly from your account dashboard with supporting photos, or contact our trade desk for assistance.',
      },
    ],
  },
};

export const PolicyPageView: React.FC<{ topic: PolicyTopic }> = ({ topic }) => {
  const {
    storeSettings,
    navigateToHome,
    navigateToAbout,
    navigateToContact,
    navigateToPolicy,
  } = useStore();

  const base = POLICY_DETAILS[topic];
  const dynamicSummaryMap: Partial<Record<PolicyTopic, string>> = {
    shipping: `Orders above ₹${storeSettings.freeShippingThresholdInr.toLocaleString('en-IN')} qualify for complimentary insured express delivery across India. Orders below carry a flat ₹${storeSettings.flatShippingFeeInr} courier charge. Courier Partners: ${storeSettings.courierPartners.join(', ')}.`,
    returns: storeSettings.returnPolicyText,
    privacy: storeSettings.privacyPolicyText,
    terms: storeSettings.termsText,
  };
  const dynamicSummary = dynamicSummaryMap[topic];

  const policyLinks: Array<{ topic: PolicyTopic; label: string; href: string }> = [
    { topic: 'shipping', label: 'Shipping Policy', href: '/shipping' },
    { topic: 'returns', label: 'Returns Policy', href: '/returns' },
    { topic: 'privacy', label: 'Privacy Policy', href: '/privacy' },
    { topic: 'terms', label: 'Terms & Conditions', href: '/terms' },
  ];

  const handleSpaLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, action: () => void) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      action();
    }
  };

  return (
    <section className="bg-[#FAF7F2] py-10 sm:py-14 lg:py-16 border-b border-[#E5DACB]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
        <a
          href="/"
          onClick={(e) => handleSpaLinkClick(e, navigateToHome)}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5A1424] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Catalogue</span>
        </a>

        <header className="space-y-3 border-b border-[#E5DACB] pb-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#5A1424]">
            <ShieldCheck className="w-4 h-4 text-[#C8A464]" />
            <span>SWARGRANI Trade Policies</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1718]">
            {base.title}
          </h1>
          <p className="text-sm sm:text-base text-[#554749]">{base.subtitle}</p>
        </header>

        <nav aria-label="Policy navigation" className="flex flex-wrap gap-2">
          {policyLinks.map((item) => {
            const active = item.topic === topic;
            return (
              <a
                key={item.topic}
                href={item.href}
                onClick={(e) => handleSpaLinkClick(e, () => navigateToPolicy(item.topic))}
                className={`px-3.5 py-2 rounded-md border text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#5A1424] text-[#FAF7F2] border-[#5A1424]'
                    : 'bg-white text-[#1F1718] border-[#E5DACB] hover:border-[#5A1424]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="bg-white border border-[#E5DACB] rounded-xl p-6 sm:p-8 space-y-6">
          {dynamicSummary && (
            <div className="p-4 rounded-lg bg-[#F3EDE2]/70 border border-[#E5DACB] space-y-1.5">
              <h2 className="text-sm font-semibold text-[#5A1424]">Active Policy Summary</h2>
              <p className="text-sm text-[#3B2E30] leading-relaxed">{dynamicSummary}</p>
            </div>
          )}

          {base.sections.map((section) => (
            <section key={section.heading} className="space-y-1.5">
              <h2 className="font-serif text-xl font-semibold text-[#1F1718]">{section.heading}</h2>
              <p className="text-sm text-[#3B2E30] leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>

        <footer className="rounded-xl bg-[#F3EDE2]/65 border border-[#E5DACB] p-5 sm:p-6 space-y-3 text-sm text-[#3B2E30]">
          <p className="font-semibold text-[#1F1718]">Need Assistance?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
            <a
              href={`mailto:${storeSettings.supportEmail}`}
              className="inline-flex items-center gap-2 hover:text-[#5A1424]"
            >
              <Mail className="w-4 h-4 text-[#5A1424] shrink-0" />
              <span>{storeSettings.supportEmail}</span>
            </a>
            <a
              href={`tel:${storeSettings.supportPhone.replace(/[^+\d]/g, '')}`}
              className="inline-flex items-center gap-2 hover:text-[#5A1424]"
            >
              <Phone className="w-4 h-4 text-[#5A1424] shrink-0" />
              <span>{storeSettings.supportPhone}</span>
            </a>
          </div>
          <p className="inline-flex items-start gap-2 text-xs sm:text-sm text-[#554749]">
            <MapPin className="w-4 h-4 text-[#5A1424] shrink-0 mt-0.5" />
            <span>{storeSettings.businessAddress}</span>
          </p>
          <div className="pt-2 flex flex-wrap gap-4 text-xs font-semibold text-[#5A1424]">
            <a
              href="/about"
              onClick={(e) => handleSpaLinkClick(e, navigateToAbout)}
              className="hover:underline"
            >
              About SWARGRANI
            </a>
            <a
              href="/contact"
              onClick={(e) => handleSpaLinkClick(e, navigateToContact)}
              className="hover:underline"
            >
              Contact Trade Desk
            </a>
          </div>
        </footer>
      </div>
    </section>
  );
};
