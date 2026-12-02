import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  PlusSquare,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWA } from '../../hooks/usePWA';

interface PWAInstallButtonProps {
  variant: 'header' | 'mobile' | 'footer';
  onAfterClick?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant,
  onAfterClick,
}) => {
  const {
    isInstallable,
    isInstalled,
    isStandalone,
    justInstalled,
    isIOS,
    triggerInstall,
  } = usePWA();

  // Hide completely when already running inside the installed standalone PWA
  if (isStandalone) {
    return null;
  }

  // Show confirmation state briefly after successful installation in browser session
  if (isInstalled || justInstalled) {
    if (variant === 'header') {
      return (
        <span
          aria-live="polite"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[#C8A464]/50 bg-[#F3EDE2] text-[12px] font-medium text-[#5A1424] whitespace-nowrap shrink-0"
        >
          <Check className="w-3.5 h-3.5 text-[#5A1424]" />
          <span>App Installed</span>
        </span>
      );
    }
    if (variant === 'mobile') {
      return (
        <div className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-md bg-[#F3EDE2] border border-[#C8A464]/45 text-xs font-semibold text-[#5A1424]">
          <Check className="w-4 h-4" />
          <span>App Installed</span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[#E2CCA2]">
        <Check className="w-3.5 h-3.5" />
        <span>App Installed</span>
      </span>
    );
  }

  // Show install action only when Chromium beforeinstallprompt is ready OR on iOS Safari
  const canPrompt = isInstallable || isIOS;
  if (!canPrompt) {
    return null;
  }

  const handleClick = async () => {
    await triggerInstall();
    if (onAfterClick) onAfterClick();
  };

  if (variant === 'header') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install SWARGRANI App"
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[#C8A464]/70 bg-[#F3EDE2]/90 hover:bg-[#5A1424] text-[#5A1424] hover:text-[#FAF7F2] hover:border-[#5A1424] text-[12px] font-semibold tracking-[0.02em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1424]"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-md bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-[0.04em] transition-colors"
      >
        <Download className="w-4 h-4 text-[#E2CCA2]" />
        <span>Install SWARGRANI App</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#C8A464]/50 text-xs font-medium text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors whitespace-nowrap"
    >
      <Download className="w-3.5 h-3.5" />
      <span>Install App</span>
    </button>
  );
};

export const IOSInstallGuideModal: React.FC = () => {
  const { showIOSGuide, setShowIOSGuide, isIOS, isStandalone } = usePWA();

  useEffect(() => {
    if (!showIOSGuide) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide, setShowIOSGuide]);

  if (!showIOSGuide || !isIOS || isStandalone) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#1F1718]/60 backdrop-blur-xs p-4"
      onClick={() => setShowIOSGuide(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#FAF7F2] border border-[#C8A464]/50 shadow-2xl overflow-hidden text-[#1F1718]"
      >
        <div className="bg-[#5A1424] text-[#FAF7F2] px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="SWARGRANI App Icon"
              className="w-12 h-12 rounded-xl border border-[#C8A464]/60 object-cover shrink-0"
            />
            <div>
              <h3
                id="ios-install-title"
                className="font-serif text-xl font-semibold tracking-[0.06em]"
              >
                Install SWARGRANI
              </h3>
              <p className="text-xs text-[#E2CCA2]">
                Add to your iPhone or iPad Home Screen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            aria-label="Close installation guide"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#FAF7F2]/80 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#6B5D5F] leading-relaxed">
            Install the SWARGRANI boutique app directly from Safari for instant full-screen access:
          </p>

          <ol className="space-y-3.5 text-sm">
            <li className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-[#F3EDE2] border border-[#C8A464]/60 text-[#5A1424] font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">
                1
              </span>
              <div className="pt-0.5">
                <p className="font-medium text-[#1F1718] flex items-center gap-1.5 flex-wrap">
                  <span>Tap the</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#5A1424]">
                    <Share className="w-4 h-4" />
                    Share
                  </span>
                  <span>button in Safari</span>
                </p>
                <p className="text-xs text-[#6B5D5F] mt-0.5">
                  Located in the bottom toolbar on iPhone or top bar on iPad.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-[#F3EDE2] border border-[#C8A464]/60 text-[#5A1424] font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">
                2
              </span>
              <div className="pt-0.5">
                <p className="font-medium text-[#1F1718] flex items-center gap-1.5 flex-wrap">
                  <span>Scroll down and tap</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#5A1424]">
                    <PlusSquare className="w-4 h-4" />
                    Add to Home Screen
                  </span>
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-[#F3EDE2] border border-[#C8A464]/60 text-[#5A1424] font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums">
                3
              </span>
              <div className="pt-0.5">
                <p className="font-medium text-[#1F1718]">
                  Tap <strong className="text-[#5A1424]">Add</strong> in the top-right corner
                </p>
                <p className="text-xs text-[#6B5D5F] mt-0.5">
                  SWARGRANI will appear on your Home Screen and launch like a native app.
                </p>
              </div>
            </li>
          </ol>

          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full mt-2 py-3 rounded-lg bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-sm font-semibold tracking-[0.04em] transition-colors"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

const SPLASH_SESSION_KEY = 'swargrani_pwa_splash_shown';

export const PWASplashOverlay: React.FC = () => {
  const { isStandalone } = usePWA();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return false;
    const alreadyShown = window.sessionStorage.getItem(SPLASH_SESSION_KEY) === '1';
    return !alreadyShown && isStandalone;
  });

  useEffect(() => {
    if (!visible) return undefined;
    window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    const timer = window.setTimeout(() => setVisible(false), 680);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[80] bg-[#FAF7F2] flex flex-col items-center justify-center px-6 transition-opacity duration-300"
    >
      <img
        src="/pwa-192x192.png"
        alt=""
        className="w-20 h-20 rounded-2xl shadow-lg border border-[#C8A464]/50 mb-4"
      />
      <p className="font-serif text-3xl font-semibold tracking-[0.18em] text-[#5A1424]">
        SWARGRANI
      </p>
      <p className="text-xs tracking-[0.14em] uppercase text-[#6B5D5F] mt-1.5">
        Elegance in Every Thread
      </p>
    </div>
  );
};

export const PWAStatusOverlays: React.FC = () => {
  const { isOnline, hasUpdate, applyServiceWorkerUpdate } = usePWA();
  const [dismissedUpdate, setDismissedUpdate] = useState(false);

  return (
    <>
      <PWASplashOverlay />
      <IOSInstallGuideModal />

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#230B12] border border-[#C8A464]/50 px-3.5 py-2 text-xs font-medium text-[#FAF7F2] shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#E2CCA2] shrink-0" />
          <span>Offline Mode — Viewing cached storefront assets.</span>
        </div>
      )}

      {hasUpdate && !dismissedUpdate && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl bg-[#5A1424] border border-[#C8A464]/60 px-4 py-2.5 text-xs text-[#FAF7F2] shadow-xl"
        >
          <Smartphone className="w-4 h-4 text-[#E2CCA2] shrink-0" />
          <span>New version of SWARGRANI available.</span>
          <button
            type="button"
            onClick={applyServiceWorkerUpdate}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#C8A464] text-[#230B12] font-semibold hover:bg-[#E2CCA2] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Update</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissedUpdate(true)}
            aria-label="Dismiss update notification"
            className="p-0.5 text-[#FAF7F2]/75 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
