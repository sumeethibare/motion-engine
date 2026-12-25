import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { animate } from "../src/core/animate";
import { scheduler } from "../src/core/scheduler";
import {
  getReducedMotionPolicy,
  prefersReducedMotion,
  setReducedMotionPolicy,
} from "../src/browser/reduced-motion";

describe("reduced-motion", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    scheduler.clear();
    setReducedMotionPolicy("respect");
  });

  afterEach(() => {
    scheduler.clear();
    setReducedMotionPolicy("respect");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function stubReducedMotion(matches: boolean): void {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes("prefers-reduced-motion") ? matches : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  it("jumps immediately to end state when prefers-reduced-motion matches and policy is respect", async () => {
    stubReducedMotion(true);
    expect(prefersReducedMotion()).toBe(true);

    const raf = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", raf);

    const el = document.createElement("div");
    document.body.appendChild(el);

    const onStart = vi.fn();
    const onComplete = vi.fn();

    const handle = animate(el, {
      opacity: [0, 1],
      translateX: [0, 100],
      duration: 500,
      onStart,
      onComplete,
    });

    await handle.finished;
    expect(handle.playState).toBe("finished");
    expect(el.style.opacity).toBe("1");
    expect(el.style.transform).toBe("translateX(100px)");
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(raf).not.toHaveBeenCalled();
  });

  it("still animates when reducedMotion is set to ignore", async () => {
    stubReducedMotion(true);

    const pending: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      pending.push(cb);
      return pending.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const el = document.createElement("div");
    document.body.appendChild(el);

    const handle = animate(el, {
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
      reducedMotion: "ignore",
    });

    expect(handle.playState).toBe("running");
    expect(pending.length).toBe(1);

    pending.shift()?.(0);
    expect(el.style.opacity).toBe("0");

    pending.shift()?.(100);
    expect(el.style.opacity).toBe("0.5");

    pending.shift()?.(200);
    await handle.finished;
    expect(handle.playState).toBe("finished");
    expect(el.style.opacity).toBe("1");
  });

  it("supports global policy updates via setReducedMotionPolicy", async () => {
    stubReducedMotion(false);
    expect(getReducedMotionPolicy()).toBe("respect");

    setReducedMotionPolicy("instant");
    expect(getReducedMotionPolicy()).toBe("instant");

    const el = document.createElement("div");
    document.body.appendChild(el);

    const handle = animate(el, {
      opacity: [0, 0.8],
      duration: 400,
    });

    await handle.finished;
    expect(handle.playState).toBe("finished");
    expect(el.style.opacity).toBe("0.8");
  });

  it("falls back to false when matchMedia is missing or throws", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: undefined,
    });
    expect(prefersReducedMotion()).toBe(false);

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn(() => {
        throw new Error("matchMedia not supported");
      }),
    });
    expect(prefersReducedMotion()).toBe(false);
  });
});
