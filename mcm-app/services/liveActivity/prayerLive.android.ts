// services/liveActivity/prayerLive.android.ts
//
// El rato de oración en Android: la notificación de reproducción de
// `react-native-audio-api`. Hace dos cosas:
//   - enseña el rato en la pantalla de bloqueo, con su barra de progreso y
//     «pausa / seguir»;
//   - arranca el servicio en primer plano (`mediaPlayback`) que deja sonar
//     las campanas con la pantalla apagada (plugin con
//     `androidForegroundService`, binario 2.7).
// Ver `prayerLive.ts` para la forma común.

import { PlaybackNotificationManager } from 'react-native-audio-api';
import { logger } from '@/utils/logger';
import {
  liveWindow,
  minutesLabel,
  type PrayerSession,
} from '@/utils/prayerTimer';
import type { PrayerLiveControls } from './prayerLive';

export type { PrayerLiveControls } from './prayerLive';

let active = false;
let phraseText = '';

function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function show(s: PrayerSession, now: number) {
  const w = liveWindow(s, now);
  const total = s.config.minutes * 60;
  const paused = s.pausedAt !== null;
  const elapsed = Math.min(
    total,
    Math.max(0, total - (w.endMs - (paused ? w.pausedAtMs : now)) / 1000),
  );
  PlaybackNotificationManager.show({
    title: paused ? 'Rato de oración · en pausa' : 'Rato de oración',
    artist:
      phraseText ||
      `${minutesLabel(s.config.minutes)} · termina a las ${hhmm(w.endMs)}`,
    album: 'Contigo',
    duration: total,
    elapsedTime: elapsed,
    speed: paused ? 0 : 1,
    state: paused ? 'paused' : 'playing',
  })
    .then(() => {
      active = true;
    })
    .catch((e) => logger.warn('[oración] notificación de Android', e));
}

export function startPrayerLive(
  s: PrayerSession,
  phrase: string,
  now: number,
): void {
  phraseText = phrase.slice(0, 120);
  // Solo «pausa / seguir»: nada de saltar ni de pista siguiente.
  for (const c of [
    'nextTrack',
    'previousTrack',
    'skipForward',
    'skipBackward',
    'seekTo',
  ] as const) {
    PlaybackNotificationManager.enableControl(c, false).catch(() => {});
  }
  show(s, now);
}

export function updatePrayerLive(s: PrayerSession, now: number): void {
  if (active) show(s, now);
}

export function endPrayerLive(_minutes: number | null): void {
  if (!active) return;
  active = false;
  PlaybackNotificationManager.hide().catch(() => {});
}

export function listenPrayerLive(c: PrayerLiveControls): () => void {
  const subs = [
    PlaybackNotificationManager.addEventListener(
      'playbackNotificationPause',
      () => c.onPause(),
    ),
    PlaybackNotificationManager.addEventListener(
      'playbackNotificationPlay',
      () => c.onResume(),
    ),
  ];
  return () => subs.forEach((s) => s?.remove());
}
