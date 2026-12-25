import React, { useState } from 'react';
import {
  Boxes,
  Clock,
  Globe,
  Lock,
  MessageCircle,
  Phone,
  Power,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { SUPPORTED_LANGUAGES, LanguagePreference } from '../../data/translations';
import { adminService } from '../../services/adminService';
import { BrandLogo } from '../ui/BrandLogo';

export const StockUpdatePageView: React.FC = () => {
  const {
    storeSettings,
    userProfile,
    navigateToAdmin,
    navigateToAdminLogin,
    logAdminActivity,
    showToast,
  } = useStore();
  const { lang, preference, detectedLang, setLang, t } = useLanguage();
  const detectedLangLabel =
    SUPPORTED_LANGUAGES.find((item) => item.code === detectedLang)?.nativeLabel || 'English';
  const [unlocking, setUnlocking] = useState(false);

  const brandWordmark =
    lang === 'en' ? storeSettings.brandName || t('brandName') : t('brandName');

  const headline = storeSettings.stockUpdateTitle?.trim() || t('stockUpdateDefaultTitle');
  const message = storeSettings.stockUpdateMessage?.trim() || t('stockUpdateDefaultMessage');
  const resumeAt = storeSettings.stockUpdateResumeAt?.trim() || '';

  const phoneClean = (storeSettings.supportPhone || '+918479006624').replace(/[^+\d]/g, '');
  const waDigits = (storeSettings.whatsappNumber || storeSettings.supportPhone || '918479006624').replace(
    /\D/g,
    ''
  );
  const waText = encodeURIComponent(
    `Hello ${storeSettings.brandName || 'SWARGRANI'}, I saw Stock Update is in progress and would like wholesale lot details.`
  );

  const handleAdminQuickReopen = async () => {
    if (!userProfile.isAdmin) return;
    setUnlocking(true);
    try {
      await adminService.saveStockUpdateConfig(
        storeSettings,
        {
          stockUpdateMode: false,
          stockUpdateTitle: storeSettings.stockUpdateTitle || '',
          stockUpdateMessage: storeSettings.stockUpdateMessage || '',
          stockUpdateResumeAt: storeSettings.stockUpdateResumeAt || '',
        },
        userProfile.email || 'admin'
      );
      await logAdminActivity({
        action: 'Disabled Stock Update Mode',
        module: 'Stock Update',
        previousValue: 'ON (Web Locked)',
        updatedValue: 'OFF (Storefront Live)',
      });
      showToast('Stock Update Page turned OFF — Website is now live again!', 'success');
    } catch {
      showToast('Could not update Stock Update Mode. Please try from Admin Portal.', 'error');
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1F1718]">
      {/* Signed-in Admin Quick Control Bar */}
      {userProfile.isAdmin && (
        <div className="bg-[#1F1718] text-[#FAF7F2] border-b border-[#C8A464]/40 px-4 py-2.5">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="font-semibold text-[#C8A464]">Admin Preview:</span>
              <span className="text-[#FAF7F2]/90">
                Stock Update Page is ON — Public buyers cannot make any web modifications.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigateToAdmin('stockUpdate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5A1424] hover:bg-[#7A1D32] text-[#FAF7F2] font-semibold transition-colors"
              >
                <Boxes className="w-3.5 h-3.5 text-[#C8A464]" />
                <span>Open Admin Stock Update</span>
              </button>
              <button
                type="button"
                disabled={unlocking}
                onClick={handleAdminQuickReopen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold disabled:opacity-60 transition-colors"
              >
                <Power className="w-3.5 h-3.5" />
                <span>{unlocking ? 'Reopening...' : 'Turn OFF & Reopen Web'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Brand Header with Language Switcher right beside SWARGRANI Logo */}
      <header className="bg-white/95 backdrop-blur-md border-b border-[#E5DACB] px-4 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <div className="flex flex-col leading-none">
              <BrandLogo
                brandName={brandWordmark}
                lang={lang}
                theme="light"
                size="sm"
                logoUrl={storeSettings.logoUrl}
              />
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#8B5E1A] font-semibold mt-1">
                Wholesale Only
              </span>
            </div>

            <div className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#C8A464]/50 rounded-lg px-2 py-1">
              <Globe className="w-3.5 h-3.5 text-[#5A1424] shrink-0" />
              <select
                aria-label={t('languageLabel')}
                value={preference}
                onChange={(e) => setLang(e.target.value as LanguagePreference)}
                className="bg-transparent text-xs font-semibold text-[#1F1718] focus:outline-none cursor-pointer pr-1"
              >
                <option value="auto">
                  {t('languageAutoLabel')} ({detectedLangLabel})
                </option>
                {SUPPORTED_LANGUAGES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (userProfile.isAdmin ? navigateToAdmin('stockUpdate') : navigateToAdminLogin())}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] text-xs font-semibold text-[#5A1424] transition-colors shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('stockUpdateAdminLoginCta')}</span>
            <span className="sm:hidden">Admin</span>
          </button>
        </div>
      </header>

      {/* Main Stock Update Notice Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <div className="max-w-2xl w-full bg-white border border-[#E5DACB] rounded-2xl shadow-sm overflow-hidden">
          {/* Top Accent Strip */}
          <div className="bg-gradient-to-r from-[#5A1424] via-[#6E1B2E] to-[#4A0F1D] px-6 sm:px-8 py-6 text-[#FAF7F2]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#C8A464]/40 text-xs font-semibold text-[#F4DFB0] mb-4">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{t('stockUpdateBadge')}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-snug text-white">
              {headline}
            </h1>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <p className="text-sm sm:text-base text-[#4A3E40] leading-relaxed">
              {message}
            </p>

            {/* Web Modification Lock Banner */}
            <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-950">
              <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed font-medium">
                {t('stockUpdateLockedNotice')}
              </div>
            </div>

            {/* Optional Expected Reopen Time */}
            {resumeAt && (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DACB]">
                <Clock className="w-5 h-5 text-[#5A1424] shrink-0" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#8B5E1A]">
                    {t('stockUpdateExpectedReopen')}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-[#1F1718] mt-0.5">
                    {resumeAt}
                  </p>
                </div>
              </div>
            )}

            {/* Contact Actions + Status Refresh */}
            <div className="pt-2 border-t border-[#E5DACB] space-y-3">
              <p className="text-xs sm:text-sm font-medium text-[#6B5D5F]">
                {t('stockUpdateContactPrompt')}
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`https://wa.me/${waDigits}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F7A4D] hover:bg-[#19653F] text-white text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t('stockUpdateWhatsAppCta')}</span>
                </a>
                <a
                  href={`tel:${phoneClean}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#5A1424] hover:bg-[#731B2F] text-[#FAF7F2] text-sm font-semibold transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span>{t('stockUpdateCallCta')}</span>
                </a>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D8C9B5] hover:border-[#5A1424] text-[#1F1718] text-sm font-semibold transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t('stockUpdateRefreshCta')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Compact Footer */}
      <footer className="py-5 px-4 text-center text-xs text-[#6B5D5F] border-t border-[#E5DACB] bg-white/70">
        <p className="font-medium text-[#4A3E40]">
          {brandWordmark} · {storeSettings.businessAddress}
        </p>
        <p className="mt-1 text-[11px]">{t('footerWholesaleNotice')}</p>
      </footer>
    </div>
  );
};
