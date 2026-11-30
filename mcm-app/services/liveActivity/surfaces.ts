// services/liveActivity/surfaces.ts
//
// El horario del evento y el coro en vivo en la pantalla de bloqueo. Esta es
// la versión para web (y lo que no sea iOS ni Android): no hace nada.
//
//   - iOS (`surfaces.ios.ts`): Live Activity (`widgets/HorarioEventoActivity`,
//     `widgets/CoroEnVivoActivity`).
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
