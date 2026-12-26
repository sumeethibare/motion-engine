import { motion, useMotionValue, useSpring } from "framer-motion";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { useReducedMotion } from "../core/hooks";
import { SPRING_CARD } from "../core/presets";
import { spotlight } from "../core/utils";

/**
 * Lightweight 3D perspective tilt card with optional `.spot` specular highlight.
 * Mouse-only, zero React re-renders, resets cleanly on leave, and honors `prefers-reduced-motion`.
 */
export function TiltCard({
  children,
  maxTilt = 8,
  perspective = 900,
  spot = true,
  className = "",
}: {
  children: ReactNode;
  maxTilt?: number;
  perspective?: number;
  spot?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateX = useSpring(rawX, SPRING_CARD);
  const rotateY = useSpring(rawY, SPRING_CARD);

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (spot) spotlight(e);
    if (reduce || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
    const py = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
    rawX.set(-py * maxTilt * 2);
    rawY.set(px * maxTilt * 2);
  }

  function onPointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <div style={{ perspective }} className="will-change-transform">
      <motion.div
        ref={ref}
        data-mo-no-magnet="true"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={`${spot ? "spot " : ""}will-change-transform ${className}`}
      >
        <div className="relative h-full">{children}</div>
      </motion.div>
    </div>
  );
}
