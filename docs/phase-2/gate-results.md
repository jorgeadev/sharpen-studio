# Phase 2 completion check (Tauri build)

Run on Dec 5, 2026, on the development machine (Windows 11, NVIDIA GPU), with a
debug build of the Tauri app driven through WebView2's debug port. Rerun it with
`bench/make_gate_data.py` and `bench/tauri_gate.mjs` (instructions in the
script's header).

## Result

Phase 2's three "done when" criteria are met, with one engine finding below.

| Check                                                    | Result                                                                                                                                         |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 10-image set vs the Phase 1 baseline (70 runs, 7 models) | 69 of 70 byte-identical; the 70th is engine nondeterminism, see below                                                                          |
| 200-image batch                                          | 200 of 200 written in 182 s; no hang (longest gap between events 0.8 s); app memory 43 → 44 MB, WebView 1429 → 1436 MB; no engine left running |
| Stop right after a batch starts                          | stopped in 6 ms                                                                                                                                |
| Stop mid-image (6 of 12)                                 | stopped in 252 ms, no later image started                                                                                                      |
| Stop on the last image                                   | stopped in 5 ms; the half-written image was removed                                                                                            |
| Stop during double upscale pass 2                        | stopped in 108 ms                                                                                                                              |
| Stop a single image                                      | stopped in 221 ms                                                                                                                              |
| A job after all those stops                              | runs normally                                                                                                                                  |
| Double upscale                                           | two passes, 96 px → 1536 px (16×)                                                                                                              |
| Custom models                                            | folder listed; the copied lite model gives the lite model's exact output                                                                       |
| Paste                                                    | saved byte-identical, including a non-ASCII name; a path in the name is refused                                                                |
| Metadata copy                                            | EXIF (camera make and model) copied to the output                                                                                              |
| Bad GPU ID                                               | "No usable GPU was found…"                                                                                                                     |
| Second job while one runs                                | refused: "An upscale is already running…"                                                                                                      |
| Stop button in the UI                                    | overlay closes, engine stops, no output written                                                                                                |

## Finding: the engine is not deterministic with automatic tile size

`ui-screenshot.png` (the largest test image) with `upscayl-lite-4x` gives
varying output when the engine picks the tile size itself. This happens with
the engine alone, outside both apps:

- 8 direct runs: 3 different results. One had 2.3 % of pixels wrong (differences
  up to 255, a corrupted tile); another differed only in file bytes.
- 10 more direct runs: 9 identical, 1 different.
- With a fixed tile size (`-t 256`): 10 of 10 identical.
- `upscayl-standard-4x` and `digital-art-4x` on the same image: 6 of 6
  identical each.

The Electron build has the same behaviour, since it runs the same engine.
Options: a fixed default tile size (needs measuring for speed and GPU memory on
smaller GPUs), or reporting it upstream. Decision pending.

## Custom models must be in a folder named "models"

The engine refuses a model path that does not contain "models" ("Unknown model
dir type"). Upscayl's custom-models guide says the same. The Tauri build now
says so when the folder is chosen, instead of failing at the first upscale.

## Fixed in both builds along the way

- Stop left the progress overlay on screen; it now closes.
