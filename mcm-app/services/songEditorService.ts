/**
 * Guardar desde el editor de canciones (solo administradores).
 *
 * Todo va al **admin del cantoral** (el del NAS), que es quien escribe el
 * `.cho`, hace commit y push; GitHub Actions regenera `songs.json` y lo sube a
 * Firebase, y la app lo baja la próxima vez que se abre:
 *
 *   app ──► NAS (/api/app/*) ──► GitHub ──► Actions ──► Firebase ──► apps
 *
 * - La app no guarda ningún secreto: manda el pase de Firebase de quien ha
 *   entrado y el NAS comprueba `users/<uid>/isAdmin`.
 * - **Si el NAS no contesta**, el cambio se queda en este móvil (una cola en
 *   AsyncStorage) y se envía solo cuando vuelva (`flushOutbox`).
 * - Quien edita ve su cambio al momento en todas las pantallas (se cambia la
 *   caché del catálogo) y, en cuanto el cantoral publica, se baja solo
 *   (`watchPublish`): no hace falta cerrar y abrir la app.
 *
 * La dirección del NAS vive en Firebase (`songs/editor/url`). Contrato en
 * `mcmapp-cantoral/scripts/admin/README.md` («API para la app»).
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File as LocalFile } from 'expo-file-system';
import { get, getDatabase, ref } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { getFirebaseAuth } from '@/utils/firebaseAuth';
import { logger } from '@/utils/logger';
import { patchCachedNode, revalidateNode } from '@/hooks/useFirebaseData';
import { updateSongInNavLists } from '@/utils/songNavList';
import type { SongsData } from '@/utils/filterSongsData';
import { applyEditToCatalog, type SongSnapshot } from '@/utils/songEditor';

const TIMEOUT_MS = 25_000;
// Un PDF de varias páginas le lleva a la IA unos cuantos minutos.
const READ_TIMEOUT_MS = 480_000;
const UPLOAD_TIMEOUT_MS = 60_000;
const OUTBOX_KEY = '@song_editor_outbox';

export interface EditorCategory {
  letter: string;
  title: string;
  key: string;
}

export interface EditorStatus {
  ok: boolean;
  ai: boolean;
  categories: EditorCategory[];
}

export class EditorApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
  /** No ha llegado al cantoral (sin red, NAS apagado o sin configurar). */
  get unreachable() {
    return this.status === 0 || this.status >= 500;
  }
  /**
   * Reintentar puede arreglarlo: no ha llegado, o ha llegado en mal momento
   * (sesión sin cargar o caducada, espera agotada, demasiadas peticiones).
   */
  get retryable() {
    return this.unreachable || [401, 408, 425, 429].includes(this.status);
  }
}

let cachedBase: { at: number; url: string | null } | null = null;

/** Dirección del admin del cantoral, o null si no está configurada. */
export async function getEditorBaseUrl(): Promise<string | null> {
  if (cachedBase && Date.now() - cachedBase.at < 5 * 60_000)
    return cachedBase.url;
  let url: string | null = null;
  try {
    const snap = await get(
      ref(getDatabase(getFirebaseApp()), 'songs/editor/url'),
    );
    const v = snap.val();
    if (typeof v === 'string' && /^https?:\/\//.test(v)) url = v;
  } catch (e) {
    logger.warn('songEditor: sin songs/editor/url', e);
  }
  url = (url ?? process.env.EXPO_PUBLIC_CANTORAL_ADMIN_URL ?? '').replace(
    /\/+$/,
    '',
  );
  cachedBase = { at: Date.now(), url: url || null };
  return cachedBase.url;
}

async function call<T>(
  path: string,
  init: { method?: string; json?: unknown; form?: FormData; timeout?: number },
): Promise<T> {
  const base = await getEditorBaseUrl();
  if (!base) throw new EditorApiError('El cantoral no está conectado', 0);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeout ?? TIMEOUT_MS);
  try {
    // Dentro del `try`: con el pase caducado y sin red, renovarlo también falla.
    const token = await getFirebaseAuth().currentUser?.getIdToken();
    if (!token) throw new EditorApiError('Inicia sesión para editar', 401);
    const res = await fetch(`${base}${path}`, {
      method: init.method ?? 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.json !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
      },
      body:
        init.form ??
        (init.json !== undefined ? JSON.stringify(init.json) : undefined),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      throw new EditorApiError(
        typeof data.error === 'string' ? data.error : `Error ${res.status}`,
        res.status,
      );
    }
    return data as T;
  } catch (e) {
    if (e instanceof EditorApiError) throw e;
    // El motivo de verdad, al registro: no siempre es la red.
    logger.warn('songEditor: petición', path, e);
    throw new EditorApiError('El cantoral no contesta', 0);
  } finally {
    clearTimeout(timer);
  }
}

