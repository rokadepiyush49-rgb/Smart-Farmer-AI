import { createContext, useContext } from "react";
import { translate, type Key, type Language } from "./strings";

export const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void }>({ language: "en", setLanguage: () => {} });

export function useLanguage() {
  const { language, setLanguage } = useContext(LanguageContext);
  const t = (key: Key, values?: Record<string, string | number>) => translate(language, key, values);
  return { language, setLanguage, t };
}
