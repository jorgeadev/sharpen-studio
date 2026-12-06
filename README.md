<div align="center">

<img src="renderer/public/logo.svg" width="96" alt="Sharpen Studio logo">

# Sharpen Studio

Offline AI image upscaler for Windows.

</div>

Sharpen Studio upscales photos, scans and artwork on your own GPU with
Real-ESRGAN models. Nothing leaves your machine: no accounts, no cloud,
no telemetry.

> [!NOTE]
> Sharpen Studio is in early development (`0.x`). Expect changes between
> releases until `1.0.0`.

## Features

- Single-image and batch-folder upscaling
- Bundled models plus your own NCNN models from a folder
- Before/after comparison slider and lens view
- PNG, JPG and WebP output, optional metadata copy
- English and Spanish interface

## Requirements

- Windows 10 or 11, 64-bit
- A GPU with Vulkan support

## Development

Use **Node.js 22 LTS** (see `.nvmrc`) and **pnpm**.

> [!NOTE]
> Under Node 26, Electron's installer stops extracting partway through without
> an error, and `pnpm dev` then fails with `Error: Electron uninstall`.

```sh
git clone https://github.com/jorgeadev/sharpen-studio
cd sharpen-studio
pnpm install
pnpm dev          # run the app with hot reload
pnpm typecheck    # type-check renderer and main process
pnpm dist         # build the Windows installer into dist/
```

The app is moving from Electron to Tauri. The Tauri build lives in
`src-tauri/` and needs [Rust](https://rustup.rs) as well. It has every feature
of the Electron build; the move finishes when the installer and updater move
over too (Phase 4).

```sh
pnpm tauri:dev    # run the Tauri app with hot reload
pnpm tauri:build  # build the Tauri installer into src-tauri/target/release/bundle/
cd src-tauri && cargo test
```

`pnpm tauri:build` also signs the update files for the in-app updater, so it
needs the updater key in `TAURI_SIGNING_PRIVATE_KEY` (the key or its path) and
its password in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Releases are built by
CI from a `v*` tag, which has both as secrets; `pnpm tauri build --no-bundle`
builds the app without them.

Branching: feature branches merge into `develop` by pull request, and only
`develop` merges into `main`. See [CONTRIBUTING-BRANCHES.md](CONTRIBUTING-BRANCHES.md).

## Credits

Sharpen Studio is a fork of [Upscayl](https://github.com/upscayl/upscayl)
by Nayam Amarshe, TGS963 and the Upscayl contributors. Upscaling runs on
[upscayl-ncnn](https://github.com/upscayl/upscayl-ncnn), based on
[Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) by Xintao Wang.
Model authors and licenses are listed in [NOTICE.md](NOTICE.md) and
[MODEL_LICENSES.md](MODEL_LICENSES.md). The exact upstream base is recorded
in [UPSTREAM.md](UPSTREAM.md).

## License

[AGPL-3.0](LICENSE). The complete source of every build is available in this
repository; the app links to it from its footer.
