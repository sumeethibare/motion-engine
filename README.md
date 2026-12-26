# motion-engine

[![npm version](https://img.shields.io/npm/v/motion-engine.svg)](https://www.npmjs.com/package/motion-engine)
[![CI](https://github.com/sumeethibare/motion-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/sumeethibare/motion-engine/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/sumeethibare/motion-engine/blob/main/LICENSE)

A Framer Motion UI package and animation library for React and Next.js App Router, styled with Tailwind CSS v4.

Includes compositor-friendly motion primitives, a custom magnetic cursor with GPU radial fill waves, an ambient parallax backdrop, a morphing navigation drawer, full-screen page transition curtains, an interactive canvas paint-reveal component, haptics, a shared scroll bus, pooled `IntersectionObserver` hooks, an interactive setup CLI, and an AI implementation guide (`implant.md`).

---

## Quick Start

```bash
npm install motion-engine
npx motion-engine init
```

Installing `motion-engine` automatically installs:

- `framer-motion` (`^12.0.0`)
- `tailwindcss` (`^4.0.0`)

Running `npx motion-engine init` then walks you through an interactive setup wizard:

1. Is your project using Next.js App Router? (yes/no)
2. Configure Tailwind CSS v4? (installs only `@tailwindcss/postcss` or `@tailwindcss/vite` as needed)
3. Update your global CSS file with `@import "tailwindcss";` and `@import "motion-engine/motionengine.css";`
4. Pick a built-in palette preset (`sage`, `ocean`, `amber`, `mono`)
5. Copy `implant.md` (AI UI overhaul guide) into your project root
6. Add a short `motion-engine` instruction block to `AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/motion-engine.mdc`

*(Use `npx motion-engine init --yes --theme ocean --ai cursor` for non-interactive setups, and run `npx motion-engine doctor` anytime to verify your project setup.)*

### Peer Dependencies

- `react` `>=18.0.0`
- `react-dom` `>=18.0.0`
- `next` `>=14.0.0` *(optional — only needed when importing from `motion-engine/next`)*

## Manual Setup (Next.js App Router + Tailwind v4)

1. Import Tailwind v4 and the single unified stylesheet `motionengine.css` in your `app/globals.css`:

```css
@import "tailwindcss";
@import "motion-engine/motionengine.css";
```

`motionengine.css` includes built-in Tailwind v4 `@source` rules so all utility classes inside `node_modules/motion-engine/dist` are automatically discovered.

2. Wrap your root layout with `MotionProvider` and `NavDrawer` from `motion-engine/next`:

```tsx
import { Suspense } from "react";
import { MotionProvider, NavDrawer } from "motion-engine/next";
import "./globals.css";

const links = [
  { href: "/", label: "Home" },
  { href: "/work", label: "Work" },
  { href: "/articles", label: "Articles" },
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <MotionProvider monogram="ME">
          <Suspense fallback={<div className="fixed top-6 right-8 z-[200] size-[88px]" aria-hidden="true" />}>
            <NavDrawer links={links} email="hello@example.com" />
          </Suspense>
          <main>{children}</main>
        </MotionProvider>
      </body>
    </html>
  );
}
```

See [`examples/next-app/`](./examples/next-app) for a complete minimal example.

## AI Chatbot Implementation Guide (`implant.md`)

`motion-engine` ships [`implant.md`](./implant.md) inside the npm package (`node_modules/motion-engine/implant.md`). Copy-paste this prompt into your AI assistant to overhaul any project's UI:

> *"Read `node_modules/motion-engine/implant.md` (or `implant.md` if copied to the repo root) and overhaul this project's UI using `motion-engine`, `motion-engine/next` (if Next.js), and `motion-engine/motionengine.css`."*

## Entry Points

| Import | Description |
| --- | --- |
| `motion-engine` | Framework-agnostic UI components (`Reveal`, `ScrollProgress`, `SpotCard`, `Magnetic`, `CountUp`, `CopyButton`, `ThemeToggle`, `SplitText`, `CustomCursor`, `Backdrop`, `Skills`, `SkillStack`, `SkillGrid`, `MotionStyles`, `MOTION_CSS`) + all `motion-engine/core` exports. Zero `next/*` imports. |
| `motion-engine/next` | Next.js App Router components: `MotionProvider`, `NavDrawer`, `PageTransitions`, `PaintReveal`. |
| `motion-engine/core` | Pure core presets, springs, haptics, hydration gate, scroll bus, `IntersectionObserver` pool, React hooks, and helpers. Zero `next/*` imports. |
| `motion-engine/motionengine.css` | Single unified stylesheet containing Tailwind v4 `@source`, `@custom-variant dark`, `@theme inline` tokens, light/dark variables, base layer rules, and runtime component CSS. |
| `motion-engine/implant.md` | Detailed AI chatbot implementation & UI overhaul guide. |

## Components

### `motion-engine` (React & Next.js)
- `ReactMotionProvider` — one-line setup for Vite/Remix/Astro/SPAs (supports `injectStyles={false}` and `palette`)
- `MotionStyles` / `MOTION_CSS` — injects runtime `@layer components` CSS extracted from `motionengine.css`
- `Reveal` — scroll-triggered reveal using Framer Motion `whileInView`
- `Stagger` / `StaggerItem` — reusable scroll-triggered stagger orchestrator
- `Parallax` / `ParallaxImage` — scroll-linked vertical depth wrappers
- `Marquee` — seamless infinite horizontal ticker with hover pause
- `TextScramble` / `KineticHeading` — character-scramble reveal and scroll-scrubbed word illumination heading
- `ScrollProgress` — top-pinned spring-smoothed scroll progress bar
- `SpotCard` — card container with cursor-following radial spotlight (`.spot`)
- `TiltCard` — 3D perspective spring tilt card with optional `.spot` specular highlight
- `Magnetic` — spring-driven magnetic wrapper for interactive controls
- `CountUp` — animated counter with zero per-frame React re-renders
- `CopyButton` — clipboard copy button with spring tap feedback and haptics
- `ThemeToggle` — sun/moon toggle with circular View Transitions reveal (`data-theme="dark"` / `"light"`)
- `SplitText` — masked character/word rise (`trigger="load"` CSS-only or `trigger="view"` Framer Motion)
- `PillNav` / `Dock` — floating glass pill navigation with shared `layoutId` spring highlight
- `Modal` / `Sheet` — accessible dialog and slide-over sheets with focus trap, Escape close, and body scroll lock
- `CustomCursor` — desktop fine-pointer floating ring with WAAPI GPU radial fill waves and magnetic pull
- `Backdrop` — ambient dot grid, gradient glows, grain, cursor glow, and drifting parallax SVG contours
- `Skills` / `SkillStack` / `SkillGrid` — responsive swipeable card stack (mobile) and staggered spotlight grid (desktop) with customizable empty-state copy

### `motion-engine/next` (Next.js App Router)
- `MotionProvider` — one-line setup (`MotionConfig` + optional `MotionStyles` + `Backdrop` + `ScrollProgress` + `CustomCursor` + `PageTransitions`; supports `injectStyles={false}` and `palette`)
- `NavDrawer` — morphing circle-to-rectangle drawer with `clip-path` animation, scroll progress ring, focus trap, and `ThemeToggle`
- `PageTransitions` — full-viewport `AnimatePresence` wipe curtain for Next.js App Router navigation
- `PaintReveal` — canvas + Framer Motion brush reveal between two images with click splash, mobile double-tap paint mode, keyboard burst, and reduced-motion crossfade

## Core Utilities & Hooks (`motion-engine/core`)

- **Presets:** `EASE_FLUID`, `EASE_EXIT`, `EASE_WIPE`, `SPRING_SNAPPY`, `SPRING_DRAWER`, `SPRING_CARD`, `SPRING_MAGNET`, `SPRING_CURSOR`, `SPRING_SCROLL`, `SPRING_GLOW`, `MOTION`
- **Haptics:** `HAPTICS`, `haptic(pattern)` (respects `prefers-reduced-motion`)
- **Hydration gate:** `isMotionHydrated`, `markMotionHydrated`, `subscribeMotionHydrated`
- **Scroll & visibility:** `subscribeScroll`, `getLayoutGen`, `watchInView`
- **Hooks:** `useReducedMotion`, `useInView`, `useScrollProgress`, `useBodyScrollLock`, `useMediaQuery`, `useTheme`
- **Helpers & defaults:** `spotlight`, `pad`, `DEFAULT_SKILLS`, `DEFAULT_ROUTE_LABELS`

## Development

```bash
npm ci
npm run typecheck
npm run build
npm test
```

See [CHANGELOG.md](./CHANGELOG.md) for release notes and breaking changes from `0.1.0`.

## License

[MIT](./LICENSE) © 2026 isuh & co
