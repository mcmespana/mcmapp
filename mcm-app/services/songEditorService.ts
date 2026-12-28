/**
 * Guardar desde el editor de canciones (solo administradores).
 *
 * Todo va a la web del editor (`utils/webEditor.ts`), que lo guarda en la base
 * de datos del cantoral. Las apps lo leen de ahí mismo; las versiones
 * anteriores, de Firebase, adonde llega por GitHub un par de minutos después:
 *
 *   app ──► web del editor (/api/app/*) ──► base de datos ──► apps
 *                                                └──► GitHub ──► Firebase
 *
 * - La app no guarda ningún secreto: manda el pase de Firebase de quien ha
 *   entrado y la web comprueba `users/<uid>/isAdmin`.
 * - **Si la web no contesta**, el cambio se queda en este móvil (una cola en
 *   AsyncStorage) y se envía solo cuando vuelva (`flushOutbox`).
 * - Quien edita ve su cambio al momento en todas las pantallas (se cambia la
 *   caché del catálogo), y la versión de verdad se baja nada más guardar.
 *
 * Contrato en `mcmapp-cantoral/scripts/admin/README.md` («API para la app»).
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File as LocalFile } from 'expo-file-system';
import { onConnected } from '@/services/firebaseWrites';
import { getFirebaseAuth } from '@/utils/firebaseAuth';
import { logger } from '@/utils/logger';
import { patchCachedNode, revalidateNode } from '@/hooks/useFirebaseData';
import { updateSongInNavLists } from '@/utils/songNavList';
import type { SongsData } from '@/utils/filterSongsData';
import { applyEditToCatalog, type SongSnapshot } from '@/utils/songEditor';
import { WEB_EDITOR_URL } from '@/utils/webEditor';

const TIMEOUT_MS = 25_000;
// Un PDF de varias páginas le lleva a la IA unos cuantos minutos.
const READ_TIMEOUT_MS = 480_000;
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
  /** No ha llegado al cantoral (sin red, o la web del editor no contesta). */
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

async function call<T>(
  path: string,
  init: { method?: string; json?: unknown; form?: FormData; timeout?: number },
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeout ?? TIMEOUT_MS);
  try {
    // Dentro del `try`: con el pase caducado y sin red, renovarlo también falla.
    const token = await getFirebaseAuth().currentUser?.getIdToken();
    if (!token) throw new EditorApiError('Inicia sesión para editar', 401);
    const res = await fetch(`${WEB_EDITOR_URL}${path}`, {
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
    // Un 403 sin motivo no es del cantoral, que siempre dice por qué: es el
    // control antirrobots de Vercel. No ha llegado, así que no se descarta.
    if (res.status === 403 && typeof data.error !== 'string') {
      throw new EditorApiError('El cantoral no contesta', 0);
    }
    if (!res.ok) {
      throw new EditorApiError(
        typeof data.error === 'string'
          ? data.error
          : res.status === 413
            ? 'Pesa demasiado: prueba con menos páginas o con una foto'
            : `Error ${res.status}`,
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
        showPublished(await call<Saved>(PATHS[item.kind], { json: item.body }));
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

/**
 * Lo que se quedó en este móvil sale solo, sin tener que volver al editor.
 * Firebase dice cuándo hay conexión: al apuntarse (abrir la app, volver a
 * ella) y cada vez que se recupera. Devuelve cómo dejar de escuchar.
 */
export function flushOutboxWhenOnline(): () => void {
  const flush = async () => {
    if (!(await loadOutbox()).length) return;
    // Recién abierta la app, la sesión aún se está leyendo.
    await getFirebaseAuth().authStateReady();
    await flushOutbox();
  };
  return onConnected(() => {
    flush().catch((e) => logger.warn('songEditor: enviar lo pendiente', e));
  });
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
      const res = await call<Saved>(PATHS[kind], { json: body });
      return { where: 'sent', foto: res.foto };
    } catch (e) {
      if (!(e instanceof EditorApiError) || !e.unreachable) throw e;
    }
  }
  await changeOutbox((items) => [
    ...items,
    { id: `${Date.now()}-${items.length}`, at: Date.now(), kind, title, body },
  ]);
  return { where: 'queued' };
}

/** Lo que contesta la web al guardar: `foto`, la versión en la que ya está. */
type Saved = { foto?: string };

/** Baja ya lo que se acaba de guardar. Si falla, se bajará solo en un rato. */
function showPublished({ foto }: Saved): void {
  if (foto) void revalidateNode('songs', 'songs', foto);
}

export interface SaveResult {
  /** `sent`: lo tiene el cantoral. `queued`: guardado en este móvil. */
  where: 'sent' | 'queued';
  /** La versión del cantoral en la que ya está. */
  foto?: string;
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
  return applyEditToCatalog(songs, category, filename, all) as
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
  // En este móvil se ve ya, en todas las pantallas, y enseguida se cambia
  // por la versión de verdad.
  await patchCachedNode('songs', (data) =>
    withLocalEdit(data, category, filename, fields),
  ).catch((e) => logger.warn('songEditor: caché', e));
  // Las listas ya abiertas llevan copia de la canción.
  updateSongInNavLists(filename, {
    ...(fields.content !== undefined && { content: fields.content }),
    ...(fields.key !== undefined && { key: fields.key }),
  });
  showPublished(result);
  return result;
}

/** Lo último que se mandó desde la hoja (para mandarlos de uno en uno). */
let contentSaves: Promise<unknown> = Promise.resolve();

/**
 * Un cambio del `.cho` hecho desde la hoja (un arreglo, una partitura), por
 * el mismo camino que el editor: se ve ya en este aparato, en todas las
 * pantallas, y a los demás les llega en un minuto (sin red, en cuanto
 * vuelva). Antes iba a `songs/ediciones` y en este aparato solo se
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
  showPublished(result);
  return result;
}

/** Reordena una categoría (renumera sus canciones). Necesita el cantoral. */
export async function reorderCategory(
  category: string,
  order: string[],
): Promise<void> {
  showPublished(
    await call<Saved>('/api/app/category/reorder', {
      json: { category, order },
    }),
  );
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
  const res = await callLong<{
    title?: string;
    cho?: string;
    category?: string;
  }>('/api/app/song/fetch-url', { json: { url, async: true } });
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

/**
 * Lo que lee la IA tarda más de un minuto. La web contesta por la misma
 * petición, mandando espacios mientras trabaja para que el iPhone no la corte
 * a los 60 s, y al final `{ status, result | error }`. Lo que no necesita IA
 * llega tal cual.
 */
async function callLong<T>(
  path: string,
  init: Parameters<typeof call>[1],
): Promise<T> {
  const res = await call<
    T & { status?: string; result?: T; error?: string; code?: number }
  >(path, { ...init, timeout: READ_TIMEOUT_MS });
  if (res.status === 'error') {
    throw new EditorApiError(
      res.error || 'No se ha podido leer',
      res.code ?? 500,
    );
  }
  return res.status === 'done' ? (res.result as T) : res;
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
    else form.append('files', new LocalFile(f.uri) as Blob);
  }
  const res = await callLong<{ songs?: unknown[] }>(
    '/api/app/song/read?async=1',
    { form },
  );
  return (res.songs ?? []).map(fromImport);
}
