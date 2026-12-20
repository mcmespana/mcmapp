// services/liveActivity/surfaces.ios.ts
//
// Horario del evento, coro en vivo y sesión del sábado como Live Activities (iOS 16.2+). Ver la
// forma común en `surfaces.ts`.
//
// `expo-widgets` exige su módulo nativo al importarse: los layouts se cargan
// con `require` diferido y solo si el binario lo tiene. Si la app se cerró con
// una actividad en marcha, al volver se adopta esa (no se apila otra).

import { requireOptionalNativeModule } from 'expo-modules-core';
import type { LiveActivity, LiveActivityFactory } from 'expo-widgets';
import { logger } from '@/utils/logger';
import { isExpectedLiveActivityError } from '@/utils/liveActivity/expectedErrors';
import {
  LIVE_SURFACE_URLS,
  type LiveSurfaceKind,
} from '@/utils/liveActivity/surfaces';
import type { LiveSurfaceUpdate } from './surfaces';

export type { LiveSurfaceUpdate } from './surfaces';

type Factory = LiveActivityFactory<object>;

const factories: Partial<Record<LiveSurfaceKind, Factory | null>> = {};
const current: Partial<Record<LiveSurfaceKind, LiveActivity<object>>> = {};

function factoryFor(kind: LiveSurfaceKind): Factory | null {
  if (kind in factories) return factories[kind] ?? null;
  let f: Factory | null = null;
  try {
    if (requireOptionalNativeModule('ExpoWidgets')) {
      /* eslint-disable @typescript-eslint/no-require-imports */
      f =
        kind === 'horario'
          ? require('@/widgets/HorarioEventoActivity').default
          : kind === 'coro'
            ? require('@/widgets/CoroEnVivoActivity').default
            : require('@/widgets/SesionHoyActivity').default;
      /* eslint-enable @typescript-eslint/no-require-imports */
    }
  } catch (e) {
    logger.warn('[pantalla de bloqueo] sin Live Activities', e);
  }
  factories[kind] = f;
  return f;
}

export function liveSurfacesAvailable(): boolean {
  return !!requireOptionalNativeModule('ExpoWidgets');
}

export function showLiveSurface(
  kind: LiveSurfaceKind,
  u: LiveSurfaceUpdate,
): void {
  const f = factoryFor(kind);
  if (!f) return;
  const stale = u.staleAt ? new Date(u.staleAt) : undefined;
  try {
    let a = current[kind];
    if (!a) {
      // ¿Quedó una de antes (la app se cerró con ella puesta)? Se adopta.
      const [first, ...extra] = f.getInstances();
      for (const x of extra) void x.end('immediate');
      a = first;
    }
    if (a) {
      current[kind] = a;
      a.update(u.props, stale).catch((e) => {
        // Ya no existe (la quitó la persona): se empieza otra.
        if (!isExpectedLiveActivityError(e)) {
          logger.warn('[pantalla de bloqueo] actualizar', e);
        }
        delete current[kind];
      });
      return;
    }
    current[kind] = f.start(u.props, LIVE_SURFACE_URLS[kind], stale);
  } catch (e) {
    // Live Activities apagadas en Ajustes, iOS viejo, la app aún en segundo
    // plano…: no pasa nada (y no es un fallo que mandar a Sentry).
    if (isExpectedLiveActivityError(e)) {
      logger.info('[pantalla de bloqueo] no se enseña:', e);
    } else {
      logger.warn('[pantalla de bloqueo] no se ha podido enseñar', e);
    }
  }
}

export function endLiveSurface(kind: LiveSurfaceKind): void {
  const f = factoryFor(kind);
  const a = current[kind];
  delete current[kind];
  try {
    if (a) void a.end('immediate').catch(() => {});
    // Y cualquier otra que quedara de antes.
    for (const x of f?.getInstances() ?? []) void x.end('immediate');
  } catch {
    // Nada que quitar.
  }
}
