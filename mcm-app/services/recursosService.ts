// services/recursosService.ts
//
// Escrituras de «Lecturas para seguir creciendo» (`/recursos`) y la búsqueda
// de libros para rellenar la ficha (título, autor y portada).
//
// Quién puede qué lo deciden las reglas de Firebase (`database.rules.json`,
// bloque `recursos`); la app solo enseña los botones a quien los puede usar
// (`canEdit` de `utils/recursos.ts`, la misma lógica).
//
// Proponer, editar, promocionar y quitar piden red antes de escribir: sin ella
// Firebase no falla, se queda esperando. Las reacciones no: se ven al momento y
// suben solas.

import {
  getDatabase,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { assertOnline } from '@/services/firebaseWrites';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import {
  draftFields,
  newRecurso,
  parseGoogleBooks,
  parseOpenLibrary,
  type BookHit,
  type Reaccion,
  type RecursoDraft,
} from '@/utils/recursos';

export const RECURSOS_PATH = 'recursos';

const db = () => getDatabase(getFirebaseApp());

/** La marca de «algo ha cambiado» del nodo, como en el resto de la app. */
const touch = () => ({ [`${RECURSOS_PATH}/updatedAt`]: serverTimestamp() });

/** Propone una lectura nueva. Devuelve su id. */
export async function proposeRecurso(
  draft: RecursoDraft,
  by: { uid: string; nombre: string },
): Promise<string> {
  await assertOnline();
  const itemRef = push(ref(db(), `${RECURSOS_PATH}/items`));
  if (!itemRef.key) throw new Error('push() sin key en recursos/items');
  await set(itemRef, newRecurso(draft, by, Date.now()));
  update(ref(db()), touch()).catch(() => {});
  return itemRef.key;
}

/** Edita una ficha (quien la propuso, o un admin). */
export async function editRecurso(
  id: string,
  draft: RecursoDraft,
): Promise<void> {
  await assertOnline();
  const base = `${RECURSOS_PATH}/items/${id}`;
  const fields = draftFields(draft);
  const patch: Record<string, unknown> = { [`${base}/updatedAt`]: Date.now() };
  for (const [k, v] of Object.entries(fields)) patch[`${base}/${k}`] = v;
  await update(ref(db()), { ...patch, ...touch() });
}

/**
 * Promociona una propuesta a la estantería del MCM (solo admin). Se guarda a
 * la vez lo que se haya retocado de la ficha (la reseña, sobre todo).
 */
export async function promoteRecurso(
  id: string,
  draft: RecursoDraft,
): Promise<void> {
  await assertOnline();
  const base = `${RECURSOS_PATH}/items/${id}`;
  const fields = draftFields(draft);
  const now = Date.now();
  const patch: Record<string, unknown> = {
    [`${base}/estado`]: 'oficial',
    [`${base}/promovidoAt`]: now,
    [`${base}/updatedAt`]: now,
  };
  for (const [k, v] of Object.entries(fields)) patch[`${base}/${k}`] = v;
  await update(ref(db()), { ...patch, ...touch() });
}

/** Devuelve una lectura oficial a propuestas (solo admin). */
export async function unpromoteRecurso(id: string): Promise<void> {
  await assertOnline();
  const base = `${RECURSOS_PATH}/items/${id}`;
  await update(ref(db()), {
    [`${base}/estado`]: 'propuesta',
    [`${base}/promovidoAt`]: null,
    ...touch(),
  });
}

/** Quita una ficha y sus reacciones. */
export async function deleteRecurso(id: string): Promise<void> {
  await assertOnline();
  await remove(ref(db(), `${RECURSOS_PATH}/items/${id}`));
  // Las reacciones son de cada cual: un admin no puede borrar las ajenas con
  // las reglas apagadas, así que se intenta y, si no, se quedan huérfanas
  // (no se enseñan: no hay ficha).
  remove(ref(db(), `${RECURSOS_PATH}/reacciones/${id}`)).catch(() => {});
  update(ref(db()), touch()).catch(() => {});
}

/** «Me gusta» o «lo he leído», encendido o apagado. */
export async function setReaccion(
  id: string,
  uid: string,
  kind: Reaccion,
  on: boolean,
): Promise<void> {
  await set(
    ref(db(), `${RECURSOS_PATH}/reacciones/${id}/${uid}/${kind}`),
    on ? true : null,
  );
}

// ── Búsqueda de libros ───────────────────────────────────────────────────────

const SEARCH_TIMEOUT_MS = 8000;

async function fetchJSON(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), SEARCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

/**
 * Busca libros por título o autor: Google Books (mejor con libros en
 * español) y, si falla o no da nada, Open Library. Solo se manda lo que la
 * persona escribe en el buscador.
 */
export async function searchBooks(query: string): Promise<BookHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const json = await fetchJSON(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=10&printType=books`,
    );
    const hits = parseGoogleBooks(json);
    if (hits.length) return hits;
  } catch (e) {
    // Un servicio de fuera que no contesta (429 por cuota, 422…) no es un
    // fallo de la app: a los «Logs» de Sentry, no a una issue (MCMAPP-3K, -3J).
    logger.observe('[lecturas] buscador de libros no responde', {
      servicio: 'google_books',
      error: e instanceof Error ? e.message : String(e),
    });
  }
  try {
    const json = await fetchJSON(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10&fields=title,author_name,cover_i,key,first_publish_year`,
    );
    return parseOpenLibrary(json);
  } catch (e) {
    // Un servicio de fuera que no contesta (429 por cuota, 422…) no es un
    // fallo de la app: a los «Logs» de Sentry, no a una issue (MCMAPP-3K, -3J).
    logger.observe('[lecturas] buscador de libros no responde', {
      servicio: 'open_library',
      error: e instanceof Error ? e.message : String(e),
    });
    return [];
  }
}
