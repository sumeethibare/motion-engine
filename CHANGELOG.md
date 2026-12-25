# Changelog

All notable changes to `motion-engine` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
