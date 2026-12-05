import { translationAtom } from "@/atoms/translations-atom";
import { autoUpdateAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";

const AutoUpdateToggle = () => {
  const [autoUpdate, setAutoUpdate] = useAtom(autoUpdateAtom);
  const t = useAtomValue(translationAtom);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{t("SETTINGS.AUTO_UPDATE.TITLE")}</p>
      <p className="text-xs text-base-content/80">
        {t("SETTINGS.AUTO_UPDATE.DESCRIPTION")}
      </p>
      <Toggle label={t("SETTINGS.AUTO_UPDATE.TITLE")} checked={autoUpdate} onChange={() => {
          setAutoUpdate((prev) => !prev);
        }} />
    </div>
  );
};

export default AutoUpdateToggle;
