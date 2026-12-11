import { useEffect, useState, type ReactNode } from "react";
import { LanguageContext } from "./context";
import { languages, type Language } from "./strings";

const storageKey = "smart-farmer-language";

function initialLanguage(): Language {
  const saved = typeof localStorage === "undefined" ? null : localStorage.getItem(storageKey);
  return languages.some((item) => item.code === saved) ? (saved as Language) : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem(storageKey, language);
  }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}
