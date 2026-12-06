import type { Backend, BackendEvents } from "./types";

type Handler = (payload: unknown) => void;

/**
 * Backend for a plain browser (design previews, UI tests). Pickers return
 * nothing and upscales finish immediately without producing a file.
 */
export function createMockBackend(): Backend & {
  emit<E extends keyof BackendEvents>(event: E, payload: BackendEvents[E]): void;
} {
  const handlers = new Map<string, Set<Handler>>();
  const emit = (event: string, payload: unknown) => handlers.get(event)?.forEach((h) => h(payload));
  const log = (...args: unknown[]) => console.info("[mock backend]", ...args);

  return {
    kind: "mock",
    platform: "win",
    emit,

    selectImage: async () => null,
    selectFolder: async () => null,
    selectCustomModelsFolder: async () => null,
    requestCustomModels: (folder) => {
      log("requestCustomModels", folder);
      emit("customModels", []);
    },

    upscaleImage: (p) => log("upscaleImage", p),
    upscaleDouble: (p) => log("upscaleDouble", p),
    upscaleFolder: (p) => log("upscaleFolder", p),
    stop: () => log("stop"),

    openFolder: (path) => log("openFolder", path),
    pasteImage: ({ name }) => emit("pasteFailed", `Pasting is not available in the browser preview (${name}).`),

    fileUrl: (path) => "file:///" + path.replace(/\\/g, "/"),
    publicUrl: (relative) => "./" + relative,
    openExternal: (url) => window.open(url, "_blank", "noopener"),

    getAppVersion: async () => "0.0.0-preview",
    getSystemInfo: async () => ({ platform: "browser" }),
    listBatchInputs: async () => null,
    checkGpu: async () => null,
    updates: null,

    onFileDrop: () => () => {},
    on: (event, handler) => {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(handler as Handler);
      return () => handlers.get(event)?.delete(handler as Handler);
    },
  };
}
