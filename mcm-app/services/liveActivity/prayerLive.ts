// services/liveActivity/prayerLive.ts
//
// El rato de oración en la pantalla de bloqueo. Esta es la versión para web
// (y para lo que no sea iOS ni Android): no hace nada.
//
//   - iOS (`prayerLive.ios.ts`): Live Activity con la cuenta atrás en la
//     pantalla de bloqueo y la Dynamic Island (`widgets/PrayerTimerActivity`).
//   - Android (`prayerLive.android.ts`): la notificación de reproducción de
//     `react-native-audio-api`, que además mantiene vivo el servicio en primer
//     plano para que las campanas suenen con la pantalla apagada.
//
// Misma forma en las tres. Nunca lanza.

import type { PrayerSession } from '@/utils/prayerTimer';

export interface PrayerLiveControls {
  /** Pausa pedida desde la pantalla de bloqueo (solo Android). */
  onPause: () => void;
  /** «Seguir» pedido desde la pantalla de bloqueo (solo Android). */
  onResume: () => void;
}

export function startPrayerLive(
  _s: PrayerSession,
  _phrase: string,
  _now: number,
): void {}

export function updatePrayerLive(_s: PrayerSession, _now: number): void {}

/** `minutes` = lo apuntado (o `null` si se ha descartado el rato). */
export function endPrayerLive(_minutes: number | null): void {}

export function listenPrayerLive(_c: PrayerLiveControls): () => void {
  return () => {};
}
