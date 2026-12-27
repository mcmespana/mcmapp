/**
 * "Modo Coro": un dispositivo líder publica la canción que está mirando
 * (y su tono) y N dispositivos oyentes la siguen en tiempo real.
 *
 * Desde el rediseño de coros, la sesión **cuelga del coro**: la clave del nodo
 * es el id del coro (`consolacion-castellon-4f2a`), así que unirse es "elijo mi
 * coro y ya" en vez de "que alguien me dicte 4 dígitos". Se siguen aceptando
 * claves de 4 dígitos para las sesiones sueltas por código (opción secundaria,
 * y los enlaces `/coro?c=1234` antiguos siguen funcionando).
 *
 * Estructura en Firebase Realtime Database:
 *
 *   /choirSessions/{choirId | code} = {
 *     v: 1,
 *     master: { deviceId, name?, lastSeen },
 *     choirId?, choirName?,
 *     playlist: SelectedSong[],
 *     current: { filename, transpose, screen?, updatedAt } | null,
 *     createdAt, startedAt, updatedAt, lastActivity, expiresAt
 *   }
 *
 * **La sesión caduca 12 h después de empezar** (`expiresAt = startedAt + 12h`):
 * es un ensayo/celebración, no un canal permanente. Si hay actividad del
 * líder (publica canción o playlist) dentro de las **2 h previas a esa
 * caducidad**, la sesión se alarga **12 h más** desde ese momento — así una
 * celebración larga no muere a media canción, pero una olvidada sin uso sí
 * caduca a las 12 h en punto. Ver `shouldRenewChoirSession`/`extendChoirSession`.
 *
 * Sin permisos: cualquiera con la clave puede leer y escribir. Se asume un
 * grupo de confianza pequeño (20 dispositivos máx.) y baja frecuencia.
 */
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  remove,
  onValue,
} from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import { CODE_LENGTH, isValidCode } from '@/utils/playlistCodes';
import { isChoirId } from '@/utils/choirIds';

const ROOT = 'choirSessions';
/** Una sesión de coro dura como mucho 12 h desde que arranca (o desde el
 *  último alargue por actividad, ver `CHOIR_SESSION_EXTENSION_MS`). */
export const CHOIR_SESSION_TTL_MS = 1000 * 60 * 60 * 12;
/** Ventana previa a la caducidad en la que la actividad del líder cuenta
 *  para alargar la sesión (últimas 2 h). */
export const CHOIR_SESSION_RENEWAL_WINDOW_MS = 1000 * 60 * 60 * 2;
/** Cuánto se alarga la sesión cuando hay actividad dentro de esa ventana. */
export const CHOIR_SESSION_EXTENSION_MS = 1000 * 60 * 60 * 12;

export interface ChoirCurrentSong {
  filename: string;
  /** Semitonos sobre el tono original. */
  transpose: number;
  /** Override de cejilla publicado por el líder para esta canción. */
  capoOverride?: number | null;
  /** Marcador opcional: 'detail' (por defecto) o 'fullscreen'. */
  screen?: 'detail' | 'fullscreen';
  updatedAt: number;
  // Metadatos para que el oyente pueda renderizar la canción sin tener
  // que buscarla en su cantoral local (puede ser una canción que ni
  // siquiera está en su selección).
  title?: string;
  author?: string;
  songKey?: string;
  capo?: number;
  content?: string;
  firebaseCategory?: string;
}

export interface ChoirSessionMaster {
  deviceId: string;
  name?: string;
  lastSeen: number;
}

export interface ChoirSession {
  v: 1;
  master: ChoirSessionMaster;
  playlist: SelectedSong[];
  current: ChoirCurrentSong | null;
  createdAt: number;
  /** Momento en que el líder actual tomó el mando (base de la caducidad). */
  startedAt: number;
  updatedAt: number;
  lastActivity: number;
  expiresAt: number;
  /** Coro del que cuelga la sesión (ausente en las sesiones sueltas por código). */
  choirId?: string;
  choirName?: string;
}

