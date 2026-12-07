import { translationAtom } from "@/atoms/translations-atom";
import {
  savedOutputPathAtom,
  rememberOutputFolderAtom,
} from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

export function SaveOutputFolderToggle() {
  const [outputPath, setOutputPath] = useAtom(savedOutputPathAtom);
  const [rememberOutputFolder, setRememberOutputFolder] = useAtom(
    rememberOutputFolderAtom,
  );
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.SAVE_OUTPUT_FOLDER.TITLE")}
      description={t("SETTINGS.SAVE_OUTPUT_FOLDER.DESCRIPTION")}
      control={
        <Toggle
          label={t("SETTINGS.SAVE_OUTPUT_FOLDER.TITLE")}
          checked={rememberOutputFolder}
          onChange={() => {
            setRememberOutputFolder((oldValue) => {
              if (oldValue === true) {
                setOutputPath("");
              }
              return !oldValue;
            });
            localStorage.setItem("rememberOutputFolder", JSON.stringify(!rememberOutputFolder));
          }}
        />
      }
    >
      {outputPath && <p className="ss-path">{outputPath}</p>}
    </SettingRow>
  );
}
