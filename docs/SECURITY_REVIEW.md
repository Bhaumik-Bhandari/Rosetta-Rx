<!-- Owner: A | Records the live npm dependency audit findings and upgrade policy without forcing breaking major updates. -->
# Dependency security review

> **Policy:** Per `docs/DECISIONS.md` (2026-12-23), do **not** force breaking major upgrades without explicit Person A approval.

## Live `npm audit` snapshot (2026-12-28)

Total findings dropped from **13** (recorded 2026-12-23) to **11** (`4 critical`, `1 high`, `6 moderate`) after `mongodb-memory-server` was removed during AI Studio runtime migration.

| Package | Severity | Direct? | Fix reported by `npm audit` | Action |
|---|---|---|---|---|
| `mongoose` | critical | Yes | `mongoose@9.13.7` (**major**) | Hold — requires testing all Mongoose models & queries |
| `mongodb` | critical | No (via `mongoose`) | `mongoose@9.13.7` (**major**) | Hold with `mongoose` |
| `vitest` | critical | Yes (dev) | `vitest@5.1.2` (**major**) | Hold — dev/test-only; requires Vitest 5 migration |
| `tinypool` | critical | No (via `vitest`) | `vitest@5.1.2` (**major**) | Hold with `vitest` |
| `react-router` | high | No (via `react-router-dom`) | `react-router-dom@7.18.8` (**major**) | Hold — requires React Router 7 routing migration |
| `react-router-dom` | moderate | Yes | `react-router-dom@7.18.8` (**major**) | Hold with `react-router` |
| `i18next` | moderate | Yes | `i18next@27.2.17` (**major**) | Hold — requires i18next 27 / react-i18next compatibility check |
| `@vitest/mocker` | moderate | No (via `vitest`) | `vitest@5.1.2` (**major**) | Hold with `vitest` |
| `glob` | moderate | No (via `workbox-build`) | `fixAvailable: true` | Safe candidate for targeted non-major override test |
| `minimatch` | moderate | No (via `workbox-build`) | `fixAvailable: true` | Safe candidate for targeted non-major override test |
| `workbox-build` | moderate | No (via `vite-plugin-pwa`) | `fixAvailable: true` | Test alongside `vite-plugin-pwa` PWA precache build |

## Decision needed from Person A

Approve or defer each major upgrade batch individually (recommended order, each on its own branch with full tests):
1. Transitive `workbox-build` / `glob` / `minimatch` check (non-breaking if verified against PWA build).
2. `vitest` 3 → 5 (dev-only test runner).
3. `react-router-dom` 6 → 7 (touches route guards & tests).
4. `i18next` 24 → 27 (touches locale tests & runtime).
5. `mongoose` 8 → 9 (touches persistent DB models & `server/tests/api.test.js`).
