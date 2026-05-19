import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: resolve(__dirname, "app/main/index.ts")
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: resolve(__dirname, "app/preload/index.ts")
      }
    }
  },
  renderer: {
    root: resolve(__dirname, "app/renderer"),
    resolve: {
      alias: {
        "@renderer": resolve(__dirname, "app/renderer/src"),
        "@shared": resolve(__dirname, "app/shared")
      }
    },
    plugins: [react()],
    build: {
      outDir: resolve(__dirname, "out/renderer"),
      rollupOptions: {
        input: resolve(__dirname, "app/renderer/index.html")
      }
    }
  }
});
