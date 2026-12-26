/**
 * Single-source-of-truth runtime CSS extracted from `src/styles/motionengine.css`
 * at build time via tsup `define` (zero duplication between CSS and TSX).
 */
export const MOTION_CSS: string =
  typeof MOTION_ENGINE_RUNTIME_CSS === "string" ? MOTION_ENGINE_RUNTIME_CSS : "";

export function MotionStyles() {
  if (!MOTION_CSS) return null;
  return (
    <style href="motion-engine-core" precedence="medium">
      {MOTION_CSS}
    </style>
  );
}
