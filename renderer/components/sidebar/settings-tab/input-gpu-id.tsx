import { translationAtom } from "@/atoms/translations-atom";
import { useAtomValue } from "jotai";
import React from "react";
import { api } from "@/lib/api";
import useGpuCheck from "@/components/hooks/use-gpu-check";
import { SettingRow } from "./setting-row";

type GpuIdInputProps = {
  gpuId: string;
  handleGpuIdChange: (arg: string) => void;
};

export function InputGpuId({ gpuId, handleGpuIdChange }) {
  const t = useAtomValue(translationAtom);
  const { check } = useGpuCheck();
  const devices = check && check.status !== "noVulkan" ? check.devices : [];

  return (
    <SettingRow
      title={<label htmlFor="gpu-id">{t("SETTINGS.GPU_ID_INPUT.TITLE")}</label>}
      description={t("SETTINGS.GPU_ID_INPUT.DESCRIPTION")}
      control={
        <input
          id="gpu-id"
          type="text"
          placeholder={t("SETTINGS.GPU_ID_INPUT.PLACEHOLDER")}
          className="ss-input w-48"
          value={gpuId}
          onChange={handleGpuIdChange}
        />
      }
    >
      {devices.length > 0 ? (
        // The GPUs the engine found, with the ID to type for each.
        <ul className="ss-mono text-base-content/70 text-[11.5px]" aria-label={t("SETTINGS.GPU_ID_INPUT.DEVICES")}>
          {devices.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : (
        api.platform === "win" && <p className="ss-row-description">{t("SETTINGS.GPU_ID_INPUT.ADDITIONAL_DESCRIPTION")}</p>
      )}
    </SettingRow>
  );
}
