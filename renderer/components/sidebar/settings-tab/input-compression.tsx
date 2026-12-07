import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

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
    <SettingRow
      title={t("SETTINGS.IMAGE_COMPRESSION.TITLE")}
      value={`${compression}%`}
      description={compression > 0 ? t("SETTINGS.IMAGE_COMPRESSION.DESCRIPTION") : undefined}
    >
      <Range
        label={t("SETTINGS.IMAGE_COMPRESSION.TITLE", { compression: String(compression) })}
        value={Number(compression)}
        onChange={handleCompressionChange}
        min={0}
        max={100}
        className="w-full"
      />
    </SettingRow>
  );
}
