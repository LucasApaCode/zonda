# Block 3b — Portfolio features: favorites, permalink, theme, PWA, unit consistency, CI/README (Zonda)

Feature branch: `feat/block3b-features` (base `master`, 653ed04).
Origin: user-approved "Bloque 3b" (CV features) after blocks 1, 2 and 3a.

## Specs

### S1 — Favorites state hook

- New `hooks/useFavorites.ts` (localStorage key `zonda-favorites`) with SSR-safe persistent state (same external-store pattern as `contexts/TemperatureUnitContext.tsx`), validating the stored array shape (`{ id, name, country, lat, lon }`, finite numbers, string fields); malformed data is discarded.
- `id` is the rounded coordinate pair (`${lat.toFixed(4)},${lon.toFixed(4)}`). API: `{ favorites, addFavorite(city), removeFavorite(id), isFavorite(id) }`; persistence wrapped in try/catch.
- Deterministic tests in `tests/useFavorites.test.ts` (add/remove/isFavorite, persistence round-trip, malformed storage fallback).

### S2 — Shareable permalink

- `LocationContext` adopts `lat`, `lon` and optional `name` from `window.location.search` on mount when both are finite and in range (`lat` in [-90, 90], `lon` in [-180, 180]); invalid values are ignored and the normal stored/geolocation flow runs.
- Every committed location change (city selection, geolocation commit, permalink adoption) updates the URL query (`?lat=…&lon=…&name=…`) with `history.replaceState`, preserving other query params.
- `tests/locationContext.test.tsx` extended for valid permalink adoption, invalid permalink ignored and URL update on selection.

### S3 — Favorites and share UI in the Navbar

- Navbar gains an accessible favorites control for the current city: toggle the star button (`aria-pressed`, `aria-label`) to add/remove the current location, and a compact favorites list that switches city through `selectCity` and offers removal per item.
- A share/copy-link control copies `window.location.href` (clipboard when available, otherwise a hidden fallback or inline message) and announces success with an inline status (no native `alert`).
- All new controls are keyboard reachable with visible labels or `aria-label`; existing navigation, mobile menu and unit toggle keep working.

### S4 — Theme (light / dark / system)

- New `contexts/ThemeContext.tsx` with external-store persistence (key `zonda-theme`, values `light | dark | system`, invalid values fall back to `system`), applied through `data-theme` on `<html>`; `system` follows `prefers-color-scheme` and reacts to its changes.
- An inline pre-paint script in `app/layout.tsx` sets the attribute before hydration so there is no light flash, and the provider renders without hydration mismatch.
- `app/globals.css` defines the dark token overrides under `[data-theme="dark"]` using the existing Tailwind v4 custom properties (surface/on-surface/primary containers etc.), keeping contrast readable.
- Navbar gets a theme toggle button with `aria-label` and a cycle light → dark → system shown as a label/icon.

### S5 — Temperature unit consistency

- Every temperature displayed in `app/page.tsx`, `app/pronostico/page.tsx`, `app/alertas/page.tsx` and `components/**` respects the active unit (`formatTemp`); no hardcoded Celsius degree display remains (wind stays km/h, no unit toggle there).

### S6 — PWA: manifest, service worker and offline page

- `app/manifest.ts` (Next metadata route): name "Zonda — Clima", short_name "Zonda", `start_url: "/"`, `display: "standalone"`, `background_color`/`theme_color` matching the app tokens, icons using the existing `/icon.svg`.
- `public/sw.js`: precaches the app shell (`/`, `/pronostico`, `/mapa`, `/alertas`, `/offline`), network-first with cache fallback for navigations, stale-while-revalidate for `/api/tiles` images, never caches `/api/` JSON responses with credentials, removes old caches on activate.
- `app/offline/page.tsx`: static offline fallback page; `components/ServiceWorkerRegistrar.tsx` (client, registered from the root layout only in production).

### S7 — CI and proxy timeout test

