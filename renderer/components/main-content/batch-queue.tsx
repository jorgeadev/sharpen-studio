import { useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { progressAtom } from "@/atoms/user-settings-atom";
import useTranslation from "../hooks/use-translation";
import useLogger from "../hooks/use-logger";
import { Button } from "@/components/sharpen/controls";
import { Card } from "@/components/sharpen/glass";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Status = "queued" | "running" | "done" | "failed" | "notProcessed";
type Row = { name: string; status: Status; message?: string };

const STATUS_TEXT = {
  queued: "APP.BATCH_QUEUE.STATUS.QUEUED",
  running: "APP.BATCH_QUEUE.STATUS.RUNNING",
  done: "APP.BATCH_QUEUE.STATUS.DONE",
  failed: "APP.BATCH_QUEUE.STATUS.FAILED",
  notProcessed: "APP.BATCH_QUEUE.STATUS.NOTPROCESSED",
} as const;

const fresh = (names: string[]): Row[] => names.map((name) => ({ name, status: "queued" }));

/**
 * Batch mode in the Tauri build: every image of the folder with its state,
 * the overall progress, Stop, and the results folder when it is done.
 * Renders nothing where the backend cannot list the folder (Electron).
 */
export function BatchQueue({
  folder,
  resultsFolder,
  onNames,
}: {
  folder: string;
  /** The output folder of the finished batch, "" until then. */
  resultsFolder: string;
  /** Tells the parent whether the queue is shown (it hides the old overlay). */
  onNames: (shown: boolean) => void;
}) {
  const t = useTranslation();
  const logit = useLogger();
  const [progress, setProgress] = useAtom(progressAtom);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [current, setCurrent] = useState(0); // 1-based, 0 = none
  const [percent, setPercent] = useState(0);
  const [stopped, setStopped] = useState(false);
  const runningRef = useRef<HTMLLIElement>(null);
  const running = progress.length > 0 && resultsFolder.length === 0 && !stopped;

  // List the folder whenever it changes.
  useEffect(() => {
    let live = true;
    setRows(null);
    api
      .listBatchInputs(folder)
      .then((names) => {
        if (!live) return;
        setRows(names ? fresh(names) : null);
        onNames(names !== null);
      })
      .catch((e) => {
        if (!live) return;
        logit("⚠️ BATCH_QUEUE: ", String(e));
        setRows(null);
        onNames(false);
      });
    return () => {
      live = false;
    };
  }, [folder]);

  useEffect(() => {
    const set = (index: number, row: Partial<Row>) =>
      setRows((rows) => rows && rows.map((r, i) => (i === index - 1 ? { ...r, ...row } : r)));
    const offs = [
      api.on("batchFile", ({ index }) => {
        if (index === 1) {
          // A new run: start every row again.
          setRows((rows) => rows && fresh(rows.map((r) => r.name)));
          setStopped(false);
        }
        setCurrent(index);
        set(index, { status: "running" });
      }),
      api.on("batchFileDone", ({ index }) => set(index, { status: "done" })),
      api.on("batchFileFailed", ({ index, message }) => set(index, { status: "failed", message })),
      api.on("progress", ({ mode, data }) => {
        if (mode === "batch" && data.endsWith("%")) setPercent(parseFloat(data));
      }),
      api.on("stopped", () => {
        setStopped(true);
        setRows(
          (rows) =>
            rows &&
            rows.map((r) =>
              r.status === "queued" || r.status === "running" ? { ...r, status: "notProcessed" } : r,
            ),
        );
      }),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  // Keep the image being upscaled in view.
  useEffect(() => {
    runningRef.current?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const counts = useMemo(() => {
    const c = { done: 0, failed: 0, notProcessed: 0 };
    rows?.forEach((r) => {
      if (r.status in c) c[r.status as keyof typeof c]++;
    });
    return c;
  }, [rows]);

  if (!rows) return null;
  const total = rows.length;
  const finished = resultsFolder.length > 0;

  const stop = () => {
    api.stop();
    setProgress("");
    // The Electron build does not report the stop; Tauri does ("stopped").
    logit("🛑 Stopping the batch");
  };

  const summary = finished
    ? t("APP.BATCH_QUEUE.SUMMARY_FINISHED", { done: String(counts.done), total: String(total) })
    : stopped
      ? t("APP.BATCH_QUEUE.SUMMARY_STOPPED", { done: String(counts.done), total: String(total) })
      : running
        ? t("APP.BATCH_QUEUE.SUMMARY_RUNNING", { current: String(current || 1), total: String(total) })
        : t("APP.BATCH_QUEUE.SUMMARY_READY", { total: String(total) });

  return (
    <section
      aria-labelledby="batch-queue-title"
      className="z-40 w-[min(42rem,90%)]"
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <Card className="flex max-h-[80vh] flex-col">
      <header className="border-base-content/10 flex flex-col gap-3 border-b p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="ss-mono text-base-content/50 text-[10px] tracking-widest uppercase">
              {t("APP.BATCH_QUEUE.TITLE")}
            </p>
            <h2 id="batch-queue-title" className="truncate font-serif text-lg" title={folder}>
              {folder.split(/[\\/]/).filter(Boolean).pop() ?? folder}
            </h2>
            <p className="text-base-content/70 text-xs" aria-live="polite">
              {summary}
              {counts.failed > 0 && ` · ${t("APP.BATCH_QUEUE.FAILED_COUNT", { failed: String(counts.failed) })}`}
            </p>
          </div>
          {running && (
            <Button variant="ghost" onClick={stop}>
              {t("APP.PROGRESS_BAR.STOP_BUTTON_TITLE")}
            </Button>
          )}
          {finished && (
            <Button variant="primary" onClick={() => api.openFolder(resultsFolder)}>
              {t("APP.PROGRESS.BATCH.OPEN_UPSCAYLED_FOLDER_TITLE")}
            </Button>
          )}
        </div>
        {(running || finished || stopped) && (
          <div
            role="progressbar"
            aria-label={t("APP.BATCH_QUEUE.TITLE")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(finished ? 100 : percent)}
            className="bg-base-content/10 h-px w-full"
          >
            <div
              className="bg-secondary h-px transition-[width] duration-300"
              style={{ width: `${finished ? 100 : percent}%` }}
            />
          </div>
        )}
        {finished && (
          <p className="ss-mono text-base-content/60 truncate text-[11px]" title={resultsFolder}>
            {resultsFolder}
          </p>
        )}
      </header>

      <ol className="flex-1 overflow-y-auto py-1 text-sm">
        {rows.map((row, i) => (
          <li
            key={row.name}
            ref={row.status === "running" ? runningRef : undefined}
            className={cn(
              "border-base-content/5 flex items-baseline gap-3 border-b px-4 py-1.5 last:border-b-0",
              row.status === "running" && "bg-secondary/5",
            )}
          >
            <span className="ss-mono text-base-content/40 w-10 shrink-0 text-right text-[11px]">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate" title={row.name}>
                {row.name}
              </span>
              {row.message && <span className="text-error block text-xs break-words">{row.message}</span>}
            </span>
            <span
              className={cn(
                "ss-mono shrink-0 text-[11px] tracking-wider uppercase",
                row.status === "queued" && "text-base-content/40",
                row.status === "running" && "text-secondary",
                row.status === "done" && "text-success",
                row.status === "failed" && "text-error",
                row.status === "notProcessed" && "text-base-content/40",
              )}
            >
              {t(STATUS_TEXT[row.status])}
            </span>
          </li>
        ))}
      </ol>
      </Card>
    </section>
  );
}
