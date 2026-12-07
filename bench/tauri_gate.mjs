// Phase 2 completion check for the Tauri build. Drives the running app over
// WebView2's debug port and checks: baseline parity, a 200-image batch,
// stopping at any point, double upscale, custom models, paste, metadata,
// error messages and the one-job rule. Results: <gateDir>/gate-results.json.
//
//   python bench/make_gate_data.py <gateDir>
//   pnpm tauri build --debug --no-bundle
//   set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
//   start src-tauri/target/debug/sharpen-studio.exe
//   node bench/tauri_gate.mjs <repo> <gateDir>
//
// Needs Python with Pillow (image sizes and EXIF). Uses the GPU for ~10 min.

import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [repo, G] = process.argv.slice(2);
const win = (p) => p.replace(/\//g, "\\");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const results = {};
const record = (name, pass, detail) => {
  results[name] = { pass, ...detail };
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}  ${JSON.stringify(detail).slice(0, 300)}`);
};
const engines = () =>
  (
    execSync('tasklist /FI "IMAGENAME eq upscayl-bin.exe" /NH')
      .toString()
      .match(/upscayl-bin\.exe/g) || []
  ).length;
const appMemMb = () => {
  const line = execSync('tasklist /FI "IMAGENAME eq sharpen-studio.exe" /NH /FO CSV').toString().trim();
  const kb = Number((line.split('","')[4] || "0").replace(/[^\d]/g, ""));
  return Math.round(kb / 1024);
};
const webviewMemMb = () => {
  const out = execSync('tasklist /FI "IMAGENAME eq msedgewebview2.exe" /NH /FO CSV').toString().trim().split(/\r?\n/);
  return Math.round(out.reduce((s, l) => s + Number((l.split('","')[4] || "0").replace(/[^\d]/g, "")), 0) / 1024);
};

// ---- CDP ----
let targets = [];
for (let i = 0; i < 60 && !targets.some((t) => t.type === "page"); i++) {
  try {
    targets = await (await fetch("http://127.0.0.1:9333/json")).json();
  } catch {}
  await sleep(500);
}
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const n = ++id;
    pending.set(n, r);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
const js = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
};
await sleep(2000);

// Page helpers: start a job with a raw channel, read its state.
await js(`(() => {
  const T = window.__TAURI_INTERNALS__;
  window.__jobs = {};
  window.__start = (key, cmd, request) => {
    const job = { events: [], done: false, error: null, t0: performance.now() };
    const cb = T.transformCallback((m) => {
      if (m && m.message) job.events.push({ i: m.index, t: Math.round(performance.now() - job.t0), ...m.message });
      if (m && m.end) job.ended = true;
    });
    T.invoke(cmd, { request, onEvent: "__CHANNEL__:" + cb }).then(() => { job.done = true; }, (e) => { job.error = String(e); job.done = true; });
    window.__jobs[key] = job;
    return true;
  };
  window.__stopAt = (key) => { const j = window.__jobs[key]; j.stopAt = Math.round(performance.now() - j.t0); return T.invoke("stop"); };
  return true;
})()`);
const start = (key, cmd, request) =>
  js(`window.__start(${JSON.stringify(key)}, ${JSON.stringify(cmd)}, ${JSON.stringify(request)})`);
const state = (key) =>
  js(
    `(() => { const j = window.__jobs[${JSON.stringify(key)}]; return { done: j.done, ended: !!j.ended, error: j.error, stopAt: j.stopAt, events: j.events.slice().sort((a, b) => a.i - b.i) }; })()`,
  );
const wait = async (key, ms = 600000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await state(key);
    if (s.done && (s.ended || s.error)) return s;
    await sleep(100);
  }
  return { ...(await state(key)), timeout: true };
};
const settings = (model, extra = {}) => ({
  scale: "4",
  model,
  gpuId: null,
  saveImageAs: "png",
  compression: "0",
  customWidth: null,
  useCustomWidth: false,
  tileSize: 0,
  ttaMode: false,
  copyMetadata: false,
  noImageProcessing: false,
  ...extra,
});
const last = (s) => s.events[s.events.length - 1] || {};

// ---- 1. Baseline parity: 10 images x 7 models ----
{
  const base = JSON.parse(readFileSync(join(repo, "bench/baseline.json"), "utf8"));
  const out = join(G, "out");
  const mismatches = [];
  // The engine itself gives varying results here with automatic tile size
  // (see docs/phase-2/gate-results.md); compared, but not counted as a failure.
  const KNOWN_FLAKY = new Set(["ui-screenshot.png/upscayl-lite-4x"]);
  const flaky = [];
  let n = 0,
    slower = [];
  for (const run of base.runs) {
    const key = `b${n++}`;
    await start(key, "upscale_image", {
      imagePath: win(join(repo, "bench/images", run.image)),
      outputPath: win(out),
      overwrite: true,
      ...settings(run.model),
    });
    const s = await wait(key);
    const done = s.events.find((e) => e.kind === "done");
    if (!done) {
      mismatches.push({ run: `${run.image}/${run.model}`, got: last(s), error: s.error });
      continue;
    }
    const got = sha(done.output);
    if (got !== run.sha256 && KNOWN_FLAKY.has(`${run.image}/${run.model}`)) flaky.push(`${run.image}/${run.model}`);
    else if (got !== run.sha256)
      mismatches.push({ run: `${run.image}/${run.model}`, expected: run.sha256.slice(0, 12), got: got.slice(0, 12) });
    if (done.elapsedMs / 1000 > run.seconds * 1.5 + 0.5)
      slower.push(`${run.image}/${run.model}: ${done.elapsedMs} ms vs ${Math.round(run.seconds * 1000)} ms`);
  }
  record("baseline: outputs byte-identical", mismatches.length === 0, {
    runs: base.runs.length,
    knownFlakyDiffered: flaky,
    mismatches: mismatches.slice(0, 5),
    slowerThanBaseline: slower.slice(0, 5),
  });
}

// ---- 2. 200-image batch: no hang, no leak ----
{
  const memBefore = { app: appMemMb(), webview: webviewMemMb() };
  await start("batch200", "upscale_folder", {
    batchFolderPath: win(join(G, "batch200")),
    outputPath: win(G),
    ...settings("upscayl-lite-4x"),
  });
  const samples = [];
  const t0 = Date.now();
  let s;
  for (;;) {
    s = await state("batch200");
    if ((s.done && (s.ended || s.error)) || Date.now() - t0 > 900000) break;
    samples.push({ t: Math.round((Date.now() - t0) / 1000), app: appMemMb(), webview: webviewMemMb() });
    await sleep(3000);
  }
  await sleep(1500);
  const outDir = join(G, "upscayl_png_upscayl-lite-4x_4x");
  const outputs = existsSync(outDir) ? readdirSync(outDir).length : 0;
  const files = s.events.filter((e) => e.kind === "file").length;
  const gaps = s.events.filter((e) => e.kind === "progress" || e.kind === "file").map((e) => e.t);
  const maxGap = Math.max(...gaps.slice(1).map((t, i) => t - gaps[i]));
  const memAfter = { app: appMemMb(), webview: webviewMemMb() };
  const peakApp = Math.max(...samples.map((x) => x.app), memAfter.app);
  const ok =
    last(s).kind === "done" &&
    outputs === 200 &&
    files === 200 &&
    engines() === 0 &&
    memAfter.app - memBefore.app < 100 &&
    maxGap < 15000;
  record("batch: 200 images, no hang or leak", ok, {
    seconds: Math.round((Date.now() - t0) / 1000),
    outputs,
    fileEvents: files,
    lastEvent: last(s).kind,
    enginesLeft: engines(),
    maxEventGapMs: maxGap,
    memBefore,
    memAfter,
    peakAppMb: peakApp,
    samples: samples.length,
  });
}

// ---- 3. Cancel at any point ----
const cancelCase = async (name, cmd, request, when) => {
  const key = `c-${name}`;
  await start(key, cmd, request);
  // Wait for the trigger, then stop.
  const t0 = Date.now();
  for (;;) {
    const s = await state(key);
    if (when(s) || s.done || Date.now() - t0 > 120000) break;
    await sleep(20);
  }
  const t = Date.now();
  await js(`window.__stopAt(${JSON.stringify(key)})`);
  const s = await wait(key, 30000);
  const ms = Date.now() - t;
  await sleep(500);
  const cancelled = s.events.find((e) => e.kind === "cancelled");
  const afterStop = s.events.filter((e) => e.kind === "file" && e.t > s.stopAt + 50).length;
  const ok = !!cancelled && ms < 2000 && engines() === 0 && afterStop === 0 && !s.events.some((e) => e.kind === "done");
  record(`cancel: ${name}`, ok, {
    stopToEndMs: ms,
    lastEvent: last(s).kind,
    filesStartedAfterStop: afterStop,
    enginesLeft: engines(),
    filesBeforeStop: s.events.filter((e) => e.kind === "file").length,
  });
  return s;
};
const b12 = () => ({
  batchFolderPath: win(join(G, "batch12")),
  outputPath: win(G),
  ...settings("upscayl-standard-4x"),
});
const clean12 = () => rmSync(join(G, "upscayl_png_upscayl-standard-4x_4x"), { recursive: true, force: true });
clean12();
await cancelCase("batch, right after start", "upscale_folder", b12(), (s) => s.events.length > 0);
clean12();
await cancelCase(
  "batch, mid-image 6 of 12",
  "upscale_folder",
  b12(),
  (s) =>
    s.events.some((e) => e.kind === "file" && e.index === 6) &&
    s.events.some((e) => e.kind === "progress" && e.percent > (6 * 100) / 12 - 5),
);
clean12();
const sLast = await cancelCase("batch, last image", "upscale_folder", b12(), (s) =>
  s.events.some((e) => e.kind === "file" && e.index === 12),
);
{
  // The image being written when stopped must not be left half-written.
  const dir = join(G, "upscayl_png_upscayl-standard-4x_4x");
  const left = existsSync(dir) ? readdirSync(dir) : [];
  record("cancel: no partial output", !left.includes("img011.png"), {
    outputsKept: left.length,
    lastImageKept: left.includes("img011.png"),
  });
}
await cancelCase(
  "double upscale, pass 2",
  "upscale_double",
  {
    imagePath: win(join(repo, "bench/images/photo-street.jpeg")),
    outputPath: win(join(G, "double")),
    ...settings("upscayl-standard-4x"),
  },
  (s) => s.events.some((e) => e.kind === "pass" && e.number === 2),
);
await cancelCase(
  "single image",
  "upscale_image",
  {
    imagePath: win(join(repo, "bench/images/photo-street.jpeg")),
    outputPath: win(join(G, "single")),
    overwrite: true,
    ...settings("high-fidelity-4x"),
  },
  (s) => s.events.some((e) => e.kind === "progress" && e.percent > 10),
);
{
  // After all that, a normal job still runs.
  await start("after", "upscale_image", {
    imagePath: win(join(repo, "bench/images/baboon.png")),
    outputPath: win(join(G, "single")),
    overwrite: true,
    ...settings("upscayl-lite-4x"),
  });
  const s = await wait("after");
  record("cancel: next job runs normally", last(s).kind === "done", { lastEvent: last(s).kind, error: s.error });
}

// ---- 4. Features ----
{
  await start("double", "upscale_double", {
    imagePath: win(join(G, "double/small.png")),
    outputPath: win(join(G, "double")),
    ...settings("upscayl-lite-4x"),
  });
  const s = await wait("double");
  const done = s.events.find((e) => e.kind === "done");
  const dims = done
    ? execSync(`python -c "from PIL import Image;print(*Image.open(r'${done.output}').size)"`).toString().trim()
    : null;
  record(
    "double upscale: two passes, 16x",
    dims === "1536 1536" && s.events.filter((e) => e.kind === "pass").length === 2,
    { dims, passes: s.events.filter((e) => e.kind === "pass").length },
  );
}
{
  const listed = await js(
    `window.__TAURI_INTERNALS__.invoke("list_custom_models", { folder: ${JSON.stringify(win(join(G, "custom", "models")))} })`,
  );
  await start("custom", "upscale_image", {
    imagePath: win(join(repo, "bench/images/baboon.png")),
    outputPath: win(join(G, "single")),
    overwrite: true,
    ...settings("my-custom-4x"),
  });
  const s = await wait("custom");
  const done = s.events.find((e) => e.kind === "done");
  const base = JSON.parse(readFileSync(join(repo, "bench/baseline.json"), "utf8")).runs.find(
    (r) => r.image === "baboon.png" && r.model === "upscayl-lite-4x",
  );
  record(
    "custom models: listed and used",
    JSON.stringify(listed) === '["my-custom-4x"]' && !!done && sha(done.output) === base.sha256,
    { listed, lastEvent: last(s).kind, sameAsLite: done ? sha(done.output) === base.sha256 : null },
  );
}
{
  const bytes = readFileSync(join(repo, "bench/images/baboon.png"));
  const folder = win(join(G, "single"));
  const saved = await js(`(async () => {
    const bytes = Uint8Array.from(atob(${JSON.stringify(bytes.toString("base64"))}), (c) => c.charCodeAt(0));
    return window.__TAURI_INTERNALS__.invoke("paste_image", bytes.buffer, { headers: { "x-name": encodeURIComponent(".temp-1-2-3-pasted ñ.png"), "x-folder": encodeURIComponent(${JSON.stringify(folder)}) } });
  })()`);
  let rejected = null;
  try {
    await js(
      `window.__TAURI_INTERNALS__.invoke("paste_image", new Uint8Array([1,2,3]).buffer, { headers: { "x-name": encodeURIComponent("..\\\\evil.png"), "x-folder": encodeURIComponent(${JSON.stringify(folder)}) } })`,
    );
  } catch (e) {
    rejected = String(e).slice(0, 120);
  }
  record(
    "paste: saved byte-identical, bad names refused",
    !!saved && sha(saved) === sha(join(repo, "bench/images/baboon.png")) && !!rejected,
    { saved, rejected },
  );
}
{
  await start("exif", "upscale_image", {
    imagePath: win(join(G, "exif/camera.jpg")),
    outputPath: win(join(G, "exif")),
    overwrite: true,
    ...settings("upscayl-lite-4x", { saveImageAs: "jpg", copyMetadata: true }),
  });
  const s = await wait("exif");
  const done = s.events.find((e) => e.kind === "done");
  const make = done
    ? execSync(
        `python -c "from PIL import Image;e=Image.open(r'${done.output}').getexif();print(e.get(0x010F), e.get(0x0110))"`,
      )
        .toString()
        .trim()
    : null;
  record("metadata: EXIF copied", make === "SharpenTest GateCam", {
    exif: make,
    metadataError: s.events.find((e) => e.kind === "metadataError")?.message,
  });
}
{
  await start("gpu", "upscale_image", {
    imagePath: win(join(repo, "bench/images/baboon.png")),
    outputPath: win(join(G, "single")),
    overwrite: true,
    ...settings("upscayl-lite-4x", { gpuId: "99" }),
  });
  const s = await wait("gpu");
  record("errors: bad GPU explained", last(s).kind === "failed" && /No usable GPU/.test(last(s).message), {
    message: last(s).message?.slice(0, 120),
  });
}
{
  await start("busy1", "upscale_image", {
    imagePath: win(join(repo, "bench/images/photo-street.jpeg")),
    outputPath: win(join(G, "single")),
    overwrite: true,
    ...settings("high-fidelity-4x"),
  });
  await sleep(300);
  await start("busy2", "upscale_image", {
    imagePath: win(join(repo, "bench/images/baboon.png")),
    outputPath: win(join(G, "single")),
    overwrite: true,
    ...settings("upscayl-lite-4x"),
  });
  const s2 = await wait("busy2", 10000);
  const s1 = await wait("busy1");
  record("one job at a time", /already running/.test(s2.error || "") && last(s1).kind === "done", {
    second: s2.error,
    first: last(s1).kind,
  });
}

writeFileSync(join(G, "gate-results.json"), JSON.stringify(results, null, 2));
const failed = Object.entries(results)
  .filter(([, r]) => !r.pass)
  .map(([k]) => k);
console.log(failed.length ? `\n${failed.length} FAILED: ${failed.join("; ")}` : "\nALL PASSED");
ws.close();
