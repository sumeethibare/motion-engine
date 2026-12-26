import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_ROUTE_LABELS,
  DEFAULT_SKILLS,
  EASE_EXIT,
  EASE_FLUID,
  EASE_WIPE,
  HAPTICS,
  MOTION,
  SPRING_CARD,
  SPRING_CURSOR,
  SPRING_DRAWER,
  SPRING_GLOW,
  SPRING_MAGNET,
  SPRING_SCROLL,
  SPRING_SNAPPY,
  haptic,
  isMotionHydrated,
  markMotionHydrated,
  pad,
  subscribeMotionHydrated,
  subscribeScroll,
  watchInView,
} from "../src/core/index";
import { _resetMotionHydrated } from "../src/core/hydration";

afterEach(() => {
  _resetMotionHydrated();
  vi.restoreAllMocks();
});

describe("presets", () => {
  it("exports easing tuples and spring configs", () => {
    expect(EASE_FLUID).toEqual([0.16, 1, 0.3, 1]);
    expect(EASE_EXIT).toEqual([0.4, 0, 0.2, 1]);
    expect(EASE_WIPE).toEqual([0.7, 0, 0.2, 1]);
    expect(MOTION.swipeDistance).toBe(80);
    expect(SPRING_SNAPPY).toMatchObject({ type: "spring", stiffness: 460 });
    expect(SPRING_DRAWER).toMatchObject({ type: "spring", stiffness: 420 });
    expect(SPRING_CARD).toMatchObject({ type: "spring", stiffness: 400 });
    expect(SPRING_MAGNET.stiffness).toBe(360);
    expect(SPRING_CURSOR.stiffness).toBe(560);
    expect(SPRING_SCROLL.stiffness).toBe(320);
    expect(SPRING_GLOW.stiffness).toBe(120);
  });

  it("exports defaults and pad helper", () => {
    expect(pad(1)).toBe("01");
    expect(pad(12)).toBe("12");
    expect(DEFAULT_SKILLS.length).toBeGreaterThan(0);
    expect(DEFAULT_ROUTE_LABELS["/"]).toBe("Home");
  });
});

describe("haptics", () => {
  it("triggers navigator.vibrate with named or custom patterns when motion is allowed", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", {
      value: vibrate,
      configurable: true,
    });
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      media: "(prefers-reduced-motion: reduce)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });

    haptic("copy");
    expect(vibrate).toHaveBeenCalledWith(HAPTICS.copy);

    haptic([5, 10]);
    expect(vibrate).toHaveBeenCalledWith([5, 10]);
  });

  it("suppresses vibration when prefers-reduced-motion is active", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", {
      value: vibrate,
      configurable: true,
    });
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });

    haptic("tap");
    expect(vibrate).not.toHaveBeenCalled();
  });
});

describe("hydration gate", () => {
  it("notifies subscribers once hydrated and invokes late subscribers immediately", () => {
    expect(isMotionHydrated()).toBe(false);
    const early = vi.fn();
    subscribeMotionHydrated(early);
    expect(early).not.toHaveBeenCalled();

    markMotionHydrated();
    expect(isMotionHydrated()).toBe(true);
    expect(early).toHaveBeenCalledTimes(1);

    // Calling markMotionHydrated again is a no-op
    markMotionHydrated();
    expect(early).toHaveBeenCalledTimes(1);

    const late = vi.fn();
    subscribeMotionHydrated(late);
    expect(late).toHaveBeenCalledTimes(1);
  });

  it("allows unsubscribing before hydration", () => {
    const cb = vi.fn();
    const unsub = subscribeMotionHydrated(cb);
    unsub();
    markMotionHydrated();
    expect(cb).not.toHaveBeenCalled();
  });
});

describe("scroll bus and IntersectionObserver pool", () => {
  it("invokes scroll subscribers immediately and cleans up cleanly", () => {
    const sub = vi.fn();
    const unsub = subscribeScroll(sub);
    expect(sub).toHaveBeenCalledTimes(1);
    expect(sub).toHaveBeenCalledWith(expect.any(Number), expect.any(Number));
    unsub();
  });

  it("pools IntersectionObserver instances per (threshold, rootMargin)", () => {
    const el1 = document.createElement("div");
    const el2 = document.createElement("div");
    const stop1 = watchInView(el1, () => {}, 0.1, "0px");
    const stop2 = watchInView(el2, () => {}, 0.1, "0px");
    stop1();
    stop2();
  });
});
