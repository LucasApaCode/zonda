# Open-Meteo as primary weather provider (Zonda)

Feature branch: `feat/openmeteo-provider` (base `master`, d2ec375).
Origin: the OpenWeather key started returning 401 Invalid API key on every endpoint (earlier in the session it returned 200), blanking the app. User chose Open-Meteo as the primary provider for weather, forecast, air quality, UV and city search; OpenWeather remains only for map tiles when its key is valid.

## Specs

### S1 — Open-Meteo service

- New `lib/services/openMeteoService.ts` with `fetchWithTimeout` (timeout + normalized errors like `WeatherAPIError`), calling:
  - geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=…&count=…&language=es&format=json`
  - forecast: `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&timezone=auto&timeformat=unixtime&wind_speed_unit=kmh` with current, hourly (temperature_2m, weather_code, precipitation_probability, relative_humidity_2m, wind_speed_10m, uv_index), and daily (temperature_2m_max, temperature_2m_min, weather_code, sunrise, sunset, uv_index_max, precipitation_probability_max, wind_speed_10m_max) parameters
  - air quality: `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=…&longitude=…&timezone=auto&timeformat=unixtime` with us_aqi, pm10, pm2_5, carbon_monoxide, nitrogen_dioxide, sulphur_dioxide, ozone
- No API key required; requests go through the existing server cache where a cache already existed.

### S2 — Open-Meteo mapper

- New `lib/utils/openMeteoMapper.ts` mapping WMO weather codes to a Spanish condition description and an emoji/OWM-compatible condition code, and producing the existing UI types unchanged:
  - `mapCurrentWeather(forecast)` → `CurrentWeather` (all fields used by the UI, km visibility if provided or omitted sensibly, wind in km/h, timezone from `utc_offset_seconds`)
  - `mapForecastData(forecast)` → `ForecastData` (hourly first upcoming slot labelled "Ahora", daily 5 days with high/low, icon/emoji/condition, precipitation probability, humidity, wind, city-local day labels using the existing timezone helpers conventions)
  - `mapAirQuality(airQuality)` → `AirQuality` (value = us_aqi, status via `getAQICategory`, primary pollutant from components)
  - `mapUVIndex(forecast, currentTime)` → `UVIndexData` (current hour uv_index from hourly, `maxValue` from daily uv_index_max, level/recommendation consistent with the existing UV copy, `isApproximation: false`)
  - `mapCityResults(geocoding)` → `CitySearchResult[]` (displayName consistent with the existing search format)
- Deterministic tests in `tests/openMeteoMapper.test.ts` covering WMO code mapping, hourly "Ahora" selection, daily grouping, air quality status/pollutant, UV levels, geocoding results.

### S3 — Routes switch to Open-Meteo

- `app/api/weather/route.ts`, `app/api/forecast/route.ts`, `app/api/air-quality/route.ts`, `app/api/uv-index/route.ts`, `app/api/search/route.ts` use Open-Meteo as the provider and no longer call `WeatherService.validateAPIKey()`.
- Existing input validation, caching, error status mapping and response shapes stay unchanged; error responses keep `{ error, code, details? }` style.
- `/api/tiles/[layer]/[z]/[x]/[y]/route.ts` stays on OpenWeather (returns 502 when the key is invalid, no leak).

### S4 — Config and docs

- README documents Open-Meteo as the primary provider (no key needed) and OpenWeather only for map tiles (`OPENWEATHER_API_KEY` optional; without it the map layers are unavailable). `OPENWEATHER_CONFIG.API_KEY`/`validateAPIKey` remain for the tile proxy only.
- `.env.example` cannot be created (blocked path) — README carries the configuration.

### S5 — Verification

- `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` green.
- HTTP smoke against `next dev`: `/api/weather`, `/api/forecast`, `/api/air-quality`, `/api/uv-index`, `/api/search` return 200 with Open-Meteo data; `/` renders; `/api/tiles/...` returns 502 cleanly without a valid OWM key.
- Native review (RDD on).

## Tasks

| ID | Spec | Route | Commit | Status |
|----|------|-------|--------|--------|
| T1 | S1, S2 | worker openmeteo-lib | 09451a9 | done |
| T2 | S3, S4 | worker openmeteo-routes + parent uv test update | 231eceb | done |
| T3 | S5 | parent verification + real HTTP smoke | — | done |
| T4 | S5 | native review | — | pending |

## Log

### L1 — user (original request)

> Este es un proyecto que desarrolle hace un tiempo atrás. Podrias revisarlo, ver que cosas mejorar, corregir y que features implementar. Son proyectos que destaco en mi CV.

### L2 — user

> Hay un problema API ya no me deja hacer mas llamadas entonces ahora la pagina ya no muestra nada, que solución tenemos?

Diagnosis: all data endpoints returned upstream 401 Invalid API key (weather, forecast, air-quality, uv-index, search, tiles 502). Earlier in the session the same key returned 200. Not a 429 rate limit.

### L3 — user (choice)

> 2. Open-Meteo como proveedor principal

### L4 — decisions

- Branch `feat/openmeteo-provider` from `master` (d2ec375).
- Open-Meteo primary for weather/forecast/air quality/UV/search; OpenWeather only for map tiles when its key is valid.
- Existing tests for the OpenWeather mapper stay (that code remains for reference/tiles config); new mapper gets its own tests.
- Task size: large (new external provider integration, 5 routes, mapper); two workers in sequence because routes depend on the lib interface.

### L5 — verification evidence (parent, T3)

- `npm test`: 14 test files, 152 tests passed.
- `npm run lint`: exit 0; `npm run typecheck`: exit 0; `npm run build`: exit 0.
- Real HTTP smoke against `next dev` (Open-Meteo needs no key): home 200; `/api/weather` 200 (Santiago, 28°, nublado, humidity 37, wind 9 km/h, tz -10800); `/api/forecast?name=Santiago&country=CL` 200 (hourly[0] "Ahora", 5 daily entries with HOY); `/api/air-quality` 200 (us_aqi 65 BUENA, Ozono); `/api/uv-index` 200 (7.3 Alto, max 8, isApproximation false); `/api/search?q=Santiago` 200 (Santiago de Chile); `/api/tiles/temp_new/2/1/1` 502 cleanly without a valid OWM key.
- `tests/uv.test.ts` updated by the parent: pure `calculateApproximateUV` tests kept; route tests now mock `OpenMeteoService.forecast` and assert `isApproximation: false` plus the 500 error path.

### L6 — commit slice boundary

Open-Meteo authored change: 2 commits `09451a9`, `231eceb` (plus this docs commit) on `feat/openmeteo-provider` (~2390 authored lines including the mapper and tests).
