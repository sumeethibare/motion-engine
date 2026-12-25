import type { ReducedMotionPolicy } from "../core/types";

let globalPolicy: ReducedMotionPolicy = "respect";

/**
 * Sets the global reduced-motion policy used by animations that do not specify
 * a local `reducedMotion` option.
 */
export function setReducedMotionPolicy(policy: ReducedMotionPolicy): void {
  globalPolicy = policy;
}

/**
 * Returns the currently configured global reduced-motion policy.
 */
export function getReducedMotionPolicy(): ReducedMotionPolicy {
  return globalPolicy;
}

/**
 * SSR-safe check for the user's `prefers-reduced-motion: reduce` media query.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Resolves whether an animation should run normally ("none") or jump to its
 * final state ("instant") given a local policy override and the global policy.
 */
export function shouldReduceMotion(
  localPolicy?: ReducedMotionPolicy,
): "none" | "instant" {
  const policy = localPolicy ?? globalPolicy;
  if (policy === "ignore") {
    return "none";
  }
  if (policy === "instant") {
    return "instant";
  }
  return prefersReducedMotion() ? "instant" : "none";
}
