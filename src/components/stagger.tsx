import { motion } from "framer-motion";
import type { ElementType, ReactNode } from "react";
import { EASE_FLUID } from "../core/presets";

const STAGGER_TAGS = {
  div: motion.div,
  section: motion.section,
  article: motion.article,
  ul: motion.ul,
  ol: motion.ol,
  li: motion.li,
  nav: motion.nav,
  header: motion.header,
  footer: motion.footer,
  span: motion.span,
} as const;

type StaggerTagKey = keyof typeof STAGGER_TAGS;

/**
 * Reusable scroll-triggered stagger orchestrator for lists, grids, and editorial sections.
 * Pair with `<StaggerItem>` children so you never have to calculate manual delays.
 */
export function Stagger({
  children,
  delay = 0,
  stagger = 60,
  amount = 0.08,
  once = true,
  as: Tag = "div",
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  stagger?: number;
  amount?: number | "some" | "all";
  once?: boolean;
  as?: ElementType;
  className?: string;
}) {
  const Component =
    typeof Tag === "string" && Tag in STAGGER_TAGS
      ? STAGGER_TAGS[Tag as StaggerTagKey]
      : motion.div;

  return (
    <Component
      initial="hidden"
      whileInView="show"
      viewport={{ once, amount }}
      variants={{
        hidden: {},
        show: {
          transition: {
            delayChildren: delay / 1000,
            staggerChildren: stagger / 1000,
          },
        },
      }}
      className={className}
    >
      {children}
    </Component>
  );
}

/**
 * Child item orchestrated by a parent `<Stagger>` container (GPU transform + opacity).
 */
export function StaggerItem({
  children,
  y = 14,
  duration = 360,
  as: Tag = "div",
  className = "",
}: {
  children: ReactNode;
  y?: number;
  duration?: number;
  as?: ElementType;
  className?: string;
}) {
  const Component =
    typeof Tag === "string" && Tag in STAGGER_TAGS
      ? STAGGER_TAGS[Tag as StaggerTagKey]
      : motion.div;

  return (
    <Component
      variants={{
        hidden: { opacity: 0, y },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: duration / 1000, ease: EASE_FLUID },
        },
      }}
      className={className}
    >
      {children}
    </Component>
  );
}