/** ¿Es una clave válida de sesión? Un id de coro o un código de 4 dígitos. */
export function isSessionKey(key: string): boolean {
  return isValidCode(key) || isChoirId(key);
}

/**
 * ¿Guarda esta clave los apuntes de un directo a otro? Los apuntes los
 * escribe MCM Cantoral en `choirSessions/<coro>/apuntes`, el MISMO nodo de la
 * sesión: aquí no se leen, pero empezar o cerrar un directo desde MCM App los
 * borraba. Las claves de 4 cifras no los llevan.
 */
export function keepsApuntes(key: string): boolean {
  return isChoirId(key);
}

/**
 * Todo lo del directo menos `apuntes`: lo que se borra al abrir uno nuevo o
 * al cerrarlo en una clave de coro (lo de esta app y lo que añade el
 * protocolo de MCM Cantoral). Igual que en `mcmcantoral`.
 */
export const SESSION_FIELDS = [
  'v',
  'master',
  'playlist',
  'current',
  'createdAt',
  'startedAt',
  'updatedAt',
  'lastActivity',
  'expiresAt',
  'choirId',
  'choirName',
  'state',
  'masters',
  'masterPinHash',
  'presence',
  'avisos',
  'reacciones',
] as const;

/** Un `update` que deja el nodo como `fields`, sin tocar `apuntes/`. */
export function resetKeepingApuntes(
  fields: Record<string, unknown> = {},
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const f of SESSION_FIELDS) patch[f] = null;
  return { ...patch, ...fields };
}

function getRef(key: string) {
  if (!isSessionKey(key)) {
    throw new Error(
      `Código inválido (deben ser ${CODE_LENGTH} dígitos o un id de coro)`,
    );
  }
  const db = getDatabase(getFirebaseApp());
  return ref(db, `${ROOT}/${key}`);
}

/**
 * ¿Sigue viva esta sesión? Una sesión caducada se queda en Firebase hasta que
 * pasa la purga, así que el cliente tiene que ignorarla por su cuenta.
 */
export function isSessionLive(
  session: ChoirSession | null | undefined,
  now = Date.now(),
): boolean {
  if (!session) return false;
  const expires =
    session.expiresAt ??
    (session.startedAt ?? session.createdAt ?? 0) + CHOIR_SESSION_TTL_MS;
  return expires > now;
}

/**
 * ¿Toca alargar la sesión? Solo si sigue viva y está dentro de las últimas
 * `CHOIR_SESSION_RENEWAL_WINDOW_MS` antes de caducar — así una celebración en
 * uso activo no se corta a media canción, pero una sesión abierta y olvidada
 * caduca igualmente a las 12 h.
 */
export function shouldRenewChoirSession(
  session: ChoirSession | null | undefined,
  now = Date.now(),
): boolean {
  if (!isSessionLive(session, now)) return false;
  const expires =
    session!.expiresAt ??
    (session!.startedAt ?? session!.createdAt ?? 0) + CHOIR_SESSION_TTL_MS;
  return expires - now <= CHOIR_SESSION_RENEWAL_WINDOW_MS;
}

/**
 * Alarga la sesión `CHOIR_SESSION_EXTENSION_MS` más desde ahora. Se llama
 * tras una actividad del líder (publicar canción/playlist) cuando
 * `shouldRenewChoirSession` ha dicho que sí.
 */
export async function extendChoirSession(
  key: string,
  now = Date.now(),
): Promise<void> {
  const updatePayload = {
    expiresAt: now + CHOIR_SESSION_EXTENSION_MS,
    updatedAt: now,
    lastActivity: now,
    'master/lastSeen': now,
  };
  await update(getRef(key), updatePayload);
}

/**
 * ¿Es `deviceId`/`name` la misma persona que lidera la sesión?
 *
 * El mismo dispositivo siempre lo es. Y si el usuario tiene nombre en su
 * perfil, también cuenta como "el mismo" desde otro móvil: es justo el caso de
 * "quiero dirigir desde la tablet", que no debería pedir contraseña.
 */
