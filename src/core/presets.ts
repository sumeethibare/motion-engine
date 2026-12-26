import type { Transition } from "framer-motion";

/** Shared curves tuned for snappy, zero-jitter motion in Firefox & Chromium. */
export const EASE_FLUID = [0.16, 1, 0.3, 1] as const;
export const EASE_EXIT = [0.4, 0, 0.2, 1] as const;
export const EASE_WIPE = [0.7, 0, 0.2, 1] as const;

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 38,
  mass: 0.7,
};
export const SPRING_DRAWER: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 38,
  mass: 0.85,
};
export const SPRING_CARD: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 32,
  mass: 0.75,
};
export const SPRING_MAGNET = { stiffness: 360, damping: 24, mass: 0.5 } as const;
export const SPRING_CURSOR = { stiffness: 560, damping: 38, mass: 0.32 } as const;
export const SPRING_SCROLL = { stiffness: 320, damping: 36, restDelta: 0.001 } as const;
export const SPRING_GLOW = { stiffness: 120, damping: 24, mass: 0.8 } as const;

export const MOTION = {
  ease: "cubic-bezier(0.16, 1, 0.3, 1)",
  easeExit: "cubic-bezier(0.4, 0, 0.2, 1)",
  wipe: "cubic-bezier(0.7, 0, 0.2, 1)",
  fillIn: 300,
  fillOut: 240,
  pageOut: 320,
  pageIn: 400,
  pageFailsafe: 6000,
  swipeDistance: 80,
} as const;

/** Built-in theme palette names supported by `data-palette` in `motionengine.css`. */
export const PALETTES = ["sage", "ocean", "amber", "mono"] as const;
export type PaletteName = (typeof PALETTES)[number];
