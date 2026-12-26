/**
 * Subida / descarga de playlists bajo un código corto de 4 dígitos. Sin
 * permisos: cualquiera con el código puede leerla, sobrescribirla o borrarla.
 *
 * Todo pasa por la web del editor y, si no contesta, por Firebase
 * (`utils/webChoirs.ts`).
 *
 * Las sueltas llevan `expiresAt` con +6 meses; a las de un coro la web les
 * quita la caducidad.
 */
import { getDatabase, ref, get, set, remove, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { upsertChoirPlaylistInFirebase } from '@/services/choirDirectoryService';
import { sungLogKey } from '@/utils/choirHistory';
import { webChoirs, webFirst } from '@/utils/webChoirs';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import {
  CODE_LENGTH,
  generateRandomCode,
  isValidCode,
} from '@/utils/playlistCodes';

const ROOT = 'playlistShares';
const SIX_MONTHS_MS = 1000 * 60 * 60 * 24 * 30 * 6;

export interface CloudPlaylist {
  v: 2;
  songs: SelectedSong[];
  name?: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  /** Coro del que cuelga, si se subió desde un coro. */
  choirId?: string;
  /** Nombre del coro en el momento de subirla (para poder enseñarlo sin otra lectura). */
  choirName?: string;
  /** Nombre de quien la subió por última vez, si lo tenía puesto en su perfil. */
  by?: string;
  /**
   * Dispositivo que la subió. Sirve para que "la tuya" no te pida contraseña
   * al volver a subirla; para los demás la contraseña sigue haciendo falta.
   */
  ownerDeviceId?: string;
}

function checkCode(code: string) {
  if (!isValidCode(code)) {
    throw new Error(`Código inválido (deben ser ${CODE_LENGTH} dígitos)`);
  }
}

function getRef(code: string) {
  checkCode(code);
  const db = getDatabase(getFirebaseApp());
  return ref(db, `${ROOT}/${code}`);
}

/** Lee la playlist asociada a `code` o devuelve null si no existe. */
export async function fetchCloudPlaylist(
  code: string,
): Promise<CloudPlaylist | null> {
  checkCode(code);
  return webFirst(
    async () =>
      (
        await webChoirs<{ lista: CloudPlaylist | null }>(
          'GET',
          `/listas/${code}`,
        )
      ).lista,
    () => fetchFromFirebase(code),
  );
}

async function fetchFromFirebase(code: string): Promise<CloudPlaylist | null> {
  const snap = await get(getRef(code));
  if (!snap.exists()) return null;
  const val = snap.val() as CloudPlaylist;
  // Limpieza "perezosa": si está caducada, la borramos y simulamos no existir.
  if (val.expiresAt && Date.now() > val.expiresAt) {
    try {
      await remove(getRef(code));
    } catch {
      // ignore
    }
    return null;
  }
  return val;
}

/**
 * Sube `songs` bajo `code`. Si `code` ya existe, sobrescribe: antes se mira con
 * {@link fetchCloudPlaylist}, o se pide uno libre con {@link allocateFreeCode}.
 *
 * Con `toChoir`, la deja también en la lista de su coro (`choirId`) y apunta lo
 * cantado, en la misma llamada.
 */
export async function uploadCloudPlaylist(
  code: string,
  songs: SelectedSong[],
  opts?: {
    name?: string;
    createdAt?: number;
    choirId?: string;
    choirName?: string;
    by?: string;
    ownerDeviceId?: string;
    toChoir?: boolean;
  },
): Promise<CloudPlaylist> {
  const now = Date.now();
  const payload: CloudPlaylist = {
    v: 2,
    songs,
    name: opts?.name,
    createdAt: opts?.createdAt ?? now,
    updatedAt: now,
    expiresAt: now + SIX_MONTHS_MS,
    choirId: opts?.choirId,
    choirName: opts?.choirName,
    by: opts?.by,
    ownerDeviceId: opts?.ownerDeviceId,
  };
  checkCode(code);
  const cleanPayload = JSON.parse(JSON.stringify(payload));
  const choirId = opts?.toChoir ? opts.choirId : undefined;
  const files = songs.map((s) => s.filename);
  await webFirst(
    () =>
      webChoirs('PUT', `/listas/${code}`, {
        lista: cleanPayload,
        ...(choirId
          ? {
              coro: choirId,
              ...(files.length
                ? {
                    apunte: {
                      clave: sungLogKey(now, code),
                      at: now,
                      songs: files,
                    },
                  }
                : {}),
            }
          : {}),
      }),
    async () => {
      await set(getRef(code), cleanPayload);
      if (choirId)
        await upsertChoirPlaylistInFirebase(
          choirId,
          {
            code,
            name: payload.name || `Playlist ${code}`,
            createdAt: payload.createdAt,
            updatedAt: now,
            songCount: songs.length,
            by: payload.by,
            ownerDeviceId: payload.ownerDeviceId,
          },
          files,
        );
    },
    { write: true },
  );
  return payload;
}

/**
 * Busca un código libre. Se usa al subir una playlist **a un coro**, donde el
 * código es un detalle secundario (se enseña pequeñito) y nadie quiere
 * elegirlo a mano ni chocar con el de otro.
 *
 * Con 10.000 códigos y unas pocas decenas en uso, el primer intento acierta
 * casi siempre; aun así probamos varias veces antes de rendirnos.
 */
export async function allocateFreeCode(attempts = 12): Promise<string> {
  return webFirst(
    async () =>
      (await webChoirs<{ codigo: string }>('GET', '/listas/nuevo')).codigo,
    async () => {
      for (let i = 0; i < attempts; i++) {
        const candidate = generateRandomCode();
        if (!(await fetchFromFirebase(candidate))) return candidate;
      }
      throw new Error(
        'No se ha podido reservar un código libre, inténtalo otra vez',
      );
    },
  );
}

/** Borra la playlist asociada a `code`. */
export async function deleteCloudPlaylist(code: string): Promise<void> {
  checkCode(code);
  await webFirst(
    () => webChoirs('DELETE', `/listas/${code}`),
    () => remove(getRef(code)),
    { write: true },
  );
}

/**
 * ¿Vive ya OTRA playlist en el código de esta? Los códigos caducan y se vuelven
 * a dar: será de otro coro, o estrenada después de la última vez que se guardó
 * o importó la mía (volver a subir una conserva su `createdAt`).
 */
export function codeReused(
  link: { choirId?: string; syncedAt: number },
  remote: Pick<CloudPlaylist, 'createdAt' | 'choirId' | 'ownerDeviceId'>,
  deviceId?: string,
): boolean {
  if (deviceId && remote.ownerDeviceId === deviceId) return false;
  if (remote.choirId && remote.choirId !== link.choirId) return true;
  return (remote.createdAt ?? 0) > link.syncedAt;
}

/**
 * Mueve la playlist de `oldCode` a `newCode`. Preserva createdAt.
 * Si `newCode` ya existe, lanza error (el caller decide qué hacer).
 */
export async function changeCloudPlaylistCode(
  oldCode: string,
  newCode: string,
): Promise<CloudPlaylist> {
  if (oldCode === newCode) {
    const cur = await fetchCloudPlaylist(oldCode);
    if (!cur) throw new Error('La playlist ya no existe');
    return cur;
  }
  checkCode(oldCode);
  checkCode(newCode);
  return webFirst(
    async () =>
      (
        await webChoirs<{ lista: CloudPlaylist }>(
          'POST',
          `/listas/${oldCode}/mover`,
          { a: newCode },
        )
      ).lista,
    () => moveInFirebase(oldCode, newCode),
    { write: true },
  );
}

const JUST_MOVED_MS = 60_000;

async function moveInFirebase(
  oldCode: string,
  newCode: string,
): Promise<CloudPlaylist> {
  const [there, cur] = await Promise.all([
    fetchFromFirebase(newCode),
    fetchFromFirebase(oldCode),
  ]);
  if (there) {
    // La web la movió, pero su respuesta no llegó.
    if (!cur && Date.now() - there.updatedAt < JUST_MOVED_MS) return there;
    throw new Error('El nuevo código ya está en uso');
  }
  if (!cur) throw new Error('La playlist original ya no existe');

  // Escritura atómica: sube al nuevo código y borra el viejo en la MISMA
  // operación (update multi-path), así un fallo a medias no puede dejar dos
  // copias vivas ni un estado intermedio.
  const now = Date.now();
  const moved: CloudPlaylist = {
    ...cur,
    v: 2,
    songs: cur.songs,
    name: cur.name,
    createdAt: cur.createdAt,
    updatedAt: now,
    expiresAt: now + SIX_MONTHS_MS,
  };
  const cleanMoved = JSON.parse(JSON.stringify(moved));
  const db = getDatabase(getFirebaseApp());
  await update(ref(db, ROOT), {
    [newCode]: cleanMoved,
    [oldCode]: null,
  });
  return moved;
}
