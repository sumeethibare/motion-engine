## Summary

<!-- Describe what this PR changes and why. -->

## Type of Change

- [ ] Bug fix
- [ ] New feature
- [ ] Documentation
- [ ] Tests / CI / Tooling
- [ ] Refactor (no behavior change)

## Checklist

- [ ] Zero runtime dependencies preserved
- [ ] SSR safety preserved (no unconditional `window`, `document`, or `requestAnimationFrame` access on import)
- [ ] Scheduler and style ownership cleanup handled for finish, cancel, and detached nodes (if applicable)
- [ ] Tests added or updated for the change
- [ ] `npm run typecheck` passes
- [ ] `npm run build` passes
- [ ] `npm test` passes
- [ ] `README.md` / `CHANGELOG.md` updated if public behavior changed
