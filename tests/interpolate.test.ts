import { describe, expect, it } from "vitest";
import {
  buildTransformString,
  formatValue,
  interpolateNumber,
  parseNumericValue,
} from "../src/core/interpolate";

describe("interpolate", () => {
  it("interpolates numeric values linearly", () => {
    expect(interpolateNumber(0, 100, 0)).toBe(0);
    expect(interpolateNumber(0, 100, 0.25)).toBe(25);
    expect(interpolateNumber(0, 100, 1)).toBe(100);
    expect(interpolateNumber(10, -10, 0.5)).toBe(0);
    expect(interpolateNumber(1, 1.5, 0.5)).toBeCloseTo(1.25, 6);
  });

  it("parses numbers and unit strings with default unit fallbacks", () => {
    expect(parseNumericValue(120, "px")).toEqual({ value: 120, unit: "px" });
    expect(parseNumericValue("-12.5px", "px")).toEqual({ value: -12.5, unit: "px" });
    expect(parseNumericValue("50%", "px")).toEqual({ value: 50, unit: "%" });
    expect(parseNumericValue("45deg", "deg")).toEqual({ value: 45, unit: "deg" });
    expect(parseNumericValue("0.5", "")).toEqual({ value: 0.5, unit: "" });
    expect(parseNumericValue("invalid", "px")).toBeNull();
    expect(parseNumericValue(Number.NaN, "px")).toBeNull();
  });

  it("formats numbers cleanly without -0 or floating-point noise", () => {
    expect(formatValue(-0, "px")).toBe("0px");
    expect(formatValue(1e-12, "px")).toBe("0px");
    expect(formatValue(0.5, "")).toBe("0.5");
    expect(formatValue(45.123456, "deg")).toBe("45.1235deg");
    expect(formatValue(100, "px")).toBe("100px");
  });

  it("builds composed transform strings in deterministic order", () => {
    const result = buildTransformString({
      rotate: "45deg",
      scale: "1.2",
      translateY: "20px",
      translateX: "10px",
    });
    expect(result).toBe("translateX(10px) translateY(20px) scale(1.2) rotate(45deg)");
    expect(buildTransformString({})).toBe("");
  });
});
