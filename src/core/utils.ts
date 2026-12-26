import type { PointerEvent as ReactPointerEvent } from "react";
import { getLayoutGen } from "./scroll";

let spotRaf = 0;
let spotEl: HTMLElement | null = null;
let spotLastEl: HTMLElement | null = null;
let spotX = 0;
let spotY = 0;
const spotRects = new WeakMap<HTMLElement, { rect: DOMRect; gen: number }>();

/** Cursor-follow spotlight for `.spot` elements (mouse only, rAF-throttled, cached rect). */
export function spotlight(e: ReactPointerEvent<HTMLElement>): void {
  if (e.pointerType !== "mouse") return;
  spotEl = e.currentTarget;
  spotX = e.clientX;
  spotY = e.clientY;
  if (spotRaf || typeof requestAnimationFrame !== "function") return;
  spotRaf = requestAnimationFrame(() => {
    spotRaf = 0;
    if (!spotEl) return;
    const gen = getLayoutGen();
    let entry = spotRects.get(spotEl);
    if (!entry || entry.gen !== gen || spotEl !== spotLastEl) {
      entry = { rect: spotEl.getBoundingClientRect(), gen };
      spotRects.set(spotEl, entry);
      spotLastEl = spotEl;
    }
    const r = entry.rect;
    spotEl.style.setProperty("--mx", `${(spotX - r.left).toFixed(1)}px`);
    spotEl.style.setProperty("--my", `${(spotY - r.top).toFixed(1)}px`);
  });
}

export const pad = (n: number): string => String(n).padStart(2, "0");

export type SkillGroup = { group: string; items: string[]; tint?: string };

export const DEFAULT_SKILLS: SkillGroup[] = [
  { group: "Frontend", items: ["React", "Next.js", "TypeScript", "Tailwind CSS", "PWA"] },
  { group: "Backend", items: ["Laravel", "PHP", "Node.js", "REST APIs", "Authentication"] },
  { group: "Database", items: ["MySQL", "PostgreSQL", "Schema design", "Query optimization"] },
  { group: "AI & Tools", items: ["Gemini API", "Git & GitHub", "Docker", "Postman", "Figma"] },
];

export type NavLink = { href: string; label: string };

export const DEFAULT_ROUTE_LABELS: Record<string, string> = {
  "/": "Home",
};
