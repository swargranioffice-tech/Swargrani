import React from 'react';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';
import { PWAInstallButton } from '../pwa/PWAInstallComponents';
import { BrandLogo } from '../ui/BrandLogo';

export const Footer: React.FC = () => {
  const {
    navigateToHome,
    navigateToWholesaleInfo,
    navigateToCategory,
    navigateToBlogs,
    navigateToAbout,
    navigateToContact,
    navigateToPolicy,
    navigateToDashboard,
    navigateToAdmin,
    navigateToAdminLogin,
    userProfile,
    storeSettings,
  } = useStore();
  const { lang, t } = useLanguage();

  const currentYear = new Date().getFullYear();

  const handleSpaLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, action: () => void) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      action();
    }
  };

  return (
    <footer className="w-full max-w-full overflow-x-clip bg-[#230B12] text-[#FAF7F2] border-t border-[#3E1822]">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <a
              href="/"
              onClick={(e) => handleSpaLinkClick(e, navigateToHome)}
              aria-label={`${lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName')}.com Home`}
              className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2CCA2] rounded-sm"
            >
              <BrandLogo
                brandName={lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName')}
                lang={lang}
                theme="dark"
                size="lg"
                logoUrl={storeSettings.logoUrl}
              />
            </a>
            <p className="text-sm text-[#E9DFD0]/85 leading-relaxed max-w-sm">
              {t('footerWholesaleNotice')}. Direct New Market, Kolkata B2B wholesale supply of
              stitched suits, unstitched dress materials, and Indo-Western sets.
            </p>
            <div className="pt-1 flex items-center gap-3">
              <a
                href={storeSettings.instagramUrl || 'https://instagram.com/swargrani'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="SWARGRANI on Instagram"
                className="w-10 h-10 rounded-full border border-[#C8A464]/40 flex items-center justify-center text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="/contact"
                aria-label="Contact Wholesale Desk"
                onClick={(e) => handleSpaLinkClick(e, navigateToContact)}
                className="w-10 h-10 rounded-full border border-[#C8A464]/40 flex items-center justify-center text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
            <div className="pt-2">
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          {/* Wholesale Categories */}
          <div className="lg:col-span-2 space-y-3.5">
            <h3 className="font-serif text-lg font-semibold text-[#E2CCA2]">
              {t('footerCollections')}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E9DFD0]/80">
              <li>
                <a
                  href="/"
                  onClick={(e) => handleSpaLinkClick(e, navigateToHome)}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('navProducts')}
                </a>
              </li>
              <li>
                <a
                  href="/category/stitched-suits"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToCategory('stitched-suits'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('catStitched')}
                </a>
              </li>
              <li>
                <a
                  href="/category/unstitched-suits"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToCategory('unstitched-suits'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('catUnstitched')}
                </a>
              </li>
              <li>
                <a
                  href="/category/indo-western"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToCategory('indo-western'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('catIndoWestern')}
                </a>
              </li>
              <li>
                <a
                  href="/collections/designer-suits"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToCategory('designer-suits'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('catDesigner')}
                </a>
              </li>
            </ul>
          </div>

          {/* Separate Information Pages & Policies */}
          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-serif text-lg font-semibold text-[#E2CCA2]">
              {t('footerInfoPages')}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E9DFD0]/80">
              <li>
                <a
                  href="/wholesale-info"
                  onClick={(e) => handleSpaLinkClick(e, navigateToWholesaleInfo)}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('navWholesaleInfo')}
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => handleSpaLinkClick(e, navigateToAbout)}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('navAbout')}
                </a>
              </li>
              <li>
                <a
                  href="/blog"
                  onClick={(e) => handleSpaLinkClick(e, navigateToBlogs)}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('navJournal')}
                </a>
              </li>
              <li>
                <a
                  href="/dashboard"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToDashboard('tracking'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {t('navOrders')}
                </a>
              </li>
              <li>
                <a
                  href="/shipping"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToPolicy('shipping'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Shipping &amp; Dispatch Policy
                </a>
              </li>
              <li>
                <a
                  href="/returns"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToPolicy('returns'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Returns &amp; Trade Claims
                </a>
              </li>
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToPolicy('privacy'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => handleSpaLinkClick(e, () => navigateToPolicy('terms'))}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Wholesale Terms &amp; Conditions
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => (userProfile.isAdmin ? navigateToAdmin() : navigateToAdminLogin())}
                  className="text-[#E2CCA2] hover:text-[#FAF7F2] transition-colors"
                >
                  {t('navAdmin')}
                </button>
              </li>
            </ul>
          </div>

          {/* New Market Trade Desk Contact */}
          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-serif text-lg font-semibold text-[#E2CCA2]">
              {t('footerSupport')}
            </h3>
            <div className="space-y-3 text-sm text-[#E9DFD0]/85">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                <a
                  href={`mailto:${storeSettings.supportEmail}`}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  {storeSettings.supportEmail}
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                <a
                  href={`tel:${storeSettings.supportPhone.replace(/\s+/g, '')}`}
                  className="tabular-nums hover:text-[#FAF7F2] transition-colors"
                >
                  {storeSettings.supportPhone} (Mon–Sat, 10 AM – 7 PM IST)
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#E2CCA2] font-medium">Landline: </span>
                  <a
                    href="tel:+913346436130"
                    className="tabular-nums font-medium text-[#FAF7F2] hover:text-[#E2CCA2] transition-colors"
                  >
                    033-4643-6130
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div>
                    <span className="text-[#E2CCA2] font-medium">Emergency Call: </span>
                    <a
                      href="tel:+916290465115"
                      className="tabular-nums font-medium text-[#FAF7F2] hover:text-[#E2CCA2] transition-colors"
                    >
                      6290465115
                    </a>
                  </div>
                  <p className="text-xs text-[#E9DFD0]/70 leading-snug">
                    (Note: Please call on Primary number first, then this number)
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                <span>{storeSettings.businessAddress}</span>
              </div>
              <a
                href="/contact"
                onClick={(e) => handleSpaLinkClick(e, navigateToContact)}
                className="inline-block mt-1 text-xs font-medium tracking-wider uppercase text-[#E2CCA2] border-b border-[#C8A464] pb-0.5 hover:text-[#FAF7F2] transition-colors"
              >
                {t('navContact')}
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-10 sm:mt-12 pt-6 sm:pt-7 border-t border-[#3E1822] flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 text-xs text-center sm:text-left text-[#E9DFD0]/70">
          <p>© {currentYear} SWARGRANI.com. All rights reserved.</p>
          <span className="max-w-full break-words">{t('footerWholesaleNotice')}</span>
        </div>
      </div>
    </footer>
  );
};
