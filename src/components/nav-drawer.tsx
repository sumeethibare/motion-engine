import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { haptic } from "../core/haptics";
import { useBodyScrollLock, useReducedMotion } from "../core/hooks";
import { SPRING_SCROLL, SPRING_SNAPPY } from "../core/presets";
import { pad, type NavLink } from "../core/utils";
import { CopyButton, ThemeToggle } from "./primitives";

const FOCUSABLE = "a[href], button:not([disabled])";
const DRAWER_CLOSED = 88;
const DRAWER_OPEN_EASE = [0.16, 1, 0.3, 1] as const;
const DRAWER_CLOSE_EASE = [0.4, 0, 0.2, 1] as const;

function isActivePath(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

function measureDrawerSize(): { w: number; h: number } {
  if (typeof window === "undefined") return { w: 388, h: 560 };
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  if (vw < 700) {
    return { w: Math.max(260, vw - 36), h: Math.min(560, vh - 28) };
  }
  return { w: Math.min(392, vw - 48), h: Math.min(580, vh - 48) };
}

function BurgerIcon({ open }: { open: boolean }) {
  // Pure numeric pixel offsets (no mixed "%"-to-px jumps across Firefox & Chromium)
  const bar =
    "absolute left-1/2 top-1/2 -ml-[18px] -mt-[1px] block h-[2px] w-[36px] rounded-full bg-current will-change-transform";
  return (
    <span className="relative block size-full" aria-hidden="true">
      <motion.span
        className={bar}
        initial={false}
        animate={open ? { y: 0, rotate: 45 } : { y: -7, rotate: 0 }}
        transition={SPRING_SNAPPY}
      />
      <motion.span
        className={bar}
        initial={false}
        animate={open ? { y: 0, rotate: -45 } : { y: 7, rotate: 0 }}
        transition={SPRING_SNAPPY}
      />
    </span>
  );
}

/**
 * Zero-layout-thrash circle-to-rectangle morphing navigation drawer (Firefox & Chromium).
 *  - Animates fixed-size panel with clip-path inset() + opacity (no per-frame width/height reflow).
 *  - Excludes backdrop, trigger button, and nav links from CustomCursor fill/magnet collisions.
 *  - Uses pure numeric pixel offsets for BurgerIcon and delays focus until open settles.
 */
export function NavDrawer({
  links,
  social = [],
  email,
  status = "Open to opportunities",
}: {
  links: readonly NavLink[];
  social?: readonly NavLink[];
  email?: string;
  status?: string;
}) {
  const pathname = usePathname() ?? "/";
  const still = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const [panelSize, setPanelSize] = useState<{ w: number; h: number }>({ w: 388, h: 560 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll();
  const ringProgress = useSpring(scrollYProgress, SPRING_SCROLL);

  if (pathname !== lastPath) {
    setLastPath(pathname);
    setIsOpen(false);
  }

  const openMenu = useCallback(() => {
    setPanelSize(measureDrawerSize());
    haptic("medium");
    setIsOpen(true);
  }, []);

  const closeMenu = useCallback((restoreFocus = true) => {
    haptic("tap");
    setIsOpen(false);
    if (restoreFocus) requestAnimationFrame(() => buttonRef.current?.focus());
  }, []);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => setPanelSize(measureDrawerSize());
    // Wait until morph animation settles before focusing so focus ring doesn't trigger mid-frame recalc.
    const t = window.setTimeout(
      () => menuRef.current?.querySelector<HTMLElement>("nav a")?.focus({ preventScroll: true }),
      still ? 20 : 280,
    );
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, still, closeMenu]);

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!isOpen || e.key !== "Tab" || !menuRef.current) return;
    const items = menuRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const clipClosed = `inset(0px 0px ${Math.max(0, panelSize.h - DRAWER_CLOSED)}px ${Math.max(0, panelSize.w - DRAWER_CLOSED)}px round ${DRAWER_CLOSED / 2}px)`;
  const clipOpen = "inset(0px 0px 0px 0px round 24px)";

  return (
    <header className="fixed top-6 right-8 z-[200] size-[88px] max-[1100px]:right-6 max-[700px]:top-3.5 max-[700px]:right-[18px]">
      {/* Dark blurred scrim — isolated from CustomCursor fills/magnets */}
      <AnimatePresence>
        {isOpen && (
          <motion.button
            key="drawer-backdrop"
            type="button"
            data-mo-no-fill="true"
            data-mo-no-magnet="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0.12 : 0.18, ease: "easeOut" }}
            className="fixed inset-0 z-[200] size-full cursor-default border-0 bg-black/48 backdrop-blur-md [transform:translateZ(0)] will-change-[opacity]"
            aria-label="Close navigation"
            tabIndex={-1}
            onClick={() => closeMenu()}
          />
        )}
      </AnimatePresence>

      {/* Fixed-size rectangle panel revealed cleanly from the 88x88 circle via clip-path */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="drawer-panel"
            ref={menuRef}
            id="site-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            onKeyDown={onMenuKeyDown}
            style={{ width: panelSize.w, height: panelSize.h }}
            initial={
              still
                ? { opacity: 0, clipPath: clipOpen }
                : { opacity: 0.9, clipPath: clipClosed }
            }
            animate={
              still
                ? { opacity: 1, clipPath: clipOpen, transition: { duration: 0.16 } }
                : {
                    opacity: 1,
                    clipPath: clipOpen,
                    transition: {
                      clipPath: { duration: 0.3, ease: DRAWER_OPEN_EASE },
                      opacity: { duration: 0.12, ease: "easeOut" },
                    },
                  }
            }
            exit={
              still
                ? { opacity: 0, transition: { duration: 0.14 } }
                : {
                    opacity: 0,
                    clipPath: clipClosed,
                    transition: {
                      clipPath: { duration: 0.22, ease: DRAWER_CLOSE_EASE },
                      opacity: { duration: 0.16, delay: 0.06, ease: "easeIn" },
                    },
                  }
            }
            className="fixed top-6 right-8 z-[201] flex flex-col overflow-hidden rounded-[24px] border border-line bg-paper shadow-[0_1px_0_var(--mo-hl)_inset,0_24px_64px_-20px_rgba(0,0,0,0.34)] [backface-visibility:hidden] [contain:layout_paint] will-change-[clip-path,opacity] max-[1100px]:right-6 max-[700px]:top-3.5 max-[700px]:right-[18px]"
          >
            {/* Subtle corner glow inside open rectangle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-65"
              style={{
                background:
                  "radial-gradient(360px 180px at 100% 0%, rgba(90,117,83,0.14), transparent 70%)",
              }}
            />

            <motion.div
              initial={still ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: still ? 0 : 0.06, ease: DRAWER_OPEN_EASE }}
              className="relative flex size-full flex-col overflow-y-auto overscroll-contain px-7"
            >
              <div className="relative flex h-[88px] shrink-0 items-center pr-16">
                <span className="text-[0.7rem] leading-[1.5] font-medium tracking-[0.14em] text-muted uppercase">
                  Menu
                </span>
              </div>

              <nav aria-label="Primary" className="relative flex flex-1 flex-col justify-center py-2">
                {links.map((item, i) => {
                  const active = isActivePath(pathname, item.href);
                  return (
                    <motion.div
                      key={item.href}
                      initial={still ? false : { opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.22,
                        delay: still ? 0 : 0.07 + i * 0.025,
                        ease: DRAWER_OPEN_EASE,
                      }}
                      className="border-b border-line first:border-t"
                    >
                      <Link
                        href={item.href}
                        data-mo-no-fill="true"
                        data-mo-no-magnet="true"
                        aria-current={active ? "page" : undefined}
                        onClick={() => haptic("press")}
                        className="group relative -mx-2 grid grid-cols-[28px_1fr_auto] items-baseline gap-2 overflow-hidden px-2 py-3.5 text-[clamp(1.75rem,6vw,2.25rem)] leading-none font-normal tracking-[-0.065em] transition-colors duration-200 hover:text-accent-deep aria-[current=page]:text-accent"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 -z-10 origin-left scale-x-0 bg-accent-soft/75 transition-transform duration-200 ease-fluid group-hover:scale-x-100"
                        />
                        <span className="text-[0.6rem] font-medium tracking-normal text-muted tabular-nums transition-colors duration-200 group-hover:text-accent">
                          {pad(i + 1)}
                        </span>
                        <span className="min-w-0 transition-transform duration-200 ease-fluid group-hover:translate-x-1.5">
                          {item.label}
                        </span>
                        <span
                          className="flex items-center gap-2 text-[0.85rem] text-accent"
                          aria-hidden="true"
                        >
                          {active && <span className="size-1.5 rounded-full bg-clay" />}
                          <span className="transition-transform duration-200 ease-fluid group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                            ↗
                          </span>
                        </span>
                      </Link>
                    </motion.div>
                  );
                })}
              </nav>

              <div className="relative flex shrink-0 flex-col gap-3 border-t border-line py-4 pb-6">
                <div className="flex items-center justify-between gap-2 text-[0.72rem] text-muted">
                  <span>{status}</span>
                  <ThemeToggle />
                </div>
                {email && (
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={`mailto:${email}`}
                      data-mo-no-fill="true"
                      data-mo-no-magnet="true"
                      className="ulink text-[0.88rem] tracking-[-0.02em]"
                    >
                      {email}
                    </a>
                    <CopyButton value={email} />
                  </div>
                )}
                {social.length > 0 && (
                  <div className="flex gap-5 text-[0.78rem] text-ink-soft">
                    {social.map((s) => (
                      <a
                        key={s.href}
                        href={s.href}
                        data-mo-no-fill="true"
                        data-mo-no-magnet="true"
                        target="_blank"
                        rel="noreferrer"
                        className="ulink hover:text-accent"
                      >
                        {s.label} ↗
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent 88x88 circle trigger/close button — isolated from CustomCursor magnet tug */}
      <motion.button
        ref={buttonRef}
        type="button"
        data-mo-no-fill="true"
        data-mo-no-magnet="true"
        whileTap={{ scale: 0.92 }}
        transition={SPRING_SNAPPY}
        className={`group relative z-[202] grid size-[88px] place-items-center rounded-full text-ink transition-[background-color,border-color,box-shadow] duration-200 ${
          isOpen
            ? "border border-transparent bg-transparent hover:text-accent-deep"
            : "border border-line bg-paper/95 shadow-[0_1px_0_var(--mo-hl)_inset,0_6px_18px_-6px_rgba(28,32,27,0.16)] hover:border-accent hover:bg-card"
        }`}
        aria-controls="site-navigation"
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close navigation" : "Open navigation"}
        onClick={() => (isOpen ? closeMenu() : openMenu())}
      >
        <svg
          className={`pointer-events-none absolute inset-0 size-full -rotate-90 transition-opacity duration-150 ${
            isOpen ? "opacity-0" : "opacity-100"
          }`}
          viewBox="0 0 44 44"
          aria-hidden="true"
        >
          <motion.circle
            cx="22"
            cy="22"
            r="21"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{ pathLength: ringProgress }}
            className="opacity-75 transition-opacity duration-200 group-hover:opacity-100"
          />
        </svg>
        <BurgerIcon open={isOpen} />
      </motion.button>
    </header>
  );
}
