// Expo Observe: cuánto tarda la app en abrirse y los crashes nativos, en
// expo.dev → proyecto → Observe. Lo carga `@/utils/arranque` y no hace nada en
// web. Las builds de desarrollo no mandan datos.
//
// Los errores de JS NO van aquí si Sentry está encendido: Sentry quita antes
// los datos de personas (`utils/sentryFilter.ts`) y Observe los mandaría tal
// cual. Ver `docs/desarrollo/OBSERVE.md`.

import { Observe } from 'expo-observe';

import { isSentryEnabled, resolveEnvironment } from '@/utils/sentry';

// Sin `integrations['expo-router']` a propósito: mandaría los params de cada
// ruta, y en Comunica llevan ids de personas y códigos de acceso.
Observe.configure({
  environment: resolveEnvironment(),
  errorHandlingEnabled: !isSentryEnabled,
});
