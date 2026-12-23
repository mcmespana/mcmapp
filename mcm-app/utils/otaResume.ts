// utils/otaResume.ts
//
// «Volver donde estabas» tras una OTA. Aplicar una actualización recarga la
// app, y la recarga la deja en Inicio: quien estaba en una canción, en el
// pañuelo o en una pantalla de Ajustes se encontraba fuera de ella. Antes de
// recargar se anota la ruta (`rememberRoute`); al arrancar, si la nota es
// reciente, se vuelve a ella (`routeToResume`). Lógica pura (sin React ni
// Expo): la usa `contexts/OTAContext.tsx`.
//
// Lo que no se puede salvar es lo que no vive en la ruta: un texto a medio
// escribir se pierde igual (para eso está `useHoldOTAAutoApply`).

/** Clave de AsyncStorage con la ruta anotada antes de recargar. */
export const OTA_RESUME_KEY = 'otaResumeRoute';

/** Pasado esto, la nota es de otra sesión y no se hace caso. */
export const RESUME_TTL_MS = 3 * 60_000;

/** Rutas a las que no se vuelve: o son la de arranque o llevan su propio flujo. */
const SKIP = new Set(['', '/', '/index', '/onboarding', '/+not-found']);

interface Note {
  path: string;
  at: number;
}

/** Ruta + parámetros de texto, o `null` si no merece la pena recordarla. */
export function buildResumePath(
  pathname: string | null | undefined,
  params: Record<string, unknown> = {},
): string | null {
  if (!pathname || SKIP.has(pathname) || !pathname.startsWith('/')) {
    return null;
  }
  // Las rutas de enlace entrante (`?codigo=`, `?intercambio=`) son de un solo
  // uso: reabrirlas repetiría el canje o el intercambio.
  const query = Object.entries(params)
    .filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' && !SINGLE_USE.has(entry[0]),
    )
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return query ? `${pathname}?${query}` : pathname;
}

const SINGLE_USE = new Set(['codigo', 'intercambio']);

export function serializeNote(path: string, now: number): string {
  return JSON.stringify({ path, at: now } satisfies Note);
}

/** La ruta a la que volver, o `null` (sin nota, caducada o rara). */
export function routeToResume(
  raw: string | null | undefined,
  now: number,
): string | null {
  if (!raw) return null;
  try {
    const note = JSON.parse(raw) as Partial<Note>;
    if (typeof note.path !== 'string' || typeof note.at !== 'number') {
      return null;
    }
    if (now - note.at > RESUME_TTL_MS || now < note.at) return null;
    if (!note.path.startsWith('/') || note.path.startsWith('//')) return null;
    const base = note.path.split('?')[0];
    return SKIP.has(base) ? null : note.path;
  } catch {
    return null;
  }
}
