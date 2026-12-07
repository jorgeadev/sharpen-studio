# Changelog

## 0.1.1

### Fixed

- The installer and uninstaller show Sharpen Studio's icon instead of the default installer icon.
- The installer's welcome and finish pages have a Sharpen Studio side image.

## 0.1.0 — first release

Sharpen Studio is a Windows AI image upscaler, forked from [Upscayl](https://github.com/upscayl/upscayl) v2.15.1 and rebuilt on Tauri.

### New

- **Tauri app** instead of Electron: a much smaller app, with the same Real-ESRGAN engine running on your graphics card (Vulkan).
- **New interface** in a dark, thin-line style, with Liquid Glass controls, in English and Spanish.
- **Model picker** with a large before/after sample of each model and non-commercial licence badges.
- **Comparison and lens views** that stay smooth on huge results (16000 × 15360), with zoom, pan, fit and 1:1.
- **Batch queue** showing every image, failures with their reason, Stop, and Open output folder.
- **Presets** for model, scale, format, compression and output folder.
- **Settings page** with sections and a sidebar index.
- **Progress panel** with an accurate percentage (including saving and double upscales), elapsed time and Stop.
- **Automatic updates** from GitHub Releases, signed and verified.
- **Windows notifications** with the app's name and icon.

### Changed

- Tile size defaults to 256, which avoids corrupted tiles on large images with the Lite model.
- Logs are plain text; diagnostics can be copied from Settings for bug reports.

### Known limitations

- The installer isn't code-signed yet, so Windows SmartScreen warns about an unknown publisher: choose "More info", then "Run anyway".
- Windows 10 and 11, 64-bit only. A graphics card with Vulkan support is required.
- Remacri, Ultramix and Ultrasharp have non-commercial licences; see [MODEL_LICENSES.md](MODEL_LICENSES.md).
- Error messages from the upscaling backend are in English only.
