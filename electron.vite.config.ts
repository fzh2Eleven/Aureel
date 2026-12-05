import { fileURLToPath } from "node:url";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: `${root}src/main/index.ts`,
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: `${root}src/preload/index.ts`,
      },
    },
  },
  renderer: {
    base: "./",
    root: `${root}src/renderer`,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@renderer": `${root}src/renderer/src`,
      },
    },
    build: {
      rollupOptions: {
        input: `${root}src/renderer/index.html`,
      },
    },
  },
});
