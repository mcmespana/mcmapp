import { logger } from '@/utils/logger';
import { getDatabase, ref, update, get, set, remove } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import type { DayRecord } from '@/hooks/useContigoHabits';
import type { StoredBookmark } from '@/utils/contigoBookmarks';
import {
  sanitizeCollection,
  type CarismochitoCollection,
  type CollectionEntry,
} from '@/utils/carismochitoCollection';
import { sanitizeUserState } from '@/utils/panuelo';
import type {
  PanueloMemory,
  PanueloOwned,
  PanueloUserState,
} from '@/types/panuelo';

function db() {
  return getDatabase(getFirebaseApp());
}

/** RTDB rechaza valores `undefined`. Elimina recursivamente las claves cuyo
 *  valor sea `undefined` antes de escribir. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefined(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

export interface UserMCMData {
  profileType: string | null;
  delegationId: string | null;
  onboardingCompleted: boolean;
}

/** Crea o actualiza el nodo del usuario en RTDB tras login. */
export async function writeUserOnLogin(
  uid: string,
  displayName: string | null,
  email: string | null,
  photoURL: string | null,
  provider: 'google' | 'apple',
  mcm: UserMCMData,
): Promise<void> {
  try {
    const userRef = ref(db(), `users/${uid}`);
    const now = Date.now();

    await update(userRef, {
      displayName: displayName ?? null,
      email: email ?? null,
      photoURL: photoURL ?? null,
      provider,
      'mcm/profileType': mcm.profileType ?? null,
      'mcm/delegationId': mcm.delegationId ?? null,
      'mcm/onboardingCompleted': mcm.onboardingCompleted,
      'meta/lastSeenAt': now,
    });

    // Poner createdAt solo si aún no existe
    const createdAtRef = ref(db(), `users/${uid}/meta/createdAt`);
    const snap = await get(createdAtRef);
    if (!snap.exists()) {
      await set(createdAtRef, now);
    }
  } catch (err) {
    logger.error('[authHelpers] writeUserOnLogin:', err);
  }
}

/** Actualiza solo los datos MCM (perfil / delegación) del usuario en RTDB. */
export async function updateUserMCMData(
  uid: string,
  mcm: UserMCMData,
): Promise<void> {
  try {
    const userRef = ref(db(), `users/${uid}`);
    await update(userRef, {
      'mcm/profileType': mcm.profileType ?? null,
      'mcm/delegationId': mcm.delegationId ?? null,
      'mcm/onboardingCompleted': mcm.onboardingCompleted,
    });
  } catch (err) {
    logger.error('[authHelpers] updateUserMCMData:', err);
  }
}

/** Elimina por completo el nodo del usuario en RTDB (`users/{uid}`), lo que
 *  incluye perfil, delegación y todos los datos de CONTIGO (hábitos,
 *  revisiones, bookmarks). Se usa al eliminar la cuenta. Lanza si falla para
 *  que el llamador pueda decidir cómo actuar. */
export async function deleteUserData(uid: string): Promise<void> {
  const userRef = ref(db(), `users/${uid}`);
  await remove(userRef);
}

/** Sincroniza un registro de hábito de CONTIGO con RTDB. */
export async function syncContigoHabit(
  uid: string,
  date: string,
  record: DayRecord,
): Promise<void> {
  try {
    const habitRef = ref(db(), `users/${uid}/contigo/habits/${date}`);
    await set(habitRef, stripUndefined(record));
  } catch (err) {
    logger.error('[authHelpers] syncContigoHabit:', err);
  }
}

/** Descarga todos los hábitos diarios de CONTIGO del usuario desde RTDB. Se
 *  usa para hidratar el almacenamiento local tras iniciar sesión o cambiar
 *  de dispositivo (antes solo subían, nunca se leían de vuelta). */
export async function fetchContigoHabits(
  uid: string,
): Promise<Record<string, DayRecord>> {
  try {
    const habitsRef = ref(db(), `users/${uid}/contigo/habits`);
    const snap = await get(habitsRef);
    if (!snap.exists()) return {};
    const val = snap.val() as Record<string, DayRecord>;
    const out: Record<string, DayRecord> = {};
    for (const [date, record] of Object.entries(val)) {
      if (record && typeof record === 'object') out[date] = record;
    }
    return out;
  } catch (err) {
    logger.error('[authHelpers] fetchContigoHabits:', err);
    return {};
  }
}

/** Sincroniza un bookmark de evangelio con RTDB.
 *
 *  A diferencia del nodo global `seccion_oracion/lecturas/*` (que un Job limpia
 *  pasados 30 días), este bookmark guarda el TEXTO COMPLETO de las lecturas bajo
 *  el subárbol del propio usuario. El crecimiento es acotado (solo los días que
 *  el usuario guarda, y por usuario), así que se conserva para siempre sin
 *  hinchar la base común: el bookmark sobrevive al borrado a 30 días y se puede
 *  restaurar en otro dispositivo. Pasa `null` para eliminarlo. */
