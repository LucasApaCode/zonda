# Block 1 — Correctness fixes and API key security (Zonda)

Feature branch: `feat/block1-correctness-security` (base `master`, 5ee6ab5).
Origin: code review of Zonda, approved by the user as "Bloque 1" (bugs 1-5 + 8, plus API key and log redaction).

## Specs

### S1 — Visibility is km everywhere

> `weatherMapper.ts:131` + `alertsEngine.ts:175` + `lifestyleTips.ts:174` + `app/alertas:218` — `visibility` se convierte a **km** en el mapper, pero el resto lo trata como **metros** (umbral `0.8`, `<1000`, `/1000`). Resultado: las alertas de niebla densa nunca disparan y la UI muestra `0.0 km` | Unificá en km (`<=0.8`, `<=3`, mostrar tal cual)

- `CurrentWeather.visibility` is a **km** number with one decimal (mapper: `Math.round(meters / 100) / 10`; never an integer round that turns 0.8 km into 1 km).
- Every consumer treats the field as km: fog alert threshold `<= 0.8`; "Baja" visibility metric `< 3`; any display prints the value as-is with the `km` suffix (no `/ 1000`, no double decimal formatting).

### S2 — City timezone for every date, hour and day label

> `weatherMapper.ts:19-107,147-216` — Todo el agrupado por día/hora y el `isToday` usan la **timezone del servidor**, no la de la ciudad. Para cualquier ciudad no argentina los días se cortan a medianoche de tu server | Usá `city.timezone`/`current.timezone` o `Intl` con la zona IANA

- `mapCurrentWeather` formats `date` in the city timezone (`data.timezone`, seconds offset from UTC) and exposes `timezone: number` on `CurrentWeather`.
- `mapHourlyForecast` and `mapDailyForecast` use `data.city.timezone`: day grouping key is the city-local date, the noon representative is picked by city-local hour, `highlighted` / `HOY` compares the city-local date of the timestamp with the city-local date of "now", and `formatHour` / `formatDayShort` / `formatDateShort` render city-local values (UTC getters on `(ts + offset) * 1000`).
- `app/page.tsx` sunrise/sunset formatter uses the city offset instead of the browser timezone.

### S3 — "Ahora" marks the first upcoming hour

> `weatherMapper.ts` (`isNow`) — Ventana de 30 min contra datos que vienen **cada 3 h** → `"Ahora"` casi nunca aparece | Marcá la primera hora futura como actual

- The 30-minute `isNow` window is removed. In the future-filtered hourly list, the first entry is `current: true` and labelled `"Ahora"`.

### S4 — Coordinates 0 are valid input

> `app/api/weather|forecast|air-quality/route.ts:23-24`, `useUVIndex.ts:44,77` — `Number(x) || DEFAULT` y `!lat || !lon` pisan coordenadas válidas `lat=0`/`lon=0` (Quito, Greenwich) | `param === null` / `Number.isFinite`

- Missing, empty or non-finite `lat`/`lon` fall back to the default location; `0` is accepted as a valid coordinate.
- Applied in the weather, forecast, air-quality and uv-index routes, and in the UV hook guard.

### S5 — Wind alert thresholds in km/h

> `alertsEngine.ts:12-15` — Umbrales documentados en **mph**, pero el valor es **km/h** → alertas de viento disparan a ~25/40 km/h | Alineá unidades

- Thresholds are km/h (the unit of `CurrentWeather.windSpeed`): medium 40 km/h, high 65 km/h. Comments state km/h.

### S6 — /alertas renders the complete sorted list

> `app/alertas/page.tsx:144` — Solo renderizeás `highPriorityAlert`: se pierden todas las alertas medium/low | Renderizá la lista completa ordenada

- The /alertas page renders every alert from `generateAlerts` (already sorted high → medium → low), not only the first high one. The high-priority banner may stay as the top highlight, followed by the full list.

### S7 — Server-only API key and redacted logs

> **API key expuesta**: `lib/constants/weather.constants.ts:6` la lee de `NEXT_PUBLIC_` y termina en el bundle del cliente y en las URLs de tiles (`map.constants.ts:34`). Cualquiera la extrae. Las rutas API ya usan esa misma key server-side → pasala a `OPENWEATHER_API_KEY` (sin `NEXT_PUBLIC_`) y dejá una key aparte y restringida para tiles, o proxyeá las tiles.
> `weatherService.ts:98` loguea la URL completa con `appid` en dev → redactalo.

- `OPENWEATHER_CONFIG.API_KEY` reads `process.env.OPENWEATHER_API_KEY` only; `NEXT_PUBLIC_OPENWEATHERMAP_API_KEY` disappears from code, README and any docs.
- No OpenWeather key reaches the browser: weather map tiles are proxied by a server route `/api/tiles/[layer]/[z]/[x]/[y]` that validates the layer against the configured layer allowlist and numeric `z`/`x`/`y`, fetches `https://tile.openweathermap.org/map/{layer}/{z}/{x}/{y}.png?appid=<server key>`, returns the image (or 400/404/502 on invalid input or upstream failure) and sets a long `Cache-Control` on success. `map.constants.ts` builds `/api/tiles/<layer>/{z}/{x}/{y}` URLs.
- Dev request logging never prints `appid`.
- README documents `OPENWEATHER_API_KEY` instead of the public variable and `.env.example` lists the required variables.

## Tasks

| ID | Spec | Route | Commit | Status |
|----|------|-------|--------|--------|
| T1 | S1, S2, S3, S5 | worker block1-domain | commit 1 | pending |
| T2 | S6 | worker block1-domain | commit 1 | pending |
| T3 | S4 | worker block1-api-security | commit 2 | pending |
| T4 | S7 | worker block1-api-security | commit 3 (high risk: item 2) | pending |
| T5 | all | parent: lint, typecheck, build, functional check | — | pending |
| T6 | all | independent verify (high risk items 2 and 6) | — | pending |

## Log

### L1 — user (original request)

> Este es un proyecto que desarrolle hace un tiempo atrás. Podrias revisarlo, ver que cosas mejorar, corregir y que features implementar. Son proyectos que destaco en mi CV.

### L2 — parent review, approved Bloque 1 scope

> **Bloque 1 (bugs visibles + seguridad):** 1, 2, 3, 4, 5, 8 + sacar `NEXT_PUBLIC_` de la key y redactar logs.

Table rows referenced above are quoted verbatim inside S1-S6; the security bullets quoted in S7.

### L3 — user

> Arranca con el Bloque 1.

### L4 — decisions

- RDD switch is off (`gentle-ai review mode status`: off) → no native review lifecycle for this candidate.
- Task size: large (high risk item 2 credentials + item 6 no test would catch a regression; 7 fixes across ~15 files). Tracking created before the first source write.
- Tile strategy: server proxy route (no client-side key at all) instead of a separate restricted public tile key.
- Wind thresholds: high 65 km/h, medium 40 km/h (equivalent to 40/25 mph in km/h).
- Visibility storage: km with one decimal.
- Verification for this block is lint + `tsc --noEmit` + `next build` + a throwaway functional script in /tmp (the user reserved test infrastructure for Bloque 3; no new dependency is added here).
- Discrete project is not under git tracking for `odd/`? — `odd/` is committed as feature documentation with the feature branch.
