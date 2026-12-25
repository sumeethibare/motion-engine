import {
  buildTransformString,
  formatValue,
  getPropertyMeta,
  isTransformProperty,
  parseNumericValue,
} from "../core/interpolate";
import type { MotionProperty, TransformProperty } from "../core/types";

export type OwnerToken = object;
export type DisplaceCallback = (prop: MotionProperty) => void;

interface OwnerRecord {
  token: OwnerToken;
  onDisplace: DisplaceCallback;
}

interface ElementStyleState {
  originalInline: Map<string, string>;
  originalTransform: string | null;
  transforms: Partial<Record<TransformProperty, string>>;
  baseTransformParts: string[];
  owners: Map<MotionProperty, OwnerRecord>;
  transformOwnerCount: number;
}

const elementStates = new WeakMap<Element, ElementStyleState>();

const TRANSFORM_FN_RE = /([a-zA-Z0-9]+)\(([^)]*)\)/g;

function getOrCreateState(el: HTMLElement): ElementStyleState {
  let state = elementStates.get(el);
  if (!state) {
    state = {
      originalInline: new Map(),
      originalTransform: null,
      transforms: {},
      baseTransformParts: [],
      owners: new Map(),
      transformOwnerCount: 0,
    };
    elementStates.set(el, state);
  }
  return state;
}

function captureOriginalTransform(el: HTMLElement, state: ElementStyleState): void {
  if (state.originalTransform !== null) {
    return;
  }
  const current = el.style.getPropertyValue("transform");
  state.originalTransform = current;
  state.baseTransformParts = [];
  state.transforms = {};
  if (!current) {
    return;
  }
  TRANSFORM_FN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TRANSFORM_FN_RE.exec(current)) !== null) {
    const fnName = match[1];
    const fnArg = match[2];
    if (!fnName || fnArg === undefined) continue;
    if (
      fnName === "translateX" ||
      fnName === "translateY" ||
      fnName === "translateZ" ||
      fnName === "scale" ||
      fnName === "scaleX" ||
      fnName === "scaleY" ||
      fnName === "rotate"
    ) {
      state.transforms[fnName] = fnArg.trim();
    } else {
      state.baseTransformParts.push(`${fnName}(${fnArg.trim()})`);
    }
  }
}

function captureOriginalStyle(
  el: HTMLElement,
  state: ElementStyleState,
  prop: MotionProperty,
): void {
  if (isTransformProperty(prop)) {
    captureOriginalTransform(el, state);
    return;
  }
  if (!state.originalInline.has(prop)) {
    state.originalInline.set(prop, el.style.getPropertyValue(prop));
  }
}

function flushTransform(el: HTMLElement, state: ElementStyleState): void {
  const managed = buildTransformString(state.transforms);
  const parts: string[] = [];
  if (state.baseTransformParts.length > 0) {
    parts.push(...state.baseTransformParts);
  }
  if (managed) {
    parts.push(managed);
  }
  const composed = parts.join(" ");
  if (composed) {
    el.style.setProperty("transform", composed);
  } else {
    el.style.removeProperty("transform");
  }
}

/**
 * Claims ownership of `(el, prop)` for an animation token. If another active
 * animation currently owns the same property on `el`, its displacement callback
 * is invoked so conflicting animations never fight over the same style.
 */
export function claimProperty(
  el: HTMLElement,
  prop: MotionProperty,
  token: OwnerToken,
  onDisplace: DisplaceCallback,
): void {
  const state = getOrCreateState(el);
  captureOriginalStyle(el, state, prop);

  const prev = state.owners.get(prop);
  if (prev && prev.token !== token) {
    state.owners.delete(prop);
    if (isTransformProperty(prop)) {
      state.transformOwnerCount = Math.max(0, state.transformOwnerCount - 1);
    }
    try {
      prev.onDisplace(prop);
    } finally {
      state.owners.set(prop, { token, onDisplace });
      if (isTransformProperty(prop)) {
        state.transformOwnerCount += 1;
      }
    }
    return;
  }

  const alreadyOwned = prev?.token === token;
  state.owners.set(prop, { token, onDisplace });
  if (isTransformProperty(prop) && !alreadyOwned) {
    state.transformOwnerCount += 1;
  }
}

/**
 * Writes a single property value if `token` still owns `(el, prop)`.
 * Preserves all unrelated inline styles and composes transform components cleanly.
 */
export function writeProperty(
  el: HTMLElement,
  prop: MotionProperty,
  value: number,
  unit: string,
  token: OwnerToken,
): void {
  const state = elementStates.get(el);
  if (!state) return;
  const owner = state.owners.get(prop);
  if (!owner || owner.token !== token) return;

  const formatted = formatValue(value, unit);
  if (isTransformProperty(prop)) {
    state.transforms[prop] = formatted;
    flushTransform(el, state);
  } else {
    el.style.setProperty(prop, formatted);
  }
}

