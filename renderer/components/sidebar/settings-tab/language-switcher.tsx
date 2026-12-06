import { localeAtom, translationAtom } from "@/atoms/translations-atom";
import { Select } from "@/components/sharpen/controls";
import { useAtom, useAtomValue } from "jotai";

const locales = {
  en: "English",
  es: "Español",
};

const options = Object.entries(locales)
  .sort(([, a], [, b]) => a.localeCompare(b))
  .map(([value, label]) => ({ value, label }));

const LanguageSwitcher = ({ hideLabel = false }: { hideLabel?: boolean }) => {
  const [locale, setLocale] = useAtom(localeAtom);
  const t = useAtomValue(translationAtom);

  return (
    <Select
      label={t("SETTINGS.LANGUAGE.TITLE")}
      hideLabel={hideLabel}
      options={options}
      value={locale}
      onChange={(value) => setLocale(value as keyof typeof locales)}
      className="max-w-56"
    />
  );
};

export default LanguageSwitcher;
