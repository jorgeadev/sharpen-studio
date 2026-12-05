/// <reference types="vite/client" />

/** The Electron preload bridge (electron/preload.ts). Only renderer/lib/api uses it. */
export interface IElectronAPI {
  on: (command: string, func: (event: unknown, data: any) => void) => () => void;
  send: (command: string, payload?: unknown) => void;
  invoke: (command: string, payload?: unknown) => Promise<any>;
  platform: "mac" | "win" | "linux";
  getSystemInfo: () => Promise<{
    platform: string | undefined;
    release: string;
    arch: string | undefined;
    model: string;
    cpuCount: number;
    gpu: Record<string, any>;
  }>;
  getAppVersion: () => Promise<string>;
  getPathForFile: (file: File) => string;
}

declare global {
  interface Window {
    /** Present only when running inside Electron. */
    electron?: IElectronAPI;
  }
}
