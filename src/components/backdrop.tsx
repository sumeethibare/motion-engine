import { motion, useMotionValue, useScroll, useSpring, useTransform } from "framer-motion";
import { useEffect, type CSSProperties } from "react";
import { useMediaQuery, useReducedMotion } from "../core/hooks";
import { SPRING_GLOW } from "../core/presets";

function blobPath(cx: number, cy: number, r: number, seed: number, n = 36): string {
  const f = (v: number) => v.toFixed(1);
  const pts: [number, number][] = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k =
      1 +
      0.07 * Math.sin(3 * a + seed) +
      0.045 * Math.sin(5 * a + seed * 1.7) +
      0.03 * Math.sin(2 * a - seed);
    return [cx + Math.cos(a) * r * k * 1.15, cy + Math.sin(a) * r * k * 0.9];
  });
  const first = pts[0];
  if (!first) return "";
  let d = `M${f(first[0])} ${f(first[1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    if (!p0 || !p1 || !p2 || !p3) continue;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}

const RINGS = Array.from({ length: 11 }, (_, i) => 50 + i * 48);
const TOP_RIGHT_RINGS = RINGS.map((r, i) => blobPath(0, 0, r, 1 + i * 0.35));
const BOTTOM_LEFT_RINGS = RINGS.slice(0, 9).map((r, i) => blobPath(0, 0, r, 4 + i * 0.3));

const AMBIENT_BG =
  "radial-gradient(900px 600px at 95% -5%, rgba(90,117,83,.13), transparent 60%), radial-gradient(700px 500px at -5% 35%, rgba(196,112,77,.07), transparent 60%), radial-gradient(800px 600px at 60% 105%, rgba(226,188,98,.09), transparent 60%)";
const GRAIN_BG =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
const DOTS_STYLE: CSSProperties = {
  backgroundImage: "radial-gradient(circle, var(--mo-dot) 1px, transparent 1.5px)",
  backgroundSize: "28px 28px",
};

/**
 * Ambient backdrop optimized for both Firefox WebRender and Chromium:
 *  - No full-viewport CSS mask-image composite pass (replaced with lightweight paper fade overlay).
 *  - Static ambient glow & tiled grain rasterized once on their own GPU layer.
 *  - Contours parallax smoothly with Framer Motion useScroll + useTransform, rotation-only drift.
 *  - Cursor glow glides via Framer Motion useSpring (desktop fine pointer only).
 */
export function Backdrop({
  intensity = 1,
  ambient = true,
}: {
  intensity?: number;
  ambient?: boolean;
}) {
  const reduce = useReducedMotion();
  const fineDesktop = useMediaQuery("(min-width: 900px) and (pointer: fine)");
  const { scrollY } = useScroll();
  const trY = useTransform(scrollY, [0, 3000], [0, reduce ? 0 : -130], { clamp: false });
  const blY = useTransform(scrollY, [0, 3000], [0, reduce ? 0 : -220], { clamp: false });

  const rawGlowX = useMotionValue(900);
  const rawGlowY = useMotionValue(260);
  const glowX = useSpring(rawGlowX, SPRING_GLOW);
  const glowY = useSpring(rawGlowY, SPRING_GLOW);

  useEffect(() => {
    if (reduce || !fineDesktop) return;
    const ix = window.innerWidth * 0.7;
    const iy = window.innerHeight * 0.3;
    rawGlowX.jump(ix);
    rawGlowY.jump(iy);
    glowX.jump(ix);
    glowY.jump(iy);
    const move = (e: PointerEvent) => {
      rawGlowX.set(e.clientX);
      rawGlowY.set(e.clientY);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduce, fineDesktop, rawGlowX, rawGlowY, glowX, glowY]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [contain:strict]"
      style={{ opacity: intensity }}
    >
      {/* Static rasterized base layer (no mask-image pass, no will-change churn) */}
      <div className="absolute inset-0 [transform:translateZ(0)]">
        <div className="absolute inset-0 opacity-65" style={DOTS_STYLE} />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, transparent 30%, var(--color-paper) 75%)",
          }}
        />
        {ambient && (
          <>
            <div className="absolute inset-0" style={{ backgroundImage: AMBIENT_BG }} />
            <div
              className="absolute inset-0 opacity-[0.04] bg-repeat"
              style={{ backgroundImage: GRAIN_BG, backgroundSize: "160px 160px" }}
            />
          </>
        )}
      </div>

      {/* Cursor glow (desktop fine pointer only) */}
      {!reduce && fineDesktop && (
        <motion.div
          style={{ x: glowX, y: glowY }}
          className="absolute top-0 left-0 -mt-[240px] -ml-[240px] size-[480px] will-change-transform"
        >
          <div
            className="size-full"
            style={{
              background:
                "radial-gradient(closest-side, rgba(90,117,83,.11), rgba(196,112,77,.035) 55%, transparent)",
            }}
          />
        </motion.div>
      )}

      {/* Contours, top right */}
      <motion.div
        style={{ y: trY }}
        className="absolute -top-[calc(var(--s)*0.35)] -right-[calc(var(--s)*0.3)] size-[var(--s)] [--s:min(110vw,900px)] will-change-transform"
      >
        <div className="size-full [animation:mo-drift-rotate_38s_ease-in-out_infinite_alternate] motion-reduce:animate-none max-[900px]:animate-none">
          <svg
            className="size-full"
            viewBox="-720 -720 1440 1440"
            fill="none"
            shapeRendering="optimizeSpeed"
          >
            {TOP_RIGHT_RINGS.map((d, i) => (
              <path
                key={i}
                d={d}
                className="stroke-accent"
                strokeWidth="1.2"
                strokeOpacity={Math.max(0.04, 0.24 - i * 0.02)}
              />
            ))}
          </svg>
        </div>
      </motion.div>

      {/* Contours, bottom left */}
      <motion.div
        style={{ y: blY }}
        className="absolute -bottom-[calc(var(--s)*0.3)] -left-[calc(var(--s)*0.25)] size-[var(--s)] [--s:min(95vw,760px)] will-change-transform"
      >
        <div className="size-full [animation:mo-drift-rotate_48s_ease-in-out_infinite_alternate-reverse] motion-reduce:animate-none max-[900px]:animate-none">
          <svg
            className="size-full"
            viewBox="-720 -720 1440 1440"
            fill="none"
            shapeRendering="optimizeSpeed"
          >
            {BOTTOM_LEFT_RINGS.map((d, i) => (
              <path
                key={i}
                d={d}
                className="stroke-clay"
                strokeWidth="1.2"
                strokeOpacity={Math.max(0.03, 0.18 - i * 0.017)}
              />
            ))}
          </svg>
        </div>
      </motion.div>
    </div>
  );
}
