import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AppLanguage,
  LanguageOption,
  SUPPORTED_LANGUAGES,
  TranslationKey,
  TRANSLATIONS,
} from '../data/translations';

const LANG_STORAGE_KEY = 'swargrani_preferred_lang';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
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

function getInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && VALID_LANGS.has(saved)) {
      return saved as AppLanguage;
    }
  } catch {
    // ignore storage access issues
  }
  return 'en';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(getInitialLanguage);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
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
    <LanguageContext.Provider value={{ lang, setLang, languages: SUPPORTED_LANGUAGES, t }}>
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