export function isSameLeader(
  session: ChoirSession | null | undefined,
  who: { deviceId: string; name?: string },
): boolean {
  if (!session) return true;
  if (session.master?.deviceId && session.master.deviceId === who.deviceId) {
    return true;
  }
  const leaderName = (session.master?.name ?? '').trim().toLowerCase();
  const myName = (who.name ?? '').trim().toLowerCase();
  return !!leaderName && leaderName === myName;
}

/** ¿Existe ya una sesión de coro con esa clave? */
export async function choirSessionExists(key: string): Promise<boolean> {
  const snap = await get(getRef(key));
  return snap.exists();
}

/** Lee la sesión asociada a `key` o devuelve null si no existe. */
export async function fetchChoirSession(
  key: string,
): Promise<ChoirSession | null> {
  const snap = await get(getRef(key));
  if (!snap.exists()) return null;
  return snap.val() as ChoirSession;
}

/** Lee la sesión solo si sigue viva (caducadas → null). */
export async function fetchLiveChoirSession(
  key: string,
): Promise<ChoirSession | null> {
  const session = await fetchChoirSession(key);
  return isSessionLive(session) ? session : null;
}

/**
 * Crea o reemplaza la sesión `key` con la playlist y líder dados. Tomar el
 * mando reinicia el contador de 24 h: `startedAt` vuelve a ser ahora.
 */
export async function createChoirSession(
  key: string,
  master: { deviceId: string; name?: string },
  playlist: SelectedSong[],
  opts?: { choirId?: string; choirName?: string; createdAt?: number },
): Promise<ChoirSession> {
  const now = Date.now();
  const payload: ChoirSession = {
    v: 1,
    master: {
      deviceId: master.deviceId,
      name: master.name,
      lastSeen: now,
    },
    playlist,
    current: null,
    createdAt: opts?.createdAt ?? now,
    startedAt: now,
    updatedAt: now,
    lastActivity: now,
    expiresAt: now + CHOIR_SESSION_TTL_MS,
    choirId: opts?.choirId,
    choirName: opts?.choirName,
  };
  const cleanPayload = JSON.parse(JSON.stringify(payload));
  if (keepsApuntes(key)) {
    // Una sola escritura, sin leer antes: si la red falla, no se pierde nada.
    await update(getRef(key), resetKeepingApuntes(cleanPayload));
  } else {
    await set(getRef(key), cleanPayload);
  }
  return payload;
}

/** Cambia la playlist publicada por el líder. */
export async function publishChoirPlaylist(
  key: string,
  playlist: SelectedSong[],
): Promise<void> {
  const now = Date.now();
  const updatePayload = {
    playlist,
    updatedAt: now,
    lastActivity: now,
    'master/lastSeen': now,
  };
  await update(getRef(key), JSON.parse(JSON.stringify(updatePayload)));
}

/** Lo que el líder sabe de la canción abierta, sin el estado de tono/cejilla. */
export type ChoirSongMeta = Omit<
  ChoirCurrentSong,
  'updatedAt' | 'transpose' | 'capoOverride' | 'screen'
>;

/**
 * El `current` COMPLETO que publica el líder. `publishChoirCurrent` reemplaza
 * `current` entero, así que cambiar de tono o de cejilla tiene que volver a
 * mandar la letra y los metadatos: si no, el oyente en pantalla completa se
 * queda sin `content` (deja de seguir) y quien se une después recibe la
 * canción vacía. Toda publicación desde el detalle pasa por aquí.
 */
export function choirCurrentForSong(
  song: ChoirSongMeta,
  state: {
    transpose: number;
    capoOverride?: number | null;
    screen?: ChoirCurrentSong['screen'];
  },
): Omit<ChoirCurrentSong, 'updatedAt'> {
  return { ...song, ...state };
}

