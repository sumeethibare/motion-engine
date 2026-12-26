import { defineConfig } from "vitest/config";
import { readRuntimeMotionCss } from "./src/styles/runtime-css.mjs";

export default defineConfig({
  define: {
    MOTION_ENGINE_RUNTIME_CSS: JSON.stringify(readRuntimeMotionCss()),
  },
  test: {
    environment: "happy-dom",
    include: ["tests/**/*.test.{ts,tsx}"],
    restoreMocks: true,
  },
});
