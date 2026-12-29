# Zonda — Weather Dashboard

Aplicación web de clima en tiempo real, construida con Next.js 16 y conectada a la API de OpenWeatherMap. Diseñada con un enfoque editorial y minimalista.

## Vistas

| Ruta | Descripción |
|------|-------------|
| `/` | Dashboard principal con temperatura actual, pronóstico por hora, mapa y ciclo solar |
| `/pronostico` | Pronóstico extendido de 5 días con gráfico de temperatura |
| `/mapa` | Mapa interactivo fullscreen con capas de precipitación, viento, temperatura y nubes |
| `/alertas` | Alertas meteorológicas derivadas, calidad del aire, índice UV y consejos de salud |

## Stack

- **Framework:** Next.js 16 (App Router) + React 19
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS v4
- **Mapas:** Leaflet + React-Leaflet
- **API:** OpenWeatherMap (clima actual, pronóstico 5 días, calidad del aire, geocoding)

## Funcionalidades

- Geolocalización automática en la primera visita
- Buscador de ciudades con autocompletado
- Toggle de unidad de temperatura °C / °F, aplicado de forma consistente en todas las vistas
- Favoritos: guarda ciudades en `localStorage` y accede a ellas desde la barra de navegación
- Enlace compartible: la ubicación seleccionada se sincroniza con la URL (`?lat=…&lon=…&name=…`) y un botón permite copiar el enlace
- Tema claro / oscuro / sistema, persistente y sin destello al cargar
- PWA instalable: manifiesto, service worker con caché offline y página `/offline`
- Caché server-side de 5 minutos para reducir llamadas a la API
- Persistencia de ubicación y preferencias en `localStorage`
- Diseño responsive con menú hamburguesa en mobile
- Transiciones de página con fade-in

## Configuración

Crea un archivo `.env.local` en la raíz del proyecto con las siguientes variables:

```env
OPENWEATHER_API_KEY=tu_api_key
NEXT_PUBLIC_DEFAULT_LAT=-33.4489
NEXT_PUBLIC_DEFAULT_LON=-70.6693
CACHE_TTL_MINUTES=5
```

`OPENWEATHER_API_KEY` es una variable **solo de servidor**: se usa en las rutas API y en el proxy de tiles `/api/tiles`, y nunca se expone al cliente. No la prefijes con `NEXT_PUBLIC_`.

Puedes obtener una API key gratuita en [openweathermap.org](https://openweathermap.org/api).

## Instalación y uso

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Lint (ESLint sin warnings)
npm run lint

# Chequeo de tipos (TypeScript)
npm run typecheck

# Tests (Vitest)
npm test

# Build de producción
npm run build
npm start
```

La app estará disponible en [http://localhost:3000](http://localhost:3000).

## Tests y CI

Comandos locales:

```bash
npm test        # Tests unitarios y de componentes con Vitest
npm run lint    # ESLint sin warnings permitidos
npm run typecheck # Chequeo de tipos con TypeScript
```

El workflow de CI (`.github/workflows/ci.yml`) se ejecuta en cada push a `master` y en cada pull request. Corre sobre Ubuntu con Node 24 y ejecuta, en este orden: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
