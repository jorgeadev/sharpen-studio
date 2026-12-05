/**
 * The UI's Vite settings, shared by both shells:
 * - Electron: electron.vite.config.ts uses them for its renderer build.
 * - Tauri: `vite --config renderer.vite.config.ts` serves and builds the UI.
 */
import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";

export const rendererConfig: UserConfig = {
  root: ".",
  base: "./",
  build: {
    outDir: resolve(__dirname, "renderer/out"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
      },
    },
  },
  plugins: [react(), tsconfigPaths(), tailwindcss()],
  publicDir: resolve(__dirname, "renderer/public"),
};

// Tauri's dev server; it must match build.devUrl in src-tauri/tauri.conf.json.
export default defineConfig({
  ...rendererConfig,
  clearScreen: false,
  server: {
    host: "127.0.0.1",
    port: 1430,
    strictPort: true,
    watch: {
      // The UI is served from the repo root, so keep the watcher off the
      // Rust side: Cargo writes src-tauri/target while the dev server runs,
      // and Windows locks the .exe being written (EBUSY crashes the watcher).
      ignored: [
        "**/src-tauri/**",
        "**/export/**",
        "**/renderer/out/**",
        "**/resources/**",
        "**/bench/**",
        "**/spike/**",
        "**/docs/**",
        "**/dist/**",
      ],
    },
  },
});
