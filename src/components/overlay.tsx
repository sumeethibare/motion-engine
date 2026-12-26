import { AnimatePresence, motion } from "framer-motion";
import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { haptic } from "../core/haptics";
import { useBodyScrollLock, useReducedMotion } from "../core/hooks";
import { EASE_EXIT, EASE_FLUID, SPRING_DRAWER } from "../core/presets";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useOverlayFocus(
  open: boolean,
  onClose: () => void,
  panelRef: React.RefObject<HTMLDivElement | null>,
) {
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
    }, 20);
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        haptic("tap");
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      prevFocusRef.current?.focus?.();
    };
  }, [open, onClose, panelRef]);

  return function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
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
  };
}

/**
 * Accessible centered modal dialog with focus trap, Escape close, body scroll lock,
 * and Framer Motion transform/opacity transitions.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  const still = useReducedMotion();
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onKeyDown = useOverlayFocus(open, onClose, panelRef);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[300] grid place-items-center p-4 sm:p-6">
          <motion.button
            key="modal-backdrop"
            type="button"
            aria-label="Close dialog"
            tabIndex={-1}
            data-mo-no-fill="true"
            data-mo-no-magnet="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0.1 : 0.18, ease: "easeOut" }}
            onClick={() => {
              haptic("tap");
              onClose();
            }}
            className="fixed inset-0 cursor-default border-0 bg-black/48 backdrop-blur-sm"
          />
          <motion.div
            key="modal-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={description ? descId : undefined}
            data-mo-no-fill="true"
            data-mo-no-magnet="true"
            onKeyDown={onKeyDown}
            initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={still ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={
              still
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.16, ease: EASE_EXIT } }
            }
            transition={{ duration: still ? 0.12 : 0.24, ease: EASE_FLUID }}
            className={`relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-paper p-6 shadow-[0_1px_0_var(--mo-hl)_inset,0_24px_64px_-20px_rgba(0,0,0,0.34)] sm:p-7 ${className}`}
          >
            {(title || description) && (
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  {title && (
                    <h2 id={titleId} className="text-xl font-medium tracking-[-0.04em] text-ink">
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p id={descId} className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    haptic("tap");
                    onClose();
                  }}
                  aria-label="Close"
                  className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-sm text-ink-soft transition-colors hover:border-accent hover:text-ink"
                >
                  ×
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Accessible slide-over sheet (`side`: `"bottom" | "right" | "left"`) with focus trap,
 * Escape close, body scroll lock, and spring transitions.
 */
export function Sheet({
  open,
  onClose,
  side = "bottom",
  title,
  children,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  side?: "bottom" | "right" | "left";
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const still = useReducedMotion();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onKeyDown = useOverlayFocus(open, onClose, panelRef);

  const offset =
    side === "bottom"
      ? { y: "100%" }
      : side === "right"
        ? { x: "100%" }
        : { x: "-100%" };

  const layoutClass =
    side === "bottom"
      ? "inset-x-0 bottom-0 mx-auto max-h-[85svh] w-full max-w-2xl rounded-t-3xl border-t"
      : side === "right"
        ? "inset-y-0 right-0 h-full w-full max-w-md border-l"
        : "inset-y-0 left-0 h-full w-full max-w-md border-r";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[300]">
          <motion.button
            key="sheet-backdrop"
            type="button"
            aria-label="Close sheet"
            tabIndex={-1}
            data-mo-no-fill="true"
            data-mo-no-magnet="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0.1 : 0.18, ease: "easeOut" }}
            onClick={() => {
              haptic("tap");
              onClose();
            }}
            className="fixed inset-0 cursor-default border-0 bg-black/48 backdrop-blur-sm"
          />
          <motion.div
            key="sheet-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            data-mo-no-fill="true"
            data-mo-no-magnet="true"
            onKeyDown={onKeyDown}
            initial={still ? { opacity: 0 } : offset}
            animate={still ? { opacity: 1 } : { x: 0, y: 0 }}
            exit={still ? { opacity: 0 } : offset}
            transition={still ? { duration: 0.14 } : SPRING_DRAWER}
            className={`fixed z-10 overflow-y-auto overscroll-contain border-line bg-paper p-6 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.34)] ${layoutClass} ${className}`}
          >
            {side === "bottom" && (
              <div
                aria-hidden="true"
                className="mx-auto mb-4 h-1 w-10 rounded-full bg-line"
              />
            )}
            {title && (
              <div className="mb-5 flex items-center justify-between gap-4">
                <h2 id={titleId} className="text-lg font-medium tracking-[-0.04em] text-ink">
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    haptic("tap");
                    onClose();
                  }}
                  aria-label="Close"
                  className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-sm text-ink-soft transition-colors hover:border-accent hover:text-ink"
                >
                  ×
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
