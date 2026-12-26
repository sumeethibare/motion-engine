import { motion } from "framer-motion";
import { useId, type ReactNode } from "react";
import { haptic } from "../core/haptics";
import { SPRING_SNAPPY } from "../core/presets";

export interface PillNavItem {
  id: string;
  label: string;
  href?: string;
  icon?: ReactNode;
}

/**
 * Floating glass pill navigation / dock with shared Framer Motion `layoutId` spring highlight.
 * Framework-agnostic: works with `href` links or controlled `onSelect` callbacks.
 */
export function PillNav({
  items,
  activeId,
  onSelect,
  position = "bottom",
  ariaLabel = "Quick navigation",
  className = "",
}: {
  items: readonly PillNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  position?: "bottom" | "top" | "inline";
  ariaLabel?: string;
  className?: string;
}) {
  const layoutId = `mo-pill-${useId()}`;
  const posClass =
    position === "bottom"
      ? "fixed bottom-5 left-1/2 z-[180] -translate-x-1/2"
      : position === "top"
        ? "fixed top-5 left-1/2 z-[180] -translate-x-1/2"
        : "inline-flex";

  return (
    <nav
      aria-label={ariaLabel}
      className={`${posClass} flex items-center gap-1 rounded-full border border-line bg-paper/90 p-1.5 shadow-[0_1px_0_var(--mo-hl)_inset,0_12px_32px_-12px_rgba(28,32,27,0.22)] ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        const inner = (
          <>
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 -z-10 rounded-full bg-ink"
              />
            )}
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
          </>
        );
        const itemClass = `relative z-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8rem] font-medium whitespace-nowrap transition-colors duration-150 ${
          active ? "text-paper" : "text-ink-soft hover:text-ink"
        }`;

        if (item.href) {
          return (
            <a
              key={item.id}
              href={item.href}
              data-mo-no-fill="true"
              data-mo-no-magnet="true"
              aria-current={active ? "page" : undefined}
              onClick={() => {
                haptic("select");
                onSelect?.(item.id);
              }}
              className={itemClass}
            >
              {inner}
            </a>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            data-mo-no-fill="true"
            data-mo-no-magnet="true"
            aria-pressed={active}
            onClick={() => {
              haptic("select");
              onSelect?.(item.id);
            }}
            className={itemClass}
          >
            {inner}
          </button>
        );
      })}
    </nav>
  );
}

/** Alias for `PillNav` when used as a floating bottom dock. */
export const Dock = PillNav;
