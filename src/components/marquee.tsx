import type { CSSProperties, ReactNode } from "react";

/**
 * Seamless infinite horizontal ticker powered by CSS keyframes (`--animate-marquee`).
 * Pauses smoothly on hover when `pauseOnHover` is true and stops under `prefers-reduced-motion`.
 */
export function Marquee({
  children,
  speed = 28,
  reverse = false,
  pauseOnHover = true,
  gap = "2.5rem",
  className = "",
}: {
  children: ReactNode;
  /** Full loop duration in seconds. Defaults to 28. */
  speed?: number;
  /** Reverses scroll direction. */
  reverse?: boolean;
  /** Pauses marquee animation while hovered. Defaults to true. */
  pauseOnHover?: boolean;
  /** CSS gap between repeated items. Defaults to "2.5rem". */
  gap?: string;
  className?: string;
}) {
  const trackStyle: CSSProperties = {
    animationDuration: `${Math.max(4, speed)}s`,
    animationDirection: reverse ? "reverse" : "normal",
    gap,
    paddingRight: gap,
  };

  return (
    <div
      className={`group relative flex overflow-hidden select-none ${className}`}
      style={{
        maskImage:
          "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
        WebkitMaskImage:
          "linear-gradient(to right, transparent, black 8%, black 92%, transparent)",
      }}
    >
      <div
        className={`flex shrink-0 items-center [animation:marquee_28s_linear_infinite] motion-reduce:animate-none ${
          pauseOnHover ? "group-hover:[animation-play-state:paused]" : ""
        }`}
        style={trackStyle}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        className={`flex shrink-0 items-center [animation:marquee_28s_linear_infinite] motion-reduce:animate-none ${
          pauseOnHover ? "group-hover:[animation-play-state:paused]" : ""
        }`}
        style={trackStyle}
      >
        {children}
      </div>
    </div>
  );
}
