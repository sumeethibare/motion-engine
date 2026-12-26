/**
 * Shared passive scroll bus (single listener + single rAF for the whole app)
 * and pooled IntersectionObserver manager keyed by (threshold, rootMargin).
 */

export type ScrollSubscriber = (y: number, progress: number) => void;
export type InViewWatcher = (visible: boolean) => void;

const scrollSubs = new Set<ScrollSubscriber>();
let scrollRaf = 0;
let scrollMax = 1;
let scrollBound = false;
let scrollRO: ResizeObserver | null = null;
let layoutGen = 0;

export function getLayoutGen(): number {
  return layoutGen;
}

function measureScroll(): void {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  scrollMax = Math.max(1, el.scrollHeight - el.clientHeight);
}

function flushScroll(): void {
  scrollRaf = 0;
  layoutGen += 1;
  if (typeof window === "undefined") return;
  const y = window.scrollY;
  const p = Math.min(1, Math.max(0, y / scrollMax));
  scrollSubs.forEach((fn) => fn(y, p));
}

function requestScrollFlush(): void {
  if (!scrollRaf && typeof requestAnimationFrame === "function") {
    scrollRaf = requestAnimationFrame(flushScroll);
  }
}

function onScrollResize(): void {
  layoutGen += 1;
  measureScroll();
  requestScrollFlush();
}

function bindScroll(): void {
  if (scrollBound || typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  scrollBound = true;
  measureScroll();
  window.addEventListener("scroll", requestScrollFlush, { passive: true });
  window.addEventListener("resize", onScrollResize, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    scrollRO = new ResizeObserver(onScrollResize);
    scrollRO.observe(document.documentElement);
  }
}

function unbindScroll(): void {
  if (!scrollBound) return;
  scrollBound = false;
  if (typeof window !== "undefined") {
    window.removeEventListener("scroll", requestScrollFlush);
    window.removeEventListener("resize", onScrollResize);
  }
  scrollRO?.disconnect();
  scrollRO = null;
  if (typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(scrollRaf);
  }
  scrollRaf = 0;
}

/** One passive scroll listener + one rAF for the whole app. Layout is only measured on resize. */
export function subscribeScroll(fn: ScrollSubscriber): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  scrollSubs.add(fn);
  bindScroll();
  const y = window.scrollY;
  fn(y, Math.min(1, Math.max(0, y / scrollMax)));
  return () => {
    scrollSubs.delete(fn);
    if (!scrollSubs.size) unbindScroll();
  };
}

const ioPool = new Map<string, { io: IntersectionObserver; map: Map<Element, InViewWatcher> }>();

/** Shared IntersectionObserver per (threshold, rootMargin). */
export function watchInView(
  el: Element,
  cb: InViewWatcher,
  threshold: number,
  rootMargin: string,
): () => void {
  if (typeof IntersectionObserver === "undefined") {
    cb(true);
    return () => {};
  }
  const key = `${threshold}|${rootMargin}`;
  let entry = ioPool.get(key);
  if (!entry) {
    const map = new Map<Element, InViewWatcher>();
    const io = new IntersectionObserver(
      (records) => {
        for (const r of records) {
          map.get(r.target)?.(r.isIntersecting);
        }
      },
      { threshold, rootMargin },
    );
    entry = { io, map };
    ioPool.set(key, entry);
  }
  const e = entry;
  e.map.set(el, cb);
  e.io.observe(el);
  return () => {
    e.map.delete(el);
    e.io.unobserve(el);
    if (e.map.size === 0) {
      e.io.disconnect();
      ioPool.delete(key);
    }
  };
}
