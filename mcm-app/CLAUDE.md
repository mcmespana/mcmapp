# CLAUDE.md — MCM App (Expo/React Native)

> Referencia técnica para agentes IA. Léelo completo antes de hacer cambios.

## Resumen del proyecto

MCM App es la aplicación de MCM España (Movimiento Consolación para el Mundo). Proporciona cantoral/cancionero con acordes, calendario de eventos, fotos, grupos, reflexiones, materiales, juego Wordle y notificaciones push.

**Stack:** Expo 58 · React Native 0.88 · React 19.3 · TypeScript · Firebase Realtime Database · **heroui-native** · ChordSheetJS

## Comandos de desarrollo

```bash
# Desde mcm-app/
npm start              # Servidor de desarrollo (escáner QR)
npm run web            # App en navegador
npm run android        # App en Android
npm run ios            # App en iOS
npm run lint           # ESLint
npm run format         # oxfmt (.oxfmtrc.json; sustituye a Prettier)
npm test               # Jest (suite completa en __tests__/)
npm run typecheck:tests # Typecheck incluyendo __tests__ (tsconfig.test.json)
npm run build:panuelo  # Regenera el visor 3D del pañuelo (tras tocar panuelo-3d/)
npx tsc --noEmit       # Verificar tipos TypeScript
```

## OTA vs Build de tienda

Los OTA updates (EAS Update) solo envían el **bundle JS** — no incluyen código nativo. Si añades un paquete con módulos nativos (`expo-*`, `react-native-*` con carpeta `ios/` o `android/`) y haces OTA, **la app crashea** porque el binario instalado no tiene ese módulo.

**Esto es una restricción de despliegue, NO un argumento en contra de un cambio.** No uses "no es OTA" como riesgo, contra ni motivo para descartar una librería o una feature: el cambio entra igual y se queda esperando al siguiente build nativo. Quien decide si eso viene mal es el usuario.

Cuando añadas un paquete nativo:

1. Añade `[skip-ota]` al mensaje del commit → el workflow `ota-production.yml` se salta automáticamente
2. Cierra la respuesta con **una sola línea al final**, sin párrafos ni avisos repetidos:
   ```
   OTA: ❌ — requiere build nativo (paquetes: [lista]). Commit con [skip-ota].
   ```
   Y cuando el cambio es solo JS: `OTA: ✅ — solo JS.`
3. Comando para el build: `npm run eas:build -- --profile production`

En `workflow_dispatch` manual la OTA siempre corre independientemente del flag.

---

### Builds EAS (IMPORTANTE)

**NUNCA uses `npx eas-cli build` directamente.** Usa siempre los scripts npm que limpian los symlinks de skills de Claude Code (`.agent/`, `.agents/`) antes de comprimir. Sin esto, EAS falla en Windows con error `EPERM: operation not permitted, symlink`.

```bash
# Desde mcm-app/
npm run eas:build:ios -- --profile development    # Build iOS development (instalar en dispositivo)
npm run eas:build:ios -- --profile production      # Build iOS producción (App Store)
npm run eas:build:android -- --profile development # Build Android development
npm run eas:build:android -- --profile production  # Build Android producción (Play Store)
npm run eas:build -- --profile production          # Build ambas plataformas
```

**Perfiles disponibles en `eas.json`:**

- `development` — Dev client, distribución interna (instalar en dispositivo físico)
- `preview` — Build de preview, APK en Android
- `production` — Build de producción (App Store / Play Store)
- `development-simulator` — Dev client para simulador iOS

## Estructura de archivos

Una frase por carpeta, no fichero a fichero: la lista exhaustiva se quedaba
vieja en semanas. Para saber qué hay, `ls` y `git grep`.

