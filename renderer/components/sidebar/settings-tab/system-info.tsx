import useSystemInfo from "@/components/hooks/use-system-info";
import useTranslation from "@/components/hooks/use-translation";
import React from "react";
import { SettingRow } from "./setting-row";

/** Known keys get a readable, translated label; anything else shows its key. */
const LABELS: Record<string, string> = {
  arch: "ARCH",
  cpuCount: "CPUCOUNT",
  gpu: "GPU",
  platform: "PLATFORM",
  release: "RELEASE",
  shell: "SHELL",
};

const SystemInfo = () => {
  const { systemInfo } = useSystemInfo();
  const t = useTranslation();

  if (!systemInfo) return null;

  const label = (key: string) =>
    LABELS[key] ? t(`SETTINGS.SYSTEM_INFO.${LABELS[key]}` as any) : key;

  // Nested values (an object per key) are flattened to "sub: value" pairs.
  const rows = Object.entries(systemInfo).flatMap(([key, value]) =>
    value !== null && typeof value === "object"
      ? Object.entries(value).map(([sub, v]) => [`${label(key)} · ${sub}`, String(v)] as const)
      : [[label(key), String(value)] as const],
  );

  return (
    <SettingRow title={t("SETTINGS.SYSTEM_INFO.TITLE")}>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
        {rows.map(([name, value]) => (
          <div key={name} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-base-content/55 text-[11px]">{name}</dt>
            <dd className="ss-mono text-[11.5px] break-words text-[#ecebe7]">{value}</dd>
          </div>
        ))}
      </dl>
    </SettingRow>
  );
};

export default SystemInfo;
