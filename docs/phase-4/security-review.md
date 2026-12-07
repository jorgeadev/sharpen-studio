# Security review: Tauri build (Phase 4)

Reviewed 2026-12-06 on `develop` (after PR #22). Scope: the Tauri app that
ships in v1 (`src-tauri/` and the UI in `renderer/`). The Electron build is
being retired and is out of scope, except where its packages show up in the
dependency audit.

## Summary

| Area                       | Result                                                                                                                                                                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What JavaScript may call   | `core:default` only: Sharpen Studio's own commands, events, app info. No shell, file-system, dialog or opener access from the page.                                                                                                                            |
| Engine (sidecar) arguments | Built in Rust from checked settings; passed as separate arguments, never through a shell.                                                                                                                                                                      |
| Network                    | One call: the update check to GitHub Releases, from Rust, only when the user allows auto-update or clicks "Check for updates". No `fetch`/XHR/WebSocket in the UI; the CSP allows only the app itself and IPC. Links open in the user's browser, http(s) only. |
| Files the page can display | Asset scope starts empty; only picked or dropped files and folders, and results, are added.                                                                                                                                                                    |
| Folder listing             | Only folders the user picked or dropped (`list_batch_inputs`).                                                                                                                                                                                                 |
| Test hooks                 | `SHARPEN_TEST_PICK`, `SHARPEN_TEST_PICK_IMAGE`, `SHARPEN_TEST_GPU` exist only in debug builds (`#[cfg(debug_assertions)]`).                                                                                                                                    |
| Rust dependencies          | 2 advisories (quick-xml denial of service via little_exif), accepted for now; 5 "unmaintained" notices, none reachable in a way that matters.                                                                                                                  |
| npm dependencies           | 55 advisories, all in the Electron build's packages or build-time tooling; none ship in the Tauri app.                                                                                                                                                         |

## Details

### Capabilities

`src-tauri/capabilities/default.json` grants `core:default` to the main
window and nothing else. The shell, dialog, opener, notification and log
plugins are used from Rust only; the page cannot call their commands.

### The engine

`upscayl-bin` runs as a Tauri sidecar from Rust (`jobs.rs`, `gpu.rs`).
Every request is checked before a process starts (`engine.rs`):

- output format: png, jpg or webp;
- scale: 1–16; GPU ID: digits and commas;
- compression: 0–100 digits; custom width: digits; tile size: a number;
- model name: letters, digits, `- _ . ( )` and spaces, no `..`, and the
  model's `.param` and `.bin` must both exist in the bundled or custom
  models folder.

Arguments are a list (no shell, no string joining), so a value cannot add
flags or commands. Only one GPU job runs at a time; Stop and app exit kill
the engine.

### Network

The only request the app makes is the update check (`src-tauri/src/updater.rs`):
`https://github.com/jorgeadev/sharpen-studio/releases/latest/download/latest.json`,
then, if the user accepts, the installer it names. It runs in Rust, so the
page's CSP stays
`default-src 'self'; img-src 'self' asset: http://asset.localhost data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ipc: http://ipc.localhost`
(no remote scripts, no `eval`). It happens 5 s after launch when
"Auto update" is on (the default; the onboarding shows the switch), or when
the user clicks "Check for updates". Nothing installs without a click.

Every update is checked against the public key in `tauri.conf.json`
(minisign) before it runs; a file not signed with the private key is
refused. The private key and its password are GitHub secrets
(`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`); the
owner keeps a backup offline. HTTPS only: plain HTTP is allowed only by a
test config passed at build time, never in the shipped config.

### Files

The page can ask Rust to read an image path and write results into an
existing folder (upscale, paste). These paths come from the user's picks in
normal use, but Rust does not prove that a given path was picked. With no
remote content and a strict CSP, the only way to send such a request is code
the app itself ships, so this is accepted. A stricter rule (only picked
paths) would need the remembered output folder to be stored on the Rust
side; revisit if the app ever loads remote content.

## Accepted findings

| Finding                                                                            | Why accepted                                                                                                                                                   | Look again                          |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| RUSTSEC-2026-0194 / -0195, quick-xml 0.37 via little_exif                          | Denial of service only; metadata copy is off by default and runs on the user's own images; no fixed little_exif yet. Ignored in `src-tauri/.cargo/audit.toml`. | 2027-03-01 or a little_exif release |
| `chrono`, `paste` unmaintained                                                     | Pulled in by Tauri and little_exif; no known vulnerability.                                                                                                    | Each Tauri update                   |
| `zbus*` unmaintained                                                               | Linux only; not in the Windows build.                                                                                                                          | If Linux ships                      |
| npm advisories in electron, electron-settings, electron-updater, exiftool-vendored | Electron build only.                                                                                                                                           | Removed when Electron is retired    |
| npm advisories in vite, postcss, nanoid, picomatch (Tailwind/Vite)                 | Build tools; not in the shipped app. Moved `@tailwindcss/*` to devDependencies so `pnpm audit --prod` reflects this.                                           | Weekly audit                        |

## Still to do in Phase 4

- Retire the Electron build now that the Tauri installer and updater are
  in place (removes most npm advisories).
- Sign the executable and installer.
