// @ts-check
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// Served by GitHub Pages at https://jorgeadev.github.io/sharpen-studio/
export default defineConfig({
  site: "https://jorgeadev.github.io",
  base: "/sharpen-studio",
  trailingSlash: "ignore",
  vite: { plugins: [tailwindcss()] },
});
