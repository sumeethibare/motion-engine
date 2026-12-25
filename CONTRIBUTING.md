# Contributing to motion-engine

Thank you for contributing to `motion-engine`, maintained by **isuh & co** at [`sumeethibare/motion-engine`](https://github.com/sumeethibare/motion-engine).

`motion-engine` aims to stay small, fast, dependency-free, and predictable.

## Principles

- **Zero runtime dependencies.** Do not add runtime packages without strong justification.
- **Focused scope.** Numeric, dimension, and transform DOM animations are in scope. Universal CSS parsing, colors, and physics solvers are out of scope for the `0.1.x` line.
- **SSR safety.** Never access `window`, `document`, or `requestAnimationFrame` unconditionally at module import time.
- **Predictable cleanup.** Every animation path must release its scheduler task and style ownership when finished, cancelled, or detached.

## Prerequisites

- **Runtime / SSR target:** Node.js `>=18.0.0`
- **Development tooling (build & tests):** Node.js `22`, `24`, or `26` (matches CI matrix in `.github/workflows/ci.yml` for `tsup@9` and `vitest@5`)

## Local Workflow

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/sumeethibare/motion-engine.git
   cd motion-engine
   ```
2. Install dependencies:
   ```bash
   npm ci
   ```
3. Run verification checks before opening a pull request:
   ```bash
   npm run typecheck
   npm run build
   npm test
   ```

## Submitting Changes

- Open an issue first for non-trivial changes at https://github.com/sumeethibare/motion-engine/issues.
- Keep pull requests focused on a single bug fix or feature.
- Add or update unit tests covering new behavior and edge cases (including cancellation, reduced motion, and SSR safety when relevant).
- Update `README.md` and `CHANGELOG.md` when public behavior changes.
- Follow the [Code of Conduct](./CODE_OF_CONDUCT.md).
- For security issues, follow [SECURITY.md](./SECURITY.md) rather than opening a public issue.
