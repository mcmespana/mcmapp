// services/liveActivity/surfaces.ts
//
// El horario del evento y el coro en vivo en la pantalla de bloqueo. Esta es
// la versión para web (y, hasta el binario 2.7, también para iOS): no hace
// nada.
//
//   - iOS (`surfaces.ios.ts`, SOLO en la rama `native/2.7.0`): Live Activity
//     (`widgets/HorarioEventoActivity`, `widgets/CoroEnVivoActivity`). En
//     `main` no existe ese fichero a propósito: necesita `expo-widgets`, que
//     no está en el binario 2.6, y sin él iOS cae aquí y no hace nada.
//   - Android (`surfaces.android.ts`): notificación fija y silenciosa en el
//     canal «En la pantalla de bloqueo».
//
// Misma forma en las tres. Nunca lanza.

import type { LiveSurfaceKind } from '@/utils/liveActivity/surfaces';

export interface LiveSurfaceUpdate {
  /** Lo que pinta la Live Activity (iOS). */
  props: object;
  /** Pasada esta hora sin actualizar, iOS la marca como caducada. */
  staleAt?: number;
  /** El texto de la notificación fija (Android). */
  android: { title: string; body: string };
}

/** ¿Hay pantalla de bloqueo «viva» en esta plataforma y este binario? */
export function liveSurfacesAvailable(): boolean {
  return false;
}

/** La enseña o, si ya está, la actualiza. */
export function showLiveSurface(
  _kind: LiveSurfaceKind,
  _u: LiveSurfaceUpdate,
): void {}

export function endLiveSurface(_kind: LiveSurfaceKind): void {}
