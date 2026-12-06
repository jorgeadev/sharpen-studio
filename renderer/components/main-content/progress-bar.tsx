import React, { useEffect, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Square } from "lucide-react";
import { progressAtom } from "@/atoms/user-settings-atom";
import { translationAtom } from "@/atoms/translations-atom";
import SharpenLogo from "@/components/icons/sharpen-logo";
import { Button } from "@/components/sharpen/controls";
import { Card } from "@/components/sharpen/glass";
import useLogger from "../hooks/use-logger";
import { api } from "@/lib/api";

/** "42.37%" -> 42.37; anything else (a stage such as "Starting…") -> null. */
const percentOf = (progress: string): number | null => {
  const match = /^\s*(\d+(?:\.\d+)?)%\s*$/.exec(progress);
  return match ? Math.min(100, Math.max(0, parseFloat(match[1]))) : null;
};

/** m:ss, or h:mm:ss past an hour. */
const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

/**
 * The panel over the image while an upscale runs: what is happening, how far it is,
 * how long it has taken, and Stop. A batch in Tauri has its own queue panel instead.
 */
function ProgressBar({
  progress,
  doubleUpscaylCounter,
  batchMode,
}: {
  progress: string;
  doubleUpscaylCounter: number;
  batchMode: boolean;
  resetImagePaths: () => void;
}) {
  const t = useAtomValue(translationAtom);
  const setProgress = useSetAtom(progressAtom);
  const logit = useLogger();
  const [batchDone, setBatchDone] = useState(0);
  // { index, total } when the backend reports each image (Tauri).
  const [batchPosition, setBatchPosition] = useState<{ index: number; total: number } | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  useEffect(() => {
    if (progress.includes("Successful")) setBatchDone((n) => n + 1);
  }, [progress]);

  useEffect(() => api.on("batchFile", ({ index, total }) => setBatchPosition({ index, total })), []);

  const stop = () => {
    api.stop();
    // No backend reports the stop back; close the panel here.
    setProgress("");
    logit("Stopping the upscale");
  };

  const percent = percentOf(progress);
  const double = !batchMode && doubleUpscaylCounter > 0;
  // Double upscale: two passes of 0-100 each make one bar.
  const overall =
    percent === null ? null : double ? ((Math.min(doubleUpscaylCounter, 2) - 1) * 100 + percent) / 2 : percent;

  const caption = batchMode
    ? t("APP.PROGRESS_BAR.BATCH_CAPTION")
    : double
      ? t("APP.PROGRESS_BAR.PASS", { pass: String(Math.min(doubleUpscaylCounter, 2)) })
      : t("APP.PROGRESS_BAR.CAPTION");
  const position = batchMode
    ? batchPosition
      ? t("APP.PROGRESS_BAR.BATCH_POSITION", { index: String(batchPosition.index), total: String(batchPosition.total) })
      : t("APP.PROGRESS_BAR.BATCH_DONE", { done: String(batchDone) })
    : null;
  // While the engine reports a percentage it is sharpening; otherwise it says what it is doing.
  const status = percent !== null ? t("APP.PROGRESS_BAR.IN_PROGRESS_TITLE") : progress;

  return (
    <div className="ss-progress-backdrop absolute inset-0 z-50 flex items-center justify-center p-6">
      <Card className="ss-progress-card flex w-full max-w-[22rem] flex-col gap-5 p-6" role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          <SharpenLogo variant="mark" className="ss-progress-mark h-7 w-7 shrink-0" aria-hidden />
          <div className="flex min-w-0 flex-col">
            <span className="ss-progress-caption">{caption}</span>
            <span className="truncate text-sm text-[#ecebe7]">{status}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <span className="ss-progress-value">
              {/* No number until the engine reports one: the sweeping bar shows it is working. */}
              {overall === null ? " " : Math.floor(overall)}
              {overall !== null && <span className="ss-progress-unit">%</span>}
            </span>
            <span className="text-base-content/55 text-xs tabular-nums" aria-label={t("APP.PROGRESS_BAR.ELAPSED")}>
              {clock(elapsed)}
            </span>
          </div>
          <div
            className={`ss-progress-track ${overall === null ? "ss-progress-indeterminate" : ""}`}
            role="progressbar"
            aria-label={caption}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overall === null ? undefined : Math.round(overall)}
          >
            <div className="ss-progress-fill" style={{ width: overall === null ? undefined : `${overall}%` }} />
          </div>
          {position && <span className="text-base-content/55 text-xs">{position}</span>}
        </div>

        <Button size="sm" variant="ghost" className="self-center" onClick={stop}>
          <Square className="mr-1 h-3 w-3 fill-current" aria-hidden />
          {t("APP.PROGRESS_BAR.STOP_BUTTON_TITLE")}
        </Button>
      </Card>
    </div>
  );
}

export default ProgressBar;
