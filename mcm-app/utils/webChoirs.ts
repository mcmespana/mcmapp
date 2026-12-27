/**
 * Los coros y las playlists compartidas por la web del editor
 * (`mcmapp-cantoral/scripts/admin/coros.py`). ZONA ESPEJO: el mismo fichero en
 * MCM App y en MCM Cantoral.
 *
 *   GET    /api/coros                       todos, con sus playlists
 *   GET    /api/coros/<coro>                uno, además con lo que ha cantado
 *   PUT    /api/coros/<coro>                crearlo
 *   PUT    /api/coros/<coro>/listas/<cód.>  apuntarle una playlist (DELETE: quitársela)
 *   GET    /api/listas/<cód.>               una playlist (PUT, DELETE)
 *   POST   /api/listas/<cód.>/mover         ponerle otro código
 *   GET    /api/listas/nuevo                un código libre
 *
 * La web guarda en su base de datos y mantiene Firebase igual, en los dos
 * sentidos: las versiones anteriores siguen allí y nadie nota la diferencia.
 * Por eso, si la web no contesta, se hace lo de siempre contra Firebase y ella
 * lo recoge después.
 *
 * El día que Firebase deje de ser copia, la web contesta `copia: false` y ya
 * no se vuelve a usar de respaldo: lo que se dejara allí no lo vería nadie.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { assertOnline } from '@/services/firebaseWrites';
import { logger } from '@/utils/logger';
import { WEB_EDITOR_URL } from '@/utils/webEditor';

/** Por debajo de los 12 s que espera quien llama: queda tiempo para Firebase. */
export const WEB_TIMEOUT_MS = 7_000;
/** Si falla, no se vuelve a esperar por ella en un rato. */
export const WEB_REST_MS = 60_000;
const NO_COPY_KEY = '@web_choirs_no_copy';

let restUntil = 0;
/** `null`: aún no se ha mirado lo guardado. */
let noCopy: boolean | null = null;

/** Solo para tests. */
export function __resetWebChoirsForTests() {
  restUntil = 0;
  noCopy = null;
}

/** Para quien lo lee; `isOfflineError` lo reconoce por la causa. */
const noConnection = (cause: unknown) =>
  new Error('No hay conexión. Prueba otra vez en un momento.', {
    cause: new Error('Network request failed', { cause }),
  });

/** Ha contestado, y dice que no: el mensaje es para quien lo lee. */
class Refused extends Error {}
const REFUSALS = new Set([400, 409, 410, 413]);

async function isNoCopy(): Promise<boolean> {
  noCopy ??=
    (await AsyncStorage.getItem(NO_COPY_KEY).catch(() => null)) === '1';
  return noCopy;
}

async function learnCopy(copia: unknown) {
  const next = copia === false;
  if ((await isNoCopy()) === next) return;
  noCopy = next;
  await AsyncStorage.setItem(NO_COPY_KEY, next ? '1' : '0').catch(() => {});
}

export async function webChoirs<T>(
  method: 'GET' | 'PUT' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), WEB_TIMEOUT_MS);
  try {
    const res = await fetch(`${WEB_EDITOR_URL}/api${path}`, {
      method,
      signal: ctrl.signal,
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      copia?: boolean;
      error?: string;
    } & T;
    if (res.ok && data?.ok) {
      await learnCopy(data.copia);
      return data;
    }
    if (REFUSALS.has(res.status) && data?.error) throw new Refused(data.error);
    throw new Error(`la web de los coros responde ${res.status}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Por la web; si no contesta, contra Firebase. `write`: sin conexión se dice
 * en el momento, porque Firebase se guardaría la escritura para más tarde y
 * podría pisar otra más nueva hecha por la web.
 */
export async function webFirst<T>(
  viaWeb: () => Promise<T>,
  viaFirebase: () => Promise<T>,
  { write = false }: { write?: boolean } = {},
): Promise<T> {
  const only = await isNoCopy();
  if (only || Date.now() >= restUntil) {
    try {
      return await viaWeb();
    } catch (e) {
      if (e instanceof Refused) throw e;
      if (await isNoCopy()) throw noConnection(e);
      restUntil = Date.now() + WEB_REST_MS;
      logger.info('[coros] la web no contesta: a Firebase', e);
    }
  }
  if (write) {
    await assertOnline().catch((e) => {
      throw noConnection(e);
    });
  }
  return viaFirebase();
}
