import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { haptic } from "../core/haptics";
import { markMotionHydrated } from "../core/hydration";
import { EASE_FLUID, EASE_WIPE, MOTION } from "../core/presets";
import { DEFAULT_ROUTE_LABELS } from "../core/utils";

const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "[role='button']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='switch']",
  "input:not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "summary",
  "label[for]",
].join(", ");

type Source = "link" | "history";
interface CurtainState {
  id: number;
  destination: string;
  source: Source;
  title?: string;
}

const normalizedPath = (p: string) => p.replace(/\/+$/, "") || "/";

function routeKey(path: string, search: string): string {
  const q = new URLSearchParams(search).toString();
  return `${normalizedPath(path)}${q ? `?${q}` : ""}`;
}

function labelFor(route: string, labels: Record<string, string>): string {
  const path = route.split("?")[0] ?? "/";
  const exact = labels[path];
  if (exact) return exact;
  const seg = path.split("/").filter(Boolean);
  const first = seg[0];
  if (seg.length > 1 && first) {
    const parentLabel = labels[`/${first}`];
    if (parentLabel) return parentLabel;
  }
  return decodeURIComponent(seg[seg.length - 1] ?? "")
    .replace(/[-_]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

/**
 * Full-viewport Framer Motion AnimatePresence page transition curtain for Next.js App Router.
 */
export function PageTransitions({
  children,
  labels = DEFAULT_ROUTE_LABELS,
  monogram = "ME",
}: {
  children: ReactNode;
  labels?: Record<string, string>;
  monogram?: string;
}) {
  return (
    <Suspense fallback={<div className="relative min-h-screen">{children}</div>}>
      <PageTransitionsContent labels={labels} monogram={monogram}>
        {children}
      </PageTransitionsContent>
    </Suspense>
  );
}

function PageTransitionsContent({
  children,
  labels,
  monogram,
}: {
  children: ReactNode;
  labels: Record<string, string>;
  monogram: string;
}) {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentRoute = routeKey(pathname, searchParams.toString());
  const [curtain, setCurtain] = useState<CurtainState | null>(null);
  const seqRef = useRef(0);
  const active = useRef<CurtainState | null>(null);
  const currentRouteRef = useRef(currentRoute);
  const minRevealAt = useRef(0);
  const navTimer = useRef<number | null>(null);
  const pushRaf = useRef(0);
  const historyTimer = useRef<number | null>(null);
  const failsafeTimer = useRef<number | null>(null);

  // Signal hydration completion strictly after this Suspense subtree has committed.
  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        markMotionHydrated();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, []);

  const clearTimers = useCallback(() => {
    cancelAnimationFrame(pushRaf.current);
    pushRaf.current = 0;
    for (const t of [navTimer, historyTimer, failsafeTimer]) {
      if (t.current !== null) {
        window.clearTimeout(t.current);
        t.current = null;
      }
    }
  }, []);

  const reveal = useCallback(() => {
    if (!active.current) return;
    clearTimers();
    active.current = null;
    haptic("medium");
    setCurtain(null);
  }, [clearTimers]);

  const begin = useCallback(
    (destination: string, source: Source, href?: string, replace = false, title?: string) => {
      clearTimers();
      const next: CurtainState = { id: ++seqRef.current, destination, source, title };
      active.current = next;
      setCurtain(next);
      minRevealAt.current = performance.now() + MOTION.pageOut;
      failsafeTimer.current = window.setTimeout(reveal, MOTION.pageFailsafe);
      if (source === "link" && href) {
        // Defer router push by 1 frame so the curtain launches smoothly before Next.js renders.
        pushRaf.current = requestAnimationFrame(() => {
          pushRaf.current = 0;
          try {
            if (replace) router.replace(href);
            else router.push(href);
          } catch {
            reveal();
          }
        });
      }
    },
    [clearTimers, reveal, router],
  );

  const handleNavigation = (e: MouseEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    const target = e.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      (link.target && link.target !== "_self") ||
      link.hasAttribute("download") ||
      link.relList.contains("external") ||
      link.hasAttribute("data-no-transition")
    ) {
      return;
    }

    let dest: URL;
    try {
      dest = new URL(link.href, window.location.href);
    } catch {
      return;
    }
    if (dest.origin !== window.location.origin) return;

    const key = routeKey(dest.pathname, dest.search);
    if (key === currentRouteRef.current) return;

    e.preventDefault();
    if (active.current) return;

    const href = dest.pathname + dest.search + dest.hash;
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      router.push(href);
      return;
    }
    const title = link.dataset.transitionTitle?.trim() || undefined;
    begin(key, "link", href, false, title);
  };

  const handleInteraction = (e: MouseEvent<HTMLDivElement>) => {
    const t = e.target;
    if (
      !e.defaultPrevented &&
      e.button === 0 &&
      e.detail > 0 &&
      t instanceof Element &&
      t.closest(INTERACTIVE_SELECTOR)
    ) {
      haptic("tap");
    }
    handleNavigation(e);
  };

  useEffect(() => {
    currentRouteRef.current = currentRoute;
    const a = active.current;
    if (!a || a.destination !== currentRoute) return;
    if (a.source === "history") {
      if (historyTimer.current === null) {
        historyTimer.current = window.setTimeout(reveal, MOTION.pageOut);
      }
      return;
    }
    const remaining = Math.max(0, minRevealAt.current - performance.now());
    if (remaining === 0) {
      reveal();
    } else if (navTimer.current === null) {
      navTimer.current = window.setTimeout(reveal, remaining);
    }
  }, [currentRoute, reveal]);

  useEffect(() => {
    const onPop = () => {
      const next = new URL(window.location.href);
      const dest = routeKey(next.pathname, next.search);
      if (
        typeof window.matchMedia === "function" &&
        (window.matchMedia("(max-width: 900px)").matches ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      ) {
        if (active.current) reveal();
        return;
      }
      begin(dest, "history");
      historyTimer.current = window.setTimeout(reveal, MOTION.pageOut);
    };
    window.addEventListener("popstate", onPop, true);
    return () => window.removeEventListener("popstate", onPop, true);
  }, [begin, reveal]);

  useEffect(
    () => () => {
      clearTimers();
      active.current = null;
    },
    [clearTimers],
  );

  const hasCustomTitle = Boolean(curtain?.title);
  const label = curtain ? (curtain.title ?? labelFor(curtain.destination, labels)) : "";

  return (
    <div
      className="relative min-h-screen"
      onClickCapture={handleInteraction}
      aria-busy={Boolean(curtain)}
    >
      {children}

      <p role="status" className="sr-only">
        {curtain ? `Loading ${label}` : ""}
      </p>

      {/* Exposed so CustomCursor standalone fallback detects PageTransitions */}
      <div
        aria-hidden="true"
        data-phase={curtain ? "active" : "idle"}
        className="pointer-events-none fixed inset-0 z-[10000] overflow-hidden motion-reduce:hidden"
      >
        <AnimatePresence>
          {curtain && (
            <motion.div
              key={curtain.id}
              className="absolute inset-0"
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {/* Leading accent sheet */}
              <motion.div
                className="absolute inset-0 bg-accent will-change-transform"
                variants={{
                  initial: { y: "100%" },
                  animate: { y: "0%", transition: { duration: 0.26, ease: EASE_WIPE } },
                  exit: {
                    y: "-100%",
                    transition: { duration: 0.36, ease: EASE_WIPE, delay: 0.045 },
                  },
                }}
              />

              {/* Primary ink curtain */}
              <motion.div
                className="absolute inset-0 grid place-items-center overflow-hidden bg-[#1c201b] text-[#f6f3ec] will-change-transform"
                variants={{
                  initial: { y: "100%" },
                  animate: {
                    y: "0%",
                    transition: { duration: 0.28, ease: EASE_WIPE, delay: 0.035 },
                  },
                  exit: { y: "-100%", transition: { duration: 0.34, ease: EASE_WIPE } },
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-60"
                  style={{
                    background:
                      "radial-gradient(ellipse 65% 55% at 85% 0%, rgba(90,117,83,0.42), transparent 60%)",
                  }}
                />

                <motion.div
                  className="relative flex flex-col items-center gap-5 px-6 text-center will-change-transform"
                  variants={{
                    initial: { opacity: 0, y: 14 },
                    animate: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.24, ease: EASE_FLUID, delay: 0.09 },
                    },
                    exit: { opacity: 0, y: -14, transition: { duration: 0.14, ease: "easeIn" } },
                  }}
                >
                  <span className="grid size-12 place-items-center rounded-full border border-[#f6f3ec]/25 font-mono text-[0.8rem] tracking-wider">
                    {monogram}
                    <span className="text-clay">.</span>
                  </span>
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-[0.7rem] font-medium tracking-[0.18em] text-[#f6f3ec]/55 uppercase">
                      Going to
                    </span>
                    <span
                      className={
                        hasCustomTitle
                          ? "max-w-[min(90vw,24ch)] text-balance text-[clamp(1.75rem,5vw,3.5rem)] leading-[1.08] font-medium tracking-[-0.055em]"
                          : "text-[clamp(2.4rem,8vw,5rem)] leading-none font-medium tracking-[-0.075em]"
                      }
                    >
                      {label}
                    </span>
                  </div>
                </motion.div>

                {/* Loading bar mounts ONLY while curtain is visible (0 idle GPU/CPU cost) */}
                <div className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-[#f6f3ec]/10">
                  <motion.div
                    className="h-full w-1/4 bg-clay will-change-transform"
                    variants={{
                      initial: { x: "-110%", opacity: 1 },
                      animate: {
                        x: "420%",
                        opacity: 1,
                        transition: { duration: 0.85, ease: EASE_FLUID, repeat: Infinity },
                      },
                      exit: { opacity: 0, transition: { duration: 0.1 } },
                    }}
                  />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
