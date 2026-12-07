import { useAtom, useAtomValue } from "jotai";
import { translationAtom } from "@/atoms/translations-atom";
import { overwriteAtom } from "@/atoms/user-settings-atom";
import { Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

const OverwriteToggle = () => {
  const [overwrite, setOverwrite] = useAtom(overwriteAtom);
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.OVERWRITE_TOGGLE.TITLE")}
      description={t("SETTINGS.OVERWRITE_TOGGLE.DESCRIPTION")}
      control={
        <Toggle
          label={t("SETTINGS.OVERWRITE_TOGGLE.TITLE")}
          checked={overwrite}
          onChange={() => {
            setOverwrite((oldValue: boolean) => {
              if (oldValue) {
                localStorage.removeItem("overwrite");
                return false;
              }
              return true;
            });
            localStorage.setItem("overwrite", JSON.stringify(!overwrite));
          }}
        />
      }
    />
  );
};

export default OverwriteToggle;