export async function syncContigoBookmark(
  uid: string,
  date: string,
  bookmark: StoredBookmark | null,
): Promise<void> {
  try {
    const bookmarkRef = ref(db(), `users/${uid}/contigo/bookmarks/${date}`);
    if (bookmark === null) {
      await remove(bookmarkRef);
    } else {
      await set(bookmarkRef, stripUndefined(bookmark));
    }
  } catch (err) {
    logger.error('[authHelpers] syncContigoBookmark:', err);
  }
}

/** Descarga todos los bookmarks de CONTIGO del usuario desde RTDB (con texto
 *  completo). Se usa para hidratar el almacenamiento local tras iniciar sesión
 *  o cambiar de dispositivo, de forma que los guardados no se pierdan aunque el
 *  nodo global de lecturas ya se haya limpiado. */
export async function fetchContigoBookmarks(
  uid: string,
): Promise<StoredBookmark[]> {
  try {
    const bookmarksRef = ref(db(), `users/${uid}/contigo/bookmarks`);
    const snap = await get(bookmarksRef);
    if (!snap.exists()) return [];
    const val = snap.val() as Record<string, StoredBookmark>;
    return Object.values(val).filter(
      (b): b is StoredBookmark => !!b && typeof b === 'object' && !!b.date,
    );
  } catch (err) {
    logger.error('[authHelpers] fetchContigoBookmarks:', err);
    return [];
  }
}

/** Sincroniza una revisión diaria de CONTIGO con RTDB. */
export async function syncContigoRevision(
  uid: string,
  date: string,
  data: {
    type: string;
    grateful: {
      mode: string;
      items: string[];
      revision: string;
      /** Lo que se pide perdón (desde el 13/12/2026; antes no existía). */
      perdon?: string;
      /** `revisar` | `perdon` | `ambos`. Sin él, revisar. */
      focus?: string;
    };
  },
): Promise<void> {
  try {
    const revisionRef = ref(db(), `users/${uid}/contigo/revisions/${date}`);
    await set(revisionRef, stripUndefined(data));
  } catch (err) {
    logger.error('[authHelpers] syncContigoRevision:', err);
  }
}

export interface StoredContigoRevision {
  date: string;
  type: string;
  grateful: {
    mode: string;
    items: string[];
    revision: string;
    /** Lo que se pide perdón (desde el 13/12/2026; antes no existía). */
    perdon?: string;
    /** `revisar` | `perdon` | `ambos`. Sin él, revisar. */
    focus?: string;
  };
}

/** Las revisiones de la nube. LANZA si no se han podido leer: para quien tiene
 *  que distinguir «no hay» de «no se sabe» (la exportación). */
export async function readContigoRevisions(
  uid: string,
): Promise<Record<string, StoredContigoRevision>> {
  const revisionsRef = ref(db(), `users/${uid}/contigo/revisions`);
  const snap = await get(revisionsRef);
  if (!snap.exists()) return {};
  const val = snap.val() as Record<string, StoredContigoRevision>;
  const out: Record<string, StoredContigoRevision> = {};
  for (const [date, record] of Object.entries(val)) {
    if (record && typeof record === 'object' && record.grateful) {
      out[date] = record;
    }
  }
  return out;
}

/** Descarga todas las revisiones diarias de CONTIGO del usuario desde RTDB.
 *  Se usa para hidratar el texto guardado localmente tras iniciar sesión o
 *  cambiar de dispositivo. */
export async function fetchContigoRevisions(
  uid: string,
): Promise<Record<string, StoredContigoRevision>> {
  try {
    return await readContigoRevisions(uid);
  } catch (err) {
    logger.error('[authHelpers] fetchContigoRevisions:', err);
    return {};
  }
}

/** Sube la entrada de UNA variante de la colección de Carismochitos
 *  (`users/{uid}/carismochitos/{variantId}`). Una variante por escritura, no
 *  la colección entera: así dos móviles no se pisan variantes ajenas. */
export async function syncCarismochitoEntry(
  uid: string,
  variantId: string,
  entry: CollectionEntry,
): Promise<void> {
  try {
    const entryRef = ref(db(), `users/${uid}/carismochitos/${variantId}`);
    await set(entryRef, { count: entry.count, firstAt: entry.firstAt });
  } catch (err) {
    logger.error('[authHelpers] syncCarismochitoEntry:', err);
  }
}

