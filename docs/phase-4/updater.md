# App updates

Sharpen Studio updates itself from GitHub Releases with the Tauri updater
(`src-tauri/src/updater.rs`).

## How it works

1. 5 s after launch (when **Auto update** is on), or when the user clicks
   **Check for updates** in Settings, the app reads
   `https://github.com/jorgeadev/sharpen-studio/releases/latest/download/latest.json`.
2. If that names a newer version, a card offers **Restart and update**.
   Nothing downloads before the click.
3. The installer is downloaded and its signature is checked against the
   public key in `src-tauri/tauri.conf.json`. A file that was not signed
   with our private key is refused.
4. The installer runs in passive mode (progress bar only), replaces the app
   and opens it again. Settings are kept. While an upscale runs, updating
   is refused until it finishes or is stopped.

## Signing key

- **Private key** and **password**: GitHub secrets `TAURI_SIGNING_PRIVATE_KEY`
  and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, used only by the release workflow.
- **Backup**: the owner keeps the key file and password offline (password
  manager). If both the secret and the backup are lost, installed copies can
  never update again; users would have to download a new installer by hand.
- **Public key**: `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.

This key signs updates only. It is not Windows code signing (SmartScreen);
that is still to do.

## Releasing

1. Bump the version in **both** `package.json` and `src-tauri/Cargo.toml`
   (the release fails if they differ: the first is the app version, the second
   the `.exe` file version). Merge to `main`.
2. Tag `vX.Y.Z` on `main` and push the tag.
3. CI builds the installer, its `.sig` and `latest.json` into a **draft**
   release. Check it, then publish it. Installed apps see the update only
   once the release is published (drafts are not "latest").

## Testing an update locally

Uses a local HTTP server instead of GitHub. Plain HTTP is allowed only by a
config file passed at build time; the shipped config is HTTPS only.

1. `test.conf.json` (outside the repo):
   `{ "plugins": { "updater": { "endpoints": ["http://127.0.0.1:8799/latest.json"], "dangerousInsecureTransportProtocol": true } } }`
2. With the key in `TAURI_SIGNING_PRIVATE_KEY` and its password in
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, build and install the current
   version: `pnpm tauri build --config test.conf.json`.
3. Bump both versions, build again, and put the new installer, plus a
   `latest.json` that names it and holds its `.sig` text under
   `platforms.windows-x86_64`, in a folder. Serve that folder with
   `python -m http.server 8799 --bind 127.0.0.1`.
4. Start the installed app: the card appears after about 5 s. Click
   **Restart and update**; the app reopens on the new version.

Last run (2026-12-06): 0.1.0 → 0.1.1. The update was found, downloaded,
verified and installed, and the app reopened reporting 0.1.1.
