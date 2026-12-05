import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import React from "react";
import { api } from "@/lib/api";

type GpuIdInputProps = {
  gpuId: string;
  handleGpuIdChange: (arg: string) => void;
};

export function InputGpuId({ gpuId, handleGpuIdChange }) {
  const t = useAtomValue(translationAtom);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="gpu-id" className="text-sm font-medium">{t("SETTINGS.GPU_ID_INPUT.TITLE")}</label>
      <p className="text-xs text-base-content/80">
        {t("SETTINGS.GPU_ID_INPUT.DESCRIPTION")}
      </p>
      {api.platform === "win" && (
        <p className="text-xs text-base-content/80">
          {t("SETTINGS.GPU_ID_INPUT.ADDITIONAL_DESCRIPTION")}
        </p>
      )}
      <input
        id="gpu-id"
        type="text"
        placeholder={t("SETTINGS.GPU_ID_INPUT.PLACEHOLDER")}
        className="ss-input w-full max-w-xs"
        value={gpuId}
        onChange={handleGpuIdChange}
      />
    </div>
  );
}
