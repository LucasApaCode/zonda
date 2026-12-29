# Block 2 — Stability: request lifecycle, pages, helpers and lint (Zonda)

Feature branch: `feat/block2-stability` (stacked on `feat/block1-correctness-security`, a4e3f00).
Origin: code review of Zonda, approved by the user as "Bloque 2" (bugs 6, 7, 9, 10, 11, 12 + eslint green + typecheck).

## Specs

### S1 — Data hooks: abort, stale guard, normalized errors

> `hooks/useWeather|useForecast|useAirQuality` — Sin `AbortController`, staleness guard ni request-id: respuestas viejas pisan a las nuevas al cambiar de ciudad; errores no-JSON rompen la forma `WeatherAPIError` | Hook de fetch compartido con abort + normalización

- Each data hook (`useWeather`, `useForecast`, `useAirQuality`, `useUVIndex`) aborts the previous in-flight request when a new one starts and on unmount, and ignores a response that is not from the latest request (request id).
- Network failures and non-JSON error bodies still produce the app error shape `{ code, message, timestamp }` (`WeatherAPIError` from `lib/types/weather.types.ts`), never an exception without `code`/`timestamp`.
- Remove unused imports flagged by lint in the touched hooks.

### S2 — LocationContext: selection race, res.ok, stored shape

> `contexts/LocationContext.tsx:70-93` — La geolocalización pisa la ciudad que el usuario eligió (race); no chequea `res.ok`; el JSON de `localStorage` no valida forma | Token de request + validación de shape

- A geolocation result never overwrites a city the user selected after the geolocation request started (request token / abort on unmount).
- The weather lookup for a geolocation result checks `res.ok` before using the body; a non-ok response keeps the previous location instead of storing garbage.
- Stored JSON from `localStorage` is validated (`lat`/`lon` finite numbers, `name` string) before use; invalid stored data falls back to the default location.
- Fix the `react-hooks/set-state-in-effect` error properly (lazy initializer or derived state, no eslint-disable).

### S3 — /pronostico page: real data, no hardcoded fixtures

> `app/pronostico/page.tsx:144-149,246-258,83,89` — Eje del gráfico fijo 35°C–15°C (ignora datos y °F), banner de "frente frío" con botón sin handler, "Actualizado hace 4m" hardcodeado, fallback "Santiago, Chile" | Eje calculado de min/max, banner real o sin banner, timestamp real
> `app/pronostico/page.tsx:28` — UV hook `error` ignorado; la tarjeta UV muestra "Cargando..." para siempre | Mostrar error/retry

- Chart axis derives from the forecast data min/max in the active temperature unit (no fixed 35/15), with sensible rounding.
- The static "frente frío" banner with a handler-less button is removed (or wired to real data — removed is the default).
- "Actualizado hace 4m" is replaced by a real timestamp derived from the data (or removed if no timestamp is available).
- The location fallback comes from the location context/name, never the hardcoded "Santiago, Chile".
- A UV hook error renders an error state instead of an infinite "Cargando...".
- Remove unused imports/vars flagged by lint in this page.

### S4 — /mapa: map ref, stable callbacks, no setView loop

> `app/mapa/MapView.tsx:58,64-74,108-111` — `mapInstance` es variable local de render capturada en closures; `center` cambia identidad en cada render → `setView` en loop | `useRef<L.Map>` + callbacks memoizados, center memoizado

- The Leaflet map instance lives in a ref (stable across renders); handlers use the ref, not a render-local variable; callbacks passed to Leaflet are stable.
- `MapUpdater` center dependency is memoized so the map does not receive `setView` on every parent render.
- Fix the `react-hooks/set-state-in-effect` and "This value cannot be modified" errors at `app/mapa/page.tsx:50` and `app/mapa/MapView.tsx:110` properly.
- Remove unused state/imports flagged by lint.

### S5 — Search: stale responses, clearResults, no-results and error states

> `hooks/useSearch.ts:69-95`, `SearchInput.tsx:46-51` — El `finally` de un request abortado apaga el loading del nuevo; `clearResults` no limpia el debounce; el estado "sin resultados" es inalcanzable | Guard de request-id + timer/abort en `clearResults`
> `components/SearchInput.tsx:27,131` — hook `error` ignorado

- An aborted or stale request never toggles loading for the newer request (request-id guard in success, error and finally paths).
- `clearResults` clears the pending debounce timer and aborts any in-flight request.
- The dropdown opens as soon as the query reaches the minimum length, so the "sin resultados" state and the error state are reachable and rendered; lint-captured hook error is displayed instead of being swallowed.
- Fix the `react-hooks/set-state-in-effect` error in `SearchInput.tsx` properly.

### S6 — /api/uv-index: guards and city timezone

> `app/api/uv-index/route.ts:117-141` — División por cero si `sunrise === sunset`; arrays de meses asimétricos; `parseFloat("12abc")` aceptado; mes en TZ del server | Guard + TZ de ciudad + parseo estricto

- `dayLength` equal to zero (sunrise === sunset) never divides by zero; the UV result stays finite and sensible.
- Seasonal month arrays cover the same months symmetrically.
- The month/season used for the approximation is computed in the city's timezone (from the API response offset), not the server timezone.
- Numeric parsing stays strict (`Number` + `Number.isFinite`, already applied in S4 of block 1).

