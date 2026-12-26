import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "../core/hooks";

/**
 * Scroll-linked vertical depth wrapper (compositor transform only).
 * Translates children from `-offset` to `+offset` px as the container traverses the viewport.
 */
export function Parallax({
  children,
  offset = 40,
  className = "",
  style,
}: {
  children: ReactNode;
  offset?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-offset, offset]);

  return (
    <div ref={ref} className={`relative ${className}`} style={style}>
      <motion.div style={{ y }} className="will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Overflow-clipped image frame with subtle parallax zoom & vertical drift.
 * Framework-agnostic (uses native <img> so it works in Vite, Remix, Astro, and Next.js).
 */
export function ParallaxImage({
  src,
  alt,
  offset = 32,
  scale = 1.12,
  className = "",
  imgClassName = "",
}: {
  src: string;
  alt: string;
  offset?: number;
  scale?: number;
  className?: string;
  imgClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [-offset, offset]);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        style={{ y, scale: reduce ? 1 : scale }}
        className={`size-full object-cover will-change-transform ${imgClassName}`}
      />
    </div>
  );
}
