/**
 * Hydration gate preventing global DOM listeners (CustomCursor fill/magnet)
 * from mutating SSR DOM attributes inside Suspense boundaries before React hydrates them.
 */

let motionHydrated = false;
const hydratedSubs = new Set<() => void>();

export function isMotionHydrated(): boolean {
  return motionHydrated;
}

export function markMotionHydrated(): void {
  if (motionHydrated) return;
  motionHydrated = true;
  hydratedSubs.forEach((fn) => fn());
  hydratedSubs.clear();
}

export function subscribeMotionHydrated(fn: () => void): () => void {
  if (motionHydrated) {
    fn();
    return () => {};
  }
  hydratedSubs.add(fn);
  return () => {
    hydratedSubs.delete(fn);
  };
}

/** @internal Resets hydration gate state (intended for tests only). */
export function _resetMotionHydrated(): void {
  motionHydrated = false;
  hydratedSubs.clear();
}
