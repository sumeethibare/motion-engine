export type HapticPattern = number | number[];

/** Vibration API patterns (Android Chrome/Firefox; silent on iOS Safari and SSR). */
export const HAPTICS = {
  tick: 3,
  soft: 4,
  snap: 5,
  select: 6,
  tap: 8,
  detent: 8,
  press: 10,
  medium: 12,
  copy: [10, 40, 10],
  toggle: [8, 30, 8],
  success: [10, 40, 20],
} satisfies Record<string, HapticPattern>;

export type HapticName = keyof typeof HAPTICS;

export function haptic(pattern: HapticName | HapticPattern = "tap"): void {
  if (
    typeof window === "undefined" ||
    typeof navigator === "undefined" ||
    typeof navigator.vibrate !== "function"
  ) {
    return;
  }
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const value: HapticPattern = typeof pattern === "string" ? HAPTICS[pattern] : pattern;
  navigator.vibrate(value);
}
