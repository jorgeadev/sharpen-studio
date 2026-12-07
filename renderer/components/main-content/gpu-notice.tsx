import { useAtomValue } from "jotai";
import { useState } from "react";
import { logAtom } from "@/atoms/log-atom";
import { Button } from "@/components/sharpen/controls";
import { Card } from "@/components/sharpen/glass";
import { buildDiagnostics } from "@/lib/diagnostics";
import useGpuCheck from "../hooks/use-gpu-check";
import useTranslation from "../hooks/use-translation";

const DRIVERS = [
  ["NVIDIA", "https://www.nvidia.com/Download/index.aspx"],
  ["AMD", "https://www.amd.com/en/support/download/drivers.html"],
  ["Intel", "https://www.intel.com/content/www/us/en/support/detect.html"],
] as const;

/**
 * Shown over the main area when the startup check finds that this machine
 * cannot upscale: why, what to do, and a way to check again.
 */
export function GpuNotice() {
  const t = useTranslation();
  const { check, checking, recheck } = useGpuCheck();
  const log = useAtomValue(logAtom);
  const [copied, setCopied] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!check || check.status === "ok" || dismissed) return null;
  const noVulkan = check.status === "noVulkan";

  return (
    <section
      role="alert"
      aria-labelledby="gpu-notice-title"
      className="absolute top-6 left-1/2 z-40 w-[min(40rem,90%)] -translate-x-1/2"
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <Card className="flex flex-col gap-3 p-6">
        <p className="ss-caption text-warning!">{t("GPU_CHECK.CAPTION")}</p>
        <h2 id="gpu-notice-title" className="ss-title">
          {noVulkan ? t("GPU_CHECK.NO_VULKAN_TITLE") : t("GPU_CHECK.FAILED_TITLE")}
        </h2>
        <p className="text-base-content/80 text-sm">{noVulkan ? t("GPU_CHECK.NO_VULKAN") : t("GPU_CHECK.FAILED")}</p>
        {check.status === "failed" && (
          <p className="ss-mono text-base-content/60 border-base-content/10 rounded border px-3 py-2 text-[11px] break-words">
            {check.message}
          </p>
        )}
        <p className="text-base-content/80 text-sm">
          {t("GPU_CHECK.DRIVERS")}{" "}
          {DRIVERS.map(([name, url], i) => (
            <span key={name}>
              <a className="ss-link" href={url} target="_blank" rel="noreferrer">
                {name}
              </a>
              {i < DRIVERS.length - 1 ? " · " : ""}
            </span>
          ))}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={checking} onClick={() => recheck()}>
            {checking ? t("GPU_CHECK.CHECKING") : t("GPU_CHECK.CHECK_AGAIN")}
          </Button>
          <Button
            onClick={async () => {
              await navigator.clipboard.writeText(await buildDiagnostics(log));
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? t("SETTINGS.SUPPORT.DIAGNOSTICS_COPIED") : t("SETTINGS.SUPPORT.DIAGNOSTICS_BUTTON_TITLE")}
          </Button>
          <Button variant="ghost" onClick={() => setDismissed(true)}>
            {t("GPU_CHECK.DISMISS")}
          </Button>
        </div>
      </Card>
    </section>
  );
}
