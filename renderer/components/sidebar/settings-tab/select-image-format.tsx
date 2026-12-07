import { translationAtom } from "@/atoms/translations-atom";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { useAtomValue } from "jotai";
import { SettingRow } from "./setting-row";

type ImageFormatSelectProps = {
  batchMode: boolean;
  saveImageAs: string;
  setExportType: (arg: string) => void;
};

export function SelectImageFormat({
  batchMode,
  saveImageAs,
  setExportType,
}: ImageFormatSelectProps) {
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.IMAGE_FORMAT.TITLE")}
      control={
        <GlassTabs
          aria-label={t("SETTINGS.IMAGE_FORMAT.TITLE")}
          value={saveImageAs as "png" | "jpg" | "webp"}
          onValueChange={setExportType}
          options={[
            { value: "png", label: t("SETTINGS.IMAGE_FORMAT.PNG") },
            { value: "jpg", label: t("SETTINGS.IMAGE_FORMAT.JPG") },
            { value: "webp", label: t("SETTINGS.IMAGE_FORMAT.WEBP") },
          ]}
        />
      }
    />
  );
}
