# motion-engine

[![npm version](https://img.shields.io/npm/v/motion-engine.svg)](https://www.npmjs.com/package/motion-engine)
[![CI](https://github.com/sumeethibare/motion-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/sumeethibare/motion-engine/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/sumeethibare/motion-engine/blob/main/LICENSE)

Animate DOM elements with a tiny, predictable API. Zero runtime dependencies, one shared `requestAnimationFrame` loop, strict TypeScript types, and an optional SSR-safe React hook.

---

## Why This Package Exists

Most animation libraries pull in physics engines, plugin ecosystems, or full CSS parsers when all you need is smooth, reliable DOM motion.

`motion-engine` is intentionally small and honest about its scope:

- **Zero runtime dependencies** — small footprint and clean supply chain.
- **Single shared RAF loop** — concurrent animations share one `requestAnimationFrame` scheduler that stops completely when idle.
- **Predictable style ownership** — unrelated inline styles (like `color` or `background`) are preserved, transform components compose cleanly, and newer animations override conflicting properties instead of fighting over them.
- **SSR-safe and defensive** — no `window`/`document` access on import, invalid selectors return a resolved no-op handle, and detached nodes clean up without throwing.
- **Accessible by default** — respects `prefers-reduced-motion: reduce` out of the box.

## Installation

```bash
npm install motion-engine
```

- **Runtime / SSR:** Node.js `>=18.0.0`.
- **Optional peer dependency:** React `>=18.0.0` (required only when importing `motion-engine/react`).
- **Development tooling (contributing / running repo scripts):** Node.js `22`, `24`, or `26` (for `tsup@9` and `vitest@5`).

## Quick Start

```ts
import { animate } from "motion-engine";

const handle = animate(".card", {
  opacity: [0, 1],
  translateY: [16, 0],
  duration: 300,
  easing: "ease-out",
});

await handle.finished;
```

Single target values animate from the element's current inline/computed value (or the property's identity value when unavailable):

```ts
animate(element, {
  translateX: 120,
  scale: 1.05,
  duration: 250,
});
```

## API Reference

### Entry Points

- `motion-engine` — core animation API, scheduling, easing, controls, and reduced-motion utilities.
- `motion-engine/react` — optional `useMotion` hook for React `>=18.0.0`.

### Core Functions

| Export | Signature | Description |
| --- | --- | --- |
| `animate` | `animate(target: MotionTarget, options: AnimateInput): AnimationHandle` | Animates one or more DOM elements (selector string, `Element`, `NodeList`, array, or `null`/`undefined`). |
| `sequence` | `sequence(steps: SequenceStep[]): AnimationHandle` | Runs animation step configs or factory thunks (`() => AnimationHandle`) sequentially. |
| `parallel` | `parallel(steps: SequenceStep[]): AnimationHandle` | Runs animation step configs or factory thunks concurrently and resolves when all settle. |
| `cubicBezier` | `cubicBezier(x1, y1, x2, y2): EasingFunction` | Builds a CSS-compatible cubic-bezier easing function (Newton-Raphson with bisection fallback). |
| `resolveEasing` | `resolveEasing(easing?: EasingOption): EasingFunction` | Resolves a preset name, tuple, or custom function into an easing function (defaults to `"ease-out"`). |
| `EASING_PRESETS` | `Readonly<Record<EasingPreset, EasingFunction>>` | Built-in presets: `"linear"`, `"ease-in"`, `"ease-out"`, `"ease-in-out"`. |
| `interpolateNumber` | `interpolateNumber(from, to, progress): number` | Linearly interpolates between two finite numbers. |
| `scheduler` / `MotionScheduler` | Shared instance / class (`add`, `remove`, `clear`, `isRunning`, `activeCount`) | Single shared `requestAnimationFrame` loop that stops automatically when idle. |
| `setReducedMotionPolicy` | `setReducedMotionPolicy(policy: ReducedMotionPolicy): void` | Sets the global reduced-motion policy (`"respect"`, `"ignore"`, or `"instant"`). |
| `getReducedMotionPolicy` | `getReducedMotionPolicy(): ReducedMotionPolicy` | Returns the current global reduced-motion policy (defaults to `"respect"`). |
| `prefersReducedMotion` | `prefersReducedMotion(): boolean` | SSR-safe check for `(prefers-reduced-motion: reduce)`. |
| `useMotion` (`motion-engine/react`) | `useMotion<T extends HTMLElement = HTMLDivElement>(options: UseMotionOptions)` | Returns `{ ref, play, cancel, pause, resume }` without causing per-frame React re-renders. |

### Supported Properties

| Category | Properties | Default Unit | Identity |
| --- | --- | --- | --- |
| Style | `opacity` | unitless | `1` |
| Transform | `translateX`, `translateY`, `translateZ` | `px` | `0` |
| Transform | `scale`, `scaleX`, `scaleY` | unitless | `1` |
| Transform | `rotate` | `deg` | `0` |
| Dimensions | `width`, `height` | `px` | `0` |

Values accept either a **`[from, to]` tuple** (e.g. `translateX: [0, "50%"]`, `rotate: [-10, 0]`) or a **single target value** (e.g. `opacity: 0`).

### `AnimateOptions`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `duration` | `number` | `300` | Duration in ms (`0` jumps immediately if `delay` is `0`). |
| `delay` | `number` | `0` | Delay before starting in ms. |
| `easing` | `EasingOption` | `"ease-out"` | Preset name, `[x1, y1, x2, y2]` tuple, or `(t: number) => number`. |
| `reducedMotion` | `"respect" \| "ignore" \| "instant"` | global policy | Per-animation override for reduced-motion behavior. |
| `restoreStyles` | `boolean` | `false` | `false` keeps final keyframe styles; `true` restores original inline styles on finish or cancel. |
| `onStart` | `() => void` | — | Fires once when frames begin applying (after any delay). |
| `onUpdate` | `(progress, values) => void` | — | Fires each frame with eased progress and numeric values. |
| `onComplete` | `() => void` | — | Fires on normal completion or `finish()`. |
| `onCancel` | `() => void` | — | Fires when cancelled via `cancel()`. |

### `AnimationHandle`

```ts
interface AnimationHandle {
  readonly playState: "idle" | "running" | "paused" | "finished" | "cancelled";
  readonly finished: Promise<void>;
  cancel(): void;
  pause(): void;
  resume(): void;
  finish(): void;
}
```

`finished` always resolves cleanly on completion, `finish()`, and `cancel()` (never rejects). Inspect `handle.playState` to distinguish `"finished"` from `"cancelled"`.

### Types Exported from `motion-engine`

`AnimateInput`, `AnimateOptions`, `AnimationHandle`, `AnimationPlayState`, `AnimationStepConfig`, `CubicBezierTuple`, `DimensionProperty`, `EasingFunction`, `EasingOption`, `EasingPreset`, `KeyframePair`, `KeyframeValue`, `MotionKeyframes`, `MotionProperty`, `MotionTarget`, `NumericValue`, `ReducedMotionPolicy`, `SequenceStep`, `TransformProperty`.

## Practical Examples

### Sequencing & Parallel Groups

```ts
import { sequence, parallel } from "motion-engine";

const flow = sequence([
  { target: ".header", opacity: [0, 1], translateY: [-12, 0], duration: 250 },
  { target: ".body", opacity: [0, 1], delay: 50, duration: 300 },
]);

// Cancelling stops the active step and skips remaining steps.
flow.cancel();

const group = parallel([
  { target: ".panel-left", translateX: [-20, 0], duration: 300 },
  { target: ".panel-right", translateX: [20, 0], duration: 300 },
]);

await group.finished;
```

### Custom Cubic-Bezier & Restoring Styles

```ts
import { animate, cubicBezier } from "motion-engine";

const snappy = cubicBezier(0.2, 0.8, 0.2, 1);

const handle = animate(".toast", {
  opacity: [0, 1],
  translateY: [12, 0],
  duration: 280,
  easing: snappy,
  restoreStyles: true,
  onComplete: () => console.log("done"),
});

handle.pause();
handle.resume();
```

### React (`motion-engine/react`)

```tsx
import { useMotion } from "motion-engine/react";

export function FadeCard() {
  const { ref, play, cancel, pause, resume } = useMotion<HTMLDivElement>({
    opacity: [0, 1],
    translateY: [16, 0],
    duration: 300,
    autoPlay: true, // runs in useEffect only in the browser
  });

  return (
    <div ref={ref} onClick={() => play()}>
      <button type="button" onClick={pause}>Pause</button>
      <button type="button" onClick={resume}>Resume</button>
      <button type="button" onClick={cancel}>Cancel</button>
    </div>
  );
}
```

### Global Reduced Motion Policy

```ts
import { setReducedMotionPolicy, prefersReducedMotion } from "motion-engine";

setReducedMotionPolicy("respect"); // "respect" | "ignore" | "instant"
console.log("Reduced motion active:", prefersReducedMotion());
```

## Framework Compatibility

| Environment | Supported | Notes |
| --- | --- | --- |
| Vanilla JS / TypeScript | Yes | Full ESM & CJS dual package exports with `.d.ts` / `.d.cts`. |
| React (`>=18.0.0`) | Yes | Use `motion-engine/react` (`useMotion`). Zero per-frame re-renders; cleans up on unmount. |
| SSR (Next.js, Remix, Astro, Nuxt, Node `>=18`) | Yes | No `window`, `document`, or `requestAnimationFrame` access at module import time. |
| Vue / Svelte / Solid / Web Components | Yes | Use `animate()` directly inside lifecycle hooks/effects and cancel on cleanup. |
| Modern Browsers | Yes | Relies on standard DOM inline styles, `requestAnimationFrame`, and `matchMedia` (guarded). |

## Limitations

`motion-engine` intentionally keeps a narrow, predictable scope:

- **No universal CSS interpolation:** colors, gradients, box shadows, borders, filters, clip-paths, and CSS custom properties are not supported.
- **No physics engines:** spring, decay, and inertia solvers are out of scope.
- **No SVG path morphing or layout FLIP animations.**
- **No Web Animations API (WAAPI) backend:** drives inline styles through a single shared `requestAnimationFrame` scheduler.
- **Detached or invalid targets:** invalid CSS selectors and missing/detached nodes degrade cleanly to no-op/cleanup paths rather than throwing.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md), follow the [Code of Conduct](./CODE_OF_CONDUCT.md), and report security issues privately per [SECURITY.md](./SECURITY.md).

Development workflow (Node.js `22`, `24`, or `26`):

```bash
npm ci
npm run typecheck
npm run build
npm test
```

See [CHANGELOG.md](./CHANGELOG.md) for release history and [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md) for maintainer release steps.

## License

[MIT](./LICENSE) © 2026 isuh & co

---

Built by isuh & co — Small packages. Useful solutions.
