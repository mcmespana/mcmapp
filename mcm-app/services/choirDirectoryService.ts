/**
 * Directorio de **coros**. Se lee y se guarda en la web del editor y, si no
 * contesta, en Firebase (`utils/webChoirs.ts`), que tiene la misma forma. El
 * anuncio del directo va siempre por Firebase, que avisa al momento.
 *
 * Un coro es la entidad de la que cuelga todo lo demás: sus playlists
 * históricas y su sesión en vivo. La idea es que nadie tenga que acordarse de
 * códigos: eliges tu coro una vez y a partir de ahí importas «la última» o
 * subes la de hoy.
 *
 *   /choirs/{choirId} = {
 *     v: 1,
 *     name: "Coro Consolación Castellón",
 *     nameKey: "coro-consolacion-castellon",     ← para detectar duplicados
 *     createdAt, updatedAt,
 *     createdBy: { deviceId, name? },            ← quién lo creó (para el editor)
 *     playlists: {
 *       "1234": { name, createdAt, updatedAt, songCount, by?, ownerDeviceId? }
 *     },
 *     log: {                                     ← lo cantado (historial)
 *       "20261122-1234": { at, code, songs: ["01.fichero.cho", …] }
 *     }
 *   }
 *
 * `log` guarda un apunte por día y playlist cada vez que se sube o se
 * actualiza una: solo ficheros, sin contenido. De ahí sale el historial de
 * «cuánto la hemos cantado este curso» (`utils/choirHistory.ts`).
 *
 * El **contenido** de cada playlist NO se duplica aquí: sigue viviendo en
 * `/playlistShares/{code}` (ver `cloudPlaylistService`). Este nodo es solo el
 * índice, para poder pintar la lista de un coro con una sola lectura ligera.
 *
 * Sin permisos: cualquiera puede crear un coro y subirle playlists. Borrar un
 * coro se hace desde el editor (sección Coros) (por eso guardamos `createdBy`).
 */
