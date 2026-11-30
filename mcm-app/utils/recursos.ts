/**
 * «Lecturas para seguir creciendo» (Contigo): el modelo de datos.
 *
 * Una estantería abierta. Cualquiera con sesión propone un libro y sale al
 * momento en «Propuestas que nos llegan»; los administradores de la app lo
 * editan, lo quitan o lo **promocionan** a la estantería del MCM con un toque.
 * Al promocionarlo deja de ser «la propuesta de alguien» y pasa a ser una
 * recomendación del MCM; si la reseña la escribió una persona, se dice en
 * pequeño («Reseña de Ade»).
 *
 * Está pensado para crecer a otros RECURSOS (películas, series, música,
 * pódcast…): cada ficha lleva un `tipo` y todo lo que depende del tipo (cómo
 * se llama, su icono, qué se marca: «lo he leído» / «la he visto») sale de
 * `RECURSO_TIPOS`. Hoy solo hay libros.
 *
 * Firebase (`/recursos`):
 *   items/<id>       → `Recurso` (sin el id)
 *   reacciones/<id>/<uid> → { gusta?: true, hecho?: true }
 *   updatedAt
 * Reglas y contrato: `docs/funcionalidades/LECTURAS.md`.
 *
 * Lógica pura: `__tests__/recursos.test.ts`.
 */

export type RecursoTipo = 'libro';

export interface RecursoTipoInfo {
  /** «Libro». */
  label: string;
  /** «libros». */
  plural: string;
  /** Icono de Material. */
  icon: 'menu-book';
  /** «Lo he leído» (lo que se marca al haberlo hecho). */
  hecho: string;
  /** «leído» (para «12 lo han leído»). */
  hechoParticipio: string;
}

export const RECURSO_TIPOS: Record<RecursoTipo, RecursoTipoInfo> = {
  libro: {
    label: 'Libro',
    plural: 'libros',
    icon: 'menu-book',
    hecho: 'Lo he leído',
    hechoParticipio: 'leído',
  },
};

export type RecursoEstado = 'propuesta' | 'oficial';

export interface Recurso {
  id: string;
  tipo: RecursoTipo;
  titulo: string;
  autor?: string;
  /** URL https de la portada. */
  portada?: string;
  /** Para saber más (ficha del libro, editorial…). */
  enlace?: string;
  /** Por qué se recomienda. */
  resena?: string;
  /** Quién firma la reseña (se enseña en pequeño). */
  resenaPor?: string;
  estado: RecursoEstado;
  propuestoPor: { uid: string; nombre: string };
  createdAt: number;
  updatedAt?: number;
  /** Cuándo pasó a la estantería del MCM. */
  promovidoAt?: number;
}

/** Lo que se escribe al proponer o editar. */
export interface RecursoDraft {
  tipo: RecursoTipo;
  titulo: string;
  autor: string;
  portada: string;
  enlace: string;
  resena: string;
  resenaPor: string;
}

export const TITULO_MAX = 160;
export const AUTOR_MAX = 120;
export const RESENA_MAX = 1500;
export const FIRMA_MAX = 60;
export const URL_MAX = 500;

export type Reaccion = 'gusta' | 'hecho';
export type ReaccionesNode = Record<
  string,
  Record<string, Partial<Record<Reaccion, boolean>>>
>;

// ── Normalización ────────────────────────────────────────────────────────────

const str = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim().slice(0, max);
  return t || undefined;
};

