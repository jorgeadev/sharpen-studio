import { ELECTRON_COMMANDS } from "@common/electron-commands";
import { sanitizePath } from "@common/sanitize-path";
import type { Backend, BackendEvents, UpscaleMode } from "./types";

/** Base64 without Node's Buffer (not available outside Electron). */
export function toBase64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode(...view.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const PROGRESS: Record<UpscaleMode, string> = {
  image: ELECTRON_COMMANDS.UPSCAYL_PROGRESS,
  batch: ELECTRON_COMMANDS.FOLDER_UPSCAYL_PROGRESS,
  double: ELECTRON_COMMANDS.DOUBLE_UPSCAYL_PROGRESS,
};
const DONE: Record<UpscaleMode, string> = {
  image: ELECTRON_COMMANDS.UPSCAYL_DONE,
  batch: ELECTRON_COMMANDS.FOLDER_UPSCAYL_DONE,
  double: ELECTRON_COMMANDS.DOUBLE_UPSCAYL_DONE,
};
const SIMPLE: Partial<Record<keyof BackendEvents, string>> = {
  log: ELECTRON_COMMANDS.LOG,
  finishing: ELECTRON_COMMANDS.SCALING_AND_CONVERTING,
  warning: ELECTRON_COMMANDS.UPSCAYL_WARNING,
  error: ELECTRON_COMMANDS.UPSCAYL_ERROR,
  metadataError: ELECTRON_COMMANDS.METADATA_ERROR,
  customModels: ELECTRON_COMMANDS.CUSTOM_MODEL_FILES_LIST,
  pasteSaved: ELECTRON_COMMANDS.PASTE_IMAGE_SAVE_SUCCESS,
  pasteFailed: ELECTRON_COMMANDS.PASTE_IMAGE_SAVE_ERROR,
};

export function createElectronBackend(): Backend {
  const e = window.electron;
  const listen = (channel: string, handler: (data: any) => void) =>
    e.on(channel, (_event: unknown, data: unknown) => handler(data));

  return {
    kind: "electron",
    platform: e.platform,

    selectImage: () => e.invoke(ELECTRON_COMMANDS.SELECT_FILE),
    selectFolder: () => e.invoke(ELECTRON_COMMANDS.SELECT_FOLDER),
    selectCustomModelsFolder: () => e.invoke(ELECTRON_COMMANDS.SELECT_CUSTOM_MODEL_FOLDER),
    requestCustomModels: (folder) => e.send(ELECTRON_COMMANDS.GET_MODELS_LIST, folder),
    listBatchInputs: async () => null,
    checkGpu: async () => null,
    updates: null,

    upscaleImage: (payload) => e.send(ELECTRON_COMMANDS.UPSCAYL, payload),
    upscaleDouble: (payload) => e.send(ELECTRON_COMMANDS.DOUBLE_UPSCAYL, payload),
    upscaleFolder: (payload) => e.send(ELECTRON_COMMANDS.FOLDER_UPSCAYL, payload),
    stop: () => e.send(ELECTRON_COMMANDS.STOP),

    openFolder: (path) => e.send(ELECTRON_COMMANDS.OPEN_FOLDER, path),
    pasteImage: ({ name, folder, extension, bytes }) =>
      e.send(ELECTRON_COMMANDS.PASTE_IMAGE, {
        name,
        path: folder,
        extension,
        size: bytes.byteLength,
        type: "image",
        encodedBuffer: toBase64(bytes),
      }),

    fileUrl: (path) => "file:///" + sanitizePath(path),
    publicUrl: (relative) => "public:///" + relative,
    // The main window opens target=_blank links in the browser.
    openExternal: (url) => window.open(url, "_blank"),

    // The main process answers "<version> FOSS".
    getAppVersion: async () => {
      const v: string | null = await e.invoke("get-app-version");
      return v ? v.split(" ")[0] : null;
    },
    getSystemInfo: () => e.getSystemInfo(),

    // Electron 32 removed File.path; webUtils.getPathForFile replaces it.
    onFileDrop: (handler) => {
      const onDrop = (ev: DragEvent) => {
        const file = ev.dataTransfer?.files?.[0];
        const path = file ? e.getPathForFile(file) : "";
        if (path) handler(path);
      };
      window.addEventListener("drop", onDrop);
      return () => window.removeEventListener("drop", onDrop);
    },

    on: (event, handler) => {
      if (event === "progress" || event === "done") {
        const table = event === "progress" ? PROGRESS : DONE;
        const offs = (Object.keys(table) as UpscaleMode[]).map((mode) =>
          listen(table[mode], (data: string) =>
            (handler as (p: unknown) => void)(event === "progress" ? { mode, data } : { mode, path: data }),
          ),
        );
        return () => offs.forEach((off) => off());
      }
      const channel = SIMPLE[event];
      // Events the Electron build never sends (batchFile): nothing to listen to.
      if (!channel) return () => {};
      return listen(channel, handler as (data: unknown) => void);
    },
  };
}