```
app/                            # Rutas (expo-router). Una pantalla por fichero
├── _layout.tsx                 # Root layout: AppProviders + Stack navigator
├── +native-intent.ts           # Reescribe enlaces entrantes (universal links, custom scheme)
├── +html.tsx / +not-found.tsx  # Template HTML web / 404
├── (tabs)/                     # Tabs: _layout.tsx + (inicio)/ (Home), cancionero/, contigo/,
│                               #   comunica/ (puerta nativa/legado, docs/planes/area-nativa/),
│                               #   calendario, fotos, mas, visitapapa (oculta)
├── screens/                    # Pantallas "de contenido" que montan las rutas y los
│                               #   stacks internos (cantoral, Más, eventos, evaluación…)
├── onboarding.tsx              # Perfil + delegación (primer arranque)
├── carismochito.tsx            # Colección del modo Carismochito
├── panuelo.tsx                 # El pañuelo virtual en 3D (solo desde el Laboratorio Alpha)
├── coro.tsx / playlist.tsx     # Coro compartido y playlists compartidas (enlaces)
├── encuesta/[id].tsx           # Encuesta por id
├── evaluacion-app.tsx          # Evaluación de la app
├── notifications/              # Bandeja: _layout, index (lista) y [id] (detalle)
└── wordle.tsx                  # Wordle (congelado, ver "Notas importantes")

components/                     # Componentes sueltos (modales, sheets, banners, Song*…)
├── ui/                         # Primitivas de la app: PressableScale, EmptyState,
│                               #   AppTextField, AppPrimaryButton, SegmentedControl,
│                               #   IconSymbol, Glass*, ScreenHero, TabScreenWrapper…
│                               #   (catálogo y reglas en design.md)
└── {calendar,contigo,evaluation,grupos,home,mas,materiales,medallas,
     notifications,playlist,preview-channel,song-editor,song-media,
     song-onboarding,song-sheet,song-tags,tabs}/
                                # Subcomponentes de cada área (tabs/ = las tres
                                #   implementaciones de la barra, ver TABS_MAINTENANCE.md)

contexts/                       # Estado global (React Context, NO Redux): perfil,
                                #   ajustes, auth, notificaciones, playlist, Contigo,
                                #   Carismochito, coro, OTA, versión mínima…
hooks/                          # Hooks. CLAVE: useFirebaseData.ts (fetch con caché offline)
constants/                      # Tokens (colors, spacing, typography, uiStyles,
                                #   animations…) y catálogos (tabsCatalog, profileCatalog…)
utils/                          # Lógica pura y sin UI: songSheet*, chordNotation,
                                #   icsParser, resolveProfileConfig, logger, haptics…
services/                       # Escrituras y servicios con Firebase (firebaseWrites,
                                #   coro, playlists en la nube, push)
notifications/                  # Handler global y registro de push (.ts nativo / .web.ts)
types/                          # Tipos compartidos (perfiles, notificaciones, media)
styles/                         # CSS módulo de Comunica (web)

__tests__/                      # Jest: una suite por unidad o guardarraíl (ver el dir.)
__mocks__/                      # Mocks de Firebase, AsyncStorage y expo-network
assets/                         # Imágenes, iconos de tabs/app, JSONs locales (calendario
                                #   litúrgico, wordle)
firebase-seed/                  # JSON de ejemplo/seed de los nodos de Firebase
functions/                      # Cloud Functions (precacheo de calendarios ICS)
modules/ plugins/ targets/ patches/
                                # Código nativo propio: módulo highlight-menu, plugin y
                                #   target de la extensión de notificaciones, patch de tabs
panuelo-3d/                     # Visor 3D del pañuelo virtual (three.js). NO lo empaqueta
                                #   Metro: `npm run build:panuelo` lo deja en generated/ (commiteado)
                                #   y la app lo mete en un WebView. Ver PANUELO.md
scripts/                        # Generadores (iconos de tabs/app, bundle de hoja,
                                #   ventana litúrgica, visor del pañuelo)
public/                         # Web: manifest PWA, service worker, iconos
```

## Arquitectura de navegación

```
RootLayout (Stack)
├── (tabs) ← Bottom Tabs
│   ├── (inicio)/ (Home)       ← Stack propio: cabecera nativa + grid de botones
│   ├── cancionero/            ← Stack: index (Categorías) → categoria → cancion → pantalla-completa (+ seleccion)
│   ├── contigo                ← Acompañamiento y oración
│   ├── comunica/              ← Área privada nativa (la de todos; la WebView del plugin, deprecada, solo con `comunicaNativa: off`)
│   ├── calendario/            ← Eventos ICS (carpeta con _layout)
│   ├── fotos/                 ← Galería (carpeta con _layout)
│   ├── visitapapa/            ← Stack del evento (oculto mientras esté archivado)
│   └── mas/                   ← Stack: index (MasHome) → fotos, calendario, evento, horario…
├── wordle                     ← Juego
└── notifications/             ← Bandeja: lista + detalle [id]
```

