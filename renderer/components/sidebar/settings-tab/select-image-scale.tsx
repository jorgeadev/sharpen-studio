import { translationAtom } from "@/atoms/translations-atom";
import { useCustomWidthAtom } from "@/atoms/user-settings-atom";
import { useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { HelpPopover } from "@/components/sharpen/glass";

type ImageScaleSelectProps = {
  scale: string;
  setScale: React.Dispatch<React.SetStateAction<string>>;
  hideInfo?: boolean;
};

export function SelectImageScale({
  scale,
  setScale,
  hideInfo,
}: ImageScaleSelectProps) {
  const useCustomWidth = useAtomValue(useCustomWidthAtom);
  const t = useAtomValue(translationAtom);

  return (
    <div className={`${useCustomWidth && "opacity-50"}`}>
      <div className="flex min-h-6 flex-row items-center gap-2">
        <p className={hideInfo ? "ss-caption" : "ss-setting-title"}>{t("SETTINGS.IMAGE_SCALE.TITLE")}</p>
        {hideInfo && parseInt(scale) >= 6 && (
          <HelpPopover tone="warning" label={t("SETTINGS.IMAGE_SCALE.TITLE")}>
            {t("SETTINGS.IMAGE_SCALE.WARNING")}
          </HelpPopover>
        )}
        <span className="ss-field-value ml-auto">{scale}×</span>
      </div>
      {!hideInfo && (
        <p className="text-xs text-base-content/80">
          {t("SETTINGS.IMAGE_SCALE.DESCRIPTION")}
        </p>
      )}
      {!hideInfo && parseInt(scale) >= 6 && (
        <p className="text-xs text-base-content/80">
          {t("SETTINGS.IMAGE_SCALE.ADDITIONAL_WARNING")}
        </p>
      )}

      <Range label={`${t("SETTINGS.IMAGE_SCALE.TITLE")} (${scale}×)`} value={Number(scale)} onChange={(value) => {
          setScale(String(value));
        }} min={1} max={16} step={1} className="mt-2" disabled={useCustomWidth} />
    </div>
  );
}