- `.github/workflows/ci.yml` bumps `actions/checkout` and `actions/setup-node` to `@v5` (removes the Node 20 deprecation annotation); the job keeps Node 24 and the same step order.
- `tests/tilesRoute.test.ts` proves the abort timeout is armed with the 5 s value (fake timers or a spy on `AbortSignal.timeout`) and that the fetch signal aborts when the timeout fires.

### S8 — README

- README documents the new features (favorites, shareable link, theme, PWA install/offline, unit toggle) and adds a "Tests y CI" section with the test/lint/typecheck commands and what CI runs. README stays in Spanish (existing project convention).

### Deferred (decided in L9)

- One Call 3.0 (needs a separate OpenWeather subscription on the user's key; the UV approximation stays).
- TanStack Query migration (current hooks already cover abort/stale/error normalization with tests; refactor is churn without visible gain here).
- Playwright + axe + Lighthouse (heavy browser install in CI; proposed as a later block).

## Tasks

| ID | Spec | Route | Commit | Status |
|----|------|-------|--------|--------|
| T1 | S1, S2 | worker block3b-state | 4915a5a | done |
| T2 | S3, S4 | worker block3b-ui | 82056c0 | done |
| T3 | S5, S6 | worker block3b-pages-pwa + lifestyle tips worker | 3b0ee68 | done |
| T4 | S7, S8 | worker block3b-ci-docs | 1d36290 | done |
| T5 | all | parent: npm test, lint, typecheck, build, HTTP smoke | — | done |
| T6 | all | independent verify + native review | — | pending |

## Log

### L1 — user (original request)

> Este es un proyecto que desarrolle hace un tiempo atrás. Podrias revisarlo, ver que cosas mejorar, corregir y que features implementar. Son proyectos que destaco en mi CV.

### L2 — user

> Dale nomas.

### L3 — parent proposal for 3b

> **Bloque 3b** (One Call 3.0, TanStack Query, PWA offline, favoritos/permalink, i18n + °C/°F consistente + dark mode, Playwright + axe + Lighthouse, README con capturas/GIF) + el bump de actions y el refuerzo del test de timeout del proxy.

### L4 — decisions

- Branch `feat/block3b-features` from `master` (653ed04).
- Task size: large (new features across UI, contexts, PWA and CI; high risk item 5 — service worker and CI workflow; item 6 — new logic).
- Writer rule fires: four workers with disjoint edit surfaces launched together.
- One Call 3.0 deferred: needs a separate OWM subscription on the user's key; the UV approximation keeps working with the current 2.5 endpoints.
- TanStack Query deferred: current hooks are tested for abort/stale/error shape; migrating now is churn without user-visible benefit.
- Playwright/axe/Lighthouse deferred to a later block (browser install in CI).
- `ServiceWorkerRegistrar` registers only in production to avoid stale dev caches.
- Tests for new logic: `tests/useFavorites.test.ts`, extended `tests/locationContext.test.tsx`, strengthened `tests/tilesRoute.test.ts`.
- `.env.local` stays private material (never read or inspected).

### L5 — verification evidence (parent, T5)

- `npm test`: 10 test files, 108 tests passed.
- `npm run lint` (`eslint . --max-warnings=0`): exit 0.
- `npm run typecheck`: exit 0.
- `npm run build`: exit 0.
- HTTP smoke against `next dev` (real key loaded by the server only): `/`, `/pronostico`, `/mapa`, `/alertas`, `/offline` → 200; `/manifest.webmanifest` → 200 `application/manifest+json` containing "Zonda"; `/sw.js` → 200 `application/javascript`; `/api/weather` and `/api/uv-index` → 200; `/api/tiles/temp_new/2/1/1` → 200 `image/png`; dev log `appid=REDACTED` twice, zero raw key; no leftover dev server on 312x.
- S5 gap fixed during the block: `lifestyleTips` descriptions now use an optional temperature formatter (default Celsius output preserved); `/alertas` passes `formatTemp` and `unit`; tests cover °F output.

### L6 — commit slice boundary

Block 3b authored change: 4 commits `4915a5a`, `82056c0`, `3b0ee68`, `1d36290` (plus this docs commit) on `feat/block3b-features` (1438 authored lines, over the ~400-line guidance; delivery shape is the user's decision when publishing).
