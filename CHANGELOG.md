# Changelog

All notable changes to `motion-engine` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-26

### Added

- **New UI & Motion Components (`motion-engine`)**
  - `Parallax` & `ParallaxImage` — scroll-linked vertical depth wrappers (`useScroll` + `useTransform`).
  - `Stagger` & `StaggerItem` — reusable scroll-triggered stagger orchestrator.
  - `Marquee` — seamless infinite horizontal ticker with hover pause and reduced-motion support.
  - `TextScramble` & `KineticHeading` — character-scramble reveal and scroll-scrubbed word illumination heading.
  - `TiltCard` — 3D perspective spring tilt card with optional `.spot` specular highlight.
  - `PillNav` / `Dock` — floating glass pill navigation with shared Framer Motion `layoutId` spring highlight.
  - `Modal` & `Sheet` — accessible dialog and bottom/left/right slide-over sheets with focus trap, Escape close, and body scroll lock.
- **Built-In Palette Presets (`motionengine.css` & `PALETTES`)**
  - Added `sage` (default), `ocean`, `amber`, and `mono` light/dark palettes via `data-palette="..."` and `palette` prop on providers.
- **Runtime & Compatibility Polish**
  - Added `ReactMotionProvider` in `motion-engine` for Vite, Remix, Astro, and React SPAs.
  - Added `injectStyles` (default `true`) and `palette` props to both `MotionProvider` and `ReactMotionProvider`.
  - Fixed Vite native config-loader warning by moving runtime CSS extraction to `src/styles/runtime-css.mjs` (with `runtime-css.d.mts`).