**Los stacks de una pestaña son CARPETAS de rutas** (`_layout.tsx` con `Stack` de
expo-router + un fichero por pantalla, que re-exporta la de `app/screens/`).
Con expo-router 58 el estado de navegación sale de los ficheros: **no se monta
`createNativeStackNavigator` en `app/`** (lo prohíbe `__tests__/router/`). Los
params de ruta son texto, nunca objetos. Los nombres de pantalla de siempre
(`'Horario'`, `'Fotos'`…) se traducen a rutas en `utils/eventRoutes.ts`.
`renderEventScreens()` devuelve un array de `Stack.Screen`: el `Stack` no aplana
fragmentos. La migración a Expo 58 está hecha (PR #353, 2026-10-31); el detalle, en el CHANGELOG del 2026-10-31.

**Una canción viaja por la ruta como texto**: `filename` (+ `list`,
`currentIndex`, `source`, `firebaseCategory`). La pantalla la lee de la lista
con la que se abrió (almacén en memoria, `utils/songNavList.ts`) o del
catálogo (`hooks/useRouteSong.ts`). Para abrir una pantalla del cantoral:
`openCantoral('SongDetail', songRouteParams({...}))`
(`utils/cantoralNavigation.ts`); nunca la canción entera en los params.

**`app/+html.tsx` tiene que pintar `headNodes` y `bodyNodes`**
(`useServerDocumentContext`): en Expo 58 el export ya no mete el JS en el HTML
por su cuenta, y sin ellos la web sale en blanco
(`__tests__/htmlTemplateAssets.test.tsx`).

**Tabs — tres implementaciones (ver `docs/desarrollo/TABS_MAINTENANCE.md`):**

- **iOS y Android**: barra flotante nativa `CompactTabBar`
  (`expo-native-compact-tabs`), que al compactarse con el scroll mantiene todos
  los iconos visibles. iOS usa `NativeTabs` de navegador con la barra del
  sistema oculta; Android usa `Tabs` con `tabBar={() => null}` (así conserva los
  headers, que salen de las options de cada `Tabs.Screen`)
- **Web**: `Tabs` tradicionales de expo-router, sin cambios
- Config centralizada en `TABS_CONFIG` (`constants/tabsCatalog.ts`); el **orden
  de la barra** lo da ese array, NO la lista `tabs` del perfil
- Iconos: PNGs en `assets/tab-icons/`, generados con `npm run icons:tabs` y
  registrados en `constants/tabIcons.ts` (la librería no admite SF Symbols)
- Qué tabs se ven: `hooks/useVisibleTabs.ts` = `tabs` del perfil resuelto menos
  el tab del evento en curso si está archivado (`status: 'archived'`)
- Caben 6 (`MAX_TAB_BAR_ITEMS`): `splitTabsForBar` deja los 5 primeros + "Más" y
  el resto se ve como tarjetas en `MasHomeScreen`
- **La barra FLOTA**: no ocupa layout. Cada pantalla de tab engancha su scroller
  con `components/tabs/useTabScroll.ts`, que da el `onScroll` del colapso y el
  `paddingBottom` que hay que reservar

## Sistema de Perfiles (reemplaza a los feature flags)

> Antiguo `constants/featureFlags.ts` + `FeatureFlagsContext` eliminado. Toda la visibilidad se configura ahora desde Firebase RTDB (`/profileConfig`).

### Piezas clave

```
firebase-seed/profileConfig.json     ← seed importable a Firebase + fuente del fallback
types/profileConfig.ts               ← ProfileType, ProfileBase, ResolvedProfileConfig, ...
constants/defaultProfileConfig.ts    ← fallback hardcoded (importa el JSON seed)
constants/profileCatalog.ts          ← KNOWN_TABS / HOME_BUTTONS / MAS_ITEMS / ALBUM_TAGS / NOTIFICATION_TOPICS
utils/resolveProfileConfig.ts        ← resolver puro + isAppVersionSupported
contexts/ProfileConfigContext.tsx    ← descarga /profileConfig con caché offline
hooks/useResolvedProfileConfig.ts    ← combina config + UserProfile → ResolvedProfileConfig
app/onboarding.tsx                   ← pantalla inicial (perfil + delegación)
components/MaintenanceScreen.tsx     ← bloqueo por mantenimiento
components/UpdateRequiredScreen.tsx  ← «hay versión nueva» (versión mínima; estricta o con «Ahora no» según minAppVersionSkips)
contexts/OTAContext.tsx              ← OTA: descarga en segundo plano y se aplica sola (overlay «un momentín», frases en constants/updatePhrases.ts)
```

### Uso en componentes

```tsx
const resolved = useResolvedProfileConfig();
// resolved.tabs, resolved.homeButtons, resolved.masItems,
// resolved.defaultCalendars, resolved.albumTags, resolved.notificationTopics,
// resolved.showNotificationsIcon, resolved.defaultTab, resolved.maintenanceMode, ...
```

### Cambios sin deploy

Edita `/profileConfig/data/*` en Firebase RTDB (desde `mcmpanel` o consola). Los cambios se aplican la próxima vez que se abre la app (patrón `useFirebaseData` con `updatedAt`).

### Añadir una nueva sección/tab

1. Implementar la pantalla/tab como siempre.
2. Añadir su ID a `constants/profileCatalog.ts` (KNOWN_TABS, KNOWN_HOME_BUTTONS, KNOWN_MAS_ITEMS según aplique).
3. Añadir el ID al perfil o perfiles que deban verlo en `firebase-seed/profileConfig.json` **y** en `/profileConfig/data/profiles/*` de Firebase.
4. Si es un tab/home button/más item nuevo, también añadirlo al catálogo visual correspondiente (`TABS_CONFIG`, `quickItems` en Home, `MAS_ITEM_CATALOG` en MasHomeScreen).

## Firebase

### Configuración

- Credenciales en `.env.local` (no commiteado), template en `.env.example`
- Todas las variables con prefijo `EXPO_PUBLIC_`
- Config en `constants/firebase.ts`, app inicializada en `utils/firebaseApp.ts`

### Estructura de la base de datos

```
Firebase Realtime Database
├── songs
│   ├── updatedAt: timestamp
│   └── data: { categorías con canciones en formato ChordPro }
├── albums
│   ├── updatedAt: timestamp
│   └── data: { álbumes }
├── calendars                  → { updatedAt, data }  (URLs de los .ics)
├── calendarEvents             ← precacheado por la Cloud Function cacheCalendarIcs
│   ├── meta: { updatedAt, checkedAt, hash, calendarIds }
│   └── data: { <calendarId>: { events: PortableEvent[] } }
└── jubileo
    ├── horario    → { updatedAt, data }
    ├── materiales → { updatedAt, data }  (contenido BBCode)
    ├── visitas    → { updatedAt, data }
    ├── profundiza → { updatedAt, data }  (contenido BBCode)
    ├── grupos     → { updatedAt, data }
    ├── contactos  → { updatedAt, data }
    ├── compartiendo → { updatedAt, data }  (reflexiones — lectura/escritura)
    └── calendarios  → { updatedAt, data }  (URLs de archivos ICS)
```

### Patrón de datos

Todo usa `useFirebaseData<T>(path, cacheKey, transform?)`. Con el nodo ya
parseado en la caché en memoria, el primer render ya trae los datos (sin
parpadeo de «Cargando…») y devuelve además `refresh()` para el pull-to-refresh:

1. Carga desde AsyncStorage (caché local)
2. Muestra datos cacheados inmediatamente
3. Consulta Firebase por `updatedAt`
4. Si cambió, descarga `data` y actualiza caché
   - **Excepción: las canciones y sus etiquetas** (`cacheKey` `songs` y
     `songTags`) se leen de la **web del editor** (`utils/webCatalog.ts`), por
     categorías: solo baja la que cambia. Firebase queda de reserva si no
     contesta. Contrato en `mcmapp-cantoral/docs/BASE_DE_DATOS.md`
   - Una canción **no se busca solo por su fichero**: lleva el número y cambia
     al reordenar. `utils/songRef.ts` (`resolveSong`)
5. Escrituras: las de UI pasan por `services/firebaseWrites.ts`
   (`pushWithRetry`/`setWithRetry`, con reintento) — feedback, reportes de
   fallos, sugerencias de canción, evaluaciones, encuestas, reflexiones y
   ediciones del cantoral. Coro, playlists compartidas y push tienen sus
   propios servicios dedicados (`choirSessionService.ts`,
   `cloudPlaylistService.ts`, `pushNotificationService.ts`)

## Colores de marca

`brand` es una paleta **cromática** (los colores del logo), no semántica: el
estado vive en `ToastColors` y `SwipeColors`. Si un token de marca se llama
como un estado, se acaba usando por su nombre y pintando lo que no es — pasó
con `success`/`warning`/`danger` y hay un test que ya no lo permite
(`__tests__/designTokens.test.ts`).

```typescript
primary: '#253883'; // Azul oscuro (fondo principal)
secondary: '#95d2f2'; // Azul claro
accent: '#E15C62'; // Rojo MIC — acento institucional
info: '#31AADF'; // Celeste
green: '#A3BD31'; // Verde COM
yellow: '#FCD200'; // Amarillo COM
purple: '#9D1E74'; // Morado LC
```

Roles por modo en `Colors.light`/`Colors.dark`, resueltos con
`themeColors(isDark)`: `text`, `textSecondary`, `textMuted`, `link`,
`background`, `backgroundSunken`, `card`, `separator`, `icon`. **No hay un
nivel por encima de `text`**: `textStrong` existió y se borró (2026-09-09)
porque era más claro que el cuerpo en los dos modos; los títulos se
distinguen por tamaño y peso, como en iOS.
Además: `SystemGray` (paleta cruda de Apple), `LiturgicalColors`,
`HighlightColors`, `CarismoColors`, `StateColors`.

**Las reglas de uso están en `design.md`** (raíz del monorepo); el inventario
completo, en `docs/desarrollo/DESIGN.md`.

## Convenciones de código

- **TypeScript** estricto con path alias `@/`
- **oxfmt** (formato compatible con Prettier, `.oxfmtrc.json`): comillas simples, trailing commas, 80 chars, punto y coma. `npm run lint` lo comprueba al final
- **ESLint**: config de Expo (+ `eslint-config-prettier`, que solo apaga las reglas de estilo)
- **Componentes**: funciones con export default, StyleSheet al final del archivo
- **Nombres**: PascalCase componentes, camelCase hooks/utils, kebab-case archivos de assets
- **Importaciones**: usar `@/` siempre, no rutas relativas largas
- **Plataforma**: usar `Platform.OS` para diferencias, archivos `.ios.tsx` para componentes iOS-only
- **Tamaño de archivo**: el techo son **1.000 líneas** (ESLint avisa con `max-lines`); a partir de **1.500** hay que trocear de verdad — extraer subcomponentes a `components/<área>/` y la lógica a un hook `use<Pantalla>.ts` **ANTES** de añadir la feature. Umbrales subidos desde 400/600 el 2026-08-08: con agentes de IA leyendo el código, un archivo largo pero coherente cuesta menos que la misma lógica repartida en seis ficheros que hay que reconstruir mentalmente. Los gigantes que ya hay **se quedan**: no hace falta trocearlos por tamaño.
- **Tests con DOM real (jsdom):** se llaman `*.dom.test.ts` y corren en el proyecto `dom` de `jest.config.js`, sin React Native (el setup de RN redefine `window` y revienta en jsdom). El resto va en el proyecto `native`.
- **Logging**: nunca `console.*` (ESLint lo bloquea como error). Usar el logger central `@/utils/logger` (`logger.debug/info/warn/error`).
- **Una regla que se puede romper sin enterarse va en un test, no en un documento.** Este código lo edita siempre una IA, y una IA puede no leer un párrafo — pero no puede ignorar un test en rojo. El modelo es `__tests__/tabsLayoutWebSafety.test.ts`: no comprueba una función, comprueba que **nadie vuelva a importar** el módulo nativo de tabs en el grafo de web (el fallo real solo se veía al desplegar). Cuando algo se rompa por no saber una regla, el arreglo correcto no es ampliar este archivo: es un test-guardarraíl que falle solo. Razonamiento completo en `docs/planes/PLAN_CALIDAD.md` §0.

## Patrones comunes

### Añadir nuevo tab

1. Crear la CARPETA `app/(tabs)/nuevoTab/` con un `_layout.tsx` que monte un
   `<Stack>` y un `index.tsx` — **imprescindible**: sin la ruta, meter el ID en
   `TABS_CONFIG`/`tabs` no muestra nada (le pasaba a `comunica`), y sin pila no
   hay cabecera nativa ni `Stack.Toolbar` (lo comprueba
   `__tests__/router/tabsHaveOwnStack.test.ts`). Inicio es el caso especial: su id
   es `index` pero vive en el grupo `(inicio)/`; `routeNameForTab`
   (`utils/tabRoutes.ts`) traduce el id al nombre de ruta
2. Añadir objeto a `TABS_CONFIG` en `constants/tabsCatalog.ts`, en la posición
   que deba ocupar en la barra (ese array define el orden), y generar su icono
   PNG (`npm run icons:tabs`) registrándolo en `constants/tabIcons.ts`
3. Añadir el ID a `KNOWN_TABS` en `constants/profileCatalog.ts`
4. Añadir el ID a `profiles.*.tabs` en `firebase-seed/profileConfig.json` y en `/profileConfig` en Firebase
5. Definir color en `TabHeaderColors` si aplica (en `constants/colors.ts`)
6. Usar `TabScreenWrapper` en el componente del tab y enganchar su scroller con
   `useTabScroll` / `useTabListScroll` (la barra flota: sin eso tapa el final)
7. Documentar en CHANGELOG.md

### Añadir pantalla nueva

1. Crear en `app/screens/NombreScreen.tsx`
2. Añadir a la navegación correspondiente (tabs layout o root layout)
3. Usar `@/` para importaciones

### Fetch de datos Firebase

```typescript
const { data, loading, offline, hidden, refresh } = useFirebaseData<TipoData>(
  'ruta/firebase',
  'clave-cache',
  funcionTransformOptional,
);
// `refresh()` revalida por `updatedAt` (pull-to-refresh); nunca rechaza.
```

## Documentación de cambios

**Agentes: documentad cambios importantes en `CHANGELOG.md`**

Formato de entrada: `## YYYY-MM-DD HH:MM — Título` (incluid **siempre la hora**,
24h España — con varios cambios el mismo día es la única forma de saber el
orden). Entrada nueva arriba del todo. Lo anterior a mayo de 2026 está
archivado en `docs/CHANGELOG-ARCHIVO.md` (raíz del monorepo).

Documentar SÍ:

- Nuevas pantallas o funcionalidades
- Cambios en navegación o visibilidad por perfil
- Nuevas dependencias o actualizaciones mayores
- Cambios en estructura de Firebase
- Fixes de bugs significativos
- Cambios de arquitectura

Documentar NO:

- Ajustes de estilo menores (colores, padding, márgenes)
- Correcciones de typos
- Refactors internos sin cambio funcional

## Archivos clave (referencia rápida)

| Qué necesitas             | Archivo                                                   |
| ------------------------- | --------------------------------------------------------- |
| Entry point               | `app/_layout.tsx`                                         |
| Configuración de tabs     | `app/(tabs)/_layout.tsx`                                  |
| Home screen               | `app/(tabs)/(inicio)/index.tsx`                           |
| Fallback de perfiles      | `constants/defaultProfileConfig.ts`                       |
| Catálogo de IDs conocidos | `constants/profileCatalog.ts`                             |
| Resolver de perfil        | `utils/resolveProfileConfig.ts`                           |
| Seed JSON de Firebase     | `firebase-seed/profileConfig.json`                        |
| Colores                   | `constants/colors.ts`                                     |
| Firebase config           | `constants/firebase.ts`                                   |
| Firebase app singleton    | `utils/firebaseApp.ts`                                    |
| Fetch de datos            | `hooks/useFirebaseData.ts`                                |
| Procesador de canciones   | `hooks/useSongProcessor.ts`                               |
| Hoja de canción (HTML)    | `utils/songSheet*.ts` + `utils/songDocument.ts`           |
| Parser de calendario      | `utils/icsParser.ts` (puro, compartido con las functions) |
| Hook de calendario        | `hooks/useCalendarEvents.ts`                              |
| BBCode → HTML             | `utils/formatText.ts`                                     |
| Notificaciones            | `notifications/` + `services/pushNotificationService.ts`  |
| Env vars template         | `.env.example`                                            |

## Identificadores de la app

- **iOS Bundle ID**: `com.familiaconsolacion.mcmapp`
- **Android Package**: `com.mcmespana.mcmapp`
- **Apple Team ID**: `5P53S6QB23`
- **EAS Project ID**: `aa9f2d3a-b74a-4169-bad4-e851015e30c6`
- **App version**: 2.8.0 (el cantoral se lee y se guarda en la web del editor, no en Firebase; pendiente de build de tienda). Antes, 2.7.1 (build de tienda del 2026-12-10: App Store Connect pide una versión mayor que la 2.7 publicada; trae la descarga de OTA en segundo plano). La 2.7.0 (Live Activities + audio en segundo plano; `native/2.7.0` mergeada en `main` el 2026-12-03) y la 2.6.0 (2026-11-25) son las anteriores
- **Runtime version**: 2.8.0 (sube con la versión: va en build nativa y las 2.7.1 se quedan con lo último que se les publique). La 2.7.1 (subió con la 2.7.1 porque la 2.7.1 actualiza paquetes nativos —`react-native` 0.88.2, `react-native-screens` 4.31, `expo` 58.1.2—: la 2.7.0 deja de recibir OTAs nuevas, decisión del usuario del 2026-12-10. La 2.7.0 subió porque cambiaron módulos nativos —`expo-widgets`, `heroui-native` 1.1 con TrueSheet, audio en segundo plano—, y las 2.6.x se quedaron sin OTAs)

## HeroUI Native — UI Library

La app usa **heroui-native v1.1.x** (ver `package.json`) (reemplaza react-native-paper desde marzo 2026). Es una biblioteca de componentes React Native construida sobre **Uniwind** (Tailwind CSS v4 para RN).

> Para consultar la API de un componente de HeroUI Native, usa el servidor MCP
> `heroui-native` (ver «MCP Server» más abajo). No hay docs locales versionadas
> ni skill instalado en el repo.

### Configuración básica

```tsx
// app/_layout.tsx — jerarquía de providers OBLIGATORIA
<GestureHandlerRootView style={{ flex: 1 }}>
  <SafeAreaProvider>
    <HeroUINativeProvider>{/* tu app */}</HeroUINativeProvider>
  </SafeAreaProvider>
</GestureHandlerRootView>
```

**global.css** (Tailwind v4 entry point): importa `tailwindcss`, `uniwind` y
`heroui-native/styles`, y declara los `@theme` de la app. Ver el fichero.

**metro.config.js** extendido con `withUniwindConfig`.

### 37 componentes disponibles

| Categoría       | Componentes                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Botones**     | `Button`, `CloseButton`, `LinkButton`                                                                                                                               |
| **Formularios** | `TextField`, `TextArea`, `Input`, `InputGroup`, `InputOTP`, `SearchField`, `Select`, `Checkbox`, `RadioGroup`, `ControlField`, `Label`, `Description`, `FieldError` |
| **Layout**      | `Card`, `Separator`, `Surface`                                                                                                                                      |
| **Feedback**    | `Alert`, `Spinner`, `Skeleton`, `SkeletonGroup`                                                                                                                     |
| **Navegación**  | `Accordion`, `ListGroup`, `Tabs`                                                                                                                                    |
| **Overlays**    | `Toast` (vía `useToast`), `Dialog`, `BottomSheet`, `Popover`                                                                                                        |
| **Media**       | `Avatar`                                                                                                                                                            |
| **Controles**   | `Switch`, `Slider`                                                                                                                                                  |
| **Colecciones** | `Menu`, `TagGroup`                                                                                                                                                  |
| **Utilidades**  | `PressableFeedback`, `ScrollShadow`                                                                                                                                 |
| **Data**        | `Chip`                                                                                                                                                              |

### Patrones clave

**Compound components** (todos usan esta estructura):

```tsx
<Card>
  <Card.Header>…</Card.Header> {/* opcional */}
  <Card.Body>…</Card.Body> {/* contenido principal */}
  <Card.Footer>…</Card.Footer> {/* opcional */}
</Card>
```

**Toast** (imperativo, NO estado):

```tsx
const { toast } = useToast(); // requiere estar dentro de HeroUINativeProvider
toast.show({ variant: 'success', label: 'Mensaje' });
toast.show({
  variant: 'danger',
  label: 'Error',
  actionLabel: 'Cerrar',
  onActionPress: ({ hide }) => hide(),
});
```

**Button** (variantes semánticas):

```tsx
<Button variant="primary" onPress={...}>
  <Button.Label>Texto</Button.Label>
</Button>
// Variantes: primary | secondary | tertiary | danger | danger-soft | ghost | outline
```

**TextField** (reemplaza TextInput de Paper con floating label):

```tsx
<TextField>
  <TextField.Label>Título</TextField.Label>
  <TextField.Input value={val} onChangeText={setVal} />
  <TextField.Description>Ayuda</TextField.Description>
</TextField>
```

**Hojas inferiores: usa SIEMPRE `components/BottomSheet`** (`visible` +
`onClose`, como siempre). Desde la 2.7.0 es por dentro el `BottomSheet` de
heroui 1.1, que es la hoja NATIVA del sistema (`@lodev09/react-native-true-sheet`,
módulo nativo): el arrastre, el teclado, la zona segura y el ancho en pantalla
ancha los pone el sistema. Si la hoja scrollea, el scroll es
`SheetScrollView` (exportado por la propia hoja), no `ScrollView`: así
TrueSheet conoce el `scrollableRef` (lo vigila
`__tests__/sheetScrollViewGuard.test.ts`). El contenido solo se monta mientras
la hoja está abierta o cerrándose. `onCloseComplete` llega una sola vez al
acabar de cerrarse (para abrir otra cosa detrás). No uses el `BottomSheet` de
heroui a pelo.

> ⚠️ heroui 1.1.1 necesita `patches/heroui-native+1.1.1.patch` para no tumbar
> la web (`Platform.constants` no existe en react-native-web; test
> `herouiWebPlatformConstants`). En web las clases BEM de heroui no se aplican:
> el padding de la hoja va por `style`.

**Accordion** (custom en esta app — ver ProfundizaScreen.tsx):

```tsx
// Usamos un accordion propio (`AccordionSection`): PressableFeedback + useState
// en vez del Accordion de HeroUI, para controlar el estilo de los items con
// color dinámico
```

**Avatar** (reemplaza Avatar.Text de Paper):

```tsx
<Avatar>
  <Avatar.Fallback name="Juan García" /> {/* genera iniciales */}
</Avatar>
```

**Switch** (de heroui-native, no RN nativo):

```tsx
<Switch isSelected={val} onSelectedChange={setVal} />
```

> ⚠️ El callback es `onSelectedChange` (NO `onChange`). Además, dentro de
> Modales RN el Switch de heroui ha llegado a pintarse invisible (ver
> `ExportPdfModal`, que usa un toggle propio con StyleSheet por ese motivo) —
> verificar visualmente al usarlo en overlays.

**Chip**:

```tsx
<Chip variant="solid" color="success">
  Texto
</Chip>
```

### Theming con Taiwind/Uniwind

Los colores de tema se definen en `global.css` con variables CSS:

```css
@theme {
  --color-primary: hsl(228, 58%, 33%); /* #253883 */
  --color-success: hsl(73, 56%, 46%); /* #A3BD31 */
  /* etc. */
}
```

Acceder a colores en componentes:

```tsx
import { useThemeColor } from 'heroui-native';
const accent = useThemeColor('accent');
```

### MCP Server

Configurado en `.mcp.json`:

```json
{
  "mcpServers": {
    "heroui-native": {
      "command": "npx",
      "args": ["-y", "@heroui/native-mcp@latest"]
    }
  }
}
```

Para activar en Claude Code: `claude mcp add heroui-native -- npx -y @heroui/native-mcp@latest`

## Notas importantes

- `ReportBugsModal.tsx` es usado por `SongControls.tsx` — NO eliminar (las variantes *Fixed, *New, \*Simple ya fueron eliminadas)
- `ErrorBoundary.tsx` envuelve toda la app en `_layout.tsx`
- Splash screen: el splash nativo lo retiene y lo suelta `utils/splashGate.ts` (`holdSplash` a nivel de módulo en `app/_layout.tsx`, `releaseSplash` cuando hay algo que pintar; temporizador de seguridad de 3 s para no colgar la app). `HelloWave` (🌐, 600 ms) solo sale en el primer arranque de la vida de la app
- Sistema de Perfiles: reemplaza al viejo `featureFlags.ts`. Ver `types/profileConfig.ts` + `utils/resolveProfileConfig.ts`
- Sistema de notificaciones push: ver `docs/funcionalidades/NOTIFICACIONES.md` en la raíz del monorepo
- **Wordle:** `app/screens/WordleScreen.tsx` y `app/wordle.tsx` no tienen uso activo, pero **se conservan a propósito** como código de referencia para recuperar el Wordle algún día. NO eliminar, NO refactorizar, NO añadirle funcionalidades hasta que se decida reactivarlo.
- **Haptics:** `utils/haptics.ts` centraliza todo el feedback háptico. Usar las funciones semánticas de `h` (h.tap, h.add, h.remove, h.select, h.toggle, h.formSuccess…) en lugar de llamar a expo-haptics directamente.
- **Etiquetas del cantoral:** directiva custom `{tags: a, b, c}` + catálogo opcional en `songs/tags`. Modelo puro en `utils/songTags.ts`, índice en `hooks/useSongTags.ts`, UI en `components/song-tags/` y categoría virtual `__TAG__:<slug>` en `SongListScreen`. El botón del header **solo aparece si hay canciones etiquetadas**. Ver `docs/funcionalidades/ETIQUETAS.md` (raíz del monorepo).
- **Pañuelo virtual:** el visor 3D (`panuelo-3d/`) se empaqueta aparte con esbuild y se commitea (`panuelo-3d/generated/viewer.bundle.json`). **Si tocas `panuelo-3d/src/`, `constants/panueloGlyphs.ts`, `utils/panueloPlacement.ts`, `types/panuelo.ts` o `PanueloColors`, lanza `npm run build:panuelo`** — si no, `__tests__/panueloViewerBundle.test.ts` se pone en rojo. `three` es solo `devDependency`: no puede importarse desde `app/`, `components/`, `hooks/` ni `utils/`. Ver `docs/funcionalidades/PANUELO.md` (raíz del monorepo).
- **Arreglos del cantoral:** directiva custom `{arr: texto}` para anotaciones de arreglo (render sutil alineado a la derecha, toggle ON-por-canción). Lógica en `utils/arrangements.ts`; ver `docs/funcionalidades/ARREGLOS.md` (raíz del monorepo) para sintaxis, comportamiento y el prompt del generador de ChordPro.