/**
 * Descarga la colección de Carismochitos del usuario, ya saneada. `null` si la
 * lectura falla: quien llama NO debe tomarlo por «no tiene ninguno» y subir
 * encima lo del móvil.
 */
export async function fetchCarismochitos(
  uid: string,
): Promise<CarismochitoCollection | null> {
  try {
    const snap = await get(ref(db(), `users/${uid}/carismochitos`));
    if (!snap.exists()) return {};
    return sanitizeCollection(snap.val());
  } catch (err) {
    logger.error('[authHelpers] fetchCarismochitos:', err);
    return null;
  }
}

/** Borra la colección de la nube (botón de "empezar de cero" del laboratorio). */
export async function clearCarismochitos(uid: string): Promise<void> {
  try {
    await remove(ref(db(), `users/${uid}/carismochitos`));
  } catch (err) {
    logger.error('[authHelpers] clearCarismochitos:', err);
  }
}

// ── Pañuelo virtual (`users/{uid}/panuelo`) ────────────────────────────────

/**
 * Descarga el pañuelo del usuario, ya saneado. `null` si la lectura falla:
 * quien llama NO debe tomarlo por «no tiene nada» y subir encima lo del móvil.
 */
export async function fetchPanuelo(
  uid: string,
): Promise<PanueloUserState | null> {
  try {
    const snap = await get(ref(db(), `users/${uid}/panuelo`));
    return sanitizeUserState(snap.exists() ? snap.val() : null);
  } catch (err) {
    logger.error('[authHelpers] fetchPanuelo:', err);
    return null;
  }
}

/** Sube UNA pieza conseguida. Una por escritura: así dos móviles (o el Panel,
 *  que reparte piezas escribiendo aquí) no se pisan las de los demás. */
export async function syncPanueloItem(
  uid: string,
  itemId: string,
  owned: PanueloOwned,
): Promise<void> {
  try {
    await set(ref(db(), `users/${uid}/panuelo/items/${itemId}`), {
      at: owned.at,
      via: owned.via,
    });
  } catch (err) {
    logger.error('[authHelpers] syncPanueloItem:', err);
  }
}

/** Sube el color y la colocación enteros (son de quien los tocó el último).
 *  No toca `items`. */
export async function syncPanueloLayout(
  uid: string,
  state: PanueloUserState,
): Promise<void> {
  try {
    await update(ref(db(), `users/${uid}/panuelo`), {
      color: state.color,
      layout: state.layout,
      layoutAt: state.layoutAt,
      gone: state.gone ?? null,
      tallas: state.tallas ?? null,
    });
  } catch (err) {
    logger.error('[authHelpers] syncPanueloLayout:', err);
  }
}

/**
 * Sube la mitad propia de un intercambio aceptado, en UNA escritura
 * multi-ruta: la pieza dada sale de `items` (si no, se quedaría en la nube con
 * su fecha vieja), se apunta en `gone`, entra la recibida y se sube la
 * colocación (la recibida va cosida donde estaba la dada). Todo o nada: no
 * puede quedar la dada borrada sin la recibida, ni al revés.
 */
export async function syncPanueloTradeHalf(
  uid: string,
  state: PanueloUserState,
  half: { give: string | null; take: string | null },
): Promise<boolean> {
  const changes: Record<string, unknown> = {
    layout: state.layout,
    layoutAt: state.layoutAt,
  };
  if (half.give) {
    changes[`items/${half.give}`] = null;
    changes[`gone/${half.give}`] = state.gone?.[half.give] ?? Date.now();
  }
  const owned = half.take ? state.items[half.take] : undefined;
  if (half.take && owned) {
    changes[`items/${half.take}`] = { at: owned.at, via: owned.via };
  }
  try {
    await update(ref(db(), `users/${uid}/panuelo`), changes);
    return true;
  } catch (err) {
    logger.error('[authHelpers] syncPanueloTradeHalf:', err);
    return false;
  }
}

/** Sube UN recuerdo (`history/{at}`). Una clave por recuerdo: cada móvil sube
 *  solo el suyo y no pisa los del otro. */
export async function syncPanueloMemory(
  uid: string,
  memory: PanueloMemory,
): Promise<void> {
  try {
    await set(ref(db(), `users/${uid}/panuelo/history/${memory.at}`), {
      color: memory.color,
      at: memory.at,
      layout: memory.layout,
    });
  } catch (err) {
    logger.error('[authHelpers] syncPanueloMemory:', err);
  }
}

/** Borra el pañuelo de la nube («empezar de cero» del laboratorio). */
export async function clearPanuelo(uid: string): Promise<void> {
  try {
    await remove(ref(db(), `users/${uid}/panuelo`));
  } catch (err) {
    logger.error('[authHelpers] clearPanuelo:', err);
  }
}
