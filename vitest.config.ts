import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@renderer": new URL("./app/renderer/src", import.meta.url).pathname,
      "@shared": new URL("./app/shared", import.meta.url).pathname,
      "@main": new URL("./app/main", import.meta.url).pathname
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["app/**/*.test.{ts,tsx}", "tests/**/*.test.{ts,tsx}"]
  }
});