### S7 — eslint green and typecheck script

> `npx eslint .` → 13 errores, 9 warnings (7 × react-hooks/set-state-in-effect, 4 × no-explicit-any, no-html-link-for-pages, "immutable value"); el script `lint` es `eslint` pelado (sin `.`) y no hay `typecheck`

- `npx eslint .` exits 0 with 0 errors and 0 warnings; no `eslint-disable` added to hide real issues (a targeted, justified disable is acceptable only for the App Router false-positive `@next/next/no-page-custom-font` on `app/layout.tsx`, with the reasoning in a comment, or the warning is fixed at the source).
- `react-hooks/set-state-in-effect` errors are fixed at the source (lazy state init, derived state, or real event subscription), not suppressed.
- `no-explicit-any` errors are replaced with real types in `lib/utils/cache.ts` and `lib/utils/leafletConfig.ts`.
- `components/Navbar.tsx` internal navigation uses `next/link` (all internal `<a>` links).
- `package.json` gains `"typecheck": "tsc --noEmit"` and `"lint": "eslint . --max-warnings=0"`.
- Timers/effects that only fabricate fake UI values (`WeatherMap` random "Actualizado hace Nm", `LocalRadar` random next-update delay) are removed or derived from real data while fixing their lint errors.
- `app/layout.tsx` Material Symbols `<link>` adds the `display` parameter (or equivalent) to satisfy `@next/next/google-font-display`.

## Tasks

| ID | Spec | Route | Commit | Status |
|----|------|-------|--------|--------|
| T1 | S1, S2 | worker block2-hooks-context | 6cb5425 | done |
| T2 | S3, S4 | worker block2-pages | 13318b1 | done |
| T3 | S5, S7 (components, layout, leafletConfig) | worker block2-search-components | 7deb203 | done |
| T4 | S6, S7 (cache types, scripts, uv-index) | worker block2-api-tooling | 60dcffd | done |
| T5 | all | parent: tsc, eslint, build, functional + HTTP smoke | — | done |
| T6 | all | independent verify (high risk item 6 + item 3 shared contracts) | — | in progress |

## Log

### L1 — user (original request)

> Este es un proyecto que desarrolle hace un tiempo atrás. Podrias revisarlo, ver que cosas mejorar, corregir y que features implementar. Son proyectos que destaco en mi CV.

### L2 — parent review, approved Bloque 2 scope

> **Bloque 2 (estabilidad):** 6, 7, 9, 10, 11, 12 + `eslint` en verde + `typecheck`.

Table rows for 6, 7, 9, 10, 11, 12 are quoted verbatim inside S1-S4, S5, S6. Lint item quoted in S7 from the review output (`13 errores, 9 warnings`; after block 1 one `no-explicit-any` in weatherService was already fixed, leaving 12 errors and 7 warnings — the block closes all of them).

### L3 — user

> Sigue con el bloque 2, ya cree el .env.local en zonda junto a la API key de openweather.

### L4 — decisions

- Branch `feat/block2-stability` stacked on the block 1 branch (base a4e3f00).
- `.env.local` is treated as private material: never read, printed or inspected by the agent; the user created it. Only existence-by-absence-of-repo-changes is assumed. Runtime verification may load it through the dev server, and must never print its contents.
- Task size: large (7 fixes across ~15 files plus repo-wide lint closure; high risk item 6 — no test suite; shared hooks/context contracts).
- Writer rule fires: four workers with disjoint edit surfaces launched together.
- Verification: `tsc --noEmit`, `eslint . --max-warnings=0`, `next build`, throwaway functional probes in /tmp, HTTP smoke against `next dev` (real key loaded from `.env.local` by the server only, never printed), then independent `gentle-ai-verify`.

### L5 — verification evidence (parent, T5)

- `npx tsc --noEmit`: exit 0.
- `npx eslint . --max-warnings=0`: exit 0 (0 errors, 0 warnings; baseline was 12 errors and 7 warnings).
- `npm run build`: exit 0, 13 routes.
- HTTP smoke against `next dev` with the real key loaded from `.env.local` by the server only (never printed): home 200, `/api/weather` 200, `/api/forecast` 200, `/api/air-quality` 200, `/api/uv-index` 200, `/api/search?q=santiago` 200, `/api/tiles/temp_new/2/1/1` 200 `image/png`; dev log shows `appid=REDACTED` four times, zero raw key occurrences, zero tile upstream URLs in the log, zero `appid` in response bodies.
- Inline follow-up during T5: `ForecastData.timezone` added so the "Actualizado a las" pill renders in the city timezone instead of the browser timezone (mapper + types + pronostico page).

### L6 — commit slice boundary

Block 2 authored change: 4 commits `6cb5425`, `13318b1`, `7deb203`, `60dcffd` (plus this documentation commit) on `feat/block2-stability`. Stacked branch total since `origin/master` (5ee6ab5) is 9 commits / ~1900 authored lines. The ~400-line review slice is exceeded: delivery shape (chained PRs per block or a single PR) is the user's decision when publishing.

### L7 — boundaries

- `.env.local` was never read, printed or inspected by the agent (safety policy); the dev server loads it itself.
- A leftover `next dev` from the block 1 HTTP smoke (port 3123, PID 25787) was stopped before the block 2 smoke.
