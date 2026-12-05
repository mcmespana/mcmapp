/**
 * Las «superficies vivas» que no son el rato de oración: el horario del
 * evento, el coro en vivo y la sesión del sábado de los monitores. Aquí solo lo puro: sus tipos, adónde lleva cada
 * una al tocarla y cómo se reconoce su notificación (Android).
 */

export type LiveSurfaceKind = 'horario' | 'coro' | 'sesion';

const KINDS: readonly LiveSurfaceKind[] = ['horario', 'coro', 'sesion'];

/**
 * Adónde lleva tocar cada una. Lista CERRADA: una notificación solo puede
 * abrir estas rutas (`isLiveSurfaceData`).
 *
 * El coro va a la canción que SUENA, no al cantoral: el puente `app/coro.tsx`
 * con `?ahora=1` la abre dentro de «Tu selección» (así quien dirige puede
 * pasar a la siguiente). Antes llevaba a la portada del cantoral y había que
 * buscarla.
 */
export const LIVE_SURFACE_ROUTES: Record<LiveSurfaceKind, string> = {
  horario: '/mas/horario',
  coro: '/coro?ahora=1',
  sesion: '/comunica/sesion',
};

/** Enlace profundo de la Live Activity (iOS), al tocarla. */
export const LIVE_SURFACE_URLS: Record<LiveSurfaceKind, string> = {
  horario: 'mcmapp://mas/horario',
  coro: 'mcmapp://coro?ahora=1',
  sesion: 'mcmapp://comunica/sesion',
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
    KINDS.includes(d.liveSurface as LiveSurfaceKind) &&
    d.internalRoute === LIVE_SURFACE_ROUTES[d.liveSurface as LiveSurfaceKind]
  );
}
