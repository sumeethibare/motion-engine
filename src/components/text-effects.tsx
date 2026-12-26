import {
  motion,
  useInView as useFramerInView,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../core/hooks";

const DEFAULT_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/**
 * Editorial character-scramble reveal triggered on viewport entry and/or hover.
 * Respects `prefers-reduced-motion` by showing the final text immediately.
 */
export function TextScramble({
  text,
  trigger = "view",
  duration = 560,
  chars = DEFAULT_CHARS,
  className = "",
}: {
  text: string;
  trigger?: "view" | "hover" | "both";
  duration?: number;
  chars?: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useFramerInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(text);
  const rafRef = useRef(0);
  const playedViewRef = useRef(false);

  const runScramble = useCallback(() => {
    if (reduce || !chars.length || typeof requestAnimationFrame !== "function") {
      setDisplay(text);
      return;
    }
    cancelAnimationFrame(rafRef.current);
    const start = performance.now();
    const totalChars = text.length;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / Math.max(120, duration));
      const resolvedCount = Math.floor(progress * totalChars);
      let next = "";
      for (let i = 0; i < totalChars; i++) {
        const ch = text[i] ?? "";
        if (ch === " " || i < resolvedCount) {
          next += ch;
        } else {
          const idx = Math.floor((now * 0.05 + i * 7.3) % chars.length);
          next += chars[Math.abs(idx) % chars.length] ?? ch;
        }
      }
      setDisplay(next);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(text);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [text, chars, duration, reduce]);

  useEffect(() => {
    setDisplay(text);
  }, [text]);

  useEffect(() => {
    if (
      (trigger === "view" || trigger === "both") &&
      inView &&
      !playedViewRef.current
    ) {
      playedViewRef.current = true;
      runScramble();
    }
  }, [inView, trigger, runScramble]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const canHover = trigger === "hover" || trigger === "both";

  return (
    <span
      ref={ref}
      aria-label={text}
      onPointerEnter={canHover ? runScramble : undefined}
      className={className}
    >
      <span aria-hidden="true">{display}</span>
    </span>
  );
}

function KineticWord({
  word,
  progress,
  start,
  end,
  isLast,
}: {
  word: string;
  progress: MotionValue<number>;
  start: number;
  end: number;
  isLast: boolean;
}) {
  const opacity = useTransform(progress, [start, end], [0.18, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block will-change-[opacity]">
      {word}
      {!isLast ? "\u00A0" : ""}
    </motion.span>
  );
}

/**
 * Scroll-scrubbed kinetic heading that progressively illuminates each word as you scroll past it.
 * Falls back to full opacity when `prefers-reduced-motion` is enabled.
 */
export function KineticHeading({
  text,
  as = "h2",
  className = "",
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.88", "end 0.42"],
  });
  const words = text.split(" ");
  const Tag = as;

  if (reduce) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <div ref={ref}>
      <Tag aria-label={text} className={className}>
        {words.map((word, i) => {
          const start = i / Math.max(1, words.length);
          const end = (i + 1) / Math.max(1, words.length);
          return (
            <KineticWord
              key={`${word}-${i}`}
              word={word}
              progress={scrollYProgress}
              start={start}
              end={end}
              isLast={i === words.length - 1}
            />
          );
        })}
      </Tag>
    </div>
  );
}
