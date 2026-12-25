/** Texts in Swedish and English. @see docs/i18n.md */
import { createInstance, type i18n } from "i18next";
import en from "./locales/en.json";
import sv from "./locales/sv.json";
import { isLanguage, type Language } from "./preferred";

/** One instance per router, since the server answers visitors in different languages at once. */
export function createI18n(language: Language): i18n {
  const instance = createInstance();
  instance.init({
    resources: { en: { translation: en }, sv: { translation: sv } },
    lng: language,
    fallbackLng: false, // Both files have every text, see i18n.test.ts
    initAsync: false,
    showSupportNotice: false,
    interpolation: {
      escapeValue: false, // React already escapes
    },
  });
  return instance;
}

export function currentLanguage(instance: i18n): Language {
  return isLanguage(instance.language) ? instance.language : "sv";
}
