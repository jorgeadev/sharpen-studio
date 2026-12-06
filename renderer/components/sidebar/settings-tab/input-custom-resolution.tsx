import {
  customWidthAtom,
  useCustomWidthAtom,
} from "@/atoms/user-settings-atom";
import { useAtom, useAtomValue } from "jotai";
import React from "react";
import { translationAtom } from "@/atoms/translations-atom";
import { CheckBox, Range, Toggle } from "@/components/sharpen/controls";

export function InputCustomResolution() {
  const [useCustomWidth, setUseCustomWidth] = useAtom(useCustomWidthAtom);
  const [customWidth, setCustomWidth] = useAtom(customWidthAtom);
  const t = useAtomValue(translationAtom);

  return (
    <div>
      <div className="flex flex-col gap-1">
        <p className="ss-setting-title">
          {t("SETTINGS.CUSTOM_INPUT_RESOLUTION.TITLE")}
        </p>
        <p className="text-xs text-base-content/80">
          {t("SETTINGS.CUSTOM_INPUT_RESOLUTION.DESCRIPTION")}{" "}
          <span className="text-[var(--ss-amber)]">{t("SETTINGS.CUSTOM_INPUT_RESOLUTION.RESTART")}</span>
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Toggle label={t("SETTINGS.CUSTOM_INPUT_RESOLUTION.TITLE")} checked={useCustomWidth} onChange={(checked) => {
            if (!checked) {
              localStorage.removeItem("customWidth");
            }
            setUseCustomWidth(!useCustomWidth);
          }} />
        <input
          aria-label={t("SETTINGS.CUSTOM_INPUT_RESOLUTION.TITLE")}
          type="number"
          value={customWidth}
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
          className="ss-input w-36 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </div>
    </div>
  );
}
