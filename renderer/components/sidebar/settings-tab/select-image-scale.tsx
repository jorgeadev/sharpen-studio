import { translationAtom } from "@/atoms/translations-atom";
import { useCustomWidthAtom } from "@/atoms/user-settings-atom";
import { useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { HelpPopover } from "@/components/sharpen/glass";
import { SettingRow } from "./setting-row";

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

  const slider = (
    <Range
      label={`${t("SETTINGS.IMAGE_SCALE.TITLE")} (${scale}×)`}
      value={Number(scale)}
      onChange={(value) => {
        setScale(String(value));
      }}
      min={1}
      max={16}
      step={1}
      className={hideInfo ? "mt-2" : "w-full"}
      disabled={useCustomWidth}
    />
  );

  // The Upscale tab: a caption, the value and the slider, with the warning behind a "!".
  if (hideInfo)
    return (
      <div className={useCustomWidth ? "opacity-50" : ""}>
        <div className="flex min-h-6 flex-row items-center gap-2">
          <p className="ss-caption">{t("SETTINGS.IMAGE_SCALE.TITLE")}</p>
          {parseInt(scale) >= 6 && (
            <HelpPopover tone="warning" label={t("SETTINGS.IMAGE_SCALE.TITLE")}>
              {t("SETTINGS.IMAGE_SCALE.WARNING")}
            </HelpPopover>
          )}
          <span className="ss-field-value ml-auto">{scale}×</span>
        </div>
        {slider}
      </div>
    );

  return (
    <SettingRow
      title={t("SETTINGS.IMAGE_SCALE.TITLE")}
      value={`${scale}×`}
      description={t("SETTINGS.IMAGE_SCALE.DESCRIPTION")}
      disabled={useCustomWidth}
    >
      {slider}
      {parseInt(scale) >= 6 && <p className="ss-row-note">{t("SETTINGS.IMAGE_SCALE.ADDITIONAL_WARNING")}</p>}
    </SettingRow>
  );
}
