import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const START_MARKER = "/* === MOTION_ENGINE_RUNTIME_START === */";
const END_MARKER = "/* === MOTION_ENGINE_RUNTIME_END === */";

/**
 * Extracts the pure runtime CSS section from src/styles/motionengine.css
 * (excluding Tailwind v4 build-time directives like @theme, @source, and @apply)
 * so MotionStyles stays single-source-of-truth with zero browser warnings.
 */
export function readRuntimeMotionCss() {
  const raw = readFileSync(resolve("src/styles/motionengine.css"), "utf8");
  const start = raw.indexOf(START_MARKER);
  const end = raw.indexOf(END_MARKER);
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Missing runtime CSS markers in src/styles/motionengine.css");
  }
  return raw.slice(start + START_MARKER.length, end).trim();
}
