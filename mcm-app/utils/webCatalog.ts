/**
 * El cantoral publicado, tal como lo da la web del editor
 * (`mcmapp-cantoral/scripts/admin/catalogo.py`). ZONA ESPEJO: el mismo fichero
 * en MCM App y en MCM Cantoral.
 *
 *   GET /api/catalogo                 el índice (1 KB): la huella de cada trozo
 *   GET /api/catalogo/<huella>.json   un trozo; con esa huella no cambia nunca
 *
 * Hay un trozo por categoría: si se corrige una canción, se baja solo su
 * categoría y no el cantoral entero. Los datos tienen la misma forma que
 * `songs/data`, `songs/tags/data` y `songs/packs/data` de Firebase, que siguen
 * leyendo las versiones anteriores y que aquí queda de reserva por si la web
 * no contesta.
 *
 * Reglas del contrato: se comparan huellas, no fechas, y no se hace caso de
 * los campos que no se conozcan.
 */
import { WEB_EDITOR_URL } from '@/utils/webEditor';

export type WebNodeName = 'songs' | 'tags' | 'packs';

export interface WebIndex {
  v: 1;
  /** La versión publicada. */
  foto: string;
  songs: {
    updatedAt: number;
    huella: string;
    /** Categoría → huella de su trozo. */
    partes: Record<string, string>;
    count: number;
  };
  tags: { updatedAt: number; huella: string };
  packs: { updatedAt: number; huella: string };
  /** Los ajustes de MCM Cantoral, enteros. MCM App no los usa. */
  cantoralConfig?: { updatedAt: number; data: Record<string, unknown> };
}

/** De qué trozos salió lo que hay guardado. Sin esto, salió de Firebase. */
export interface WebStamp {
  huella: string;
  partes?: Record<string, string>;
}

export interface WebNode extends WebStamp {
  /** Milisegundos. */
  updatedAt: number;
  data: Record<string, unknown>;
}

/** Con cobertura mala no se espera más: queda Firebase, y lo guardado. */
export const INDEX_TIMEOUT_MS = 10_000;
export const PART_TIMEOUT_MS = 30_000;
/**
 * Dónde apunta la web del editor en Firebase la última versión publicada (el
 * `foto` del índice). Las apps abiertas lo escuchan: nadie pregunta cada rato.
 */
export const VERSION_PATH = 'songs/version';

/** Lo que haya en `VERSION_PATH`, o nada si no es una versión. */
export function publishedVersion(value: unknown): string | null {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value) || null
    : null;
}

/** Varias pantallas preguntan casi a la vez: con una respuesta basta. */
const INDEX_FRESH_MS = 10_000;
/**
 * Firebase apunta la hora de subida, un rato después de publicar: con el mismo
 * cantoral, la suya es más tarde. Hasta esta diferencia se toma por el mismo.
 */
export const FIREBASE_SLACK_MS = 60 * 60_000;

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`la web del cantoral responde ${status}`);
  }
}