/** Cambia la "canción actual" que el líder está mostrando. */
export async function publishChoirCurrent(
  key: string,
  current: Omit<ChoirCurrentSong, 'updatedAt'>,
): Promise<void> {
  const now = Date.now();
  const updatePayload = {
    current: { ...current, updatedAt: now },
    updatedAt: now,
    lastActivity: now,
    'master/lastSeen': now,
  };
  await update(getRef(key), JSON.parse(JSON.stringify(updatePayload)));
}

/** Suscripción en tiempo real. Devuelve la función `unsubscribe`. */
export function subscribeChoirSession(
  key: string,
  onChange: (session: ChoirSession | null) => void,
  onError?: (err: Error) => void,
): () => void {
  const r = getRef(key);
  const unsubscribe = onValue(
    r,
    (snap) => {
      const session = snap.exists() ? (snap.val() as ChoirSession) : null;
      // Una sesión caducada equivale a que no la haya: así el oyente sale solo
      // cuando pasan las 24 h, sin que nadie tenga que cerrarla a mano.
      onChange(isSessionLive(session) ? session : null);
    },
    (err) => onError?.(err),
  );
  return unsubscribe;
}

/** Lo justo para saber si un coro está EN DIRECTO y quién dirige. */
export interface ChoirLiveStatus {
  leaderName?: string;
  leaderDeviceId?: string;
  expiresAt: number;
}

/**
 * ¿Está el coro en directo? Escucha solo `master` y `expiresAt` de la sesión,
 * no la sesión entera: la cabecera del cantoral lo vigila siempre que está
 * montada, y la sesión completa trae la letra de la canción que suena cada vez
 * que el líder cambia de canción.
 */
export function subscribeChoirLiveStatus(
  key: string,
  onChange: (status: ChoirLiveStatus | null) => void,
): () => void {
  if (!isSessionKey(key)) {
    onChange(null);
    return () => {};
  }
  const db = getDatabase(getFirebaseApp());
  let master: ChoirSessionMaster | null = null;
  let expiresAt: number | null = null;
  let gotMaster = false;
  let gotExpiry = false;
  const emit = () => {
    if (!gotMaster || !gotExpiry) return;
    onChange(
      master && expiresAt && expiresAt > Date.now()
        ? {
            leaderName: master.name?.trim() || undefined,
            leaderDeviceId: master.deviceId,
            expiresAt,
          }
        : null,
    );
  };
  const offMaster = onValue(
    ref(db, `${ROOT}/${key}/master`),
    (snap) => {
      gotMaster = true;
      master = snap.exists() ? (snap.val() as ChoirSessionMaster) : null;
      emit();
    },
    () => onChange(null),
  );
  const offExpiry = onValue(
    ref(db, `${ROOT}/${key}/expiresAt`),
    (snap) => {
      gotExpiry = true;
      const v = snap.val();
      expiresAt = typeof v === 'number' ? v : null;
      emit();
    },
    () => onChange(null),
  );
  return () => {
    offMaster();
    offExpiry();
  };
}

/**
 * Cierra la sesión (cierre manual por el líder): en una clave de coro se
 * queda solo `apuntes/` (si no hay, el nodo desaparece solo); un código se
 * borra entero.
 */
export async function closeChoirSession(key: string): Promise<void> {
  if (keepsApuntes(key)) await update(getRef(key), resetKeepingApuntes());
  else await remove(getRef(key));
}

/**
 * Mueve la sesión de `oldKey` a `newKey`. Falla si `newKey` está ocupada.
 */
export async function changeChoirSessionCode(
  oldKey: string,
  newKey: string,
): Promise<ChoirSession> {
  if (oldKey === newKey) {
    const cur = await fetchChoirSession(oldKey);
    if (!cur) throw new Error('La sesión ya no existe');
    return cur;
  }
  if (await choirSessionExists(newKey)) {
    throw new Error('El nuevo código ya está en uso');
  }
  const cur = await fetchChoirSession(oldKey);
  if (!cur) throw new Error('La sesión original ya no existe');
  const moved: ChoirSession = { ...cur, updatedAt: Date.now() };
  await set(getRef(newKey), JSON.parse(JSON.stringify(moved)));
  await remove(getRef(oldKey));
  return moved;
}
