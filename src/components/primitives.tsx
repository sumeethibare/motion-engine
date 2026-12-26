import {
  animate,
  motion,
  useInView as useFramerInView,
  useMotionValue,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type MouseEvent,
  type ReactNode,
} from "react";
import { haptic } from "../core/haptics";
import { useReducedMotion, useTheme } from "../core/hooks";
import { EASE_FLUID, MOTION, SPRING_MAGNET, SPRING_SCROLL, SPRING_SNAPPY } from "../core/presets";
import { spotlight } from "../core/utils";

const MOTION_TAGS = {
  div: motion.div,
  section: motion.section,
  article: motion.article,
  aside: motion.aside,
  header: motion.header,
  footer: motion.footer,
  nav: motion.nav,
  main: motion.main,
  p: motion.p,
  span: motion.span,
  li: motion.li,
  ul: motion.ul,
  ol: motion.ol,
  h1: motion.h1,
  h2: motion.h2,
  h3: motion.h3,
} as const;

type MotionTagKey = keyof typeof MOTION_TAGS;

/** Scroll reveal powered by Framer Motion whileInView (GPU transform + opacity). */
export function Reveal({
  children,
  delay = 0,
  as: Tag = "div",
  className = "",
  ...rest
}: {
  children: ReactNode;
  delay?: number;
  as?: ElementType;
  className?: string;
  [key: string]: unknown;
}) {
  const Component =
    typeof Tag === "string" && Tag in MOTION_TAGS
      ? MOTION_TAGS[Tag as MotionTagKey]
      : motion.div;

  return (
    <Component
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.06, margin: "0px 0px -3% 0px" }}
      transition={{ duration: 0.36, ease: EASE_FLUID, delay: delay / 1000 }}
      className={className}
      {...rest}
    >
      {children}
    </Component>
  );
}

/** Thin page-scroll progress bar pinned to the top (Framer Motion useScroll + useSpring). */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, SPRING_SCROLL);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[2px]" aria-hidden="true">
      <motion.div
        style={{ scaleX, transformOrigin: "0% 50%" }}
        className="h-full bg-accent will-change-transform"
      />
    </div>
  );
}

/** Card with cursor-following spotlight. */
export function SpotCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`spot ${className}`} onPointerMove={spotlight}>
      <div className="relative h-full">{children}</div>
    </div>
  );
}

