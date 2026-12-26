# `motion-engine` — AI Implementation & UI Overhaul Guide (`implant.md`)

## Copy-Paste AI Prompt

Use this prompt with any AI coding assistant (Claude, ChatGPT, Gemini, Cursor, Antigravity, etc.):

```text
Read `implant.md` (or `node_modules/motion-engine/implant.md`) completely before editing any files.
Then audit this project and overhaul its UI using `motion-engine` v1.0.0:
- Import `motion-engine/motionengine.css` after `@import "tailwindcss";` in the global CSS.
- Use `motion-engine/next` for Next.js App Router components (`MotionProvider`, `NavDrawer`, `PageTransitions`, `PaintReveal`).
- Use `motion-engine` or `motion-engine/core` for framework-agnostic primitives, hooks, and presets.
- Keep all business logic, routes, copy, SEO metadata, and data fetching intact.
- Replace hardcoded colors with semantic tokens (`paper`, `card`, `ink`, `ink-soft`, `muted`, `line`, `accent`, `clay`).
- Run typecheck and build afterward to verify 0 errors.
```

> **Note:** Everything in this guide reflects the exact shipped API of `motion-engine@1.1.0`. Do not invent props, exports, or CSS tokens that are not listed here.

---

## 1. Package Overview & Entry Points

`motion-engine` is a **Framer Motion UI package and animation library** built for **React (`>=18`)**, **Next.js App Router (`>=14`, optional peer)**, and **Tailwind CSS v4**.

When a user runs:

```bash
npm install motion-engine
npx motion-engine init
```

- `npm install motion-engine` automatically installs runtime dependencies:
  - `framer-motion` (`^12.0.0`)
  - `tailwindcss` (`^4.0.0`)
- `npx motion-engine init` runs an interactive setup wizard that asks:
  - Whether the project uses Next.js App Router
  - Which Tailwind CSS v4 bundler plugin to install (`@tailwindcss/postcss` or `@tailwindcss/vite`, installing only what is needed)
  - Which global CSS file to inject `@import "motion-engine/motionengine.css";` into
  - Whether to copy `implant.md` to the project root and add an AI prompt block to `AGENTS.md`

*(AI assistants in non-interactive shells can run `npx motion-engine init --yes`.)*

| Import Path | What It Exports | Next.js Required? |
| --- | --- | --- |
| `motion-engine` | `ReactMotionProvider`, `MotionStyles`, `MOTION_CSS`, `Reveal`, `Stagger`, `StaggerItem`, `Parallax`, `ParallaxImage`, `Marquee`, `TextScramble`, `KineticHeading`, `ScrollProgress`, `SpotCard`, `TiltCard`, `Magnetic`, `CountUp`, `CopyButton`, `ThemeToggle`, `SplitText`, `PillNav`, `Dock`, `Modal`, `Sheet`, `CustomCursor`, `Backdrop`, `Skills`, `SkillStack`, `SkillGrid`, plus everything from `motion-engine/core`. | **No** (zero `next/*` imports) |
| `motion-engine/next` | `MotionProvider`, `NavDrawer`, `PageTransitions`, `PaintReveal`. | **Yes** (App Router) |
| `motion-engine/core` | Presets, springs, haptics, hydration gate, scroll bus, pooled `IntersectionObserver`, React hooks, `spotlight`, `pad`, defaults, and types. | **No** (zero `next/*` imports) |
| `motion-engine/motionengine.css` | Single unified stylesheet containing Tailwind v4 `@source`, `@custom-variant dark`, `@theme inline` tokens, light/dark variables, base layer rules, and runtime component CSS. | **No** |
| `motion-engine/implant.md` | This guide. | **No** |

---

## 2. Step-by-Step Overhaul Checklist for AI Assistants

### Step 1 — Audit the Host Project
1. Read `package.json` to detect:
   - Framework: Next.js App Router (`app/` or `src/app/`), Next.js Pages Router (`pages/`), or Vite/React SPA.
   - React version (`>=18` required; React 19 recommended for `<style href precedence>`).
   - Tailwind setup: check for `tailwind.config.*` (v3) vs `@import "tailwindcss";` / `@tailwindcss/postcss` / `@tailwindcss/vite` (v4).
