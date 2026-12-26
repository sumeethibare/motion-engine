import { motion, useMotionValue, useSpring } from "framer-motion";
import { useEffect, useRef } from "react";
import { useMediaQuery, useReducedMotion } from "../core/hooks";
import {
  isMotionHydrated,
  markMotionHydrated,
  subscribeMotionHydrated,
} from "../core/hydration";
import { MOTION, SPRING_CURSOR } from "../core/presets";
import { subscribeScroll } from "../core/scroll";

/**
 * Floating accent ring (desktop, fine pointer) powered by Framer Motion springs.
 *  - Hydration-gated so SSR/Suspense HTML is never mutated prematurely.
 *  - GPU-composited WAAPI transform/opacity radial fill waves (no clip-path repaints or stale layers).
 *  - Magnetic pull uses dt-independent substepped springs across 60Hz-240Hz displays.
 */
export function CustomCursor() {
  const fine = useMediaQuery("(pointer: fine) and (hover: hover)");
  const reduce = useReducedMotion();
  const enabled = fine && !reduce;
  const ringRef = useRef<HTMLDivElement>(null);

  const targetX = useMotionValue(-100);
  const targetY = useMotionValue(-100);
  const ringX = useSpring(targetX, SPRING_CURSOR);
  const ringY = useSpring(targetY, SPRING_CURSOR);

  useEffect(() => {
    if (!enabled) return;
    const ring = ringRef.current;
    if (!ring) return;

    const FILL_SELECTOR = ".spot, .lift, button, [role='button'], a[href]";
    const OVER_SELECTOR =
      "[data-cursor], a[href], button, [role='button'], summary, label[for], .spot, .lift";

    type RGB = [number, number, number];
    type MagState = {
      el: HTMLElement;
      cx: number;
      cy: number;
      tx: number;
      ty: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      strength: number;
      maxX: number;
      maxY: number;
      active: boolean;
    };
    type FillState = {
      anim: Animation;
      dir: "in" | "out";
      fromScale: number;
      fromOpacity: number;
    };

    const magnets = new Map<HTMLElement, MagState>();
    const fillStates = new WeakMap<HTMLElement, FillState>();
    const activeFills = new Set<HTMLElement>();

    let hydrated = isMotionHydrated();
    let pointerMoved = false;
    let activeMagnet: MagState | null = null;
    let lastOverEl: HTMLElement | null = null;
    let pointerX = -100;
    let pointerY = -100;
    let ringVisible = false;
    let springRaf = 0;
    let lastFrameTime = 0;
    let prevScrollY = window.scrollY;
    let fallbackTimer: number | null = null;

    if (!hydrated) {
      fallbackTimer = window.setTimeout(() => {
        if (!hydrated && !document.querySelector("[data-phase]")) markMotionHydrated();
      }, 1000);
    }

    const stopHydrationSub = subscribeMotionHydrated(() => {
      hydrated = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    });

    const parseRgb = (color: string): [number, number, number, number] | null => {
      const m = color.match(
        /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)/i,
      );
      if (!m || m[1] === undefined || m[2] === undefined || m[3] === undefined) {
        return null;
      }
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    };

    const luminance = ([r, g, b]: RGB) => {
      const f = (c: number) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };

    const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t),
    ];

    const rgbStr = ([r, g, b]: RGB, alpha?: number) =>
      alpha === undefined ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;

    let cachedTheme = "";
    let cachedAccent: RGB = [90, 117, 83];
    let cachedPaper: RGB = [246, 243, 236];

    const syncThemePalette = () => {
      const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      if (theme === cachedTheme) return;
      cachedTheme = theme;
      cachedAccent = theme === "dark" ? [143, 176, 133] : [90, 117, 83];
      cachedPaper = theme === "dark" ? [18, 20, 17] : [246, 243, 236];
    };

    const getEffectiveBg = (el: HTMLElement): RGB => {
      syncThemePalette();
      let node: HTMLElement | null = el;
      while (node) {
        const parsed = parseRgb(getComputedStyle(node).backgroundColor);
        if (parsed && parsed[3] > 0.14) return [parsed[0], parsed[1], parsed[2]];
        node = node.parentElement;
      }
      return cachedPaper;
    };

    const applyBlendedColors = (el: HTMLElement, isControl: boolean, updateEl: boolean) => {
      const bg = getEffectiveBg(el);
      const accent = cachedAccent;
      const lightPaper: RGB = [246, 243, 236];
      const bgLum = luminance(bg);

      if (bgLum < 0.45) {
        const wave = mixRgb(lightPaper, accent, 0.25);
        if (updateEl) el.style.setProperty("--mo-fill-el", rgbStr(wave, isControl ? 0.22 : 0.14));
        ring.style.setProperty("--mo-ring-border", rgbStr(wave, 0.85));
        ring.style.setProperty("--mo-ring-tint", rgbStr(wave, 0.25));
      } else {
        const blendedFill = mixRgb(bg, accent, isControl ? 0.35 : 0.28);
        const blendedBorder = mixRgb(bg, accent, 0.85);
        if (updateEl) {
          el.style.setProperty("--mo-fill-el", rgbStr(blendedFill, isControl ? 0.34 : 0.24));
        }
        ring.style.setProperty("--mo-ring-border", rgbStr(blendedBorder, 0.9));
        ring.style.setProperty("--mo-ring-tint", rgbStr(blendedFill, 0.38));
      }
    };

    const clearRingColors = () => {
      ring.style.removeProperty("--mo-ring-border");
      ring.style.removeProperty("--mo-ring-tint");
    };

    const cleanupFillAttrs = (el: HTMLElement) => {
      delete el.dataset.moFill;
      delete el.dataset.moKind;
      delete el.dataset.moRel;
      el.style.removeProperty("--fx");
      el.style.removeProperty("--fy");
      el.style.removeProperty("--fr");
      el.style.removeProperty("--mo-fill-el");
    };

    const cancelFill = (el: HTMLElement) => {
      const prev = fillStates.get(el);
      if (prev) {
        prev.anim.onfinish = null;
        prev.anim.cancel();
        fillStates.delete(el);
      }
      activeFills.delete(el);
    };

    const canFill = (el: HTMLElement) => {
      if (el.dataset.moNoFill === "true") return false;
      if (el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") return false;
      if (el.closest("input, textarea, select, [contenteditable='true']")) return false;
      if (el.tagName === "A" && el.querySelector(".spot, .lift")) return false;
      const style = getComputedStyle(el);
      if (style.position === "fixed") return false;
      if (el.tagName === "A" && style.display === "inline") return false;
      const r = el.getBoundingClientRect();
      if (r.width < 18 || r.height < 18) return false;
      if (r.width > window.innerWidth * 0.96 && r.height > window.innerHeight * 0.7) return false;
      return true;
    };

    const canMagnet = (el: HTMLElement, r: DOMRect) => {
      if (el.dataset.moNoMagnet === "true") return false;
      if (el.closest("[data-mo-magnet-handled='true']")) return false;
      if (r.width > window.innerWidth * 0.85 && r.height > 260) return false;
      return true;
    };

    const setOrigin = (el: HTMLElement, clientX: number, clientY: number, clamp: boolean) => {
      const r = el.getBoundingClientRect();
      let x = clientX - r.left - el.clientLeft;
      let y = clientY - r.top - el.clientTop;
      if (clamp) {
        x = Math.min(Math.max(x, 0), r.width);
        y = Math.min(Math.max(y, 0), r.height);
      }
      const radius =
        Math.ceil(Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))) + 2;
      el.style.setProperty("--fx", `${x.toFixed(1)}px`);
      el.style.setProperty("--fy", `${y.toFixed(1)}px`);
      el.style.setProperty("--fr", `${radius}px`);
      return r;
    };

    const updateRingTarget = () => {
      if (!ringVisible) return;
      let rx = pointerX;
      let ry = pointerY;
      if (activeMagnet && activeMagnet.el.isConnected && activeMagnet.maxX >= 6) {
        rx += (activeMagnet.cx - pointerX) * 0.22;
        ry += (activeMagnet.cy - pointerY) * 0.22;
      }
      targetX.set(rx);
      targetY.set(ry);
    };

    const ensureSpringLoop = () => {
      if (!springRaf && magnets.size > 0) springRaf = requestAnimationFrame(stepSprings);
    };

    const stepSprings = (now: number) => {
      springRaf = 0;
      const dt = lastFrameTime
        ? Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000))
        : 1 / 60;
      lastFrameTime = now;
      let keepGoing = false;

      for (const [el, m] of magnets) {
        if (!el.isConnected) {
          magnets.delete(el);
          if (activeMagnet === m) activeMagnet = null;
          continue;
        }
        if (m.active) {
          const pullK = 1 - Math.exp(-24 * dt);
          m.x += (m.tx - m.x) * pullK;
          m.y += (m.ty - m.y) * pullK;
          m.vx = 0;
          m.vy = 0;
          if (Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.05) keepGoing = true;
          if (Math.abs(m.x) + Math.abs(m.y) > 0.02) {
            el.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
          } else if (el.style.translate) {
            el.style.translate = "";
          }
        } else {
          const steps = Math.max(1, Math.ceil(dt / 0.008));
          const h = dt / steps;
          const stiffness = 340;
          const damping = 24;
          for (let i = 0; i < steps; i++) {
            const ax = -stiffness * m.x - damping * m.vx;
            const ay = -stiffness * m.y - damping * m.vy;
            m.vx += ax * h;
            m.vy += ay * h;
            m.x += m.vx * h;
            m.y += m.vy * h;
          }
          if (Math.abs(m.x) + Math.abs(m.y) + Math.abs(m.vx) + Math.abs(m.vy) > 0.05) {
            keepGoing = true;
            el.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
          } else {
            el.style.translate = "";
            magnets.delete(el);
          }
        }
      }

      if (keepGoing) {
        springRaf = requestAnimationFrame(stepSprings);
      } else {
        lastFrameTime = 0;
      }
    };

    const stopScrollSync = subscribeScroll((y) => {
      const deltaY = y - prevScrollY;
      prevScrollY = y;
      if (deltaY === 0 || magnets.size === 0) return;
      for (const m of magnets.values()) {
        m.cy -= deltaY;
        if (m.active) {
          const dx = (pointerX - m.cx) * m.strength;
          const dy = (pointerY - m.cy) * m.strength;
          m.tx = Math.max(-m.maxX, Math.min(m.maxX, dx));
          m.ty = Math.max(-m.maxY, Math.min(m.maxY, dy));
        }
      }
      if (activeMagnet) {
        updateRingTarget();
        ensureSpringLoop();
      }
    });

    const startFillIn = (el: HTMLElement, clientX: number, clientY: number) => {
      const isControl = el.matches("button, [role='button'], a[href]");
      if (!el.dataset.moFill && getComputedStyle(el).position === "static") {
        el.dataset.moRel = "true";
      }
      el.dataset.moKind = isControl ? "control" : "card";
      const r = setOrigin(el, clientX, clientY, false);
      applyBlendedColors(el, isControl, true);

      cancelFill(el);
      el.dataset.moFill = "in";
      activeFills.add(el);

      try {
        const anim = el.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(0.001)", opacity: 0.85 },
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          ],
          {
            duration: MOTION.fillIn,
            easing: MOTION.ease,
            fill: "forwards",
            pseudoElement: "::after",
          },
        );
        fillStates.set(el, { anim, dir: "in", fromScale: 0.001, fromOpacity: 0.85 });
      } catch {
        // Pseudo-element WAAPI animations may be unsupported in minimal DOM environments.
      }

      if (canMagnet(el, r)) {
        const existing = magnets.get(el);
        const offsetX = existing?.x ?? 0;
        const offsetY = existing?.y ?? 0;
        const cx = r.left - offsetX + r.width / 2;
        const cy = r.top - offsetY + r.height / 2;
        const isSmallControl = isControl && r.width <= 360 && r.height <= 120;
        const state: MagState = existing ?? {
          el,
          cx,
          cy,
          tx: 0,
          ty: 0,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          strength: isSmallControl ? 0.24 : 0.045,
          maxX: isSmallControl ? 10 : 5,
          maxY: isSmallControl ? 8 : 4,
          active: true,
        };
        state.cx = cx;
        state.cy = cy;
        state.active = true;
        magnets.set(el, state);
        if (isSmallControl) {
          activeMagnet = state;
          updateRingTarget();
        }
      }
    };

    const startFillOut = (
      el: HTMLElement,
      clientX: number,
      clientY: number,
      moveOrigin: boolean,
    ) => {
      const prev = fillStates.get(el);
      if (!prev || prev.dir === "out") {
        if (!prev && el.dataset.moFill) {
          cleanupFillAttrs(el);
          activeFills.delete(el);
        }
        return;
      }

      const rawTime = Number(prev.anim.currentTime ?? MOTION.fillIn);
      const t = Math.min(1, Math.max(0, rawTime / MOTION.fillIn));
      const eased = 1 - Math.pow(1 - t, 4.2);
      const curScale = Math.max(0.01, prev.fromScale + (1 - prev.fromScale) * eased);
      const curOpacity = Math.max(
        0.1,
        prev.fromOpacity + (1 - prev.fromOpacity) * Math.min(1, t * 2),
      );

      if (moveOrigin && t >= 0.65) {
        setOrigin(el, clientX, clientY, true);
      }

      prev.anim.onfinish = null;
      prev.anim.cancel();
      el.dataset.moFill = "out";

      try {
        const duration = Math.max(130, Math.round(MOTION.fillOut * (0.45 + 0.55 * curScale)));
        const anim = el.animate(
          [
            {
              transform: `translate3d(0, 0, 0) scale(${curScale.toFixed(3)})`,
              opacity: curOpacity,
            },
            { transform: "translate3d(0, 0, 0) scale(0.001)", opacity: 0 },
          ],
          {
            duration,
            easing: MOTION.easeExit,
            fill: "forwards",
            pseudoElement: "::after",
          },
        );
        const state: FillState = {
          anim,
          dir: "out",
          fromScale: curScale,
          fromOpacity: curOpacity,
        };
        fillStates.set(el, state);
        anim.onfinish = () => {
          if (fillStates.get(el)?.anim !== anim) return;
          fillStates.delete(el);
          activeFills.delete(el);
          anim.cancel();
          cleanupFillAttrs(el);
        };
      } catch {
        activeFills.delete(el);
        cleanupFillAttrs(el);
      }
    };

    const onFillEnter = (e: PointerEvent) => {
      if (
        !hydrated ||
        !pointerMoved ||
        e.pointerType !== "mouse" ||
        !(e.target instanceof HTMLElement)
      ) {
        return;
      }
      const el = e.target;
      if (!el.matches(FILL_SELECTOR) || !canFill(el)) return;
      startFillIn(el, e.clientX, e.clientY);
    };

    const onFillLeave = (e: PointerEvent) => {
      if (!hydrated || e.pointerType !== "mouse" || !(e.target instanceof HTMLElement)) return;
      const el = e.target;
      if (activeFills.has(el)) {
        startFillOut(el, e.clientX, e.clientY, true);
      }
      const m = magnets.get(el);
      if (m) {
        m.active = false;
        m.tx = 0;
        m.ty = 0;
        if (activeMagnet === m) {
          activeMagnet = null;
          updateRingTarget();
        }
        ensureSpringLoop();
      }
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const isFirstRealMove = !pointerMoved;
      pointerMoved = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!ringVisible) {
        ringVisible = true;
        targetX.jump(pointerX);
        targetY.jump(pointerY);
        ringX.jump(pointerX);
        ringY.jump(pointerY);
        ring.dataset.visible = "true";
      } else {
        updateRingTarget();
      }

      if (hydrated && isFirstRealMove && e.target instanceof Element) {
        const el = e.target.closest<HTMLElement>(FILL_SELECTOR);
        if (el && !activeFills.has(el) && canFill(el)) {
          startFillIn(el, e.clientX, e.clientY);
        }
      }

      let hasActiveMagnet = false;
      for (const m of magnets.values()) {
        if (!m.active) continue;
        hasActiveMagnet = true;
        const dx = (pointerX - m.cx) * m.strength;
        const dy = (pointerY - m.cy) * m.strength;
        m.tx = Math.max(-m.maxX, Math.min(m.maxX, dx));
        m.ty = Math.max(-m.maxY, Math.min(m.maxY, dy));
      }
      if (hasActiveMagnet) ensureSpringLoop();
    };

    const over = (e: PointerEvent) => {
      if (!hydrated || !pointerMoved || e.pointerType !== "mouse") return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) {
        if (lastOverEl !== null) {
          lastOverEl = null;
          ring.dataset.state = "hidden";
          clearRingColors();
        }
        return;
      }
      const el = t?.closest<HTMLElement>(OVER_SELECTOR) ?? null;
      if (el === lastOverEl) return;
      lastOverEl = el;

      if (el) {
        const isInlineLink =
          el.tagName === "A" &&
          !el.querySelector(".spot, .lift") &&
          getComputedStyle(el).display === "inline";
        if (isInlineLink) {
          ring.dataset.state = "idle";
          clearRingColors();
        } else {
          const isControl = el.matches("button, [role='button'], a[href]");
          applyBlendedColors(el, isControl, !activeFills.has(el));
          ring.dataset.state = "absorbed";
        }
      } else {
        ring.dataset.state = "idle";
        clearRingColors();
      }
    };

    const leave = () => {
      ringVisible = false;
      activeMagnet = null;
      lastOverEl = null;
      ring.dataset.visible = "false";
      clearRingColors();
      for (const el of Array.from(activeFills)) {
        startFillOut(el, pointerX, pointerY, false);
      }
      for (const m of magnets.values()) {
        m.active = false;
        m.tx = 0;
        m.ty = 0;
      }
      ensureSpringLoop();
    };

    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerenter", onFillEnter, { capture: true, passive: true });
    document.addEventListener("pointerleave", onFillLeave, { capture: true, passive: true });
    document.documentElement.addEventListener("mouseleave", leave);
    return () => {
      stopHydrationSub();
      stopScrollSync();
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      cancelAnimationFrame(springRaf);
      for (const el of Array.from(activeFills)) {
        cancelFill(el);
        cleanupFillAttrs(el);
      }
      for (const el of magnets.keys()) el.style.translate = "";
      magnets.clear();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerenter", onFillEnter, true);
      document.removeEventListener("pointerleave", onFillLeave, true);
      document.documentElement.removeEventListener("mouseleave", leave);
    };
  }, [enabled, ringX, ringY, targetX, targetY]);

  if (!enabled) return null;
  return (
    <motion.div
      aria-hidden="true"
      style={{ x: ringX, y: ringY }}
      className="pointer-events-none fixed top-0 left-0 z-[10001] will-change-transform"
    >
      <div
        ref={ringRef}
        data-state="idle"
        data-visible="false"
        className="mo-cursor-ring absolute bottom-1.5 left-0 size-2 -translate-x-1/2 rounded-full border-[2px] opacity-0"
      />
    </motion.div>
  );
}
