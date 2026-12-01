/**
 * Las «superficies vivas» que no son el rato de oración: el horario del
 * evento y el coro en vivo. Aquí solo lo puro: sus tipos, adónde lleva cada
 * una al tocarla y cómo se reconoce su notificación (Android).
 */

export type LiveSurfaceKind = 'horario' | 'coro';

/**
 * Adónde lleva tocar cada una. Lista CERRADA: una notificación solo puede
 * abrir estas rutas (`isLiveSurfaceData`).
 */
export const LIVE_SURFACE_ROUTES: Record<LiveSurfaceKind, string> = {
  horario: '/mas/horario',
  coro: '/cancionero',
};

/** Enlace profundo de la Live Activity (iOS), al tocarla. */
export const LIVE_SURFACE_URLS: Record<LiveSurfaceKind, string> = {
  horario: 'mcmapp://mas/horario',
  coro: 'mcmapp://cancionero',
};

/** Id fijo de la notificación fija de Android de cada una. */
export const liveSurfaceNoticeId = (kind: LiveSurfaceKind) =>
  `live-surface-${kind}`;

export interface LiveSurfaceData {
  liveSurface: LiveSurfaceKind;
  internalRoute: string;
}

export function liveSurfaceData(kind: LiveSurfaceKind): LiveSurfaceData {
  return { liveSurface: kind, internalRoute: LIVE_SURFACE_ROUTES[kind] };
}

/** ¿El `data` de una notificación es de una superficie viva (y de fiar)? */
export function isLiveSurfaceData(data: unknown): data is LiveSurfaceData {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return (
    (d.liveSurface === 'horario' || d.liveSurface === 'coro') &&
    d.internalRoute === LIVE_SURFACE_ROUTES[d.liveSurface]
  );
}
