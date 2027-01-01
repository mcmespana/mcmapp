# Expo Observe en MCM App

> Rendimiento real en los móviles de la gente. Código: `mcm-app/utils/observe.ts`.
> El Cantoral lleva lo mismo y además mide cada pantalla.

## Dónde se mira

expo.dev → cuenta `mcmespana` → proyecto **`mcmapp`** → pestaña **Observe**. O en
la terminal: `eas observe:metrics-summary`.

## Qué manda

- **Arranque**: primer pintado, cuándo se puede usar, carga del bundle y
  descarga de cada OTA. **Crashes nativos.**

- **Los errores de JS no**, mientras Sentry esté encendido: `utils/sentryFilter.ts`
  quita de cada mensaje las URLs con datos de personas, y Observe no tiene un
  filtro así. Sin DSN de Sentry, sí los recoge Observe.
- Nada en web ni desde builds de desarrollo. Para probarlo en una,
  `dispatchInDebug: true` en `utils/observe.ts`, y quitarlo después.
- El plan gratis son 100.000 eventos al mes. Si se queda corto, `sampleRate`
  en `Observe.configure()`.

## Reglas

- **Una sola llamada a `Observe.configure()`**, en `utils/observe.ts`: cada una
  sustituye a la anterior entera.
- **No se mide pantalla por pantalla, a propósito**: la integración de
  `expo-router` manda los params de cada ruta, y en Comunica llevan ids de
  personas y códigos de acceso. Solo se pueden ocultar nombrándolos uno a uno.
- `uploadSourceMaps` y `ios.uploadDebugSymbols` (`eas.json`, perfil
  `production`) suben lo que hace falta para leer los fallos con nombres.
- **`android.uploadDebugSymbols` no se pone**: lo admite EAS CLI desde la 28.3,
  pero al lanzar la 1.2 el 31/12/2026 Expo rechazó con él todo el `eas.json`
  («is not allowed», igual que la 28.2). Los fallos de Java y Kotlin se leen
  con nombres en Play Console, que recibe el mapa dentro del `.aab`.
- Al publicar, las fichas de privacidad de App Store y Play tienen que
  declarar **datos de rendimiento y de fallos**, no vinculados a la persona.
