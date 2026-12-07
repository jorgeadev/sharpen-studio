# Phase 1 results: Tauri 2 spike

**Decision: go.** All four go criteria pass, plus two extra checks. Phase 2
(port to Tauri) can start.

Measured on Windows 11, RTX 4080 (driver 621.47), on 2026-12-05.
Reproduce with `python bench/run_baseline.py` and, after `pnpm build` in
`spike/tauri-sidecar`, `python bench/check_spike.py`.

## Go criteria

| Criterion                                        | Result   | Measured                                                                             |
| ------------------------------------------------ | -------- | ------------------------------------------------------------------------------------ |
| Output matches the Electron/CLI baseline         | **Pass** | 10/10 images byte-identical (SHA-256)                                                |
| Cancel stops the engine in < 2 s, no orphan      | **Pass** | Engine gone 144 ms after kill; no process left; partial file removed                 |
| Progress at least once per second                | **Pass** | Every 50–220 ms while tiles run (96 updates in 9 s)                                  |
| Clear error without a usable GPU                 | **Pass** | "No usable GPU was found. Sharpen Studio needs a graphics card with Vulkan support…" |
| Extra: quitting mid-job leaves no engine running | **Pass** | 0 orphans                                                                            |
| Extra: missing input reported as failure         | **Pass** | Reported as failed although the engine exits 0                                       |

The GPU check is simulated with an invalid GPU id. A real machine without
Vulkan still needs a test in a VM before release.

## Baseline (CLI engine, 10 images × 7 models, 70 runs)

All runs succeeded, and repeating the 10 default-model runs gave byte-identical
output, so hashes work as a regression test.

| Model                | Avg time per image | Peak engine RAM |
| -------------------- | ------------------ | --------------- |
| upscayl-lite-4x      | 0.84 s             | 388 MB          |
| digital-art-4x       | 1.17 s             | 588 MB          |
| upscayl-standard-4x  | 2.22 s             | 1.33 GB         |
| ultrasharp-4x        | 2.23 s             | 1.33 GB         |
| ultramix-balanced-4x | 2.25 s             | 1.33 GB         |
| remacri-4x           | 2.29 s             | 1.33 GB         |
| high-fidelity-4x     | 2.33 s             | 1.33 GB         |

Test images are small (125 px to 1120 px wide); raw data in `bench/baseline.json`.

## Size

The spike's executable is 10.6 MB, against 326 MB for the Electron runtime
alone (the engine and models are the same in both).

## Findings Phase 2 must carry over

1. **The engine's exit code cannot be trusted.** A missing input exits 0;
   a bad GPU or missing model exits 127. Success = exit 0 **and** no
   `Error` line **and** the output file exists.
2. **Never pass a `\\?\` path to the engine.** Tauri returns resource paths in
   that form on Windows, and the engine treats them as relative to its own
   folder ("model missing"). Run every path through `dunce::simplified`.
3. **Relative model paths resolve against the engine's folder**, not the
   working directory. Always pass absolute paths.
4. **Two silent phases.** The engine prints nothing for ~1.3 s while it
   loads the model and ~2 s while it writes a large PNG. The UI should show
   "Loading model…" (from the `started` event) and "Saving…" (from the
   `resizing` stage), not a frozen bar.
5. **Bundle `vcomp140.dll` next to the sidecar** (Tauri copies only the
   `.exe`). `vcomp140d.dll` is never loaded and is a debug runtime Microsoft
   does not allow redistributing: remove it from `resources/win/bin`.
6. **Kill the engine on app exit** (`RunEvent::Exit`), not only on cancel.
7. **No shell permission for the page.** The spike spawns the sidecar from
   Rust only; the capability file grants the webview nothing but its own
   commands. Keep it that way.
8. `serde(rename_all)` on an enum renames variants only; use
   `rename_all_fields = "camelCase"` too, or the page gets snake_case fields.

## Spike layout

`spike/tauri-sidecar/` is a standalone Tauri 2 + Vite + React app with its
own lockfile. `pnpm setup` copies the engine, `vcomp140.dll` and one model in
from the main app; `pnpm dev` / `pnpm build` run it. The autorun hook
(`SPIKE_AUTORUN`) exists only for the checks and is not to be ported.
