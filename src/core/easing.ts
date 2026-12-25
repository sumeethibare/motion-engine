import type { CubicBezierTuple, EasingFunction, EasingOption, EasingPreset } from "./types";

const NEWTON_ITERATIONS = 8;
const NEWTON_MIN_SLOPE = 1e-6;
const BISECTION_ITERATIONS = 20;
const EPSILON = 1e-6;

function clampUnit(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function sampleBezier(t: number, p1: number, p2: number): number {
  // B(t) = 3(1-t)^2*t*p1 + 3(1-t)*t^2*p2 + t^3
  const inv = 1 - t;
  return 3 * inv * inv * t * p1 + 3 * inv * t * t * p2 + t * t * t;
}

function sampleBezierDerivative(t: number, p1: number, p2: number): number {
  // B'(t) = 3(1-t)^2*p1 + 6(1-t)*t*(p2 - p1) + 3*t^2*(1 - p2)
  const inv = 1 - t;
  return 3 * inv * inv * p1 + 6 * inv * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

/**
 * Creates a CSS-compatible cubic-bezier easing function using Newton-Raphson
 * iteration with a binary bisection fallback.
 */
export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): EasingFunction {
  const cx1 = clampUnit(x1);
  const cx2 = clampUnit(x2);

  if (cx1 === y1 && cx2 === y2) {
    return (t: number) => clampUnit(t);
  }

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    // Initial guess
    let u = t;

    // Newton-Raphson iterations
    for (let i = 0; i < NEWTON_ITERATIONS; i++) {
      const err = sampleBezier(u, cx1, cx2) - t;
      if (Math.abs(err) < EPSILON) {
        return sampleBezier(u, y1, y2);
      }
      const slope = sampleBezierDerivative(u, cx1, cx2);
      if (Math.abs(slope) < NEWTON_MIN_SLOPE) {
        break;
      }
      const next = u - err / slope;
      if (next < 0 || next > 1) {
        break;
      }
      u = next;
    }

    // Bisection fallback for guaranteed convergence on monotonic x(u)
    let low = 0;
    let high = 1;
    u = t;
    for (let i = 0; i < BISECTION_ITERATIONS; i++) {
      const x = sampleBezier(u, cx1, cx2);
      const err = x - t;
      if (Math.abs(err) < EPSILON) {
        return sampleBezier(u, y1, y2);
      }
      if (err < 0) {
        low = u;
      } else {
        high = u;
      }
      u = (low + high) * 0.5;
    }

    return sampleBezier(u, y1, y2);
  };
}

export const EASING_PRESETS: Readonly<Record<EasingPreset, EasingFunction>> = {
  linear: (t: number) => clampUnit(t),
  "ease-in": cubicBezier(0.42, 0, 1, 1),
  "ease-out": cubicBezier(0, 0, 0.58, 1),
  "ease-in-out": cubicBezier(0.42, 0, 0.58, 1),
};

export function resolveEasing(easing?: EasingOption): EasingFunction {
  if (!easing) {
    return EASING_PRESETS["ease-out"];
  }
  if (typeof easing === "function") {
    return easing;
  }
  if (Array.isArray(easing) && easing.length === 4) {
    const [x1, y1, x2, y2] = easing as CubicBezierTuple;
    return cubicBezier(x1, y1, x2, y2);
  }
  if (typeof easing === "string" && easing in EASING_PRESETS) {
    return EASING_PRESETS[easing as EasingPreset];
  }
  return EASING_PRESETS["ease-out"];
}
