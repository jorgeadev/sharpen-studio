import {
  customWidthAtom,
  useCustomWidthAtom,
} from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import React from "react";
import { translationAtom } from "@/atoms/translations-atom";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";
import { SettingRow } from "./setting-row";

export function InputCustomResolution() {
  const [useCustomWidth, setUseCustomWidth] = useAtom(useCustomWidthAtom);
  const [customWidth, setCustomWidth] = useAtom(customWidthAtom);
  const t = useAtomValue(translationAtom);

  return (
    <SettingRow
      title={t("SETTINGS.CUSTOM_INPUT_RESOLUTION.TITLE")}
      description={
        <>
          {t("SETTINGS.CUSTOM_INPUT_RESOLUTION.DESCRIPTION")}{" "}
          <span className="text-[var(--ss-amber)]">{t("SETTINGS.CUSTOM_INPUT_RESOLUTION.RESTART")}</span>
        </>
      }
      control={
        <>
          <input
            aria-label={t("SETTINGS.CUSTOM_INPUT_RESOLUTION.TITLE")}
            type="number"
            value={customWidth || ""}
            placeholder="px"
            disabled={!useCustomWidth}
            onChange={(e) => {
              if (e.currentTarget.value === "") {
                setUseCustomWidth(false);
                setCustomWidth(null);
                localStorage.removeItem("customWidth");
                return;
              }
              setCustomWidth(parseInt(e.currentTarget.value));
            }}
            step="1"
            min="1"
            className="ss-input w-28 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <Toggle
            label={t("SETTINGS.CUSTOM_INPUT_RESOLUTION.TITLE")}
            checked={useCustomWidth}
            onChange={(checked) => {
              if (!checked) {
                localStorage.removeItem("customWidth");
              }
              setUseCustomWidth(!useCustomWidth);
            }}
          />
        </>
      }
    />
  );
}
