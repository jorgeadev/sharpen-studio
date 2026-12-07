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

Sharpen Studio is a [Tauri](https://tauri.app) app: the interface is React +
Vite in `renderer/`, the backend is Rust in `src-tauri/`. You need
**Node.js 22 or later** (CI uses 22, see `.nvmrc`), **pnpm** and
[Rust](https://rustup.rs).

```sh
git clone https://github.com/jorgeadev/sharpen-studio
cd sharpen-studio
pnpm install
pnpm dev          # run the app with hot reload
pnpm typecheck    # type-check the interface
pnpm check        # format and lint with Biome (CI runs `biome ci`)
pnpm build        # build the Windows installer into src-tauri/target/release/bundle/
cd src-tauri && cargo test
```

`pnpm build` also signs the update files for the in-app updater, so it
needs the updater key in `TAURI_SIGNING_PRIVATE_KEY` (the key or its path) and
its password in `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Releases are built by
CI from a `v*` tag, which has both as secrets; `pnpm tauri build --no-bundle`
builds the app without them.

The repo is a pnpm workspace: the app is the root package and the download
website is `website/` (`pnpm site:dev`, see [website/README.md](website/README.md)).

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

## Code signing policy

See [docs/CODE_SIGNING.md](docs/CODE_SIGNING.md): what is signed, who can approve a release, and the privacy policy.

## License

[AGPL-3.0](LICENSE). The complete source of every build is available in this
repository; the app links to it from its footer.
