import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import type { Backend, BackendEvents, GpuCheck, SystemInfo, UpdateInfo, UpscaleMode } from "./types";

/** What src-tauri/src/lib.rs sends while a job runs (JobEvent). */
type JobEvent =
  | { kind: "progress"; percent: number }
  | { kind: "pass"; number: number }
  | { kind: "file"; index: number; total: number; name: string }
  | { kind: "fileDone"; index: number; output: string }
  | { kind: "fileFailed"; index: number; message: string }
  | { kind: "stage"; name: string }
  | { kind: "log"; line: string }
  | { kind: "warning"; message: string }
  | { kind: "metadataError"; message: string }
  | { kind: "done"; output: string; elapsedMs: number }
  | { kind: "cancelled" }
  | { kind: "failed"; message: string };

type Handler = (payload: unknown) => void;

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

  /** Starts a job and turns its events into the UI's events. */
  const runJob = (command: string, mode: UpscaleMode, request: object) => {
    const channel = new Channel<JobEvent>();
    channel.onmessage = (event) => {
      switch (event.kind) {
        case "progress":
          emit("progress", { mode, data: `${event.percent.toFixed(2)}%` });
          break;
        case "pass":
          // The UI counts passes by a "0.00%" line, as the Electron build sent.
          emit("progress", { mode, data: "0.00%" });
          break;
        case "file":
          emit("batchFile", { index: event.index, total: event.total, name: event.name });
          emit("log", `[${event.index}/${event.total}] ${event.name}`);
          break;
        case "fileDone":
          emit("batchFileDone", { index: event.index, output: event.output });
          break;
        case "fileFailed":
          emit("batchFileFailed", { index: event.index, message: event.message });
          break;
        case "stage":
          emit("finishing");
          break;
        case "log":
          emit("log", event.line);
          break;
        case "warning":
          emit("warning", event.message);
          break;
        case "metadataError":
          emit("metadataError", event.message);
          break;
        case "done":
          emit("done", { mode, path: event.output });
          break;
        case "cancelled":
          emit("log", "Upscale stopped");
          emit("stopped");
          break;
        case "failed":
          emit("error", event.message);
          break;
      }
    };
    invoke(command, { request, onEvent: channel }).catch((e) => emit("error", String(e)));
  };

  return {
    kind: "tauri",
    platform: "win",

    selectImage: () => invoke<string | null>("select_image"),
    selectFolder: () => invoke<string | null>("select_folder"),
    selectCustomModelsFolder: () => invoke<string | null>("select_custom_models_folder"),
    requestCustomModels: (folder) => {
      invoke<string[]>("list_custom_models", { folder })
        .then((models) => emit("customModels", models))
        .catch((e) => {
          emit("customModels", []);
          emit("warning", String(e));
        });
    },

    upscaleImage: (payload) => runJob("upscale_image", "image", payload),
    upscaleDouble: (payload) => runJob("upscale_double", "double", payload),
    upscaleFolder: (payload) => runJob("upscale_folder", "batch", payload),
    stop: () => void invoke("stop"),

    openFolder: (path) => void invoke("open_folder", { path }),
    pasteImage: ({ name, folder, bytes }) => {
      // Raw bytes, not JSON: a pasted screenshot can be many megabytes.
      invoke<string>("paste_image", bytes, {
        headers: { "x-name": encodeURIComponent(name), "x-folder": encodeURIComponent(folder) },
      })
        .then((path) => emit("pasteSaved", path))
        .catch((e) => emit("pasteFailed", String(e)));
    },

    fileUrl: (path) => (path ? convertFileSrc(path) : ""),
    publicUrl: (relative) => "./" + relative,
    openExternal: (url) => void invoke("open_url", { url }),

    getAppVersion: () => getVersion(),
    getSystemInfo: () => invoke<SystemInfo>("system_info"),
    listBatchInputs: (folder) => invoke<string[]>("list_batch_inputs", { folder }),
    checkGpu: (again) => invoke<GpuCheck>("gpu_check", { again: again ?? false }),
    updates: {
      check: () => invoke<UpdateInfo | null>("check_update"),
      install: async (onProgress) => {
        const unlisten = await listen<{ downloaded: number; total: number | null }>("update-progress", (e) =>
          onProgress(e.payload.downloaded, e.payload.total),
        );
        try {
          await invoke("install_update");
        } finally {
          unlisten();
        }
      },
    },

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
