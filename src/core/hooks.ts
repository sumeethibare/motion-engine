import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { subscribeScroll, watchInView } from "./scroll";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => {};
      }
      const m = window.matchMedia("(prefers-reduced-motion: reduce)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () =>
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false,
    () => false,
  );
}

export interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}

export function useInView<T extends Element>(options: UseInViewOptions = {}) {
  const { threshold = 0.06, rootMargin = "0px 0px -3% 0px", once = true } = options;
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stop = () => {};
    stop = watchInView(
      el,
      (visible) => {
        if (visible) {
          setInView(true);
          if (once) stop();
        } else if (!once) {
          setInView(false);
        }
      },
      threshold,
      rootMargin,
    );
    return () => stop();
  }, [threshold, rootMargin, once]);

  return [ref, inView] as const;
}

export function useScrollProgress(onProgress: (progress: number, y: number) => void): void {
  const cb = useRef(onProgress);
  useEffect(() => {
    cb.current = onProgress;
  });
  useEffect(() => subscribeScroll((y, p) => cb.current(p, y)), []);
}

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === "undefined" || typeof window === "undefined") {
      return;
    }
    const { overflow, paddingRight } = document.body.style;
    const hasStableGutter =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("scrollbar-gutter", "stable");
    const bar = hasStableGutter ? 0 : window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (bar > 0) document.body.style.paddingRight = `${bar}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, [locked]);
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return () => {};
      }
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () =>
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia(query).matches
        : false,
    () => false,
  );
}

export type ThemeMode = "light" | "dark";

export function useTheme(): ThemeMode {
  return useSyncExternalStore(
    (cb) => {
      if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
        return () => {};
      }
      const mo = new MutationObserver(cb);
      mo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
      return () => mo.disconnect();
    },
    (): ThemeMode =>
      typeof document !== "undefined" && document.documentElement.dataset.theme === "dark"
        ? "dark"
        : "light",
    (): ThemeMode => "light",
  );
}