/** ¿Está el admin del cantoral a mano? (y si tiene la IA para leer fotos). */
export async function fetchEditorStatus(): Promise<EditorStatus | null> {
  try {
    return await call<EditorStatus>('/api/app/status', {
      method: 'GET',
      timeout: 8000,
    });
  } catch (e) {
    logger.info('songEditor: status', (e as Error).message);
    return null;
  }
}

// ── Cola en el móvil ──

export type OutboxItem =
  | {
      id: string;
      at: number;
      kind: 'edit';
      title: string;
      body: Record<string, unknown>;
    }
  | {
      id: string;
      at: number;
      kind: 'new';
      title: string;
      body: Record<string, unknown>;
    };

const outboxListeners = new Set<() => void>();
let outbox: OutboxItem[] | null = null;

async function loadOutbox(): Promise<OutboxItem[]> {
  if (outbox) return outbox;
  let saved: OutboxItem[];
  try {
    saved = JSON.parse((await AsyncStorage.getItem(OUTBOX_KEY)) ?? '[]');
  } catch {
    saved = [];
  }
  // Otro que la leía a la vez puede haberla cargado ya, y hasta cambiado.
  outbox ??= saved;
  return outbox;
}

/**
 * Cambia la cola sobre lo que hay AHORA, no sobre una copia de antes de
 * esperar: dos guardados a la vez se pisaban y se perdía uno.
 */
async function changeOutbox(change: (items: OutboxItem[]) => OutboxItem[]) {
  await loadOutbox();
  const next = change(outbox ?? []);
  outbox = next;
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(next)).catch(() => {});
  outboxListeners.forEach((l) => l());
}

export function subscribeOutbox(listener: () => void): () => void {
  outboxListeners.add(listener);
  return () => {
    outboxListeners.delete(listener);
  };
}

export async function getOutbox(): Promise<OutboxItem[]> {
  return [...(await loadOutbox())];
}

const PATHS = { edit: '/api/app/song/save', new: '/api/app/song/new' };
let flushing: Promise<number> | null = null;

/**
 * Envía lo que haya pendiente, en orden. Para en el primero que no llegue.
 * Solo se descarta lo que el cantoral rechaza de verdad (`!retryable`):
 * reintentar no lo arregla. Devuelve cuántos quedan.
 */
