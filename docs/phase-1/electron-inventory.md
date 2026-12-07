# Electron main process: what Phase 2 has to port

Inventory of everything the Electron main process (`electron/`) does today,
as the checklist for the Tauri port. Each row names the Tauri 2 replacement.

## Commands (renderer → main)

| Today (IPC name in `common/electron-commands.ts`) | What it does                                                           | Tauri 2 replacement                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------- |
| `SELECT_FILE`                                     | Native open dialog for one image                                       | `tauri-plugin-dialog` `open()`                                  |
| `SELECT_FOLDER`                                   | Native folder dialog (output / batch input)                            | `tauri-plugin-dialog` `open({ directory })`                     |
| `SELECT_CUSTOM_MODEL_FOLDER`                      | Folder dialog, then lists `*.param`/`*.bin` pairs                      | Dialog + Rust command that scans the folder                     |
| `GET_MODELS_LIST`                                 | Lists custom models in a saved folder                                  | Rust command                                                    |
| `UPSCAYL`                                         | Single image: build args, spawn engine, stream progress, copy metadata | Rust command + sidecar + `Channel` (spike)                      |
| `DOUBLE_UPSCAYL`                                  | Same, run twice (output of pass 1 → input of pass 2)                   | Same command with `passes: 2`                                   |
| `FOLDER_UPSCAYL`                                  | Batch: engine gets a directory in and out                              | Same sidecar, directory arguments                               |
| `STOP`                                            | Kills every running engine process                                     | Rust command; kill child, mark job cancelled                    |
| `OPEN_FOLDER`                                     | Opens a folder in Explorer                                             | `tauri-plugin-opener`                                           |
| `PASTE_IMAGE`                                     | Writes a pasted image (base64) to a temp file                          | Rust command writing to the app temp dir                        |
| `get-gpu-info`                                    | Chromium GPU info for System info                                      | Not available in WebView2; use `wgpu`/DXGI adapter list or drop |
| `get-app-version`                                 | Version string                                                         | `@tauri-apps/api/app` `getVersion()`                            |

## Events (main → renderer)

`UPSCAYL_PROGRESS`, `DOUBLE_UPSCAYL_PROGRESS`, `FOLDER_UPSCAYL_PROGRESS`,
`*_DONE`, `UPSCAYL_ERROR`, `UPSCAYL_WARNING`, `METADATA_ERROR`,
`SCALING_AND_CONVERTING`, `PASTE_IMAGE_SAVE_*`, `OS`, and `LOG`, which streams
main-process log lines into the in-app log viewer (Settings → Logs).
In Tauri these become one typed `Channel<JobEvent>` per job
(`Progress { percent } | Stage { name } | Done { path } | Error { message } | Warning`),
instead of a dozen global string events.

Unused names to drop: `UPSCAYL_VIDEO*` and `FFMPEG_VIDEO_*` (nothing sends or
listens for them). Logs move to `tauri-plugin-log`, which can forward to the webview.

## Behaviour hidden in the handlers

- **Progress parsing.** The engine prints `NN.NN%` lines on stderr. Electron
  forwards raw chunks; the renderer parses them. Port: parse in Rust, send numbers.
- **Error detection is a substring match** on `"Error"` or `"failed"` in stderr,
  which also kills the process. The exit code alone is not enough either (a
  missing input exits 0). Port: success = exit 0, no `Error` line, and the output
  file exists; see `spike-results.md`.
- **"Already upscaled" shortcut.** If the output file exists and overwrite is off,
  the engine is skipped and the old file is returned.
- **Windows path length.** Output paths of 255+ characters are refused with an error.
- **Output naming** is built in `get-arguments.ts` (`<name>_upscayl_<scale>x_<model>.<ext>`).
  Rename the suffix during the port.
- **Taskbar progress** via `BrowserWindow.setProgressBar`. Tauri: `Window::set_progress_bar`.
- **Notifications** on success/failure unless turned off. Tauri: `tauri-plugin-notification`.
- **Metadata copy** uses `exiftool-vendored`, which bundles Perl + ExifTool (~25 MB).
  Port options: ExifTool as a second sidecar, or a Rust EXIF crate (`little_exif`)
  for the common tags. Decide in Phase 2.
- **Auto-update** via `electron-updater`, only when the renderer's
  `localStorage.autoUpdate` is not `"false"`. Tauri: `tauri-plugin-updater`
  (needs an update-signing key, separate from code signing).

## Settings

Almost every user setting lives in the renderer's `localStorage` (jotai atoms).
The main process reads some of them back with `webContents.executeJavaScript`
(`lastImagePath`, output folder, custom models folder, `autoUpdate`).
`electron-settings` only stores macOS security bookmarks (dead on Windows).
Port: keep UI settings in the renderer; pass what Rust needs as command arguments.
No reads from the webview.

## Security problems the port fixes

The window runs with `nodeIntegration: true` and `webSecurity: false`, and a
custom `file://` handler serves any path on disk. Any script running in the
page can reach Node and every local file. Tauri's capability allow-list (only the
commands and paths we grant) replaces this. Do not recreate a "serve any file"
protocol: use `convertFileSrc` with an asset-protocol scope limited to the
input and output folders.

## Leftovers to delete

- `electron/build/icon.icns`, `electron/build/background.png` (macOS-only, copied in by t/v3)
- macOS App Store code paths (`FEATURE_FLAGS.APP_STORE_BUILD`, security-scoped bookmarks)
- Linux icon paths in `utils/show-notification.ts`
