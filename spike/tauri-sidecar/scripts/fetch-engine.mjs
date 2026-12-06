// Copies the engine and one model from the main app into the spike.
// Tauri expects sidecars named <name>-<target-triple>.exe.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..", "..", "..");
const tauri = join(here, "..", "src-tauri");

mkdirSync(join(tauri, "binaries"), { recursive: true });
mkdirSync(join(tauri, "models"), { recursive: true });
copyFileSync(
  join(app, "resources", "win", "bin", "upscayl-bin.exe"),
  join(tauri, "binaries", "upscayl-bin-x86_64-pc-windows-msvc.exe"),
);
// The engine imports VCOMP140.DLL (OpenMP). Ship it beside the sidecar so a
// machine without the VC++ runtime can still run it.
copyFileSync(
  join(app, "resources", "win", "bin", "vcomp140.dll"),
  join(tauri, "binaries", "vcomp140.dll"),
);
for (const ext of ["param", "bin"]) {
  const f = `upscayl-standard-4x.${ext}`;
  copyFileSync(join(app, "resources", "models", f), join(tauri, "models", f));
}
console.log("engine + upscayl-standard-4x copied");
