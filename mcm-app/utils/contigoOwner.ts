import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CONTIGO_HABITS_KEY,
  CONTIGO_OWNER_KEY,
  CONTIGO_REVISION_PREFIX,
} from '@/constants/contigoStorage';
import { BOOKMARKS_KEY } from '@/utils/contigoBookmarks';
import { logger } from '@/utils/logger';
import { withStorageLock } from '@/utils/storageMutex';

/**
 * De quién es lo que Contigo guarda en el móvil (hábitos, examen y guardados).
 *
 * Las claves de siempre son las de la cuenta que está dentro. Cuando entra
 * OTRA, lo de la anterior se aparta bajo su uid y se saca lo de la nueva, si
 * lo había: vuelve entero al volver a entrar. Cerrar sesión no aparta nada, y
 * lo que se marque entonces sigue siendo de la última cuenta. Lo guardado sin
 * dueño (sin sesión, o antes de existir esto) pasa a la primera que entre.
 * Lo mismo que hacen el pañuelo y Carismochito.
 */
const isPersonal = (key: string) =>
  key === CONTIGO_HABITS_KEY ||
  key === BOOKMARKS_KEY ||
  key.startsWith(CONTIGO_REVISION_PREFIX);

const parkedPrefix = (uid: string) => `@contigo_parked:${uid}:`;

async function swap(previous: string, uid: string): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const prefix = parkedPrefix(uid);
  const active = (await AsyncStorage.multiGet(keys.filter(isPersonal))).filter(
    (e): e is [string, string] => !!e[1],
  );
  const parked = (
    await AsyncStorage.multiGet(keys.filter((k) => k.startsWith(prefix)))
  ).filter((e): e is [string, string] => !!e[1]);

  const restored = parked.map(([k, v]): [string, string] => [
    k.slice(prefix.length),
    v,
  ]);
  const back = new Set(restored.map(([k]) => k));
  const leftover = active.map(([k]) => k).filter((k) => !back.has(k));

  // Todo en una escritura: a medias, lo de una cuenta quedaría a nombre de
  // otra. Lo que sobra se vacía aquí (vacío = no hay) y se borra después.
  await AsyncStorage.multiSet([
    ...active.map(([k, v]): [string, string] => [
      parkedPrefix(previous) + k,
      v,
    ]),
    ...restored,
    ...leftover.map((k): [string, string] => [k, '']),
    [CONTIGO_OWNER_KEY, uid],
  ]);
  await AsyncStorage.multiRemove([
    ...leftover,
    ...parked.map(([k]) => k),
  ]).catch((err) => logger.warn('[Contigo] limpiar lo apartado:', err));
}

/** La clave donde está `key` de `uid`: la de siempre, o la apartada si dentro
 *  está lo de otra persona. Sin sesión, la de siempre. */
async function keyFor(uid: string | null, key: string): Promise<string> {
  if (!uid) return key;
  const owner = await AsyncStorage.getItem(CONTIGO_OWNER_KEY);
  return owner && owner !== uid ? parkedPrefix(uid) + key : key;
}

/** Lee una clave de Contigo de `uid`, nunca la de otra cuenta. */
export function readContigoItem(
  uid: string | null,
  key: string,
): Promise<string | null> {
  return withStorageLock(CONTIGO_OWNER_KEY, async () =>
    AsyncStorage.getItem(await keyFor(uid, key)),
  );
}

/** Guarda una clave de Contigo de `uid`: si ya ha entrado otra cuenta, va a lo
 *  apartado en vez de pisar lo suyo. */
export function saveContigoItem(
  uid: string | null,
  key: string,
  value: string,
): Promise<void> {
  return withStorageLock(CONTIGO_OWNER_KEY, async () =>
    AsyncStorage.setItem(await keyFor(uid, key), value),
  );
}

/**
 * Deja en las claves de Contigo lo de `uid`. Hay que esperarla ANTES de leerlas
 * con sesión. `false`: no se ha podido, y lo que hay es de otra persona.
 */
export function claimContigoStorage(uid: string): Promise<boolean> {
  return withStorageLock(CONTIGO_OWNER_KEY, () =>
    withStorageLock(BOOKMARKS_KEY, async () => {
      try {
        const previous = await AsyncStorage.getItem(CONTIGO_OWNER_KEY);
        if (previous === uid) return true;
        if (previous) await swap(previous, uid);
        else await AsyncStorage.setItem(CONTIGO_OWNER_KEY, uid);
        return true;
      } catch (err) {
        logger.error('[Contigo] no se pudo cambiar de cuenta:', err);
        return false;
      }
    }),
  );
}