/**
 * Releases ownership of `(el, prop)` for `token`. When `restore` is true,
 * restores the original inline style captured before the animation began
 * (without affecting properties owned by other active animations).
 */
export function releaseProperty(
  el: HTMLElement,
  prop: MotionProperty,
  token: OwnerToken,
  restore: boolean,
): void {
  const state = elementStates.get(el);
  if (!state) return;
  const owner = state.owners.get(prop);
  if (!owner || owner.token !== token) return;

  state.owners.delete(prop);

  if (isTransformProperty(prop)) {
    state.transformOwnerCount = Math.max(0, state.transformOwnerCount - 1);
    if (restore) {
      delete state.transforms[prop];
      if (state.transformOwnerCount === 0) {
        if (state.originalTransform) {
          el.style.setProperty("transform", state.originalTransform);
        } else {
          el.style.removeProperty("transform");
        }
        state.originalTransform = null;
        state.baseTransformParts = [];
      } else {
        flushTransform(el, state);
      }
    } else if (state.transformOwnerCount === 0) {
      state.originalTransform = null;
      state.baseTransformParts = [];
    }
  } else if (restore) {
    const original = state.originalInline.get(prop) ?? "";
    if (original) {
      el.style.setProperty(prop, original);
    } else {
      el.style.removeProperty(prop);
    }
    state.originalInline.delete(prop);
  } else {
    state.originalInline.delete(prop);
  }
}

function parseComputedTransformComponent(
  transform: string,
  prop: TransformProperty,
): number | null {
  if (!transform || transform === "none") return null;

  const matrix2d = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (matrix2d && matrix2d[1]) {
    const nums = matrix2d[1].split(",").map((s) => Number(s.trim()));
    if (nums.length === 6 && nums.every(Number.isFinite)) {
      const [a, b, c, d, tx, ty] = nums as [number, number, number, number, number, number];
      switch (prop) {
        case "translateX":
          return tx;
        case "translateY":
          return ty;
        case "translateZ":
          return 0;
        case "scale":
        case "scaleX":
          return Math.hypot(a, b);
        case "scaleY":
          return Math.hypot(c, d);
        case "rotate":
          return (Math.atan2(b, a) * 180) / Math.PI;
      }
    }
  }

  const matrix3d = /^matrix3d\(([^)]+)\)$/.exec(transform.trim());
  if (matrix3d && matrix3d[1]) {
    const nums = matrix3d[1].split(",").map((s) => Number(s.trim()));
    if (nums.length === 16 && nums.every(Number.isFinite)) {
      switch (prop) {
        case "translateX":
          return nums[12] ?? 0;
        case "translateY":
          return nums[13] ?? 0;
        case "translateZ":
          return nums[14] ?? 0;
        case "scale":
        case "scaleX":
          return Math.hypot(nums[0] ?? 1, nums[1] ?? 0, nums[2] ?? 0);
        case "scaleY":
          return Math.hypot(nums[4] ?? 0, nums[5] ?? 1, nums[6] ?? 0);
        case "rotate":
          return (Math.atan2(nums[1] ?? 0, nums[0] ?? 1) * 180) / Math.PI;
      }
    }
  }

  return null;
}

/**
 * Reads the current numeric value for a supported property on an element.
 * Falls back to the property's identity value when unavailable (e.g. "auto" or unstyled).
 */
export function readCurrentValue(el: HTMLElement, prop: MotionProperty): number {
  const meta = getPropertyMeta(prop);
  const state = elementStates.get(el);

  if (isTransformProperty(prop)) {
    const tracked = state && state.transformOwnerCount > 0 ? state.transforms[prop] : undefined;
    if (tracked !== undefined) {
      const parsed = parseNumericValue(tracked, meta.defaultUnit);
      if (parsed) return parsed.value;
    }

    const inlineTransform = el.style.getPropertyValue("transform");
    if (inlineTransform) {
      TRANSFORM_FN_RE.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = TRANSFORM_FN_RE.exec(inlineTransform)) !== null) {
        if (match[1] === prop && match[2] !== undefined) {
          const parsed = parseNumericValue(match[2], meta.defaultUnit);
          if (parsed) return parsed.value;
        }
      }
    }

    if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
      try {
        const computed = window.getComputedStyle(el).transform;
        const val = parseComputedTransformComponent(computed, prop);
        if (val !== null && Number.isFinite(val)) return val;
      } catch {
        // Ignore computed style errors on exotic/detached nodes.
      }
    }

    return meta.identity;
  }

  const inline = el.style.getPropertyValue(prop);
  if (inline) {
    const parsed = parseNumericValue(inline, meta.defaultUnit);
    if (parsed) return parsed.value;
  }

  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    try {
      const computed = window.getComputedStyle(el).getPropertyValue(prop);
      if (computed) {
        const parsed = parseNumericValue(computed, meta.defaultUnit);
        if (parsed) return parsed.value;
      }
    } catch {
      // Ignore computed style errors on exotic/detached nodes.
    }
  }

  return meta.identity;
}
