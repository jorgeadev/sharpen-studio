import { translationAtom } from "@/atoms/translations-atom";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { useAtomValue } from "jotai";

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
    <div className="flex flex-col gap-2">
      <div className="flex flex-row gap-1">
        <p className="ss-setting-title">
          {t("SETTINGS.IMAGE_FORMAT.TITLE")}
        </p>
        {/* <p className="ss-badge ss-badge-accent text-[10px] font-medium">
          EXPERIMENTAL
        </p> */}
      </div>
      <div className="flex flex-col gap-2">
        {batchMode && <p className="text-xs text-base-content/80"></p>}
        <GlassTabs
          aria-label={t("SETTINGS.IMAGE_FORMAT.TITLE")}
          size="sm"
          value={saveImageAs as "png" | "jpg" | "webp"}
          onValueChange={setExportType}
          options={[
            { value: "png", label: t("SETTINGS.IMAGE_FORMAT.PNG") },
            { value: "jpg", label: t("SETTINGS.IMAGE_FORMAT.JPG") },
            { value: "webp", label: t("SETTINGS.IMAGE_FORMAT.WEBP") },
          ]}
          highlightClassName="bg-[#e2b269]/15"
        />
      </div>
    </div>
  );
}
