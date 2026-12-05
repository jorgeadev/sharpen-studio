import { Channel, invoke } from "@tauri-apps/api/core";
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

type JobEvent =
  | { kind: "started"; pid: number }
  | { kind: "progress"; percent: number }
  | { kind: "stage"; name: string }
  | { kind: "done"; output: string; elapsedMs: number }
  | { kind: "cancelled"; killToExitMs: number }
  | { kind: "failed"; message: string };

type Scenario = {
  input: string;
  output: string;
  model?: string;
  gpuId?: number;
  /** Cancel this many ms after the first progress event. */
  cancelAfterMs?: number;
  /** Quit the app this many ms after the first progress event. */
  exitAfterMs?: number;
  report: string;
  /** Keep every event in the report (long jobs send hundreds). */
  fullEvents?: boolean;
};

/** Runs one job and returns every event with the time the page received it. */
function runJob(
  req: { input: string; output: string; model: string; gpuId?: number },
  onEvent: (e: JobEvent, t: number) => void,
): Promise<void> {
  const channel = new Channel<JobEvent>();
  const t0 = performance.now();
  channel.onmessage = (e) => onEvent(e, performance.now() - t0);
  return invoke("upscale", { request: req, onEvent: channel });
}

function App() {
  const [input, setInput] = useState("");
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState("Idle");
  const [running, setRunning] = useState(false);
  const started = useRef(false);

  const handle = (e: JobEvent) => {
    if (e.kind === "progress") setPercent(e.percent);
    if (e.kind === "started") setStatus(`Engine started (pid ${e.pid})`);
    if (e.kind === "stage") setStatus("Resizing…");
    if (e.kind === "done") setStatus(`Done in ${(e.elapsedMs / 1000).toFixed(1)} s → ${e.output}`);
    if (e.kind === "cancelled") setStatus(`Cancelled (engine gone ${e.killToExitMs} ms after kill)`);
    if (e.kind === "failed") setStatus(e.message);
    if (["done", "cancelled", "failed"].includes(e.kind)) setRunning(false);
  };

  // Autorun: measure the go criteria without a person clicking.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    invoke<Scenario | null>("autorun_config").then(async (s) => {
      if (!s) return;
      setInput(s.input);
      setRunning(true);
      const events: { t: number; e: JobEvent }[] = [];
      let firstProgress: number | null = null;
      let cancelRequestedAt: number | null = null;
      await runJob(
        { input: s.input, output: s.output, model: s.model ?? "upscayl-standard-4x", gpuId: s.gpuId },
        (e, t) => {
          events.push({ t: Math.round(t), e });
          handle(e);
          if (e.kind === "progress" && firstProgress === null) {
            firstProgress = t;
            if (s.cancelAfterMs != null)
              setTimeout(() => {
                cancelRequestedAt = performance.now();
                invoke("cancel");
              }, s.cancelAfterMs);
            if (s.exitAfterMs != null) setTimeout(() => invoke("exit_now"), s.exitAfterMs);
          }
        },
      );
      const progressTimes = events.filter((x) => x.e.kind === "progress").map((x) => x.t);
      const gaps = progressTimes.slice(1).map((t, i) => t - progressTimes[i]);
      const last = events[events.length - 1];
      await invoke("finish_autorun", {
        path: s.report,
        report: {
          scenario: s,
          outcome: last?.e,
          progressEvents: progressTimes.length,
          firstProgressMs: firstProgress && Math.round(firstProgress),
          maxProgressGapMs: gaps.length ? Math.max(...gaps) : null,
          cancelRequestedAt: cancelRequestedAt,
          events: s.fullEvents || events.length <= 40 ? events : [...events.slice(0, 5), ...events.slice(-5)],
        },
      });
    });
  }, []);

  const start = async () => {
    setRunning(true);
    setPercent(0);
    const output = input.replace(/(\.[^.\\/]+)?$/, "_sharpen_4x.png");
    try {
      await runJob({ input, output, model: "upscayl-standard-4x" }, handle);
    } catch (err) {
      setStatus(String(err));
      setRunning(false);
    }
  };

  return (
    <main>
      <p className="eyebrow">Phase 1 · Tauri spike</p>
      <h1>Sharpen Studio</h1>
      <label>
        <span>Image path</span>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="C:\path\to\image.png" spellCheck={false} />
      </label>
      <div className="row">
        <button className="primary" disabled={running || !input} onClick={start}>Upscale</button>
        <button disabled={!running} onClick={() => invoke("cancel")}>Cancel</button>
      </div>
      <div className="bar"><div style={{ width: `${percent}%` }} /></div>
      <p className="status">{status}</p>
    </main>
  );
}

const css = `
:root { color-scheme: dark; --bg:#0d0d10; --line:rgba(255,255,255,.08); --text:#e8e6e1; --muted:#8a8780; --amber:#e2b269; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--text); font:14px/1.5 "Segoe UI", system-ui, sans-serif; }
main { max-width:560px; margin:64px auto; padding:32px; border:1px solid var(--line); border-radius:14px; }
.eyebrow { margin:0; font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); }
h1 { margin:4px 0 24px; font:400 28px Georgia, serif; }
label span { display:block; font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); margin-bottom:6px; }
input { width:100%; padding:10px 12px; background:transparent; color:var(--text); border:1px solid var(--line); border-radius:8px; font:13px Consolas, monospace; }
.row { display:flex; gap:8px; margin:16px 0; }
button { padding:9px 16px; border:1px solid var(--line); border-radius:8px; background:transparent; color:var(--text); font:600 13px "Segoe UI"; cursor:pointer; }
button.primary { background:var(--amber); border-color:var(--amber); color:#1a1408; }
button:disabled { opacity:.4; cursor:default; }
.bar { height:2px; background:var(--line); }
.bar div { height:2px; background:var(--amber); transition:width .2s; }
.status { color:var(--muted); font:12px Consolas, monospace; min-height:1.5em; word-break:break-all; }
`;
const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
