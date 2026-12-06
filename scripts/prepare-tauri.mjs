// Copies the engine into src-tauri/binaries under the name Tauri expects for a
// sidecar: <name>-<target-triple>.exe. Models and vcomp140.dll are bundled
// straight from resources/ (see bundle.resources in src-tauri/tauri.conf.json).
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "resources", "win", "bin", "upscayl-bin.exe");
const dir = join(root, "src-tauri", "binaries");
const to = join(dir, "upscayl-bin-x86_64-pc-windows-msvc.exe");

mkdirSync(dir, { recursive: true });
if (!existsSync(to) || statSync(to).mtimeMs < statSync(from).mtimeMs) {
  copyFileSync(from, to);
  console.log("engine copied to src-tauri/binaries");
}