async function getJson(path: string, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${WEB_EDITOR_URL}/api/catalogo${path}`, {
      signal: ctrl.signal,
    });
    if (!res.ok) throw new HttpError(res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const isNode = (x: unknown): x is { updatedAt: number; huella: string } => {
  const n = x as { updatedAt?: unknown; huella?: unknown } | null;
  return typeof n?.huella === 'string' && typeof n.updatedAt === 'number';
};

function isIndex(x: unknown): x is WebIndex {
  const i = x as Partial<WebIndex> | null;
  return (
    i?.v === 1 &&
    isNode(i.songs) &&
    isNode(i.tags) &&
    isNode(i.packs) &&
    !!i.songs.partes &&
    Object.keys(i.songs.partes).length > 0
  );
}

/**
 * Cómo fue la última vez que se preguntó a la web: la versión que dio, o que
 * no contestó (y lo que se ve es Firebase o lo guardado). Solo para enseñarlo.
 */
export type WebStatus = { ok: true; foto: string } | { ok: false };

let status: WebStatus | null = null;
const statusListeners = new Set<() => void>();

function setStatus(next: WebStatus | null) {
  status = next;
  statusListeners.forEach((l) => l());
}

/** `null`: en esta sesión aún no se ha preguntado. */
export const getWebStatus = (): WebStatus | null => status;

export function subscribeWebStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

let recent: { at: number; index: Promise<WebIndex> } | null = null;

/** Solo para tests. */
export function __resetWebCatalogForTests() {
  recent = null;
  setStatus(null);
}

/**
 * Qué hay publicado. Con `version` (la que devuelve guardar una canción, o la
 * que avisa Firebase) no se pide nada si es la última que se leyó; si es otra,
 * se pide aparte, por si la red de Vercel aún tiene guardado el índice de antes.
 */
export async function fetchWebIndex(version?: string): Promise<WebIndex> {
  if (!version) {
    if (recent && Date.now() - recent.at < INDEX_FRESH_MS) return recent.index;
  } else {
    // Mientras se espera a una puede salir otra (canciones y etiquetas a la vez).
    let seen: typeof recent = null;
    while (recent && recent !== seen) {
      seen = recent;
      const last = await seen.index.catch(() => null);
      if (last?.foto === version) return last;
    }
  }
  const query = version ? `?foto=${encodeURIComponent(version)}` : '';
  const index = getJson(query, INDEX_TIMEOUT_MS).then((x) => {
    if (!isIndex(x)) throw new Error('el índice del cantoral no se entiende');
    return x;
  });
  const mine = { at: Date.now(), index };
  recent = mine;
  index.then(
    (i) => {
      if (recent === mine) setStatus({ ok: true, foto: i.foto });
    },
    () => {
      if (recent !== mine) return;
      recent = null;
      setStatus({ ok: false });
    },
  );
  return index;
}

const part = (huella: string) =>
  getJson(`/${huella}.json`, PART_TIMEOUT_MS) as Promise<
    Record<string, unknown>
  >;

async function download(
  index: WebIndex,
  name: WebNodeName,
  local: { data?: unknown; partes?: Record<string, string> } | undefined,
): Promise<WebNode> {
  if (name !== 'songs') {
    const { updatedAt, huella } = index[name];
    return { updatedAt, huella, data: await part(huella) };
  }
  const { updatedAt, huella, partes } = index.songs;
  const have = (local?.data ?? {}) as Record<string, unknown>;
  const keys = Object.keys(partes).sort();
  const all = await Promise.all(
    keys.map((k) =>
      have[k] && local?.partes?.[k] === partes[k] ? have[k] : part(partes[k]),
    ),
  );
  return {
    updatedAt,
    huella,
    partes,
    data: Object.fromEntries(keys.map((k, i) => [k, all[i]])),
  };
}

/** Baja un nodo; de las canciones, solo las categorías que no estén en `local`. */
export async function fetchWebNode(
  index: WebIndex,
  name: WebNodeName,
  local?: { data?: unknown; partes?: Record<string, string> },
): Promise<WebNode> {
  try {
    return await download(index, name, local).catch(async (e) => {
      if (!(e instanceof HttpError) || e.status !== 404) throw e;
      // Han publicado entre medias y ese trozo ya no está.
      return download(await fetchWebIndex(`t${Date.now()}`), name, local);
    });
  } catch (e) {
    setStatus({ ok: false });
    throw e;
  }
}

type Stamped = { updatedAt: number; huella?: string };

/**
 * ¿Hay que cambiar lo que hay (`current`) por esto (`incoming`)?
 *
 * `live`: es lo que la web dice AHORA. Entonces manda sobre lo que venga de
 * Firebase aunque su hora sea anterior. Lo que llega por otro camino (la
 * semilla, la wifi del coro) puede ser viejo, y se mira la hora.
 */
export function isNewerNode(
  current: Stamped | undefined,
  incoming: Stamped,
  live = false,
): boolean {
  const now = current?.updatedAt ?? 0;
  if (incoming.huella && current?.huella) {
    // La misma hora no significa lo mismo: dos publicaciones se pueden cruzar.
    return incoming.huella !== current.huella && incoming.updatedAt >= now;
  }
  if (incoming.huella) return live || incoming.updatedAt > now;
  return incoming.updatedAt > now + (current?.huella ? FIREBASE_SLACK_MS : 0);
}