2. Inspect the global CSS file and root layout (`app/layout.tsx` or `src/main.tsx`).
3. Keep all business logic, routes, copy, SEO metadata, and data fetching intact — overhaul **styling, layout rhythm, motion, and shared UI primitives**.

### Step 2 — Ensure Tailwind CSS v4 Is Wired Up
- **Next.js:** ensure `@tailwindcss/postcss` is installed as a devDependency and `postcss.config.mjs` contains:
  ```js
  const config = {
    plugins: {
      "@tailwindcss/postcss": {},
    },
  };
  export default config;
  ```
- **Vite:** ensure `@tailwindcss/vite` is installed as a devDependency and added to `vite.config.ts`.
- If upgrading from Tailwind v3, remove old `@tailwind base/components/utilities;` lines and replace with `@import "tailwindcss";`.

### Step 3 — Configure Global CSS (`app/globals.css` or `src/index.css`)
Import Tailwind v4 **first**, then `motion-engine/motionengine.css`:

```css
@import "tailwindcss";
@import "motion-engine/motionengine.css";
```

`motionengine.css` already contains Tailwind v4 `@source` directives pointing at the built `dist/` bundles so utility classes inside `node_modules/motion-engine/dist` are scanned automatically. If a custom bundler strips relative `@source` paths, add this fallback right after the import:

```css
@source "../node_modules/motion-engine/dist";
```

#### What `motion-engine/motionengine.css` Provides
- **Dark mode variant:** `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));`
- **Light (`:root`) & Dark (`[data-theme="dark"]`) CSS variables:**
  - `--c-paper`, `--c-paper-deep`, `--c-card`
  - `--c-ink`, `--c-ink-soft`, `--c-muted`
  - `--c-line`
  - `--c-accent`, `--c-accent-deep`, `--c-accent-soft`
  - `--c-clay`, `--c-clay-soft`
  - `--mo-ease`, `--mo-dot`, `--mo-hl`, `--mo-fill-card`, `--mo-fill-btn`
- **Tailwind v4 `@theme inline` utility colors:**
  - `bg-paper`, `bg-paper-deep`, `bg-card`
  - `text-ink`, `text-ink-soft`, `text-muted`
  - `border-line`
  - `bg-accent`, `text-accent`, `border-accent`, `text-accent-deep`, `bg-accent-soft`
  - `bg-clay`, `text-clay`, `bg-clay-soft`
  - `bg-flower-center` (`#e2bc62`)
- **Typography & Easing:**
  - `--font-sans` (expects `--font-geist-sans`, falls back to Arial/Helvetica)
  - `--font-mono` (expects `--font-geist-mono`, falls back to monospace)
  - `--ease-fluid: cubic-bezier(0.16, 1, 0.3, 1)` → use as `ease-fluid`
- **Keyframes & Animation Utilities:**
  - `animate-fade-up`, `animate-orbit`, `animate-loading`, `animate-marquee`, `animate-float`
- **Base layer rules:** smooth scroll gutter, antialiased paper background, clean links, cursor pointers, `text-wrap: balance` on headings, `text-wrap: pretty` on paragraphs, accent focus-visible ring, and accent text selection.
- **Runtime component classes:** `.spot`, `.lift`, `.ulink`, `.text-gradient`, `.defer`, `.split-mask`, `.split-char`, `.mo-cursor-ring`, `[data-mo-fill]`, `prefers-reduced-motion` overrides, and `::view-transition-*`.

> **Customizing the palette:** Override `--c-*` variables inside `:root` and `[data-theme="dark"]` **after** `@import "motion-engine/motionengine.css";`. Do **not** hardcode `#fff`/`#000` or generic Tailwind grays in UI components — always use the semantic tokens.

### Step 4 — Root Layout Setup

#### Option A: Next.js App Router (`app/layout.tsx`)
Use `motion-engine/next` for `MotionProvider` and `NavDrawer`:

```tsx
import type { Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { MotionProvider, NavDrawer } from "motion-engine/next";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/work", label: "Work" },
  { href: "/about", label: "About" },
] as const;

const socialLinks = [
  { href: "https://github.com/your-handle", label: "GitHub" },
] as const;

const routeLabels: Record<string, string> = {
  "/": "Home",
  "/work": "Work",
  "/about": "About",
};

const themeInit = `(function(){try{var s=localStorage.getItem("theme");var d=s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=d?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <MotionProvider labels={routeLabels} monogram="APP">
          <Suspense
            fallback={
              <div
                className="fixed top-6 right-8 z-[200] size-[88px] max-[1100px]:right-6 max-[700px]:top-3.5 max-[700px]:right-[18px]"
                aria-hidden="true"
              />
            }
          >
            <NavDrawer
              links={navLinks}
              social={socialLinks}
              email="hello@example.com"
              status="Available for projects"
            />
          </Suspense>
          <main>{children}</main>
        </MotionProvider>
      </body>
    </html>
  );
}
```

Always wrap `NavDrawer` (which calls `usePathname()`) in `<Suspense>`.

#### Option B: Non-Next.js React Apps (Vite / SPA / Remix)
Import only from `motion-engine` and `motion-engine/core` (zero `next/*` dependencies):

```tsx
import { MotionConfig } from "framer-motion";
import { Backdrop, CustomCursor, MotionStyles, SPRING_SNAPPY, ScrollProgress } from "motion-engine";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={SPRING_SNAPPY}>
      <MotionStyles />
      <Backdrop />
      <ScrollProgress />
      <CustomCursor />
      <main>{children}</main>
    </MotionConfig>
  );
}
```

---

## 3. Exact Component API Reference

### From `motion-engine` (Framework-Agnostic)

#### Built-In Palette Presets (`data-palette`)
`motionengine.css` includes 4 complete light/dark palettes selectable via `data-palette` on `<html>` or the `palette` prop on `MotionProvider` / `ReactMotionProvider`:
- `sage` (default — warm editorial paper + sage green + clay)
- `ocean` (cool alabaster + slate blue + coral)
- `amber` (warm cream + burnt amber + muted forest)
- `mono` (minimal monochrome editorial)

#### `ReactMotionProvider` & `MotionProvider` Options
- `injectStyles?: boolean` (default `true`) — pass `injectStyles={false}` when you already import `motion-engine/motionengine.css` to avoid duplicate runtime style tags.
- `palette?: "sage" | "ocean" | "amber" | "mono"` — applies `data-palette` on `<html>`.
- `backdrop?: boolean`, `ambient?: boolean`, `cursor?: boolean`, `scrollProgress?: boolean`

#### Extra New Components (`motion-engine`)
- `Parallax` (`offset = 40`, `className`, `style`) & `ParallaxImage` (`src`, `alt`, `offset = 32`, `scale = 1.12`)
- `Stagger` (`delay = 0`, `stagger = 60`, `amount = 0.08`, `once = true`, `as = "div"`) & `StaggerItem` (`y = 14`, `duration = 360`, `as = "div"`)
- `Marquee` (`speed = 28`, `reverse = false`, `pauseOnHover = true`, `gap = "2.5rem"`)
- `TextScramble` (`text`, `trigger = "view" | "hover" | "both"`, `duration = 560`, `chars`)
- `KineticHeading` (`text`, `as = "h2" | "h1" | "h3" | "p"`, `className`)
- `TiltCard` (`maxTilt = 8`, `perspective = 900`, `spot = true`, `className`)
- `PillNav` / `Dock` (`items: PillNavItem[]`, `activeId`, `onSelect?`, `position = "bottom" | "top" | "inline"`, `ariaLabel`)
- `Modal` (`open`, `onClose`, `title?`, `description?`, `children`, `className`)
- `Sheet` (`open`, `onClose`, `side = "bottom" | "right" | "left"`, `title?`, `children`, `className`)

#### CLI Health Check
Run `npx motion-engine doctor` after setup or overhaul to verify React, Tailwind CSS v4, bundler plugin config, `motionengine.css` import, and single `MotionProvider` usage.

#### `MotionStyles` & `MOTION_CSS`
Injects the pure runtime CSS block extracted from `motionengine.css` via React 19 `<style href="motion-engine-core" precedence="medium">`. Already included inside `MotionProvider`.

#### `Reveal`
Scroll-triggered fade-and-rise reveal using Framer Motion `whileInView`.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | required | Content to reveal. |
| `delay` | `number` | `0` | Delay in **milliseconds**. |
| `as` | `ElementType` | `"div"` | Supported tags: `div`, `section`, `article`, `aside`, `header`, `footer`, `nav`, `main`, `p`, `span`, `li`, `ul`, `ol`, `h1`, `h2`, `h3`. |
| `className` | `string` | `""` | Tailwind classes. |

#### `ScrollProgress`
Top-pinned `2px` spring-smoothed accent progress bar. Already included in `MotionProvider`.

#### `SpotCard`
Card wrapper with cursor-following radial spotlight (`.spot`).
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | required | Card contents. |
| `className` | `string` | `""` | Apply borders, background, padding, radius, and optionally `lift`. |

#### `Magnetic`
Spring-driven magnetic wrapper that pulls toward the cursor without React re-renders.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | required | Usually a button or link pill. |
| `strength` | `number` | `0.25` | Pull factor relative to cursor offset from center. |

#### `CountUp`
Counts up from `0` to `to` once visible, writing directly to DOM `textContent`.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `to` | `number` | required | Final target number. |
| `suffix` | `string` | `""` | Appended suffix (e.g. `"+"`, `"%"`). |
| `duration` | `number` | `780` | Duration in milliseconds. |

#### `CopyButton`
Clipboard copy button with `haptic("copy")` and spring tap feedback.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string` | required | Text copied to clipboard. |
| `label` | `string` | `"Copy"` | Idle label. |
| `doneLabel` | `string` | `"Copied ✓"` | Temporary success label (1500ms). |
| `className` | `string` | pill border style | Override Tailwind classes. |

#### `ThemeToggle`
Sun/moon icon toggle with Framer Motion springs and circular View Transitions reveal (`data-theme="dark"` / `"light"` saved to `localStorage.theme`).
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string` | `""` | Extra classes for the `40×40` button. |

#### `SplitText`
Masked character or word rise animation.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `text` | `string` | required | Text to split and reveal (`aria-label={text}`). |
| `by` | `"char" \| "word"` | `"char"` | Split granularity. |
| `delay` | `number` | `0` | Delay in milliseconds. |
| `stagger` | `number` | `18` | Per-token stagger in milliseconds. |
| `trigger` | `"load" \| "view"` | `"load"` | `"load"` uses pure CSS keyframes (best for hero LCP); `"view"` uses Framer Motion `whileInView`. |
| `as` | `ElementType` | `"span"` | Wrapper tag. |
| `className` | `string` | `""` | Wrapper classes. |

#### `CustomCursor`
Desktop fine-pointer floating ring with WAAPI GPU radial fill waves and magnetic pull. Hydration-gated.
- Opt-out attributes: `data-mo-no-fill="true"` (skip fill wave), `data-mo-no-magnet="true"` (skip magnetic pull).

#### `Backdrop`
Fixed `-z-10` ambient background with dot grid, paper fade overlay, radial glows, SVG noise grain, cursor glow, and scroll-parallax drifting contour rings.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `intensity` | `number` | `1` | Overall opacity (`0`–`1`). |
| `ambient` | `boolean` | `true` | Enables radial glows and noise grain. |

#### `Skills`, `SkillStack`, `SkillGrid`
Responsive skills showcase: swipeable card stack on mobile (`md:hidden`) and staggered 2→4 column spotlight grid on desktop (`hidden md:block`).
```ts
type SkillGroup = { group: string; items: string[]; tint?: string };
```
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `groups` | `SkillGroup[]` | `DEFAULT_SKILLS` | Array of skill categories. |
| `emptyEyebrow` | `string` | `"End of stack"` | Small label above empty state title. |
| `emptyTitle` | `string` | `"All categories explored."` | Empty state headline. |
| `emptyDescription` | `string` | `"You've gone through every category in this stack."` | Empty state subtitle. |
| `backLabel` | `string` | `"← Back"` | Back button text. |
| `restartLabel` | `string` | `"Start again ↗"` | Restart button text. |

### From `motion-engine/next` (Next.js App Router)

#### `MotionProvider`
One-line root setup combining `MotionConfig`, `MotionStyles`, `Backdrop`, `ScrollProgress`, `CustomCursor`, and `PageTransitions`.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `children` | `ReactNode` | required | App subtree. |
| `labels` | `Record<string, string>` | `{ "/": "Home" }` | Route-to-label map for the transition curtain. |
| `monogram` | `string` | `"ME"` | Monogram badge text on the curtain. |
| `ambient` | `boolean` | `true` | Passed to `Backdrop`. |
| `backdrop` | `boolean` | `true` | Mounts `Backdrop`. |
| `cursor` | `boolean` | `true` | Mounts `CustomCursor`. |

#### `NavDrawer`
Fixed top-right `88×88` circular button with scroll-progress ring that morphs via GPU `clip-path: inset()` into a rounded navigation dialog with focus trap, Escape close, body scroll lock, `ThemeToggle`, optional email + `CopyButton`, and social links.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `links` | `readonly NavLink[]` | required | Primary route links (`{ href, label }`). |
| `social` | `readonly NavLink[]` | `[]` | External social links. |
| `email` | `string` | `undefined` | Displays `mailto:` link + `CopyButton`. |
| `status` | `string` | `"Open to opportunities"` | Small status line next to `ThemeToggle`. |

#### `PageTransitions`
Intercepts same-origin `<a>` clicks and animates a two-layer wipe curtain.
- Props: `children`, `labels` (default `{ "/": "Home" }`), `monogram` (default `"ME"`).
- Link attributes: `data-no-transition` (bypass curtain), `data-transition-title="Custom Title"` (override curtain headline).

#### `PaintReveal`
Interactive canvas brush reveal between two Next.js `<Image />` layers with hover painting, click splash, mobile double-tap paint mode, keyboard Enter/Space burst, and reduced-motion crossfade.
| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `baseImage` | `string` | required | Default visible image. |
| `revealImage` | `string` | required | Image revealed by brushing. |
| `alt` | `string` | `"Interactive image"` | Accessible label. |
| `brushSize` | `number` | `156` | Brush diameter in CSS px. |
| `fadeDuration` | `number` | `0.65` | Fade-out duration in seconds. |
| `showHint` | `boolean` | `true` | Shows idle hint pill until interaction. |
| `hintText` | `string` | `"Hover or click to reveal"` | Hint pill text. |
| `hintClassName` | `string` | `"bottom-3.5 left-3.5"` | Positioning classes for hint pill. |
| `paintIndicatorText` | `string` | `"Paint mode • Double tap to exit"` | Mobile active mode badge. |
| `className` | `string` | `""` | Outer wrapper classes. |
| `aspectClassName` | `string` | `"aspect-[16/9]"` | Frame aspect ratio / height. |
| `frameClassName` | `string` | rounded card frame | Border/radius/shadow styling. |
| `objectPosition` | `string` | `"50% 50%"` | CSS `object-position`. |
| `objectPosX` / `objectPosY` | `number` | `0.5` | Canvas crop alignment (`0`–`1`). |
| `showInnerRing` | `boolean` | `true` | Inner glass ring highlight (set `false` for full-bleed hero backgrounds). |
| `priority` | `boolean` | `false` | Passes `priority` to base `<Image />`. |

---

## 4. Core Utilities & Hooks (`motion-engine/core`)

- **Easing curves:** `EASE_FLUID`, `EASE_EXIT`, `EASE_WIPE`
- **Spring configs:** `SPRING_SNAPPY`, `SPRING_DRAWER`, `SPRING_CARD`, `SPRING_MAGNET`, `SPRING_CURSOR`, `SPRING_SCROLL`, `SPRING_GLOW`
- **Motion constants:** `MOTION`
- **Haptics:** `HAPTICS`, `haptic(nameOrPattern)` — `"tick"`, `"soft"`, `"snap"`, `"select"`, `"tap"`, `"detent"`, `"press"`, `"medium"`, `"copy"`, `"toggle"`, `"success"`
- **Hydration gate:** `isMotionHydrated()`, `markMotionHydrated()`, `subscribeMotionHydrated(cb)`
- **Scroll & visibility bus:** `subscribeScroll((y, progress) => ...)`, `getLayoutGen()`, `watchInView(el, cb, threshold, rootMargin)`
- **Hooks:** `useReducedMotion()`, `useInView({ threshold?, rootMargin?, once? })`, `useScrollProgress((progress, y) => void)`, `useBodyScrollLock(locked)`, `useMediaQuery(query)`, `useTheme()`
- **Helpers:** `spotlight(pointerEvent)`, `pad(n)`, `DEFAULT_SKILLS`, `DEFAULT_ROUTE_LABELS`

---

## 5. Design System & UI Overhaul Blueprint

1. **Color Discipline:** Always use `bg-paper`, `bg-card`, `text-ink`, `text-ink-soft`, `text-muted`, `border-line`, `accent`, and `clay`. Never hardcode light-only or dark-only colors.
2. **Typography & Spacing Rhythm:**
   - Container: `mx-auto w-full max-w-[1440px] px-6 sm:px-10 lg:px-14 xl:px-16`.
   - Display headings: `tracking-[-0.06em]` to `tracking-[-0.088em]`, `leading-[0.88]`–`leading-[1.05]`, `font-medium`.
   - Section eyebrows: `text-[0.7rem] font-medium tracking-[0.14em] text-muted uppercase`.
   - Body copy: `max-w-[58ch] leading-[1.7] text-ink-soft`.
   - Numbers/indices: `tabular-nums` paired with `pad(i + 1)`.
3. **Hero Pattern:**
   - `<SplitText text="..." delay={450} />` + `<span className="text-gradient">.</span>`
   - Supporting paragraph with `animate-fade-up delay-[140ms] motion-reduce:animate-none`
   - Primary CTA wrapped in `<Magnetic>` (`rounded-full border border-ink bg-ink px-6 min-h-[48px] text-[0.84rem] font-medium text-paper hover:border-accent hover:bg-accent`)
   - Top padding `pt-[clamp(108px,14vh,152px)]` to clear the fixed `NavDrawer` button (`top-6 right-8 size-[88px]`).
4. **Sections & Cards:**
   - Wrap section headers/items in `<Reveal>` (`delay` in ms, keep increments modest).
   - Add `.defer` to heavy below-the-fold sections.
   - Use `<SpotCard className="lift rounded-2xl border border-line bg-card/70 p-6 hover:border-accent/60">`.
   - Use `<CountUp />`, `<Skills />`, `<CopyButton />`, and `.ulink` where they fit naturally.
5. **Performance & Accessibility Rules:**
   - Animate `transform` and `opacity` only (never continuous `width`/`height`/`top`/`left`/`blur`).
   - Mount `MotionProvider` **once** in the root layout (never per page).
   - Add `data-mo-no-fill="true" data-mo-no-magnet="true"` on custom overlays/modals/fixed triggers.
   - Respect `prefers-reduced-motion` across all custom animations.

---

## 6. Verification Checklist

1. Run `npm run typecheck` (or `npx tsc --noEmit`) — confirm 0 errors.
2. Run `npm run build` — confirm no missing `next/*`, Tailwind v4 `@source`, or `"use client"` issues.
3. Verify light and dark themes (including reload in dark mode with zero white flash).
4. Verify mobile (`<768px`) `SkillStack` + `NavDrawer` fit cleanly with no horizontal overflow.
5. Verify desktop (`>=1024px`, fine pointer) `CustomCursor` + `Backdrop` glow + `SkillGrid`.
6. Verify keyboard focus trap + Escape close inside `NavDrawer` and `prefers-reduced-motion` fallbacks.
