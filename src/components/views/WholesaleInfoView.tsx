import React from 'react';
import {
  ArrowLeft,
  Building2,
  FileSpreadsheet,
  PackageCheck,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { HOMEPAGE_AEO_FAQS } from '../../data/aeoContent';
import { NewsletterSection } from '../home/NewsletterSection';
import { TestimonialsSection } from '../home/TestimonialsSection';
import { WhySwargraniSection } from '../home/WhySwargraniSection';
import { AeoFaqSection } from '../seo/AeoFaqSection';

export const WholesaleInfoView: React.FC = () => {
  const { navigateToHome, navigateToContact, storeSettings } = useStore();
  const { t } = useLanguage();

  const tradeRules = [
    {
      icon: ShieldAlert,
      title: 'Strictly Wholesale Only — No Single-Piece Sale',
      detail:
        'SWARGRANI.com supplies exclusively to boutiques, retail showrooms, resellers, and textile distributors. Single-piece retail checkout is permanently disabled.',
    },
    {
      icon: PackageCheck,
      title: 'Minimum Order Quantity (MOQ) & Set Increments',
      detail:
        'Each design carries a clearly listed MOQ (typically 4 pieces per set/catalogue) and orders increment strictly in wholesale packs.',
    },
    {
      icon: FileSpreadsheet,
      title: 'GST Tax Invoice & Business Billing',
      detail:
        'Enter your Shop/Boutique Name and optional GSTIN at checkout to receive a compliant HSN-coded GST Tax Invoice (5% / 12%) for input tax credit.',
    },
    {
      icon: Truck,
      title: 'Pan-India Transport & Parcel Dispatch',
      detail:
        `Dispatched directly from our New Market, Kolkata (${storeSettings.businessAddress}) wholesale hub via insured courier and transport bilti.`,
    },
  ];

  return (
    <div className="bg-[#FAF7F2]">
      {/* Dedicated Wholesale Information Page Header */}
      <section className="bg-[#230B12] text-[#FAF7F2] border-b border-[#3E1822]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-5">
          <button
            type="button"
            onClick={navigateToHome}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#E2CCA2] hover:text-[#FAF7F2] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backToAllProducts')}</span>
          </button>

          <div className="max-w-3xl space-y-3">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E2CCA2]">
              {t('infoPageEyebrow')}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-semibold leading-tight text-[#FAF7F2]">
              {t('infoPageTitle')}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#E9DFD0]/85 leading-relaxed">
              {t('infoPageSubtitle')}
            </p>
          </div>
        </div>
      </section>

      {/* Wholesale B2B Rules Grid */}
      <section className="py-12 sm:py-16 border-b border-[#E5DACB]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {tradeRules.map((rule) => {
              const Icon = rule.icon;
              return (
                <div
                  key={rule.title}
                  className="p-6 rounded-xl bg-white border border-[#E5DACB] space-y-3"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#F3EDE2] text-[#5A1424] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-[#1F1718] leading-snug">
                    {rule.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#554749] leading-relaxed">{rule.detail}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 p-6 rounded-xl bg-[#F3EDE2]/75 border border-[#C8A464]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Building2 className="w-5 h-5 text-[#5A1424] shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-[#3B2E30]">
                <p className="font-semibold text-[#1F1718]">
                  Bulk Catalogue Rate Sheets &amp; New Market Showroom Visits
                </p>
                <p className="text-[#554749] mt-0.5">
                  {storeSettings.businessAddress} · {storeSettings.supportPhone} ·{' '}
                  {storeSettings.supportEmail}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                onClick={navigateToHome}
                className="min-h-[42px] px-5 py-2 rounded-md bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                {t('backToAllProducts')}
              </button>
              <button
                type="button"
                onClick={navigateToContact}
                className="min-h-[42px] px-5 py-2 rounded-md border border-[#5A1424]/40 hover:border-[#5A1424] text-[#5A1424] text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                {t('navContact')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Moved Brand Heritage, Testimonials, AEO FAQs & Newsletter Sections */}
      <WhySwargraniSection />
      <TestimonialsSection />
      <AeoFaqSection
        eyebrow="Wholesale & Trade FAQs"
        heading="Everything to Know About SWARGRANI Wholesale"
        intro="Clear answers on our New Market Kolkata wholesale hub, minimum order quantities, stitched & unstitched sets, GST billing, and pan-India dispatch."
        faqs={HOMEPAGE_AEO_FAQS}
        showQuickFacts
      />
      <NewsletterSection />
    </div>
  );
};
