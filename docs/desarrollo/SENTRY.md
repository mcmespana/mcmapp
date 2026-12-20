# Sentry: qué llega, cómo se agrupa y qué hay pendiente

> Proyecto: organización `mcm-developers`, proyecto `mcmapp` (sentry.io).
> Código: `mcm-app/utils/sentry.ts` (arranque) + `mcm-app/utils/sentryFilter.ts`
> (filtro y agrupación, puro y testeado en `__tests__/sentryFilter.test.ts`).
> Montaje inicial y variables de la build: `BUILD_AGOSTO_2026.md` §2.2.

## La regla: a Sentry solo llegan fallos de la app

| Qué                                                                                                                                                                                                 | Adónde va                          | Cómo                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------- |
| Crashes nativos, excepciones sin capturar, `logger.error`                                                                                                                                           | **Issue**                          | automático / `logger.error`                         |
| Algo raro que no rompe pero hay que mirar (`logger.warn`): 403 de Comunica, 5xx…                                                                                                                    | **Issue** (nivel warning)          | `logger.warn`                                       |
| Lentitud: Comunica no contesta a tiempo, el splash se suelta por el tope de 3 s                                                                                                                     | **Logs** de Sentry (NO abre issue) | `logger.observe(mensaje, atributos)`                |
| El entorno: sin red (también en español/catalán, y `TimeoutError`/`AbortError` de un fetch con plazo), exp.host 5xx, FCM `TOO_MANY_REGISTRATIONS` / `SERVICE_NOT_AVAILABLE`, TLS de wifi con portal | **No se manda**                    | `isNoise` / `filterEvent` (`utils/sentryFilter.ts`) |
| `logger.debug/info/log`                                                                                                                                                                             | Nada (solo consola en desarrollo)  |                                                     |

Si un ruido nuevo llena Sentry, se añade su patrón en `utils/networkErrors.ts`
(`OFFLINE_PATTERNS` o `TRANSIENT_PATTERNS`) **con un test** con el mensaje
real, no se silencia el `logger` que lo manda.

## Títulos y agrupación

- **Los mensajes no llevan pila** (`attachStacktrace: false`). Con ella, Sentry
  titulaba los `logger.warn` con la función de arriba de la pila
  («anonymous», «useEffect$argument_0», «setReporter$argument_0.warn») y los
  partía por sitio en vez de por lo que dicen.
- **Se agrupan por el texto sin ids** (`groupingKey`): «403 GET
  /v1/sessions/:id/groups/:id/roll» es UNA issue aunque cambie la sesión.
- **Source maps de cada OTA.** `metro.config.js` usa `getSentryExpoConfig`,
  que mete un _debug ID_ en cada bundle, y los workflows `ota-preview.yml` y
  `ota-production.yml` suben el mapa de ESE bundle
  (`npx sentry-expo-upload-sourcemaps dist`). Los workflows exportan antes con
  `expo export --source-maps` y `eas update --skip-bundler --input-dir dist`
  publica esa misma carpeta (`eas update` solo no deja `dist`). Antes una OTA se desminificaba
  con el mapa de la build de tienda (mismo release) y las pilas salían con
  funciones de librerías que no tenían nada que ver (`culori`, `reanimated`).
  - Necesita el secret de GitHub **`SENTRY_AUTH_TOKEN`** (el mismo tipo de
    token que tiene EAS para las builds: _Settings → Developer Settings →
    Organization Tokens_ en Sentry). Sin él la OTA sale igual y el run deja un
    aviso amarillo.
  - Las issues viejas siguen con su título raro: se pueden resolver en bloque.

## Datos de personas

- `sendDefaultPii: false`.
- `scrubUrls` quita la query de toda URL en mensajes, excepciones y
  breadcrumbs. Motivo real (MCMAPP-G, nov. 2026): al fallar
  `Linking.openURL` con el formulario del CRM, llegaban a Sentry nombre,
  email, teléfono y DNI que iban en la query. **Esas issues viejas conviene
  borrarlas en Sentry** (no basta con resolverlas).
- Comunica manda solo la ruta sin ids (`routeOf`).

## Cómo mirar la lentitud (Logs)

En Sentry → **Explore → Logs**, o con el MCP `search_logs`:

- `message:"[comunica] lento"` — atributos `ruta`, `metodo`, `plazo_ms`
  (20 s lectura, 30 s escritura). Uno por ruta y móvil cada 10 min.
- `message:"[splash] soltado por el tope de seguridad"` — atributo `tope_ms`.

Ojo al leerlo: un «lento» puede ser el servidor **o** la cobertura del móvil
(la app no lo distingue). Si salen muchos a la vez de muchas personas, es el
servidor.

### Lo que se vio antes del cambio (Sentry, 7/11 → 4/12/2026)

Unos 75 plazos agotados en 30 días (cuando aún iban como issues), con ~25
personas distintas. Por ruta, aproximadamente:

| Ruta                                                   | Plazos agotados | Nota                                    |
| ------------------------------------------------------ | --------------- | --------------------------------------- |
| `GET /v1/me`                                           | ~21             | lo primero que se pide al abrir el área |
| `GET /v1/sessions/:id/groups/:id/roll`                 | ~8              | pasar lista                             |
| `GET /v1/me/profiles`                                  | ~8              |                                         |
| `POST /v1/auth/refresh`                                | ~7              | renovar sesión: si cuelga, todo espera  |
| `GET /v1/today`                                        | ~6              |                                         |
| `GET /v1/profiles/:id/calendar`                        | 3               |                                         |
| `GET /v1/me/monitor`                                   | 3               |                                         |
| otras (`groups`, `managed-events`, `auth/app-account`) | 1 c/u           |                                         |

Rachas: **29/11 de 08:40 a 13:15** (la más larga), 22/11 de 08:20 a 11:20,
14/11 por la tarde. Fallos 5xx de verdad solo dos, ambos `503 db_error`
(25/11 `GET /v1/today`, 27/11 `POST /v1/auth/app-account`). Encaja con
arranques en frío del middleware (Vercel) + CRM lento en hora punta de sábado
y domingo; está por confirmar con los logs de Vercel.

## Qué issue es de qué app

El proyecto `mcmapp` (región `https://de.sentry.io`) recibe **las dos apps**.
Se distinguen por el _release_:

| App          | iOS                                    | Android                       |
| ------------ | -------------------------------------- | ----------------------------- |
| MCM App      | `com.familiaconsolacion.mcmapp@…`      | `com.mcmespana.mcmapp@…`      |
| MCM Cantoral | `com.familiaconsolacion.mcmcantoral@…` | `com.mcmespana.mcmcantoral@…` |

Antes de resolver una issue, mira el release de sus eventos: las del
Cantoral las lleva el repo `mcmcantoral`.

## Errores reales abiertos (20/12/2026)

Triage del 20/12/2026: se resolvieron ~55 issues de MCM App que hoy ya no
llegarían (títulos de función de antes de `attachStacktrace: false`, plazos
agotados que ahora van a Logs, «sin red» y FCM que filtra `sentryFilter`) o que
ya estaban arregladas, cada una con su motivo en la actividad de la issue.
Quedan abiertas solo estas:

| Issue               | Qué                                                                                     | Estado                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MCMAPP-P            | Login con Google en Android: `DEVELOPER_ERROR` (5 personas en 2.6.0)                    | ⏳ Configuración, no código: falta la huella SHA-1 de la firma de Play. Ver `funcionalidades/LOGIN.md`. Sin eventos desde el 26/11                                                |
| MCMAPP-G            | `Unable to open URL` (App Store, Fotos)                                                 | ⚠️ Eventos viejos con **datos personales** en la query (formulario del CRM): **borrarla en Sentry** (lo decide el usuario). Los recientes vienen de aparatos de revisión de Apple |
| MCMAPP-32…-35       | `[cantoral] canción sin letra: <fichero>`                                               | ⏳ Datos: revisar esas cuatro canciones en `songs/*`                                                                                                                              |
| MCMAPP-3Y, -39, -37 | `[comunica] 403` en `/v1/me/monitor` y `/v1/coordination/session-plans` (GET y POST)    | ⏳ Mirar en el middleware: ¿alcance mal calculado o la app pide lo que no toca? (-39: 10 eventos de una persona)                                                                  |
| MCMAPP-3P, -3Q      | `[comunica] el servidor falla … 503 db_error` (11/12, 05:49)                            | ⏳ Servidor (CRM/BD). Si se repite, logs de Vercel                                                                                                                                |
| MCMAPP-1X           | iOS: «Couldn't present the Sign in with Apple sheet because no active window»           | ⏳ Los dos eventos son de aparatos virtuales de revisión de Apple (iPhone99,7 «VPHONE», Campbell). No se toca; si sale en un iPhone real, reintentar como `presentWithRetry`      |
| MCMAPP-1V, -24      | iOS: crashes en Hermes/JSI (1–2 personas; -24 también en 2.7.0)                         | ⏳ Vigilar                                                                                                                                                                        |
| MCMAPP-14, -29, -1Z | iOS: «App Hang» (la app congelada 3–5 s; -14 sigue en 2.7.1)                            | ⏳ Vigilar                                                                                                                                                                        |
| MCMAPP-3W           | iOS: SIGABRT en `SystemNotificationManager handleEngineConfigurationChange` (audio)     | ⏳ Vigilar: suele ser el `AVAudioEngine` (afinador) al cambiar la salida de audio. 1 evento                                                                                       |
| MCMAPP-3X           | iOS: «Expo Updates emergency launch: Failed to open database»                           | ⏳ Vigilar (1 evento, base de datos de expo-updates del móvil)                                                                                                                    |
| MCMAPP-2V, -2X      | Android: `OutOfMemoryError` y `AsyncTask … doInBackground()` (1 evento cada una, 2.6.0) | ⏳ Vigilar                                                                                                                                                                        |

Arregladas el 20/12/2026 (rama `claudito/sentry-coherente`, CHANGELOG
2026-12-20 13:40) y resueltas en Sentry: MCMAPP-48 (hoja que iOS no puede
presentar → `presentWithRetry`), -44 y -Q (enlaces de Fotos), -2W, -2Y, -46 y
-36 (avisos de Comunica repetidos: `worthWarning`), -3R, -38 y -31 (Live
Activities: `isExpectedLiveActivityError`), -3K, -3J y -2R (buscador de
libros → Logs). Antes: MCMAPP-2T, -V y -X (ver CHANGELOG).
