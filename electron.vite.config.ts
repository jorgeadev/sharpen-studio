/**
 * @type {import('electron-vite').UserConfig}
 */

import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import { resolve } from "path";
import { rendererConfig } from "./renderer.vite.config";

export default defineConfig({
  main: {
    build: {
      outDir: resolve(__dirname, "export/electron"),
      rollupOptions: {
        input: {
          index: resolve(__dirname, "electron/index.ts"),
        },
      },
    },
    plugins: [externalizeDepsPlugin()],
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: resolve(__dirname, "export/electron/preload"),
      rollupOptions: {
        input: {
          index: resolve(__dirname, "electron/preload.ts"),
        },
      },
    },
  },
  renderer: rendererConfig,
});