export function flushOutbox(): Promise<number> {
  if (flushing) return flushing;
  flushing = (async () => {
    for (;;) {
      const [item] = await loadOutbox();
      if (!item) return 0;
      try {
        await call(PATHS[item.kind], { json: item.body });
      } catch (e) {
        if (!(e instanceof EditorApiError) || e.retryable) break;
        logger.warn('songEditor: descartado de la cola', item.title, e);
      }
      await changeOutbox((items) => items.filter((i) => i !== item));
    }
    return (await loadOutbox()).length;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function sendOrQueue(
  kind: OutboxItem['kind'],
  title: string,
  body: Record<string, unknown>,
): Promise<SaveResult> {
  // Lo pendiente va primero, para no adelantar un cambio a otro anterior.
  const pending = await flushOutbox();
  if (pending === 0) {
    try {
      const res = await call<{ pushed?: boolean; warning?: string }>(
        PATHS[kind],
        { json: body },
      );
      return { where: 'sent', pushed: res.pushed !== false };
    } catch (e) {
      if (!(e instanceof EditorApiError) || !e.unreachable) throw e;
    }
  }
  await changeOutbox((items) => [
    ...items,
    { id: `${Date.now()}-${items.length}`, at: Date.now(), kind, title, body },
  ]);
  return { where: 'queued', pushed: false };
}

// ── Esperar a que se publique ──

/** Cada cuánto se mira si el cantoral ha publicado, y hasta cuándo. */
const PUBLISH_POLL_MS = 20_000;
const PUBLISH_GIVE_UP_MS = 6 * 60_000;
let publishWatch: ReturnType<typeof setInterval> | null = null;

/**
 * Tras guardar, el cantoral tarda un par de minutos en publicar (GitHub
 * Actions). Mientras, se pregunta a Firebase de vez en cuando —solo el
 * `updatedAt`, que no cuesta nada— y en cuanto cambia se baja el catálogo
 * nuevo: sin cerrar y abrir la app.
 */
export function watchPublish(): void {
  if (publishWatch) clearInterval(publishWatch);
  const started = Date.now();
  publishWatch = setInterval(() => {
    if (Date.now() - started > PUBLISH_GIVE_UP_MS) {
      if (publishWatch) clearInterval(publishWatch);
      publishWatch = null;
      return;
    }
    void revalidateNode('songs', 'songs').then((changed) => {
      if (changed && publishWatch) {
        clearInterval(publishWatch);
        publishWatch = null;
      }
    });
  }, PUBLISH_POLL_MS);
}

export interface SaveResult {
  /** `sent`: lo tiene el cantoral. `queued`: guardado en este móvil. */
  where: 'sent' | 'queued';
  /** El cantoral ya lo ha subido a GitHub. */
  pushed: boolean;
}

/**
 * El catálogo de este aparato con una edición ya puesta (`applyEditToCatalog`).
 * Esta app pinta y edita la versión CON marcado (2ª voz…, `preferMarkup`): si
 * la canción la trae, lo nuevo va también ahí, o la de antes lo taparía en
 * todas las pantallas hasta que publique el cantoral (revisión, 10/12/2026:
 * pasaba con las seis de Navidad que lo llevan). `undefined` si no está.
 */
export function withLocalEdit(
  data: SongsData,
  category: string,
  filename: string,
  fields: Partial<SongSnapshot>,
): SongsData | undefined {
  const songs = data as unknown as Parameters<typeof applyEditToCatalog>[0];
  const prev = songs[category]?.songs?.find((s) => s?.filename === filename);
  const markup =
    fields.content !== undefined &&
    typeof prev?.contentMarkup === 'string' &&
    prev.contentMarkup !== '';
  const all: Partial<SongSnapshot> & { contentMarkup?: string } = markup
    ? { ...fields, contentMarkup: fields.content }
    : fields;
  return applyEditToCatalog(songs, category, filename, all) as unknown as
    | SongsData
    | undefined;
}

/**
 * Guarda una edición de una canción que ya existe.
 * `changes` y `fields` salen de `buildEdition` (`utils/songEditor.ts`).
 */
export async function saveSongEdition(args: {
  filename: string;
  category: string;
  title: string;
  changes: Record<string, unknown>;
  fields: Partial<SongSnapshot>;
}): Promise<SaveResult> {
  const { filename, category, title, changes, fields } = args;
  const result = await sendOrQueue('edit', title, {
    filename,
    category,
    ...changes,
    editedAt: new Date().toISOString(),
    timestamp: Date.now(),
    platform: Platform.OS,
    // La app no ve las directivas multimedia del `.cho`, así que su «antes»
    // nunca coincide al carácter: manda lo nuevo.
    force: true,
  });
  // En este móvil se ve ya, en todas las pantallas; y en cuanto el cantoral
  // publique, se cambia por la versión de verdad.
  await patchCachedNode('songs', (data) =>
    withLocalEdit(data, category, filename, fields),
  ).catch((e) => logger.warn('songEditor: caché', e));
  // Las listas ya abiertas llevan copia de la canción.
  updateSongInNavLists(filename, {
    ...(fields.content !== undefined && { content: fields.content }),
    ...(fields.key !== undefined && { key: fields.key }),
  });
  if (result.where === 'sent') watchPublish();
  return result;
}

/** Lo último que se mandó desde la hoja (para mandarlos de uno en uno). */
let contentSaves: Promise<unknown> = Promise.resolve();

/**
 * Un cambio del `.cho` hecho desde la hoja (un arreglo, una partitura), por
 * el mismo camino que el editor: se ve ya en este aparato, en todas las
 * pantallas, y llega a todos cuando el cantoral lo publica (sin red, en
 * cuanto vuelva). Antes iba a `songs/ediciones` y en este aparato solo se
 * veía mientras no se salía de la canción (revisión, 10/12/2026).
 */
export function saveSongContent(args: {
  filename: string;
  category: string;
  title: string;
  before: string;
  after: string;
}): Promise<SaveResult> {
  const { filename, category, title, before, after } = args;
  // De uno en uno: el cantoral guarda la canción entera, y dos a la vez
  // (un arreglo justo después de una partitura) podían llegar al revés.
  const run = contentSaves.then(() =>
    saveSongEdition({
      filename,
      category,
      title,
      changes: { contentOld: before, contentNew: after },
      fields: { content: after },
    }),
  );
  contentSaves = run.catch(() => undefined);
  return run;
}

/** Canción nueva: se crea en el repo del cantoral. */
export async function createSong(args: {
  category: string;
  title: string;
  artist?: string;
  key?: string;
  capo?: number;
  content: string;
}): Promise<SaveResult> {
  const result = await sendOrQueue('new', args.title, args);
  if (result.where === 'sent') watchPublish();
  return result;
}

/** Reordena una categoría (renumera sus canciones). Necesita el cantoral. */
export async function reorderCategory(
  category: string,
  order: string[],
): Promise<{ pushed: boolean }> {
  const res = await call<{ pushed?: boolean }>('/api/app/category/reorder', {
    json: { category, order },
  });
  watchPublish();
  return { pushed: res.pushed !== false };
}

export interface ConvertedSong {
  title: string;
  cho: string;
  category?: string;
  doubts?: string[];
}

function fromImport(raw: any): ConvertedSong {
  return {
    title: raw?.meta?.title || raw?.title || '',
    cho: raw?.cho || '',
    category: raw?.category || undefined,
    doubts: Array.isArray(raw?.doubts) ? raw.doubts.map(String) : undefined,
  };
}

/** Texto pegado (letra con acordes encima, ChordPro…) → ChordPro. */
export async function convertPastedText(text: string): Promise<ConvertedSong> {
  return fromImport(await call('/api/app/song/convert', { json: { text } }));
}

/**
 * Un enlace → canción. Los de doceacordes (`doceacordes.es/cancion/<id>`) los
 * convierte el cantoral con su conversor propio, sin IA; otras webs o fotos,
 * con la IA si la tiene.
 */
export async function fetchSongFromUrl(url: string): Promise<ConvertedSong> {
  type Fetched = { title?: string; cho?: string; category?: string };
  const first = await call<Fetched & { job?: string }>(
    '/api/app/song/fetch-url',
    { json: { url, async: true } },
  );
  // Doceacordes y las webs conocidas llegan ya; lo que lee la IA, como trabajo.
  const res = first.job ? await waitForJob<Fetched>(first.job) : first;
  return {
    title: res.title ?? '',
    cho: res.cho ?? '',
    category: res.category,
  };
}

/** ¿Es el texto pegado solo un enlace? */
export function isSongUrl(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}

/** Cada cuánto se pregunta por un trabajo largo, y hasta cuándo. */
const JOB_POLL_MS = 3000;

/** Espera a que el cantoral acabe un trabajo largo (leer con la IA). */
async function waitForJob<T>(job: string): Promise<T> {
  const started = Date.now();
  let misses = 0;
  while (Date.now() - started < READ_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, JOB_POLL_MS));
    let state: {
      status?: string;
      result?: T;
      error?: string;
      code?: number;
    };
    try {
      state = await call(`/api/app/job/${job}`, { method: 'GET' });
      misses = 0;
    } catch (e) {
      // Un corte de red suelto no echa a perder un minuto de lectura.
      if (e instanceof EditorApiError && e.unreachable && ++misses < 4) {
        continue;
      }
      throw e;
    }
    if (state.status === 'done') return state.result as T;
    if (state.status === 'error') {
      throw new EditorApiError(
        state.error || 'No se ha podido leer',
        state.code ?? 500,
      );
    }
  }
  throw new EditorApiError('El cantoral está tardando demasiado', 0);
}

/** Fotos o PDF de un cancionero → canciones leídas con la IA del cantoral. */
export async function readSongPhotos(
  files: { uri: string; name: string; type: string; file?: Blob }[],
): Promise<ConvertedSong[]> {
  const form = new FormData();
  for (const f of files) {
    // En el móvil, el archivo de `expo-file-system` y no `{ uri, name, type }`:
    // desde Expo 58 `fetch` es el de Expo, que esa forma no la admite, y la
    // foto no llegaba a salir del móvil («El cantoral no contesta»).
    if (f.file) form.append('files', f.file, f.name);
    else form.append('files', new LocalFile(f.uri) as unknown as Blob);
  }
  // En segundo plano: leer con la IA pasa del minuto a menudo, y en el
  // iPhone una petición se corta a los 60 s.
  const first = await call<{ job?: string; songs?: unknown[] }>(
    '/api/app/song/read?async=1',
    // Subir unas fotos por datos móviles puede llevar su rato.
    { form, timeout: UPLOAD_TIMEOUT_MS },
  );
  // Un cantoral sin actualizar contesta directamente, sin trabajo.
  const res = first.job
    ? await waitForJob<{ songs?: unknown[] }>(first.job)
    : first;
  return (res.songs ?? []).map(fromImport);
}
