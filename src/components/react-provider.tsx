import { MotionConfig } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { SPRING_SNAPPY, type PaletteName } from "../core/presets";
import { Backdrop } from "./backdrop";
import { CustomCursor } from "./custom-cursor";
import { ScrollProgress } from "./primitives";
import { MotionStyles } from "./styles";

/**
 * Framework-agnostic one-line setup for Vite, Remix, Astro, and React SPAs
 * (no Next.js imports, no PageTransitions curtain).
 */
export function ReactMotionProvider({
  children,
  ambient = true,
  backdrop = true,
  cursor = true,
  scrollProgress = true,
  injectStyles = true,
  palette,
}: {
  children: ReactNode;
  ambient?: boolean;
  backdrop?: boolean;
  cursor?: boolean;
  scrollProgress?: boolean;
  /** Set `false` if you already import `motion-engine/motionengine.css` to avoid duplicate rules. */
  injectStyles?: boolean;
  /** Optional built-in palette preset (`"sage" | "ocean" | "amber" | "mono"`). */
  palette?: PaletteName;
}) {
  useEffect(() => {
    if (!palette || typeof document === "undefined") return;
    if (palette === "sage") {
      delete document.documentElement.dataset.palette;
    } else {
      document.documentElement.dataset.palette = palette;
    }
  }, [palette]);

  return (
    <MotionConfig reducedMotion="user" transition={SPRING_SNAPPY}>
      {injectStyles && <MotionStyles />}
      {backdrop && <Backdrop ambient={ambient} />}
      {scrollProgress && <ScrollProgress />}
      {cursor && <CustomCursor />}
      {children}
    </MotionConfig>
  );
}