- **CLI & DX Upgrades**
  - Added `--theme <sage|ocean|amber|mono>` preset selection and interactive AI target choice (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/motion-engine.mdc`, or `none`) to `npx motion-engine init`.
  - Added `npx motion-engine doctor` health check verifying React, Tailwind CSS v4, bundler plugins, CSS imports, and single `MotionProvider` usage.
- **Tests**
  - Expanded behavioral tests covering `Parallax`, `ParallaxImage`, `Stagger`, `Marquee`, `TextScramble`, `KineticHeading`, `TiltCard`, `PillNav`, `Dock`, `Modal`, `Sheet`, `ReactMotionProvider`, `SkillStack` keyboard navigation, `NavDrawer` Escape close, and `PaintReveal` keyboard burst.

## [1.0.0] - 2026-12-26

First public stable release out of beta. Rebuilt from the ground up as a Framer Motion UI package and animation library for React and Next.js App Router with Tailwind CSS v4.

### Breaking Changes

- Replaced the `0.1.x` custom zero-dependency RAF DOM engine (`animate`, `sequence`, `parallel`, `cubicBezier`, `scheduler`, `motion-engine/react` `useMotion`) with a Framer Motion–powered component and hook architecture.
- `framer-motion` (`^12.0.0`) and `tailwindcss` (`^4.0.0`) are now runtime `dependencies`, installed automatically with `npm install motion-engine`.
- Split Next.js App Router components into the dedicated `motion-engine/next` entry point so `motion-engine` and `motion-engine/core` remain completely free of `next/*` imports.
- Consolidated all theme tokens, Tailwind v4 directives, base styles, and runtime motion CSS into a single stylesheet: `motion-engine/motionengine.css`.

### Added

- **Unified CSS (`motion-engine/motionengine.css`)**
  - Single-source-of-truth stylesheet containing Tailwind v4 `@custom-variant dark`, `@theme inline` tokens, light/dark CSS variables (`:root` / `[data-theme="dark"]`), base typography/accessibility rules, and compositor-friendly component utilities (`.spot`, `.lift`, `.ulink`, `.text-gradient`, `.defer`, `.split-mask`, `.split-char`, `.mo-cursor-ring`, `[data-mo-fill]`).
  - Built-in Tailwind v4 `@source` directives so utility classes inside `node_modules/motion-engine/dist` are automatically scanned.
  - `MotionStyles` / `MOTION_CSS` now inject the pure runtime CSS block extracted directly from `motionengine.css` at build time (zero drift, no browser `@apply`/`@theme` warnings).
- **Framework-Agnostic UI Primitives (`motion-engine`)**
  - `MotionStyles` / `MOTION_CSS`, `Reveal`, `ScrollProgress`, `SpotCard`, `Magnetic`, `CountUp`, `CopyButton`, `ThemeToggle`, `SplitText`, `CustomCursor`, `Backdrop`, `Skills`, `SkillStack`, `SkillGrid`.
  - Customizable empty-state props on `SkillStack` / `Skills` (`emptyEyebrow`, `emptyTitle`, `emptyDescription`, `backLabel`, `restartLabel`) with generic defaults.
- **Next.js App Router Entry (`motion-engine/next`)**
  - `MotionProvider` (one-line setup combining `MotionConfig`, `MotionStyles`, `Backdrop`, `ScrollProgress`, `CustomCursor`, and `PageTransitions`).
  - `NavDrawer` (GPU `clip-path` circle-to-rectangle morphing drawer with scroll-progress ring, focus trap, Escape handling, `ThemeToggle`, `CopyButton`, and social links).
  - `PageTransitions` (`AnimatePresence` two-layer wipe curtain with `data-transition-title` and `data-no-transition` support).
  - `PaintReveal` (canvas + Framer Motion brush reveal between two images with click splash, mobile double-tap paint mode, keyboard burst, and reduced-motion crossfade).
- **Core Utilities & Hooks (`motion-engine/core`)**
  - Curves & springs: `EASE_FLUID`, `EASE_EXIT`, `EASE_WIPE`, `SPRING_SNAPPY`, `SPRING_DRAWER`, `SPRING_CARD`, `SPRING_MAGNET`, `SPRING_CURSOR`, `SPRING_SCROLL`, `SPRING_GLOW`, `MOTION`.
  - Haptics: `HAPTICS`, `haptic()` (respects `prefers-reduced-motion`).
  - Hydration gate: `isMotionHydrated`, `markMotionHydrated`, `subscribeMotionHydrated`.
  - Shared scroll bus & pooled `IntersectionObserver`: `subscribeScroll`, `getLayoutGen`, `watchInView`.
  - React hooks: `useReducedMotion`, `useInView`, `useScrollProgress`, `useBodyScrollLock`, `useMediaQuery`, `useTheme`.
  - Helpers & defaults: `spotlight`, `pad`, `DEFAULT_SKILLS`, `DEFAULT_ROUTE_LABELS`.
- **Interactive CLI (`npx motion-engine init`)**
  - Prompts for Next.js App Router (yes/no), Tailwind CSS v4 bundler plugin (`@tailwindcss/postcss` vs `@tailwindcss/vite`), global CSS file path injection, copying `implant.md`, and adding an AI instruction pointer to `AGENTS.md`.
  - Installs only the bundler plugin needed for the chosen stack; supports `-y` / `--yes` for non-interactive runs.
- **AI Implementation Guide (`implant.md`)**
  - Shipped inside the npm package and exposed as `motion-engine/implant.md`, including a copy-paste AI prompt block, complete API tables, design tokens, setup templates, and verification checklist.
- **Example App & Tests**
  - Added `examples/next-app/` reference app demonstrating `motion-engine`, `motion-engine/next`, and `motion-engine/motionengine.css`.
  - Replaced legacy tests with `tests/core.test.ts` and `tests/components.test.tsx`.

## [0.1.0] - 2026-12-25

### Added

- Core `animate(target, keyframesAndOptions)` engine with zero runtime dependencies.
- Support for `opacity`, `translateX`, `translateY`, `translateZ`, `scale`, `scaleX`, `scaleY`, `rotate`, `width`, and `height` using `[from, to]` tuples or single target values.
- Easing presets (`linear`, `ease-in`, `ease-out`, `ease-in-out`), Newton-Raphson + bisection `cubicBezier()` solver, and custom easing functions.
- Single shared `requestAnimationFrame` scheduler (`scheduler`) that stops completely when idle.
- `AnimationHandle` with `playState`, non-rejecting `finished` promise, `cancel()`, `pause()`, `resume()`, and `finish()`.
- Safe inline style writer with transform composition, unrelated style preservation, per-property conflict resolution, and optional `restoreStyles`.
- Safe target resolution supporting CSS selectors, elements, `NodeList`, arrays, invalid selectors, detached nodes, and SSR.
- `prefers-reduced-motion` detection plus `setReducedMotionPolicy`, `getReducedMotionPolicy`, and per-animation `reducedMotion` overrides.
- `sequence(steps)` and `parallel(steps)` controls with cancellation, pause/resume, finish, and step delays.
- Optional SSR-safe React hook at `motion-engine/react` (`useMotion`).
- Dual ESM/CJS builds with generated TypeScript declarations and Vitest test suite.
