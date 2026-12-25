# PLAN_RENDIMIENTO — MCM App y MCM Cantoral

> **Estado: ⏸️ EN PAUSA (2026-12-25).** Solo hay mediciones y una auditoría de
> código. **No se ha cambiado nada de las apps.** Vale para los dos repos:
> `mcmapp` (`mcm-app/`) y `mcmcantoral` (raíz).

## 1. Punto de partida (medido)

`npx expo export -p <ios|web> --source-maps`, con `mcmapp` @ `ad5b578` y
`mcmcantoral` @ `eefa981`. Bytes tal cual, sin comprimir salvo que se diga.

| Qué                                    | MCM App           | Cantoral          |
| -------------------------------------- | ----------------- | ----------------- |
| Bundle iOS (Hermes)                    | 17.553.396        | 12.747.968        |
| Export iOS entero, sin source maps     | 21 MB             | 14 MB             |
| Web `__common` (se carga en toda ruta) | 7.401.934         | 5.053.730         |
| Web `__common` con gzip                | 1.930.007         | 1.287.620         |
| Web `entry`                            | 1.321.637         | 1.300.185         |
| Export web entero, sin source maps     | 32 MB             | 11 MB             |

No medido: Android, tiempo de arranque (ni web ni móvil) ni nada en un
dispositivo real.

**Qué pesa en `__common` (KB, según el source map):**

- Las dos: reanimated 637, heroui-native ~505, `utils/songSheetAbcjs.ts` 445,
  chordsheetjs 395, gesture-handler 283, Firebase database + auth 289,
  react-native-audio-api 111.
- Solo MCM App: zod 497, react-native-calendars 108, lodash 103, moment 61.

**Pistas de tamaño, sin probar:** cargar `songSheetAbcjs` y chordsheetjs solo
al abrir una canción; `inlineRequires` está en `false` en la configuración de
Metro de Expo (mirar si adelanta el arranque, vigilando el orden de los
efectos de importar); `/letra`, la página del público, carga también `__common`.

## 2. Hallazgos por leer el código (sin medir en dispositivo)

Salen de una auditoría automática: **confirma cada uno en el código antes de
tocarlo**. (A = MCM App, C = Cantoral.) El catálogo semilla tiene 321 canciones.

### Pequeños y de poco riesgo (empezar por aquí)

1. **Cada fila de canción lee AsyncStorage y se pinta dos veces** (A + C):
   `components/SongListItem.tsx` (y `playlist/PlaylistRow.tsx` en A) →
   `useChoirHistory` → `useMyChoir`, sin caché compartida. Arreglo: un valor de
   módulo con `useSyncExternalStore`, respetando `touchedRef`.
2. **Un catálogo rechazado se vuelve a bajar** (C): `services/catalog/store.ts`,
   `doRefresh` no mira `rejectedSongsAt`. 462 KB cada vez.
3. **Una descarga de catálogo que caduca se pide otra vez sin cancelar la
   anterior** (C): 20 s y 3 reintentos; con mala red, hasta ~1,85 MB. Arreglo:
   más margen para `/data` y no reintentar con una petición en curso.
4. **Comprobación de OTA en cada vuelta a la app** (A + C): `useOTAUpdate.ts`.
   Saltarla si la última buena fue hace menos de 10-15 min.
5. **Las lecturas del día se piden dos veces en Contigo** (A):
   `useDailyReadings`, montado dos veces en `contigo/index.tsx`.
6. **`ChoirSheet` baja la sesión entera de cada coro** para la marca «en
   directo» (A): basta con `master` y `expiresAt`.
7. **`RepertorioScreen` no lo compila React Compiler** (C) por un `++count`
   dentro de un `.map`; además `findSong` recorre toda la lista por fila.

### Con más miga

8. **Latidos de presencia en el directo** (C, y A si se une): cada seguidor
   escribe cada 30 s y todos escuchan el nodo entero, así que todo el árbol del
   directo se repinta. Separar la presencia del valor principal de
   `LiveContext`; en A, quitarla antes de `setRemote`. Probar con dos aparatos.
9. **El historial de notificaciones se baja entero en cada arranque** (A):
   `services/pushNotificationService.ts`. `limitToLast(100)`, pero **antes** hay
   que desplegar `.indexOn: ["createdAt"]`; y decidir qué pasa con las antiguas.
10. **Cambiar una canción baja el catálogo entero** (A ~474 KB, C ~462 KB):
    publicar un hash por categoría y leer solo las cambiadas. Toca también a
    quien publica (`mcmapp-cantoral`).
11. **Área técnica** (C): `MapeoScreen` repinta todos los canales e
    `InventarioPickerSheet` no virtualiza. Solo si las listas reales son largas.

### Mirado y bien: no tocar

Las listas de canciones ya usan FlatList con búsqueda precalculada; no añadir
`getItemLayout` (los títulos parten en varias líneas). `useFirebaseData` mira
`updatedAt` antes de bajar. Calendarios, Comunica y la página de letra ya van
con caché o escuchan nodos pequeños.

## 3. Para retomar

1. Actualizar con `main` y repetir la tabla de §1 si ha cambiado mucho.
2. Medir el arranque web con Playwright (CPU y red frenadas) antes de tocarlo.
3. Una PR pequeña por punto, con su antes y después.
