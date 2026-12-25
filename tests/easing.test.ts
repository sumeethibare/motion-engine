import { describe, expect, it } from "vitest";
import { cubicBezier, EASING_PRESETS, resolveEasing } from "../src/core/easing";

describe("easing", () => {
  it("evaluates exact endpoints 0 and 1 for all presets", () => {
    for (const [name, fn] of Object.entries(EASING_PRESETS)) {
      expect(fn(0), `${name}(0)`).toBe(0);
      expect(fn(1), `${name}(1)`).toBe(1);
    }
  });

  it("clamps inputs outside [0, 1]", () => {
    const ease = cubicBezier(0.42, 0, 0.58, 1);
    expect(ease(-0.5)).toBe(0);
    expect(ease(1.5)).toBe(1);
    expect(EASING_PRESETS.linear(-1)).toBe(0);
    expect(EASING_PRESETS.linear(2)).toBe(1);
  });

  it("is strictly monotonic for standard CSS easing presets", () => {
    for (const [name, fn] of Object.entries(EASING_PRESETS)) {
      let prev = fn(0);
      for (let i = 1; i <= 20; i++) {
        const t = i / 20;
        const curr = fn(t);
        expect(curr, `${name} monotonic at t=${t}`).toBeGreaterThanOrEqual(prev);
        prev = curr;
      }
    }
  });

  it("matches known CSS cubic-bezier reference values accurately", () => {
    // cubic-bezier(0.25, 0.1, 0.25, 1.0) is standard CSS `ease`
    const ease = cubicBezier(0.25, 0.1, 0.25, 1);
    expect(ease(0.5)).toBeCloseTo(0.8024, 3);
    expect(ease(0.25)).toBeCloseTo(0.4085, 3);

    // Linear diagonal cubic-bezier(0, 0, 1, 1)
    const linear = cubicBezier(0, 0, 1, 1);
    expect(linear(0.37)).toBeCloseTo(0.37, 5);

    // Flat slope curve forcing bisection fallback near endpoints
    const flat = cubicBezier(0, 0, 0, 1);
    expect(flat(0)).toBe(0);
    expect(flat(1)).toBe(1);
    expect(flat(0.5)).toBeGreaterThan(0.5);

    // Overshoot curve (y2 > 1)
    const overshoot = cubicBezier(0.34, 1.56, 0.64, 1);
    expect(overshoot(0)).toBe(0);
    expect(overshoot(1)).toBe(1);
    expect(overshoot(0.5)).toBeGreaterThan(1);
  });

  it("resolves presets, tuples, custom functions, and defaults", () => {
    expect(resolveEasing()).toBe(EASING_PRESETS["ease-out"]);
    expect(resolveEasing("ease-in")).toBe(EASING_PRESETS["ease-in"]);

    const custom = (t: number) => t * t;
    expect(resolveEasing(custom)).toBe(custom);

    const tupleEase = resolveEasing([0.42, 0, 0.58, 1]);
    expect(tupleEase(0.5)).toBeCloseTo(0.5, 4);
  });
});
