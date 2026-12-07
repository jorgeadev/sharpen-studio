import { translationAtom } from "@/atoms/translations-atom";
import { ttaModeAtom } from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

const TTAModeToggle = () => {
  const [ttaMode, setTTAMode] = useAtom(ttaModeAtom);
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.TTA_MODE.TITLE")}
      description={t("SETTINGS.TTA_MODE.DESCRIPTION")}
      control={<Toggle label={t("SETTINGS.TTA_MODE.TITLE")} checked={ttaMode} onChange={() => setTTAMode(!ttaMode)} />}
    />
  );
};

export default TTAModeToggle;
