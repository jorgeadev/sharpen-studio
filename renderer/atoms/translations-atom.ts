import { atom } from "jotai";
import en from "../locales/en.json";
import es from "../locales/es.json";
import { atomWithStorage } from "jotai/utils";

// Define the shape of the translations
type Translations = typeof en;
type Locales = "en" | "es";

// Every locale may lag behind English; missing strings fall back to English.
type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

const translations: Record<Locales, DeepPartial<Translations>> = {
  en,
  es,
};

// Create a type for nested key paths
type NestedKeyOf<Object> = Object extends object
  ? {
      [Key in keyof Object]: Key extends string | number
        ? Key | `${Key}.${NestedKeyOf<Object[Key]>}`
        : never;
    }[keyof Object]
  : never;

// Utility function to access nested translation keys
const getNestedTranslation = (
  obj: DeepPartial<Translations>,
  key: NestedKeyOf<Translations>,
): string | undefined => {
  // Split the key into an array of nested parts
  const keyParts = key.split(".");

  // Traverse the object using the key parts
  const result = keyParts.reduce((currentObj, part) => {
    // If currentObj is falsy or doesn't have the property, return undefined
    return currentObj && currentObj[part];
  }, obj);

  // Return the found translation, or undefined so the caller can fall back
  return typeof result === "string" ? result : undefined;
};

// Atom to store the current locale
export const localeAtom = atomWithStorage<Locales>("language", "en");

// Atom to get the translation function based on the current locale
export const translationAtom = atom((get) => {
  const locale = get(localeAtom);

  return (
    key: NestedKeyOf<Translations>,
    params: Record<string, string> = {},
  ): string => {
    // Fall back to English, then to the key, when a locale lacks a string
    const template =
      getNestedTranslation(translations[locale], key) ??
      getNestedTranslation(translations.en, key) ??
      key;

    // Replace placeholders with parameters, e.g., {name} => John
    return Object.keys(params).reduce(
      (str, paramKey) => str.replace(`{${paramKey}}`, params[paramKey]),
      template,
    );
  };
});
