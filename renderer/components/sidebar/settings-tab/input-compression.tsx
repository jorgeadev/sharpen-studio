import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";

type CompressionInputProps = {
  compression: number;
  handleCompressionChange: (arg: any) => void;
};

export function InputCompression({
  compression,
  handleCompressionChange,
}: CompressionInputProps) {
  const t = useAtomValue(translationAtom);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="ss-setting-title">{t("SETTINGS.IMAGE_COMPRESSION.TITLE")}</p>
        <span className="ss-mono text-xs text-[var(--ss-amber)]">{compression}%</span>
      </div>
      {compression > 0 && (
        <p className="text-xs text-base-content/80">
          {t("SETTINGS.IMAGE_COMPRESSION.DESCRIPTION")}
        </p>
      )}
      <Range label={t("SETTINGS.IMAGE_COMPRESSION.TITLE", { compression: String(compression) })} value={Number(compression)} onChange={handleCompressionChange} min={0} max={100} className="w-full" />
    </div>
  );
}