/** Element that glides toward the cursor via Framer Motion springs (zero React re-renders). */
export function Magnetic({
  children,
  strength = 0.25,
}: {
  children: ReactNode;
  strength?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, SPRING_MAGNET);
  const y = useSpring(rawY, SPRING_MAGNET);

  return (
    <motion.span
      ref={ref}
      data-mo-magnet-handled="true"
      className="inline-block will-change-transform"
      style={{ x, y }}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        // Recover resting center if re-entered while still settling.
        rectRef.current = new DOMRect(r.left - rawX.get(), r.top - rawY.get(), r.width, r.height);
      }}
      onPointerMove={(e) => {
        const r = rectRef.current;
        if (e.pointerType !== "mouse" || !r) return;
        rawX.set((e.clientX - r.left - r.width / 2) * strength);
        rawY.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onPointerLeave={() => {
        rectRef.current = null;
        rawX.set(0);
        rawY.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}

/** Counts up once visible via Framer Motion animate(), writing directly to the DOM ref. */
export function CountUp({
  to,
  suffix = "",
  duration = 780,
}: {
  to: number;
  suffix?: string;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useFramerInView(ref, { once: true, amount: 0.4 });

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    if (reduce) {
      el.textContent = `${to}${suffix}`;
      return;
    }
    const controls = animate(0, to, {
      duration: duration / 1000,
      ease: EASE_FLUID,
      onUpdate: (latest) => {
        el.textContent = `${Math.round(latest)}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [inView, reduce, to, suffix, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {`0${suffix}`}
    </span>
  );
}

/** Copy-to-clipboard button with haptic + spring tap feedback. */
export function CopyButton({
  value,
  label = "Copy",
  doneLabel = "Copied ✓",
  className = "rounded-full border border-line px-3 py-1.5 text-[0.7rem] text-ink-soft transition-[border-color,background-color,color] duration-200 hover:border-accent hover:bg-accent hover:text-paper",
}: {
  value: string;
  label?: string;
  doneLabel?: string;
  className?: string;
}) {
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <motion.button
      type="button"
      aria-live="polite"
      whileTap={{ scale: 0.92 }}
      transition={SPRING_SNAPPY}
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          haptic("copy");
          setDone(true);
          if (timerRef.current !== null) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setDone(false);
          }, 1500);
        } catch {
          // Clipboard API may be unavailable or denied; fail silently.
        }
      }}
    >
      {done ? doneLabel : label}
    </motion.button>
  );
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> };
};

/** Sun/moon toggle with Framer Motion spring icons + circular View Transition reveal. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useTheme() === "dark";

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    const next = dark ? "light" : "dark";
    haptic("toggle");
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch {
        // Storage may be unavailable in restricted contexts.
      }
    };
    const doc = document as ViewTransitionDoc;
    if (
      !doc.startViewTransition ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      apply();
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    doc
      .startViewTransition(apply)
      .ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          { duration: 380, easing: MOTION.ease, pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
  }

  return (
    <motion.button
      type="button"
      onClick={toggle}
      whileTap={{ scale: 0.88 }}
      transition={SPRING_SNAPPY}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={dark}
      className={`relative size-10 rounded-full border border-line bg-card text-ink transition-colors duration-200 hover:border-accent ${className}`}
    >
      <motion.svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        className="absolute inset-0 m-auto size-[18px]"
        aria-hidden="true"
        initial={false}
        animate={
          dark
            ? { rotate: 0, scale: 1, opacity: 1 }
            : { rotate: 90, scale: 0.65, opacity: 0 }
        }
        transition={SPRING_SNAPPY}
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </motion.svg>
      <motion.svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute inset-0 m-auto size-[18px]"
        aria-hidden="true"
        initial={false}
        animate={
          dark
            ? { rotate: -90, scale: 0.65, opacity: 0 }
            : { rotate: 0, scale: 1, opacity: 1 }
        }
        transition={SPRING_SNAPPY}
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </motion.svg>
    </motion.button>
  );
}

/**
 * Masked letter/word rise.
 *  - trigger="load" uses CSS keyframes so hero text plays instantaneously before hydration.
 *  - trigger="view" uses Framer Motion whileInView for smooth scroll-triggered reveals.
 */
export function SplitText({
  text,
  by = "char",
  delay = 0,
  stagger = 18,
  trigger = "load",
  as: Tag = "span",
  className = "",
}: {
  text: string;
  by?: "char" | "word";
  delay?: number;
  stagger?: number;
  trigger?: "load" | "view";
  as?: ElementType;
  className?: string;
}) {
  const tokens = by === "word" ? text.split(" ") : Array.from(text);

  if (trigger === "view") {
    const Component =
      typeof Tag === "string" && Tag in MOTION_TAGS
        ? MOTION_TAGS[Tag as MotionTagKey]
        : motion.span;
    return (
      <Component
        aria-label={text}
        className={className}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: "some" }}
        variants={{
          hidden: {},
          show: {
            transition: {
              delayChildren: delay / 1000,
              staggerChildren: stagger / 1000,
            },
          },
        }}
      >
        {tokens.map((t, i) => (
          <span key={i} aria-hidden="true" className="split-mask">
            <motion.span
              className="inline-block"
              variants={{
                hidden: { opacity: 0, y: "106%" },
                show: {
                  opacity: 1,
                  y: "0%",
                  transition: { duration: 0.42, ease: EASE_FLUID },
                },
              }}
            >
              {t === " " ? "\u00A0" : t}
              {by === "word" && i < tokens.length - 1 ? "\u00A0" : ""}
            </motion.span>
          </span>
        ))}
      </Component>
    );
  }

  return (
    <Tag
      aria-label={text}
      className={className}
      style={{ "--d": `${delay}ms`, "--s": `${stagger}ms` } as CSSProperties}
    >
      {tokens.map((t, i) => (
        <span key={i} aria-hidden="true" className="split-mask">
          <span className="split-char" style={{ "--i": i } as CSSProperties}>
            {t === " " ? "\u00A0" : t}
            {by === "word" && i < tokens.length - 1 ? "\u00A0" : ""}
          </span>
        </span>
      ))}
    </Tag>
  );
}
