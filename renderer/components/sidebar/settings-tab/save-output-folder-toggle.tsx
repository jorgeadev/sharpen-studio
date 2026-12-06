import { translationAtom } from "@/atoms/translations-atom";
import {
  savedOutputPathAtom,
  rememberOutputFolderAtom,
} from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";

export function SaveOutputFolderToggle() {
  const [outputPath, setOutputPath] = useAtom(savedOutputPathAtom);
  const [rememberOutputFolder, setRememberOutputFolder] = useAtom(
    rememberOutputFolderAtom,
  );
  const t = useAtomValue(translationAtom);

  return (
    <div className="flex flex-col gap-2">
      <p className="ss-setting-title">
        {t("SETTINGS.SAVE_OUTPUT_FOLDER.TITLE")}
      </p>
      <p className="text-xs text-base-content/80">
        {t("SETTINGS.SAVE_OUTPUT_FOLDER.DESCRIPTION")}
      </p>

      <p className="ss-mono text-base-content/70 text-xs break-all">{outputPath}</p>
      <Toggle label={t("SETTINGS.SAVE_OUTPUT_FOLDER.TITLE")} checked={rememberOutputFolder} onChange={() => {
          setRememberOutputFolder((oldValue) => {
            if (oldValue === true) {
              setOutputPath("");
            }
            return !oldValue;
          });
          localStorage.setItem(
            "rememberOutputFolder",
            JSON.stringify(!rememberOutputFolder),
          );
        }} />
    </div>
  );
}
