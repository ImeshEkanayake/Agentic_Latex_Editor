import type { LatexAiApi } from "../../preload";

declare global {
  interface Window {
    latexai?: LatexAiApi;
  }
}

export {};
