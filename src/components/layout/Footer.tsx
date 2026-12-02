import React from 'react';
import { Instagram, Mail, MapPin, Phone, Globe } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PWAInstallButton } from '../pwa/PWAInstallComponents';

export const Footer: React.FC = () => {
  const {
    navigateToHome,
    navigateToCategory,
    navigateToBlogs,
    navigateToAbout,
    navigateToContact,
    navigateToDashboard,
    navigateToAdmin,
    navigateToAdminLogin,
    userProfile,
    storeSettings,
    setActivePolicy,
    showToast,
  } = useStore();

  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#230B12] text-[#FAF7F2] border-t border-[#3E1822]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <button
              type="button"
              onClick={navigateToHome}
              className="font-serif text-3xl font-semibold tracking-[0.14em] text-[#FAF7F2] hover:text-[#E2CCA2] transition-colors"
            >
              {storeSettings.brandName}
            </button>
            <p className="text-sm text-[#E9DFD0]/85 leading-relaxed max-w-sm">
              {storeSettings.tagline}. {storeSettings.brandName} celebrates Indian heritage looms and contemporary
              Indo-Western tailoring—crafted for women who wear grace effortlessly.
            </p>
            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                aria-label="SWARGRANI on Instagram"
                onClick={() =>
                  showToast('Follow @swargrani.atelier for daily lookbook stories.', 'info')
                }
                className="w-10 h-10 rounded-full border border-[#C8A464]/40 flex items-center justify-center text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="SWARGRANI Online Boutique"
                onClick={() =>
                  showToast('You are visiting SWARGRANI.com — Official Luxury Storefront.', 'info')
                }
                className="w-10 h-10 rounded-full border border-[#C8A464]/40 flex items-center justify-center text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors"
              >
                <Globe className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Email SWARGRANI Concierge"
                onClick={navigateToContact}
                className="w-10 h-10 rounded-full border border-[#C8A464]/40 flex items-center justify-center text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors"
              >
                <Mail className="w-4 h-4" />
              </button>
            </div>
            <div className="pt-2">
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          {/* Collections */}
          <div className="lg:col-span-2 space-y-3.5">
            <h3 className="font-serif text-lg font-semibold text-[#E2CCA2]">Collections</h3>
            <ul className="space-y-2.5 text-sm text-[#E9DFD0]/80">
              <li>
                <button
                  type="button"
                  onClick={() => navigateToCategory('stitched-suits')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Stitched Suits
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateToCategory('unstitched-suits')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Unstitched Suits
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateToCategory('indo-western')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Indo-Western
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateToCategory('designer-suits')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Designer Suits
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateToCategory('festive-collection')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Festive Collection
                </button>
              </li>
            </ul>
          </div>

          {/* About & Policies */}
          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-serif text-lg font-semibold text-[#E2CCA2]">
              Client Care & Policies
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E9DFD0]/80">
              <li>
                <button
                  type="button"
                  onClick={() => navigateToDashboard('tracking')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  My Account & Order Tracking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={navigateToAbout}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  About SWARGRANI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={navigateToBlogs}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  The SWARGRANI Journal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('shipping')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Shipping Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('returns')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Returns & Exchanges
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('privacy')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActivePolicy('terms')}
                  className="hover:text-[#FAF7F2] transition-colors"
                >
                  Terms & Conditions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => (userProfile.isAdmin ? navigateToAdmin() : navigateToAdminLogin())}
                  className="text-[#E2CCA2] hover:text-[#FAF7F2] transition-colors"
                >
                  Admin Store Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Contact Information */}
          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-serif text-lg font-semibold text-[#E2CCA2]">Customer Support</h3>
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
                <MapPin className="w-4 h-4 text-[#C8A464] shrink-0 mt-0.5" />
                <span>{storeSettings.businessAddress}</span>
              </div>
              <button
                type="button"
                onClick={navigateToContact}
                className="inline-block mt-1 text-xs font-medium tracking-wider uppercase text-[#E2CCA2] border-b border-[#C8A464] pb-0.5 hover:text-[#FAF7F2] transition-colors"
              >
                Book Styling Consultation
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-14 pt-8 border-t border-[#3E1822] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E9DFD0]/65">
          <p>© {currentYear} SWARGRANI.com. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>Handcrafted Indo-Western Couture · Pan-India &amp; Worldwide Delivery</span>
            <a
              href="/sitemap_index.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#E2CCA2]/80 hover:text-[#FAF7F2] underline underline-offset-4"
            >
              XML Sitemap
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
