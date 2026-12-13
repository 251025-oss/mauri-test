import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "ar" | "fr";

interface I18nContextValue {
  lang: Lang;
  isAr: boolean;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (ar: string, fr: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem("linguini_lang");
    return saved === "fr" ? "fr" : "ar"; // Arabe par défaut
  });

  useEffect(() => {
    localStorage.setItem("linguini_lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const toggleLang = () => setLangState((prev) => (prev === "ar" ? "fr" : "ar"));
  const t = (ar: string, fr: string) => (lang === "ar" ? ar : fr);

  return (
    <I18nContext.Provider value={{ lang, isAr: lang === "ar", setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
