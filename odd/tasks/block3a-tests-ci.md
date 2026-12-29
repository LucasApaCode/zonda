# Block 3a — Test infrastructure, CI and review advisories (Zonda)

Feature branch: `feat/block3a-tests-ci` (base `master`, b4e599f).
Origin: user-approved continuation of the Zonda review plan ("Bloque 3a: tests + CI + los 3 advisory").

## Specs

### S1 — Vitest test infrastructure

> "**Vitest + cobertura de lo que tocamos** (los probes del verificador son la matriz: mapper/timezone, alertas, uv-index, `useSearch` stale/clear, hooks lifecycle, Location race)."

- Add devDependencies `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom` (installed with `npm install -D`, lockfile updated, no other dependency change).
- `vitest.config.ts` resolves the `@/` alias to the repo root; tests live under `tests/`; hook/context tests opt into jsdom (`// @vitest-environment jsdom`) or the equivalent config.
- `package.json` scripts: `"test": "vitest run"` (a watch script is optional).
- `npm test` exits 0 on the clean tree.

### S2 — Pure logic tests (the verified regression matrix)

> "**Vitest + cobertura de lo que tocamos** ... mapper/timezone, alertas, uv-index ..."

- `tests/weatherMapper.test.ts`: city-timezone dates (UTC-3 and UTC+10 rollover), daily grouping splits on city-local midnight, noon representative picked by city-local hour, `HOY` highlight, visibility stored in km with one decimal (800 m → 0.8, 15000 → 15, 0 → 0), hourly first future slot is `"Ahora"` with `current: true`, past slots filtered, empty list → `[]`, wind speed m/s → km/h.
- `tests/alertsEngine.test.ts`: fog alert at `0.8` km and not at `0.9`, fog text prints `"0.8 km"`, wind high at 65 km/h and medium at 64/40 and none at 39, AQI thresholds 150/100, UV thresholds 8/6, humidity 80, severity order high → medium → low, unique ids.
- `tests/lifestyleTips.test.ts`: visibility tip at `<= 0.8` km with km text, absent at 0.9.
- `tests/cache.test.ts`: entry expires after TTL (fake timers), cache key rounds coordinates to 4 decimals and canonicalizes params order, `has`/`delete`/`clear` observable behavior.
- `tests/uv.test.ts`: the UV approximation is extracted to `lib/utils/uv.ts` (route imports it, behavior unchanged): `sunrise === sunset` → 0 with no NaN, month/season resolved in the city timezone offset (server `TZ` irrelevant), seasonal arrays symmetric per hemisphere, night time → 0.

### S3 — Existing behavior pinned

> "For every existing command or option the change touches, add one test proving its previous behavior still holds."

- Tests include one case each for untouched behavior of the touched modules: `mapCurrentWeather` temperature rounding and emoji fallback, `getAQICategory` boundaries, `generateCacheKey` output shape.

### S4 — Advisory: useApiData aborts when url becomes null

> "`useApiData` already-finished requests aren't aborted (normal); transitioning `url` valid→`null` does not abort the prior in-flight request (only unmount/new request), not reachable in current UI flows."

- When `url` changes from a valid value to `null`, the in-flight request is aborted and no state is updated afterwards.

### S5 — Advisory: useSearch invalidates immediately on query change

> "`hooks/useSearch.ts:92-108`: `setQuery` does not invalidate the previous in-flight request until the next debounce fires; old request resolving during the new query's debounce window can set `isLoading=false`, results, or error for the new query for up to `debounceMs` ... consider bumping `requestIdRef` in `setQuery`."

- `setQuery` bumps the request id and aborts the in-flight request immediately, so an old response cannot touch loading/results/error during the debounce window.

### S6 — Advisory: LocationContext geolocation responsiveness and denial persistence

> "R3-001/R4-001: A valid geolocation result is committed only after the /api/weather name lookup settles, and that fetch has no timeout ... the baseline applied the coordinates before starting the lookup."
> "R4-002: On geolocation denial or dismissal the error callback is a no-op and no state is persisted ... every full mount therefore retries geolocation ... instead of persisting the default fallback as the baseline did."

- A valid geolocation result commits the coordinates immediately (weather queries start with the device location without waiting for the name lookup); the name lookup has a timeout and updates only the name on success (`res.ok`), leaving the coordinates in place on failure.
- On geolocation denial or error, the current/default location is persisted so later mounts do not retry geolocation.

### S7 — Advisory: tile proxy hardening

> "R3-001/R4-002: The upstream tile fetch and subsequent body read have no timeout, abort signal, or size bound." / "R4-004: Every non-404 upstream failure discards the upstream status and returns an empty 502 without logging it." / "R4-001: tile URLs carry no time or version component, rain and cloud overlays can remain visibly stale for a day."

- The tile proxy fetch uses an abort timeout (and releases after the timeout); non-404 upstream failures log the upstream status; the success `Cache-Control` is near-real-time (short `max-age`, bounded `stale-while-revalidate`) instead of 24 h + 7 days.
- Validation, 400/404/502 statuses and the no-key-leak contract stay unchanged.

