import { resolveTarget } from "../browser/resolve-target";
import { createAnimation } from "./animation";
import type { AnimateInput, AnimationHandle, MotionTarget } from "./types";

/**
 * Animates one or more DOM elements using a tiny, predictable keyframe API.
 * Safe to call in SSR environments (returns a resolved no-op handle).
 */
export function animate(target: MotionTarget, options: AnimateInput): AnimationHandle {
  const targets = resolveTarget(target);
  return createAnimation(targets, options);
}
