/**
 * What the UI needs from a backend. Components import `api` from
 * "@/lib/api" and never talk to Electron or Tauri directly, so the same UI
 * runs on Electron today, on Tauri after the port, and in a plain browser
 * with the mock (for previews and tests).
 */
import type {
  BatchUpscaylPayload,
  DoubleUpscaylPayload,
  ImageUpscaylPayload,
} from "@common/types/types";

export type UpscaleMode = "image" | "batch" | "double";

export type PastedImage = {
  /** File name to save under, e.g. ".temp-12-30-05-image.png". */
  name: string;
  /** Folder to save into. */
  folder: string;
  extension: string;
  bytes: ArrayBuffer;
};

type InfoValue = string | number | boolean | null;
/** Shown as-is in Settings → System info: one level of nesting at most. */
export type SystemInfo = Record<string, InfoValue | Record<string, InfoValue>>;

/** Events a backend sends while it works. Payloads keep the Electron shapes. */
export type BackendEvents = {
  log: string;
  /** Raw engine progress line, e.g. "42.00%", per mode. */
  progress: { mode: UpscaleMode; data: string };
  /** The engine finished tiles and is resizing / writing the file. */
  finishing: void;
  done: { mode: UpscaleMode; path: string };
  warning: string;
  error: string;
  metadataError: string;
  customModels: string[];
  pasteSaved: string;
  /** Batch: image `index` (1-based) of `total` is starting. Tauri only. */
  /** Double upscale: pass 1 or 2 is starting (Tauri; Electron only sends engine lines). */
  pass: { number: number };
  batchFile: { index: number; total: number; name?: string };
  /** Batch queue (Tauri only): one image was written. */
  batchFileDone: { index: number; output: string };
  /** Batch queue (Tauri only): one image failed; the batch goes on. */
  batchFileFailed: { index: number; message: string };
  /** The running job was stopped (Tauri only). */
  stopped: void;
  pasteFailed: string;
};

export type Unsubscribe = () => void;

export interface Backend {
  readonly kind: "electron" | "tauri" | "mock";
  readonly platform: "win" | "mac" | "linux";

  selectImage(): Promise<string | null>;
  selectFolder(): Promise<string | null>;
  selectCustomModelsFolder(): Promise<string | null>;
  /** Asks for the models in a folder; the answer arrives as `customModels`. */
  requestCustomModels(folder: string): void;
  /**
   * The images a batch of `folder` would upscale, for the queue panel.
   * null when this backend has no queue panel (Electron, browser preview).
   */
  listBatchInputs(folder: string): Promise<string[] | null>;
  /**
   * Can this machine upscale? null where the backend does not check
   * (Electron, browser preview). `again` re-runs the check.
   */
  checkGpu(again?: boolean): Promise<GpuCheck | null>;
  /**
   * App updates from GitHub Releases. null where the backend updates
   * itself some other way (Electron) or not at all (browser preview).
   */
  updates: Updates | null;

  upscaleImage(payload: ImageUpscaylPayload): void;
  upscaleDouble(payload: DoubleUpscaylPayload): void;
  upscaleFolder(payload: BatchUpscaylPayload): void;
  stop(): void;

  openFolder(path: string): void;
  /** Saves a pasted image; the result arrives as `pasteSaved` / `pasteFailed`. */
  pasteImage(image: PastedImage): void;

  /** URL an <img> can load for a file on disk. */
  fileUrl(path: string): string;
  /** URL for a file in renderer/public, e.g. "model-comparison/x/before.webp". */
  publicUrl(relative: string): string;
  /** Opens an http(s) link in the user's browser. */
  openExternal(url: string): void;

  getAppVersion(): Promise<string | null>;
  getSystemInfo(): Promise<SystemInfo | null>;

  /** Calls `handler` with the path of each file dropped on the window. */
  onFileDrop(handler: (path: string) => void): Unsubscribe;
  on<E extends keyof BackendEvents>(event: E, handler: (payload: BackendEvents[E]) => void): Unsubscribe;
}

/** The startup GPU check (src-tauri/src/gpu.rs). */
export type GpuCheck =
  | { status: "ok"; devices: string[] }
  | { status: "noVulkan" }
  | { status: "failed"; message: string; devices: string[] };

export type UpdateInfo = { version: string; currentVersion: string; notes: string | null };

export type Updates = {
  /** A newer version, or null when up to date. Rejects when offline. */
  check(): Promise<UpdateInfo | null>;
  /**
   * Downloads, verifies and installs the update found by check(). The app
   * closes while the installer runs and reopens on the new version.
   */
  install(onProgress: (downloaded: number, total: number | null) => void): Promise<void>;
};
