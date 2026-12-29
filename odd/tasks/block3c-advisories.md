# Block 3c — Resolve the six Block 3b review advisories (Zonda)

Feature branch: `feat/block3c-advisories` (base `master`, ba5a83b).
Origin: user asked to resolve the six non-blocking advisories from the approved Block 3b review (`review-0640bc790feb26d3`).

## Specs

### S1 — Pre-paint theme script respects system preference when storage throws (R3-001)

> "When localStorage access throws during the pre-paint theme script, the catch branch always sets data-theme to light even though ThemeProvider later falls back to the system preference and can switch to dark after hydration. A dark-system user with storage blocked therefore sees a light-to-dark flash, violating the intended no-flash behavior."

- The catch branch of the inline pre-paint script resolves `prefers-color-scheme: dark` instead of hardcoding `light`, matching `ThemeProvider`'s system fallback, so no light flash occurs when storage access throws.
- Covered by a test that runs the script body with a throwing storage and a matching media query (or asserts the script text behavior through a small harness).

### S2 — Non-production registrar removes leftover workers (R3-002)

> "In non-production the registrar returns without unregistering an existing worker. A worker registered by an earlier production run on the same origin survives server restarts and can keep controlling development sessions, intercepting navigations and cache-first static requests and potentially serving stale cached chunks; this undermines the stated production-only registration boundary."

- `components/ServiceWorkerRegistrar.tsx`: in non-production, when `navigator.serviceWorker` exists, it unregisters any existing registrations (and deletes leftover `zonda-*` caches) instead of silently returning; in production it keeps registering `/sw.js`.
- SSR-safe as before.

### S3 — Automated service worker tests (R3-003)

> "The new service-worker install, navigation fallback, tile stale-while-revalidate, cache eviction, and API-exclusion branches have no automated coverage in this change. A small worker-global/cache/fetch harness would prove these externally observable failure paths cheaply and catch regressions."

- New `tests/serviceWorker.test.ts` loads `public/sw.js` in a deterministic harness (fake `self` with event listeners, in-memory Cache Storage, mocked `fetch`) and asserts:
  - install precaches the app shell routes and the `/_next/static` assets referenced by their HTML;
  - install still completes (skipWaiting) when one route fails to fetch (S4);
  - navigation is network-first, falls back to cached page and then to `/offline`;
  - tile requests use stale-while-revalidate, are cached, and the cache stays bounded (S5);
  - `/api/` JSON responses are never cached; non-GET and cross-origin requests are left alone;
  - `event.waitUntil` is called synchronously during fetch dispatch for tiles;
  - a rejected cache write does not discard a successful network response.

### S4 — Resilient install precache (R4-001)

> "Service-worker installation relies on all-or-nothing shell precache and best-effort asset precache with no install retry: a transient route failure aborts installation, while a transient asset failure can install a worker whose cached pages reference missing scripts and styles, so immediate offline use fails."

- The install step precaches each shell route independently (a failing route is skipped, not aborting installation) and assets best-effort as today; the worker always finishes installing.

### S5 — Bounded tile cache (R4-002)

> "Tile responses are accumulated in a single cache with no size limit, expiry, or eviction and that cache is retained across activations, so normal map panning, zooming, and layer switches monotonically consume Cache Storage until quota writes fail and offline tiles stop being cached."

- The tile cache keeps a fixed maximum number of entries (e.g. 80); after each put the oldest entries are evicted so Cache Storage usage stays bounded.

### S6 — Atomic favorites write across tabs (R4-003)

> "Adding a favorite is a non-atomic read-modify-write over shared storage; two tabs adding different cities can both read the same snapshot and the later write silently discards the other favorite."

- `hooks/useFavorites.ts`: add/remove re-read the latest stored value synchronously inside the operation and merge their change into it before persisting (a stale in-memory snapshot never overwrites another tab's favorites); the hook also listens to the `storage` event so other tabs' changes appear.
- `tests/useFavorites.test.ts` extended: a stale snapshot plus a newer stored list keeps both favorites after add.

## Tasks

| ID | Spec | Route | Commit | Status |
|----|------|-------|--------|--------|
| T1 | S3, S4, S5 | worker block3c-sw | e615c91 | done |
| T2 | S1, S2, S6 | worker block3c-ui-state | f0c02b1 | done |
| T3 | all | parent: npm test, lint, typecheck, build | — | done |
| T4 | all | native review (RDD on) | — | in progress |

## Log

### L1 — user (original request)

> Este es un proyecto que desarrolle hace un tiempo atrás. Podrias revisarlo, ver que cosas mejorar, corregir y que features implementar. Son proyectos que destaco en mi CV.

### L2 — user

> Borra las ramas y sigue con los 6 advisories.

### L3 — decisions

- Branch `feat/block3c-advisories` from `master` (ba5a83b); remote/local branches of 3a and 3b deleted.
- Task size: large (service worker behavior, tests, UI/state); two workers with disjoint surfaces.
- Tile cache cap: 80 entries, oldest evicted on put.
- No new dependencies; no `.env` reads.

### L4 — verification evidence (parent, T3)

- `node --check public/sw.js`: OK.
- `npm test`: 12 test files, 123 tests passed (9 new service worker tests, 3 new favorites tests).
- `npm run lint`: exit 0; `npm run typecheck`: exit 0; `npm run build`: exit 0.
- Worker RED/GREEN evidence for the SW: install rejected on a failing route and tile cache reached 85 entries before the fix; both pass after it.

### L5 — commit slice boundary

Block 3c authored change: 2 commits `e615c91`, `f0c02b1` (761 authored lines with the new test file) on `feat/block3c-advisories`; delivery shape is the user's decision when publishing.
