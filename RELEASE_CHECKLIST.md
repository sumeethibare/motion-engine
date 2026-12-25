# Release Checklist — `motion-engine`

Maintainer checklist for publishing `motion-engine` from [`sumeethibare/motion-engine`](https://github.com/sumeethibare/motion-engine) under **isuh & co**.

> **Note:** Do not publish or push tags until all pre-release checks pass and you have explicit authorization to release.

---

## 1. Pre-Release Validation

- [ ] Confirm working tree is clean on `main` (or the target release branch) and synced with `origin`.
- [ ] Verify Node.js version is `22`, `24`, or `26` (matches `.github/workflows/ci.yml`).
- [ ] Confirm `package.json` metadata is accurate:
  - `name`: `"motion-engine"` (unscoped)
  - `author`: `"isuh & co"`
  - `repository.url`: `"git+https://github.com/sumeethibare/motion-engine.git"`
  - `homepage`: `"https://github.com/sumeethibare/motion-engine#readme"`
  - `bugs.url`: `"https://github.com/sumeethibare/motion-engine/issues"`
  - `license`: `"MIT"`
  - `files`: `["dist", "README.md", "LICENSE"]`
  - Zero runtime `dependencies`
- [ ] Update `CHANGELOG.md` with the target version, date, and user-facing changes.
- [ ] Run full local verification:
  ```bash
  npm ci
  npm run typecheck
  npm run build
  npm test
  ```
- [ ] Inspect the tarball contents with dry-run packing:
  ```bash
  npm pack --dry-run
  ```
  Confirm the tarball contains **only**:
  - `dist/` (ESM, CJS, `.d.ts`, `.d.cts`, and source maps)
  - `README.md`
  - `LICENSE`
  - `package.json`
- [ ] Confirm CI is green on GitHub Actions for Node.js `22`, `24`, and `26`.

## 2. Beta Versioning & Publishing (`0.1.0-beta.0`)

Use a prerelease dist-tag first to validate the published artifact before promoting to `latest`.

1. Verify npm authentication and scope access:
   ```bash
   npm whoami
   ```
2. Bump version to the beta prerelease (creates commit + git tag):
   ```bash
   npm version 0.1.0-beta.0
   ```
3. Publish under the `beta` dist-tag (`prepublishOnly` will re-run typecheck, build, and tests):
   ```bash
   npm publish --tag beta --access public
   ```
4. Verify the dist-tag did **not** overwrite `latest`:
   ```bash
   npm view motion-engine dist-tags
   ```

When promoting from beta to stable `0.1.0`:

```bash
npm version 0.1.0
npm publish --access public
```

## 3. GitHub Release Procedure (`sumeethibare/motion-engine`)

1. Push the release commit and tag:
   ```bash
   git push origin main --follow-tags
   ```
2. Open https://github.com/sumeethibare/motion-engine/releases/new.
3. Select the pushed tag (e.g. `v0.1.0-beta.0` or `v0.1.0`).
4. Populate release notes using [`.github/RELEASE_NOTES_TEMPLATE.md`](./.github/RELEASE_NOTES_TEMPLATE.md) and the matching section from `CHANGELOG.md`.
5. For beta releases, check **Set as a pre-release**. For stable releases, leave **Set as the latest release** checked.
6. Publish the GitHub Release.

## 4. Post-Release Checks

- [ ] Confirm the package page is live: `https://www.npmjs.com/package/motion-engine`.
- [ ] Verify metadata and dist-tags:
  ```bash
  npm view motion-engine
  ```
- [ ] Smoke-test installation in a clean temporary directory:
  - Install `motion-engine@0.1.0-beta.0` (or `@0.1.0`).
  - Confirm ESM `import { animate } from "motion-engine"` and CJS `require("motion-engine")` resolve cleanly.
  - Confirm `motion-engine/react` resolves its types and exports when React `>=18` is installed.
- [ ] Check README badges on npm and GitHub render properly.

## 5. Rollback & Deprecation

npm only permits unpublishing within strict time/dependency windows — prefer **deprecation** and shipping a patch release whenever possible.

- **Move `latest` dist-tag back to a known-good version (if one exists):**
  ```bash
  npm dist-tag add motion-engine@<good-version> latest
  ```
- **Deprecate a bad release with a clear migration message:**
  ```bash
  npm deprecate motion-engine@<bad-version> "Deprecated due to <reason>. Upgrade to <fixed-version>."
  ```
- **Emergency unpublish (last resort, only within npm's allowed window):**
  ```bash
  npm unpublish motion-engine@<bad-version>
  ```
- Update the corresponding GitHub Release notes and `CHANGELOG.md` to explain the issue and recommended version.
