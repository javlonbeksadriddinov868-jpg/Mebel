import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Language } from '../types/woodcraft';
import en from './en.json';
import uz from './uz.json';
import ru from './ru.json';

type TranslationDict = typeof en;

const DICTIONARIES: Record<Language, TranslationDict> = {
  en,
  uz,
  ru,
};

export const LANGUAGE_OPTIONS: { code: Language; label: string; flag: string }[] = [
  { code: 'uz', label: "O'zbekcha", flag: '🇺🇿' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺' },
];

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (path: string, fallback?: string) => string;
  dict: TranslationDict;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = 'woodcraft_lang';

function resolvePath(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Language | null;
      if (saved === 'uz' || saved === 'en' || saved === 'ru') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback(
    (path: string, fallback?: string): string => {
      const found = resolvePath(DICTIONARIES[lang] as unknown as Record<string, unknown>, path);
      if (found !== undefined) return found;
      const enFallback = resolvePath(DICTIONARIES.en as unknown as Record<string, unknown>, path);
      return enFallback ?? fallback ?? path;
    },
    [lang]
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t, dict: DICTIONARIES[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useTranslation must be used inside I18nProvider');
  return ctx;
}
