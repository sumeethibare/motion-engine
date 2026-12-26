import { MotionConfig } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { SPRING_SNAPPY, type PaletteName } from "../core/presets";
import { Backdrop } from "./backdrop";
import { CustomCursor } from "./custom-cursor";
import { PageTransitions } from "./page-transitions";
import { ScrollProgress } from "./primitives";
import { MotionStyles } from "./styles";

/**
 * One-line Next.js App Router setup:
 * MotionConfig + optional MotionStyles + Backdrop + ScrollProgress + CustomCursor + PageTransitions.
 */
export function MotionProvider({
  children,
  labels,
  monogram,
  ambient = true,
  backdrop = true,
  cursor = true,
  scrollProgress = true,
  injectStyles = true,
  palette,
}: {
  children: ReactNode;
  labels?: Record<string, string>;
  monogram?: string;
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
      <PageTransitions labels={labels} monogram={monogram}>
        {children}
      </PageTransitions>
    </MotionConfig>
  );
}
