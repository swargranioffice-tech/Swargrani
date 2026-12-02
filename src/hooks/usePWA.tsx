import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAContextValue {
  isInstallable: boolean;
  isInstalled: boolean;
  isStandalone: boolean;
  justInstalled: boolean;
  isIOS: boolean;
  isOnline: boolean;
  hasUpdate: boolean;
  swRegistered: boolean;
  showIOSGuide: boolean;
  setShowIOSGuide: (open: boolean) => void;
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'ios_guide' | 'unsupported'>;
  applyServiceWorkerUpdate: () => void;
}

const PWAContext = createContext<PWAContextValue | undefined>(undefined);

function detectIsIOS(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  const isClassicIOS = /iphone|ipad|ipod/.test(ua);
  // iPadOS 13+ reports Macintosh with touch points
  const isIPadOS =
    /macintosh/.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  return isClassicIOS || isIPadOS;
}

function detectIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches);
  const iosStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return Boolean(mediaStandalone || iosStandalone);
}

export const PWAProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectIsStandalone());
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectIsStandalone());
  const [justInstalled, setJustInstalled] = useState<boolean>(false);
  const [isIOS] = useState<boolean>(() => detectIsIOS());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [swRegistered, setSwRegistered] = useState<boolean>(false);

  // 1. Install prompt & display-mode listeners (never bind Android prompt on iOS)
  useEffect(() => {
    const syncStandalone = () => {
      const standalone = detectIsStandalone();
      setIsStandalone(standalone);
      if (standalone) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      if (isIOS) return;
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setJustInstalled(true);
      setDeferredPrompt(null);
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncStandalone);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', syncStandalone);
      }
    };
  }, [isIOS]);

  // 2. Service Worker registration & safe update detection
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return undefined;

    const isSecure =
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isSecure) return undefined;

    let refreshing = false;
    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    let updateCheckTimer: number | undefined;

    const registerSw = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/service-worker.js', {
          scope: '/',
          updateViaCache: 'none',
        });
        setSwRegistered(true);

        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(installing);
            }
          });
        });

        // Periodic gentle update check every 30 minutes
        updateCheckTimer = window.setInterval(() => {
          registration.update().catch(() => {});
        }, 30 * 60 * 1000);
      } catch {
        // Non-fatal in restricted iframe sandboxes
      }
    };

    if (document.readyState === 'complete') {
      void registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      window.removeEventListener('load', registerSw);
      if (updateCheckTimer) window.clearInterval(updateCheckTimer);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'ios_guide' | 'unsupported'
  > => {
    if (isIOS && !isStandalone) {
      setShowIOSGuide(true);
      return 'ios_guide';
    }
    if (!deferredPrompt) {
      return 'unsupported';
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setJustInstalled(true);
      setDeferredPrompt(null);
      return 'accepted';
    }
    return 'dismissed';
  }, [deferredPrompt, isIOS, isStandalone]);

  const applyServiceWorkerUpdate = useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }, [waitingWorker]);

  return (
    <PWAContext.Provider
      value={{
        isInstallable: !isIOS && !isStandalone && Boolean(deferredPrompt),
        isInstalled,
        isStandalone,
        justInstalled,
        isIOS,
        isOnline,
        hasUpdate: Boolean(waitingWorker),
        swRegistered,
        showIOSGuide,
        setShowIOSGuide,
        triggerInstall,
        applyServiceWorkerUpdate,
      }}
    >
      {children}
    </PWAContext.Provider>
  );
};

export function usePWA(): PWAContextValue {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    throw new Error('usePWA must be used inside <PWAProvider>');
  }
  return ctx;
}
