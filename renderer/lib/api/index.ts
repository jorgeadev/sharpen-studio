import { createElectronBackend } from "./electron";
import { createMockBackend } from "./mock";
import { createTauriBackend } from "./tauri";
import type { Backend } from "./types";

export type * from "./types";

function pickBackend(): Backend {
  if (typeof window === "undefined") return createMockBackend();
  if ("__TAURI_INTERNALS__" in window) return createTauriBackend();
  if (window.electron) return createElectronBackend();
  return createMockBackend();
}

/** The one backend the UI talks to, chosen once at startup. */
export const api: Backend = pickBackend();