/** Solo enlaces https (o http, que se sube a https): nada de `javascript:`. */
export function safeUrl(v: unknown): string | undefined {
  const s = str(v, URL_MAX);
  if (!s) return undefined;
  if (/^https:\/\//i.test(s)) return s;
  if (/^http:\/\//i.test(s)) return `https://${s.slice(7)}`;
  return undefined;
}

export function parseRecurso(id: string, raw: unknown): Recurso | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const titulo = str(o.titulo, TITULO_MAX);
  const tipo = o.tipo === 'libro' ? 'libro' : null;
  const estado =
    o.estado === 'oficial' || o.estado === 'propuesta' ? o.estado : null;
  const by = o.propuestoPor as Record<string, unknown> | undefined;
  if (!titulo || !tipo || !estado || !by || typeof by.uid !== 'string') {
    return null;
  }
  return {
    id,
    tipo,
    titulo,
    autor: str(o.autor, AUTOR_MAX),
    portada: safeUrl(o.portada),
    enlace: safeUrl(o.enlace),
    resena: str(o.resena, RESENA_MAX),
    resenaPor: str(o.resenaPor, FIRMA_MAX),
    estado,
    propuestoPor: {
      uid: by.uid,
      nombre: str(by.nombre, FIRMA_MAX) ?? 'Alguien del MCM',
    },
    createdAt: typeof o.createdAt === 'number' ? o.createdAt : 0,
    updatedAt: typeof o.updatedAt === 'number' ? o.updatedAt : undefined,
    promovidoAt: typeof o.promovidoAt === 'number' ? o.promovidoAt : undefined,
  };
}

export function parseRecursos(items: unknown): Recurso[] {
  if (!items || typeof items !== 'object') return [];
  return Object.entries(items as Record<string, unknown>)
    .map(([id, raw]) => parseRecurso(id, raw))
    .filter((r): r is Recurso => !!r);
}

// ── Estantería ────────────────────────────────────────────────────────────────

export interface Estanteria {
  /** La estantería del MCM: lo último promocionado, primero. */
  oficiales: Recurso[];
  /** Las propuestas: la más nueva, primero. */
  propuestas: Recurso[];
}

export function splitEstanteria(list: Recurso[]): Estanteria {
  const oficiales = list
    .filter((r) => r.estado === 'oficial')
    .sort(
      (a, b) => (b.promovidoAt ?? b.createdAt) - (a.promovidoAt ?? a.createdAt),
    );
  const propuestas = list
    .filter((r) => r.estado === 'propuesta')
    .sort((a, b) => b.createdAt - a.createdAt);
  return { oficiales, propuestas };
}

export interface Contadores {
  gusta: number;
  hecho: number;
  mio: { gusta: boolean; hecho: boolean };
}

export function contadores(
  reacciones: ReaccionesNode | null | undefined,
  id: string,
  uid: string | null | undefined,
): Contadores {
  const of = reacciones?.[id] ?? {};
  let gusta = 0;
  let hecho = 0;
  for (const r of Object.values(of)) {
    if (r?.gusta) gusta++;
    if (r?.hecho) hecho++;
  }
  const mine = uid ? of[uid] : undefined;
  return {
    gusta,
    hecho,
    mio: { gusta: !!mine?.gusta, hecho: !!mine?.hecho },
  };
}

// ── Permisos (los mismos que las reglas de Firebase) ────────────────────────

/** ¿Puede esta persona editar o quitar la ficha? Admin siempre; quien la
 *  propuso, mientras siga siendo propuesta. */
export function canEdit(
  r: Recurso,
  uid: string | null | undefined,
  isAdmin: boolean,
): boolean {
  if (isAdmin) return true;
  return !!uid && r.estado === 'propuesta' && r.propuestoPor.uid === uid;
}

// ── Borradores ───────────────────────────────────────────────────────────────

export function emptyDraft(firma = ''): RecursoDraft {
  return {
    tipo: 'libro',
    titulo: '',
    autor: '',
    portada: '',
    enlace: '',
    resena: '',
    resenaPor: firma,
  };
}

export function draftFrom(r: Recurso): RecursoDraft {
  return {
    tipo: r.tipo,
    titulo: r.titulo,
    autor: r.autor ?? '',
    portada: r.portada ?? '',
    enlace: r.enlace ?? '',
    resena: r.resena ?? '',
    resenaPor: r.resenaPor ?? '',
  };
}

/** Lo que falta para poder guardar, o `null` si está bien. */
export function draftProblem(d: RecursoDraft): string | null {
  if (!d.titulo.trim()) return 'Falta el título';
  if (d.titulo.trim().length > TITULO_MAX) return 'El título es muy largo';
  if (d.resena.length > RESENA_MAX) return 'La reseña es muy larga';
  if (d.enlace.trim() && !safeUrl(d.enlace)) {
    return 'El enlace tiene que empezar por https://';
  }
  return null;
}

/**
 * Los campos que se guardan de un borrador (los vacíos, como `null`, para que
 * un `update` los borre al editar).
 */
export function draftFields(
  d: RecursoDraft,
): Record<string, string | null> & { tipo: RecursoTipo; titulo: string } {
  const opt = (v: string, max: number) => v.trim().slice(0, max) || null;
  return {
    tipo: d.tipo,
    titulo: d.titulo.trim().slice(0, TITULO_MAX),
    autor: opt(d.autor, AUTOR_MAX),
    portada: safeUrl(d.portada) ?? null,
    enlace: safeUrl(d.enlace) ?? null,
    resena: opt(d.resena, RESENA_MAX),
    resenaPor: d.resena.trim() ? opt(d.resenaPor, FIRMA_MAX) : null,
  };
}

/** Una ficha nueva, propuesta por `by`. */
export function newRecurso(
  d: RecursoDraft,
  by: { uid: string; nombre: string },
  now: number,
): Omit<Recurso, 'id'> {
  const f = draftFields(d);
  const clean = Object.fromEntries(
    Object.entries(f).filter(([, v]) => v !== null),
  ) as Partial<Recurso>;
  return {
    ...clean,
    tipo: f.tipo,
    titulo: f.titulo,
    estado: 'propuesta',
    propuestoPor: { uid: by.uid, nombre: by.nombre.slice(0, FIRMA_MAX) },
    createdAt: now,
  } as Omit<Recurso, 'id'>;
}

/** El nombre con el que se firma: el del perfil, el de la cuenta o genérico. */
export function firmaDe(
  profileName: string | null | undefined,
  displayName: string | null | undefined,
): string {
  const n = (profileName || displayName || '').trim();
  // Solo el nombre de pila: «Ade», no el nombre completo de la cuenta.
  return (n.split(/\s+/)[0] || 'Alguien del MCM').slice(0, FIRMA_MAX);
}

// ── Búsqueda de libros ───────────────────────────────────────────────────────

export interface BookHit {
  titulo: string;
  autor?: string;
  portada?: string;
  enlace?: string;
  anio?: string;
}

/** Respuesta de Google Books (`/books/v1/volumes`) → libros. */
export function parseGoogleBooks(json: unknown): BookHit[] {
  const items = (json as { items?: unknown[] } | null)?.items;
  if (!Array.isArray(items)) return [];
  const out: BookHit[] = [];
  for (const it of items) {
    const v = (it as { volumeInfo?: Record<string, unknown> })?.volumeInfo;
    const titulo = str(v?.title, TITULO_MAX);
    if (!v || !titulo) continue;
    const sub = str(v.subtitle, TITULO_MAX);
    const authors = Array.isArray(v.authors)
      ? (v.authors as unknown[]).filter((a) => typeof a === 'string')
      : [];
    const links = v.imageLinks as Record<string, unknown> | undefined;
    const img = safeUrl(links?.thumbnail ?? links?.smallThumbnail);
    out.push({
      titulo:
        sub && titulo.length + sub.length < 90 ? `${titulo}. ${sub}` : titulo,
      autor: authors.length
        ? authors.join(', ').slice(0, AUTOR_MAX)
        : undefined,
      // Sin el «doblez» que Google le pinta a la esquina.
      portada: img?.replace('&edge=curl', ''),
      enlace: safeUrl(v.infoLink ?? v.canonicalVolumeLink),
      anio:
        typeof v.publishedDate === 'string'
          ? v.publishedDate.slice(0, 4)
          : undefined,
    });
  }
  return out;
}

/** Respuesta de Open Library (`/search.json`) → libros (plan B). */
export function parseOpenLibrary(json: unknown): BookHit[] {
  const docs = (json as { docs?: unknown[] } | null)?.docs;
  if (!Array.isArray(docs)) return [];
  const out: BookHit[] = [];
  for (const d of docs) {
    const o = d as Record<string, unknown>;
    const titulo = str(o.title, TITULO_MAX);
    if (!titulo) continue;
    const authors = Array.isArray(o.author_name)
      ? (o.author_name as unknown[]).filter((a) => typeof a === 'string')
      : [];
    out.push({
      titulo,
      autor: authors.length ? authors.slice(0, 3).join(', ') : undefined,
      portada:
        typeof o.cover_i === 'number'
          ? `https://covers.openlibrary.org/b/id/${o.cover_i}-M.jpg`
          : undefined,
      enlace:
        typeof o.key === 'string'
          ? `https://openlibrary.org${o.key}`
          : undefined,
      anio:
        typeof o.first_publish_year === 'number'
          ? String(o.first_publish_year)
          : undefined,
    });
  }
  return out;
}
