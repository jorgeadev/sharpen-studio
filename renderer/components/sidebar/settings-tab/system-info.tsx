import useSystemInfo from "@/components/hooks/use-system-info";
import useTranslation from "@/components/hooks/use-translation";
import React from "react";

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
    <div className="flex w-full flex-col gap-2">
      <p className="ss-setting-title">{t("SETTINGS.SYSTEM_INFO.TITLE")}</p>
      <dl className="ss-panel flex flex-col divide-y divide-white/[0.06] px-4 py-1 text-xs">
        {rows.map(([name, value]) => (
          <div key={name} className="flex flex-col gap-0.5 py-2.5">
            <dt className="text-base-content/55 text-[11px]">{name}</dt>
            <dd className="ss-mono text-[11.5px] break-words text-[#ecebe7]">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export default SystemInfo;
