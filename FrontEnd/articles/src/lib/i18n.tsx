import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  applyLanguage,
  getStoredLanguage,
  setStoredLanguage,
  translate,
  type Lang,
} from "../../../shared/localizer";

type I18nContextValue = {
  lang: Lang;
  setLanguage: (lang: Lang) => void;
  t: (value: string) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getStoredLanguage);

  useLayoutEffect(() => {
    applyLanguage(lang);
  }, [lang]);

  const setLanguage = useCallback((next: Lang) => {
    setStoredLanguage(next);
    setLangState(next);
    applyLanguage(next);
  }, []);

  const t = useCallback((value: string) => translate(value, lang), [lang]);
  const value = useMemo(() => ({ lang, setLanguage, t }), [lang, setLanguage, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLanguage } = useI18n();
  return (
    <div
      className={`lm-lang-switch ${className}`.trim()}
      data-no-translate
      role="group"
      aria-label={lang === "ar" ? "اللغة" : "Language"}
    >
      <button
        type="button"
        lang="en"
        className={lang === "en" ? "active" : ""}
        aria-pressed={lang === "en"}
        onClick={() => setLanguage("en")}
      >
        EN
      </button>
      <button type="button" lang="fr" className={lang === "fr" ? "active" : ""} aria-pressed={lang === "fr"} onClick={() => setLanguage("fr")}>FR</button>
      <button
        type="button"
        lang="ar"
        className={lang === "ar" ? "active" : ""}
        aria-pressed={lang === "ar"}
        onClick={() => setLanguage("ar")}
      >
        ع
      </button>
    </div>
  );
}
