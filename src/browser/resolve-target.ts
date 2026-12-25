import type { MotionTarget } from "../core/types";

function isElementLike(value: unknown): value is HTMLElement {
  return (
    typeof value === "object" &&
    value !== null &&
    "nodeType" in value &&
    (value as { nodeType: unknown }).nodeType === 1 &&
    "style" in value
  );
}

/**
 * Safely resolves a CSS selector, Element, NodeList, or array of elements into
 * a deduplicated list of HTMLElements. Never throws on invalid selectors or in SSR.
 */
export function resolveTarget(target: MotionTarget): HTMLElement[] {
  if (target == null) {
    return [];
  }

  if (typeof target === "string") {
    if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") {
      return [];
    }
    try {
      const nodes = document.querySelectorAll(target);
      const result: HTMLElement[] = [];
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (isElementLike(node)) {
          result.push(node);
        }
      }
      return result;
    } catch {
      // Invalid CSS selector (SyntaxError) — return empty list without throwing.
      return [];
    }
  }

  if (isElementLike(target)) {
    return [target];
  }

  if (typeof target === "object" && "length" in target && typeof target.length === "number") {
    const seen = new Set<HTMLElement>();
    const result: HTMLElement[] = [];
    for (let i = 0; i < target.length; i++) {
      const node = (target as ArrayLike<unknown>)[i];
      if (isElementLike(node) && !seen.has(node)) {
        seen.add(node);
        result.push(node);
      }
    }
    return result;
  }

  return [];
}
