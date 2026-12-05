import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import type { Backend, BackendEvents, SystemInfo } from "./types";

/** What src-tauri/src/lib.rs sends while a job runs (JobEvent). */
type JobEvent =
  | { kind: "started"; pid: number }
  | { kind: "progress"; percent: number }
  | { kind: "stage"; name: string }
  | { kind: "log"; line: string }
  | { kind: "done"; output: string; elapsedMs: number }
  | { kind: "cancelled" }
  | { kind: "failed"; message: string };

type Handler = (payload: unknown) => void;

/** Shown for features that still only exist in the Electron build. */
const NOT_YET = (what: string) =>
  `${what} is not available in the Tauri build yet. It is coming in the next step of the port.`;

export function createTauriBackend(): Backend {
  const handlers = new Map<string, Set<Handler>>();
  const emit = <E extends keyof BackendEvents>(event: E, payload?: BackendEvents[E]) =>
    handlers.get(event)?.forEach((h) => h(payload));

  // Links with target=_blank would open inside the app window; send every
  // http(s) link to the user's browser instead.
  document.addEventListener("click", (ev) => {
    const link = (ev.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (link && /^https?:\/\//i.test(link.href)) {
      ev.preventDefault();
      void invoke("open_url", { url: link.href });
    }
  });

  return {
    kind: "tauri",
    platform: "win",

    selectImage: () => invoke<string | null>("select_image"),
    selectFolder: () => invoke<string | null>("select_folder"),
    selectCustomModelsFolder: async () => {
      emit("warning", NOT_YET("Custom models"));
      return null;
    },
    // Called at startup when a custom folder was saved: stay quiet.
    requestCustomModels: () => emit("customModels", []),

    upscaleImage: (payload) => {
      const channel = new Channel<JobEvent>();
      channel.onmessage = (event) => {
        switch (event.kind) {
          case "progress":
            emit("progress", { mode: "image", data: `${event.percent.toFixed(2)}%` });
            break;
          case "stage":
            emit("finishing");
            break;
          case "log":
            emit("log", event.line);
            break;
          case "done":
            emit("done", { mode: "image", path: event.output });
            break;
          case "failed":
            emit("error", event.message);
            break;
        }
      };
      if (payload.copyMetadata) emit("metadataError", NOT_YET("Copying metadata"));
      invoke("upscale_image", { request: payload, onEvent: channel }).catch((e) => emit("error", String(e)));
    },
    upscaleDouble: () => emit("error", NOT_YET("Double upscale")),
    upscaleFolder: () => emit("error", NOT_YET("Batch upscale")),
    stop: () => void invoke("stop"),

    openFolder: (path) => void invoke("open_folder", { path }),
    pasteImage: () => emit("pasteFailed", NOT_YET("Pasting an image")),

    fileUrl: (path) => (path ? convertFileSrc(path) : ""),
    publicUrl: (relative) => "./" + relative,
    openExternal: (url) => void invoke("open_url", { url }),

    getAppVersion: () => getVersion(),
    getSystemInfo: () => invoke<SystemInfo>("system_info"),

    onFileDrop: (handler) => {
      // Rust handles the drop (so it can allow the file for the image viewer)
      // and forwards the path.
      const pending = listen<string>("file-dropped", (e) => handler(e.payload));
      return () => void pending.then((unlisten) => unlisten());
    },

    on: (event, handler) => {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(handler as Handler);
      return () => handlers.get(event)?.delete(handler as Handler);
    },
  };
}