### S8 — Hook and context tests

> "Hook lifecycle/error shape, Location race/res.ok/stored validation, pronostico axis/timestamp/UV retry, MapView ref/center identity, useSearch stale/clear/reachable states, uv-index zero-day/symmetry/TZ/strict parse, lint/tooling static checks."

- `tests/useApiData.test.tsx`: aborts previous request when a new one starts, stale response ignored, non-JSON HTTP failure normalized to `{code, message, timestamp}`, network failure → `NETWORK_ERROR`, unmount aborts, `url` → `null` aborts (S4).
- `tests/useSearch.test.tsx`: debounce, loading during debounce, stale success/error/finally ignored, `clearResults` clears debounce + aborts + resets state, minChars guard, `setQuery` immediate invalidation (S5).
- `tests/locationContext.test.tsx`: malformed stored shapes fall back to default and clean storage, valid stored shape honored, a later city selection wins over in-flight geolocation, `res.ok === false` keeps previous location, coordinates committed immediately before name lookup (S6), denial persists fallback (S6), `useLocation` outside provider throws.

### S9 — CI workflow and docs

> "**GitHub Actions**: `lint + typecheck + test + build` en cada PR (hoy no hay `.github`)."

- `.github/workflows/ci.yml`: triggers on `push` to `master` and on `pull_request`; single job with Node 24; `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (build runs with no secrets).
- README documents the new commands (`npm test`, `npm run lint`, `npm run typecheck`) in the instalación/uso section.

## Tasks

| ID | Spec | Route | Commit | Status |
|----|------|-------|--------|--------|
| T1 | S1, S2, S3 | worker block3a-tests | 5fb7083 | done |
| T2 | S4, S5, S6, S7 | worker block3a-advisories | 3d954bc | done |
| T3 | S8, S9 | worker block3a-hooktests-ci | 2d0d5b3, 8711f00 | done |
| T4 | all | parent: npm test, lint, typecheck, build | — | done |
| T5 | all | independent verify (high risk items 5 dependencies + 6 tests) | — | pending |

## Log

### L1 — user (original request)

> Este es un proyecto que desarrolle hace un tiempo atrás. Podrias revisarlo, ver que cosas mejorar, corregir y que features implementar. Son proyectos que destaco en mi CV.

### L2 — parent review, approved Bloque 2

> **Bloque 2 (estabilidad):** 6, 7, 9, 10, 11, 12 + `eslint` en verde + `typecheck`.

### L3 — user

> Sigue con el bloque 2, ya cree el .env.local en zonda junto a la API key de openweather.

### L4 — user

> Primero pushea, pr y merge de las ramas del bloque 1 y bloque 2.

### L5 — user

> Elimina las ramas locales y remotas.

### L6 — user

> Que falta?

### L7 — parent proposal for Bloque 3

> Si querés, arranco por el **Bloque 3a** (tests + CI + los 3 advisory) y dejo las features para un 3b aparte.

### L8 — user

> Continua entonces.

### L9 — decisions

- Branch `feat/block3a-tests-ci` from `master` (b4e599f).
- Scope: S1-S9 above; the CV features (One Call 3.0, TanStack Query, PWA, favorites, i18n, dark mode, Playwright/axe/Lighthouse, README media) stay for a later 3b.
- Task size: large — new devDependencies (high risk item 5) and the first test suite (item 6); two rounds of workers because hook tests depend on both the test infra and the advisories.
- Round 1 (parallel): worker A = test infra + pure tests (S1-S3), worker B = advisories (S4-S7). Round 2: worker C = hook/context tests + CI + README (S8-S9).
- Verification: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`; independent `gentle-ai-verify`; native review while RDD is on.
- `.env.local` stays private material (never read or inspected); CI runs without secrets.

### L10 — verification evidence (parent, T4)

- `npm test`: 9 test files, 74 tests passed, exit 0 (~0.8s).
- `npm run lint` (`eslint . --max-warnings=0`): exit 0.
- `npm run typecheck` (`tsc --noEmit`): exit 0.
- `npm run build`: exit 0 (13 routes).
- CI workflow inspected: single job, Node 24, push to master + pull_request, npm ci → lint → typecheck → test → build; build runs without env secrets.
- Decision during T1: parent authorized `lib/utils/cache.ts` to canonicalize `generateCacheKey` params key order (sorted keys, 4-decimal rounding and TTL unchanged); vitest pinned to ^4 because vitest 5 conflicts with the repo's @types/node ^20.

### L11 — commit slice boundary

Block 3a authored change: 5 commits (`5fb7083` tests infra + pure tests, `3d954bc` advisories, `2d0d5b3` hook/context/tile tests, `8711f00` CI + README, this docs commit). The ~400-line guidance is exceeded (test files + lockfile); delivery shape is the user's decision when publishing.
