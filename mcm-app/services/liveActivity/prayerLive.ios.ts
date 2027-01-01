// services/liveActivity/prayerLive.ios.ts
//
// Live Activity del rato de oración (iOS 16.2+). La cuenta atrás avanza sola
// en la pantalla de bloqueo: la app solo actualiza al pausar, seguir y
// terminar. Ver `prayerLive.ts` para la forma común.
//
// `expo-widgets` exige su módulo nativo nada más importarse, así que el
// layout se carga con `require` diferido y solo si el binario lo tiene
// (`requireOptionalNativeModule`). Sin módulo (o sin permiso de Live
// Activities), todo esto no hace nada y el temporizador sigue igual.

import { requireOptionalNativeModule } from 'expo-modules-core';
import { logger } from '@/utils/logger';
import { liveWindow, type PrayerSession } from '@/utils/prayerTimer';
import type { LiveActivity, LiveActivityFactory } from 'expo-widgets';
import type { PrayerActivityProps } from '@/widgets/PrayerTimerActivity';
import type { PrayerLiveControls } from './prayerLive';

export type { PrayerLiveControls } from './prayerLive';

/** Al tocar la actividad se vuelve al temporizador. */
const DEEP_LINK = 'mcmapp://contigo/temporizador';
/** Cuánto se queda en la pantalla de bloqueo el «Rato terminado». */
const LINGER_MS = 15 * 60_000;

let factory: LiveActivityFactory<PrayerActivityProps> | null | undefined;
let current: LiveActivity<PrayerActivityProps> | null = null;
let last: PrayerActivityProps | null = null;

function getFactory(): LiveActivityFactory<PrayerActivityProps> | null {
  if (factory !== undefined) return factory;
  try {
    factory = requireOptionalNativeModule('ExpoWidgets')
      ? // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('@/widgets/PrayerTimerActivity').default
      : null;
  } catch (e) {
    logger.warn('[oración] sin Live Activities', e);
    factory = null;
  }
  return factory ?? null;
}

function propsFor(
  s: PrayerSession,
  now: number,
  phrase: string,
): PrayerActivityProps {
  return {
    ...liveWindow(s, now),
    minutes: s.config.minutes,
    phrase,
    done: false,
  };
}

export function startPrayerLive(
  s: PrayerSession,
  phrase: string,
  now: number,
): void {
  const f = getFactory();
  if (!f) return;
  try {
    // Una sola a la vez: si quedó alguna de un rato anterior, fuera.
    for (const old of f.getInstances()) void old.end('immediate');
    last = propsFor(s, now, phrase.slice(0, 140));
    current = f.start(last, DEEP_LINK, new Date(last.endMs + LINGER_MS));
  } catch (e) {
    // Live Activities apagadas por la persona, iOS viejo…: no pasa nada.
    logger.warn('[oración] no se ha podido empezar la Live Activity', e);
    current = null;
  }
}

export function updatePrayerLive(s: PrayerSession, now: number): void {
  if (!current || !last) return;
  last = propsFor(s, now, last.phrase);
  // Si la persona la quitó de la pantalla de bloqueo, iOS ya no la encuentra
  // («Can't find live activity with id…», Sentry MCMAPP-4E): no es un fallo, y
  // el rato de oración sigue igual.
  current
    .update(last)
    .catch((e) => logger.info('[oración] la Live Activity ya no está', e));
}

export function endPrayerLive(minutes: number | null): void {
  const a = current;
  current = null;
  if (!a) return;
  if (minutes === null || !last) {
    void a.end('immediate').catch(() => {});
    return;
  }
  const final: PrayerActivityProps = { ...last, minutes, done: true };
  // `{ after: fecha }` es lo que devuelve `after()` de expo-widgets; se escribe
  // a mano para no importar el módulo (que exige el nativo al cargarse).
  void a
    .end({ after: new Date(Date.now() + LINGER_MS) }, final, new Date())
    .catch(() => {});
}

export function listenPrayerLive(_c: PrayerLiveControls): () => void {
  // En iOS los controles están en la app (la Live Activity no los lleva).
  return () => {};
}
