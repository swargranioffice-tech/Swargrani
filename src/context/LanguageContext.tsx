import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AppLanguage,
  LanguageOption,
  LanguagePreference,
  SUPPORTED_LANGUAGES,
  TranslationKey,
  TRANSLATIONS,
} from '../data/translations';

const LANG_STORAGE_KEY = 'swargrani_preferred_lang';

interface LanguageContextValue {
  lang: AppLanguage;
  preference: LanguagePreference;
  detectedLang: AppLanguage;
  setLang: (next: LanguagePreference) => void;
  languages: LanguageOption[];
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const VALID_LANGS: ReadonlySet<string> = new Set(['en', 'hi', 'bn', 'gu', 'ne', 'dz', 'si']);

const HTML_LANG_MAP: Record<AppLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  ne: 'ne-NP',
  dz: 'dz-BT',
  si: 'si-LK',
};

function matchLanguageTag(rawTag: string): AppLanguage | null {
  const normalized = rawTag.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) return null;
  const primary = normalized.split('-')[0];

  if (primary === 'hi') return 'hi';
  if (primary === 'bn') return 'bn';
  if (primary === 'gu') return 'gu';
  if (primary === 'ne') return 'ne';
  if (primary === 'dz' || primary === 'bo') return 'dz';
  if (primary === 'si') return 'si';
  if (primary === 'en') return 'en';

  return null;
}

export function detectVisitorLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';

  // 1. Respect browser / OS preferred language list in visitor's priority order
  const browserCandidates: string[] = [];
  if (Array.isArray(window.navigator.languages)) {
    browserCandidates.push(...window.navigator.languages);
  }
  if (window.navigator.language) {
    browserCandidates.push(window.navigator.language);
  }

  for (const candidate of browserCandidates) {
    const matched = matchLanguageTag(candidate);
    if (matched) return matched;
  }

  // 2. Fallback to regional timezone hint when browser locale isn't one of our 7 scripts
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz === 'Asia/Kathmandu' || tz === 'Asia/Katmandu') return 'ne';
    if (tz === 'Asia/Thimphu' || tz === 'Asia/Thimbu') return 'dz';
    if (tz === 'Asia/Colombo') return 'si';
    if (tz === 'Asia/Dhaka') return 'bn';
  } catch {
    // ignore Intl errors
  }

  return 'en';
}

function getInitialPreference(): LanguagePreference {
  if (typeof window === 'undefined') return 'auto';

  // Explicit URL query parameter (?lang=hi, ?lang=bn, ?lang=auto, etc.)
  try {
    const params = new URLSearchParams(window.location.search);
    const queryLang = (params.get('lang') || '').trim().toLowerCase();
    if (queryLang === 'auto') return 'auto';
    if (VALID_LANGS.has(queryLang)) return queryLang as AppLanguage;
  } catch {
    // ignore URL errors
  }

  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'auto') return 'auto';
    if (saved && VALID_LANGS.has(saved)) {
      return saved as AppLanguage;
    }
  } catch {
    // ignore storage access issues
  }

  // Default to automatic visitor language detection
  return 'auto';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<LanguagePreference>(getInitialPreference);
  const [detectedLang, setDetectedLang] = useState<AppLanguage>(detectVisitorLanguage);

  const lang: AppLanguage = preference === 'auto' ? detectedLang : preference;

  const setLang = useCallback((next: LanguagePreference) => {
    setPreferenceState(next);
    if (next === 'auto') {
      setDetectedLang(detectVisitorLanguage());
    }
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  // Automatically react if the visitor changes their browser/device language or switches language in another tab
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleLanguageChange = () => {
      setDetectedLang(detectVisitorLanguage());
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== LANG_STORAGE_KEY) return;
      const val = event.newValue;
      if (val === 'auto') {
        setPreferenceState('auto');
        setDetectedLang(detectVisitorLanguage());
      } else if (val && VALID_LANGS.has(val)) {
        setPreferenceState(val as AppLanguage);
      }
    };

    window.addEventListener('languagechange', handleLanguageChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('languagechange', handleLanguageChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = HTML_LANG_MAP[lang] || 'en-IN';
    }
  }, [lang]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const table = TRANSLATIONS[lang] || TRANSLATIONS.en;
      let text: string = table[key] ?? TRANSLATIONS.en[key] ?? key;
      if (vars) {
        for (const [varKey, value] of Object.entries(vars)) {
          text = text.replace(new RegExp(`\\{${varKey}\\}`, 'g'), String(value));
        }
      }
      return text;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        preference,
        detectedLang,
        setLang,
        languages: SUPPORTED_LANGUAGES,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
