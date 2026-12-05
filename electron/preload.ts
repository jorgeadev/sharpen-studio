import { ipcRenderer, contextBridge, webUtils } from "electron";
import {
  getAppVersion,
  getDeviceSpecs,
  getPlatform,
} from "./utils/get-device-specs";

// Exposed to the page as `window.electron`; only renderer/lib/api uses it.
contextBridge.exposeInMainWorld("electron", {
  send: (command: string, payload: any) => ipcRenderer.send(command, payload),
  // Returns a function that removes the listener.
  on: (command: string, func: (...args: any) => any) => {
    const listener = (event: Electron.IpcRendererEvent, args: any) =>
      func(event, args);
    ipcRenderer.on(command, listener);
    return () => {
      ipcRenderer.removeListener(command, listener);
    };
  },
  invoke: (command: string, payload: any) =>
    ipcRenderer.invoke(command, payload),
  platform: getPlatform(),
  getSystemInfo: async () => await getDeviceSpecs(),
  getAppVersion: async () => await getAppVersion(),
  // Electron 32 removed File.path; this is its replacement for dropped files.
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
});
