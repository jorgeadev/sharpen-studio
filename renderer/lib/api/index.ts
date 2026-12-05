import { createElectronBackend } from "./electron";
import { createMockBackend } from "./mock";
import type { Backend } from "./types";

export type * from "./types";

function pickBackend(): Backend {
  if (typeof window !== "undefined" && window.electron) return createElectronBackend();
  return createMockBackend();
}

/** The one backend the UI talks to, chosen once at startup. */
export const api: Backend = pickBackend();