import { getDatabase, ref, get, set, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import {
  choirNameKey,
  isChoirId,
  makeChoirId,
  normalizeChoirName,
} from '@/utils/choirIds';
import { sungLogKey, type SungEntry } from '@/utils/choirHistory';
import { webChoirs, webFirst } from '@/utils/webChoirs';
import {
  latestChoirPlaylist,
  sortChoirPlaylists,
  type ChoirPlaylistEntry,
} from '@/utils/playlistSync';

const ROOT = 'choirs';

export type { ChoirPlaylistEntry };

export interface ChoirAuthor {
  deviceId: string;
  name?: string;
}

export interface Choir {
  id: string;
  v: 1;
  name: string;
  nameKey: string;
  createdAt: number;
  updatedAt: number;
  createdBy?: ChoirAuthor;
  /** Índice de playlists, indexado por código de 4 dígitos. */
  playlists: Record<string, ChoirPlaylistEntry>;
  /** Lo cantado: un apunte por día y playlist. */
  log: SungEntry[];
}

function checkChoirId(choirId: string) {
  if (!isChoirId(choirId)) {
    throw new Error('Identificador de coro inválido');
  }
}

function choirRef(choirId: string) {
  checkChoirId(choirId);
  return ref(getDatabase(getFirebaseApp()), `${ROOT}/${choirId}`);
}

/** Normaliza lo que viene de Firebase (puede faltar `playlists`, venir sin id…). */
function hydrate(id: string, raw: Partial<Choir> | null): Choir {
  const playlists: Record<string, ChoirPlaylistEntry> = {};
  for (const [code, entry] of Object.entries(raw?.playlists ?? {})) {
    const e = entry as Partial<ChoirPlaylistEntry>;
    playlists[code] = {
      code,
      name: e?.name || `Playlist ${code}`,
      createdAt: e?.createdAt ?? 0,
      updatedAt: e?.updatedAt ?? e?.createdAt ?? 0,
      songCount: e?.songCount ?? 0,
      ...(e?.by ? { by: e.by } : {}),
      ...(e?.ownerDeviceId ? { ownerDeviceId: e.ownerDeviceId } : {}),
    };
  }
  const log: SungEntry[] = [];
  for (const entry of Object.values(raw?.log ?? {})) {
    const e = entry as Partial<SungEntry>;
    if (typeof e?.at === 'number' && e.code && Array.isArray(e.songs)) {
      log.push({ at: e.at, code: String(e.code), songs: e.songs.map(String) });
    }
  }
  return {
    id,
    v: 1,
    name: raw?.name || id,
    nameKey: raw?.nameKey || choirNameKey(raw?.name || id),
    createdAt: raw?.createdAt ?? 0,
    updatedAt: raw?.updatedAt ?? raw?.createdAt ?? 0,
    ...(raw?.createdBy ? { createdBy: raw.createdBy } : {}),
    playlists,
    log,
  };
}

/**
 * Todos los coros, ordenados por nombre. Se espera un puñado (5-10), así que
 * traerlos de golpe es más barato que cualquier paginación.
 */
export async function listChoirs(): Promise<Choir[]> {
  const raw = await webFirst(
    async () =>
      (
        await webChoirs<{ coros: Record<string, Partial<Choir>> }>(
          'GET',
          '/coros',
        )
      ).coros,
    async () => {
      const snap = await get(ref(getDatabase(getFirebaseApp()), ROOT));
      return snap.val() as Record<string, Partial<Choir> | null> | null;
    },
  );
  return Object.entries(raw ?? {})
    .map(([id, value]) => hydrate(id, value))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Un coro concreto, o null si ya no existe (se borró en el editor). */
export async function fetchChoir(choirId: string): Promise<Choir | null> {
  checkChoirId(choirId);
  const raw = await webFirst(
    async () =>
      (
        await webChoirs<{ coro: Partial<Choir> | null }>(
          'GET',
          `/coros/${choirId}`,
        )
      ).coro,
    async () => (await get(choirRef(choirId))).val() as Partial<Choir> | null,
  );
  return raw ? hydrate(choirId, raw) : null;
}

/**
 * Crea un coro nuevo. Si ya hay uno con el mismo nombre (ignorando mayúsculas
 * y acentos) lanza error con el nombre existente: es casi siempre lo que el
 * usuario quería usar, no uno nuevo.
 */
export async function createChoir(
  rawName: string,
  createdBy: ChoirAuthor,
): Promise<Choir> {
  const name = normalizeChoirName(rawName);
  if (name.length < 3) {
    throw new Error('El nombre del coro es demasiado corto');
  }
  const nameKey = choirNameKey(name);
  const now = Date.now();
  const id = makeChoirId(name);
  const payload = {
    v: 1 as const,
    name,
    nameKey,
    createdAt: now,
    updatedAt: now,
    createdBy: {
      deviceId: createdBy.deviceId,
      ...(createdBy.name ? { name: createdBy.name } : {}),
    },
  };
  await webFirst(
    () => webChoirs('PUT', `/coros/${id}`, payload),
    async () => {
      const clash = (await listChoirs()).find((c) => c.nameKey === nameKey);
      // La web lo creó, pero su respuesta no llegó.
      if (clash?.id === id) return;
      if (clash) {
        throw new Error(`Ya existe «${clash.name}». Elígelo en la lista.`);
      }
      await set(choirRef(id), payload);
    },
    { write: true },
  );
  return { ...payload, id, playlists: {}, log: [] };
}

/**
 * Da de alta (o actualiza) una playlist en el índice del coro, cuando ya está
 * subida. Al subirla no hace falta: `uploadCloudPlaylist` lo hace todo.
 */
export async function upsertChoirPlaylist(
  choirId: string,
  entry: ChoirPlaylistEntry,
  songs?: string[],
): Promise<void> {
  checkChoirId(choirId);
  const { code, ...entrada } = entry;
  const at = Date.now();
  await webFirst(
    () =>
      webChoirs('PUT', `/coros/${choirId}/listas/${code}`, {
        entrada,
        ...(songs?.length
          ? { apunte: { clave: sungLogKey(at, code), at, songs } }
          : {}),
      }),
    () => upsertChoirPlaylistInFirebase(choirId, entry, songs),
    { write: true },
  );
}

export async function upsertChoirPlaylistInFirebase(
  choirId: string,
  entry: ChoirPlaylistEntry,
  /** Ficheros de las canciones: si vienen, se apunta en el historial. */
  songs?: string[],
): Promise<void> {
  const now = Date.now();
  const value = {
    name: entry.name,
    createdAt: entry.createdAt || now,
    updatedAt: entry.updatedAt || now,
    songCount: entry.songCount,
    ...(entry.by ? { by: entry.by } : {}),
    ...(entry.ownerDeviceId ? { ownerDeviceId: entry.ownerDeviceId } : {}),
  };
  // Una sola escritura multi-path: la entrada y el `updatedAt` del coro (que
  // es lo que ordena la lista de coros por actividad en el editor).
  await update(choirRef(choirId), {
    [`playlists/${entry.code}`]: value,
    ...(songs && songs.length
      ? {
          [`log/${sungLogKey(now, entry.code)}`]: {
            at: now,
            code: entry.code,
            songs,
          },
        }
      : {}),
    updatedAt: now,
  });
}

/** Quita una playlist del índice del coro (no borra el contenido compartido). */
export async function removeChoirPlaylist(
  choirId: string,
  code: string,
): Promise<void> {
  checkChoirId(choirId);
  await webFirst(
    () => webChoirs('DELETE', `/coros/${choirId}/listas/${code}`),
    () =>
      update(choirRef(choirId), {
        [`playlists/${code}`]: null,
        updatedAt: Date.now(),
      }),
    { write: true },
  );
}

/** Las playlists de un coro, ya ordenadas (la más reciente primero). */
export function choirPlaylists(choir: Choir): ChoirPlaylistEntry[] {
  return sortChoirPlaylists(Object.values(choir.playlists));
}

/** La playlist más reciente de un coro — lo que importa «importar la última». */
export function choirLatestPlaylist(choir: Choir): ChoirPlaylistEntry | null {
  return latestChoirPlaylist(Object.values(choir.playlists));
}
