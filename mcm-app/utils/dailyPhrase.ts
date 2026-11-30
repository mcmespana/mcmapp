/**
 * La frase del día de Contigo: corta y certera, para abrir el día.
 *
 * De dónde sale:
 *   1. Un versículo del **evangelio del día** (el que trae el scraper a
 *      `seccion_oracion/lecturas/<fecha>`): se escoge una frase de lo que dice
 *      Jesús —lo que va entre comillas— que tenga buen tamaño para leerse de
 *      un vistazo (`pickGospelPhrase`).
 *   2. Las **frases de Santa María Rosa Molas** que se cargan en Firebase
 *      (`/frases`, ver `docs/funcionalidades/FRASE_DEL_DIA.md`). Mientras la
 *      lista esté vacía, todo es evangelio.
 *
 * Con frases cargadas, por defecto se ALTERNAN (un día cada cosa); el nodo
 * puede fijar `modo: 'evangelio' | 'frases' | 'alterna'` y clavar una frase a
 * una fecha (`fechas`).
 *
 * Lógica pura: se prueba en `__tests__/dailyPhrase.test.ts`.
 */

export type PhraseKind = 'evangelio' | 'maria-rosa';

export interface DailyPhrase {
  text: string;
  /** «Mt 5, 1-12» o «Santa María Rosa Molas». */
  source: string;
  kind: PhraseKind;
}

export interface CatalogPhrase {
  texto: string;
  fuente?: string;
}

export type PhraseMode = 'evangelio' | 'frases' | 'alterna';

export interface PhraseCatalog {
  modo: PhraseMode;
  frases: CatalogPhrase[];
  /**
   * Frase fija para un día: clave `YYYY-MM-DD` (ese día) o `MM-DD` (todos los
   * años); valor, el índice en `frases` o la frase entera.
   */
  fechas: Record<string, number | CatalogPhrase>;
}

export const MARIA_ROSA = 'Santa María Rosa Molas';

/** Tamaño de una frase que se lee de un vistazo (caracteres). */
export const PHRASE_MIN = 28;
export const PHRASE_MAX = 150;
/** El punto ideal. */
const PHRASE_SWEET = 85;

// ── Catálogo ──────────────────────────────────────────────────────────────────

function cleanPhrase(raw: unknown): CatalogPhrase | null {
  if (typeof raw === 'string') {
    const texto = raw.trim();
    return texto ? { texto } : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const texto = typeof o.texto === 'string' ? o.texto.trim() : '';
  if (!texto) return null;
  const fuente = typeof o.fuente === 'string' ? o.fuente.trim() : '';
  return fuente ? { texto, fuente } : { texto };
}

/** Lo que venga de Firebase, a algo usable (lista vacía si no hay nada). */
export function normalizeCatalog(raw: unknown): PhraseCatalog {
  const o =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  // Firebase devuelve los arrays con huecos como objetos { "0": …, "2": … }.
  const list = Array.isArray(o.frases)
    ? o.frases
    : o.frases && typeof o.frases === 'object'
      ? Object.values(o.frases as object)
      : [];
  const frases = list.map(cleanPhrase).filter((p): p is CatalogPhrase => !!p);
  const fechas: PhraseCatalog['fechas'] = {};
  if (o.fechas && typeof o.fechas === 'object') {
    for (const [k, v] of Object.entries(o.fechas as object)) {
      if (!/^(\d{4}-)?\d{2}-\d{2}$/.test(k)) continue;
      if (typeof v === 'number' && Number.isInteger(v)) fechas[k] = v;
      else {
        const p = cleanPhrase(v);
        if (p) fechas[k] = p;
      }
    }
  }
  const modo: PhraseMode =
    o.modo === 'evangelio' || o.modo === 'frases' || o.modo === 'alterna'
      ? o.modo
      : 'alterna';
  return { modo, frases, fechas };
}

// ── Evangelio ─────────────────────────────────────────────────────────────────

/** Palabras que suelen marcar una frase con miga. */
const RICH_WORDS = [
  'dios',
  'padre',
  'amor',
  'amad',
  'ama',
  'reino',
  'vida',
  'paz',
  'corazón',
  'dichosos',
  'bienaventurados',
  'fe',
  'luz',
  'perdón',
  'perdona',
  'misericordia',
  'alegría',
  'no temáis',
  'no tengáis miedo',
  'venid',
  'seguidme',
  'creed',
  'pobres',
  'hijo',
];

/** Lo que delata narración, no palabra de Jesús. */
const NARRATIVE =
  /\b(dijo|respondió|preguntó|contestó|les decía|replicó|añadió)\b/i;

function sentences(text: string): string[] {
  const out: string[] = [];
  // No se corta en «;»: en el evangelio une dos mitades de la misma frase
  // («Como el Padre me ha amado, así os he amado yo; permaneced en mi amor»).
  const re = /[^.!?]+[.!?]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m[0].trim());
  return out;
}

function tidy(s: string): string {
  let t = s
    .replace(/[«»“”"]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[—–\-,:\s]+/, '')
    .trim();
  // Una frase que empieza por «Y » o «Pero » se lee coja sin lo de antes.
  t = t.replace(/^(y|pero|pues|entonces)\s+/i, '');
  if (t) t = t[0].toLocaleUpperCase('es') + t.slice(1);
  return t;
}

function score(s: string, fromQuote: boolean, byJesus: boolean): number {
  let v = -Math.abs(s.length - PHRASE_SWEET) / 4;
  if (fromQuote) v += 20;
  if (byJesus) v += 15;
  // La voz de Jesús a los suyos: «os», «vosotros», «yo».
  if (/\b(os|vosotros|yo)\b/i.test(s)) v += 4;
  const lower = s.toLocaleLowerCase('es');
  let rich = 0;
  for (const w of RICH_WORDS) {
    if (new RegExp(`(^|[^a-záéíóúñ])${w}([^a-záéíóúñ]|$)`).test(lower)) rich++;
  }
  v += Math.min(rich, 2) * 8;
  if (NARRATIVE.test(s)) v -= 25;
  // Las preguntas suelen ser de quien discute con Jesús.
  if (/\?$/.test(s)) v -= 12;
  return v;
}

/**
 * La frase más «de llevar puesta» de un evangelio. Prefiere lo que dice
 * Jesús (lo que va entre comillas), de tamaño medio y con alguna palabra de
 * peso; si no hay comillas, cualquier frase menos la primera («En aquel
 * tiempo…»). `null` si no hay nada que valga.
 */
export function pickGospelPhrase(
  texto: string | undefined | null,
  cita?: string,
): DailyPhrase | null {
  if (!texto) return null;
  const flat = texto.replace(/\s+/g, ' ');
  const candidates: {
    s: string;
    quote: boolean;
    jesus: boolean;
    order: number;
  }[] = [];

  // Las comillas españolas mandan y pueden llevar otras dentro («… "…" …»);
  // las inglesas solo se miran si el texto no usa las españolas.
  const quoteRe = flat.includes('«') ? /«([^»]+)»/g : /[“"]([^”"]+)[”"]/g;
  let m: RegExpExecArray | null;
  let order = 0;
  let lastEnd = 0;
  while ((m = quoteRe.exec(flat))) {
    // ¿Quién habla? Lo que hay entre la cita anterior y esta («Jesús les
    // dijo:», «Él respondió:»).
    const lead = flat.slice(lastEnd, m.index);
    const jesus = /\b(Jesús|Él|el Señor)\b/.test(lead);
    lastEnd = m.index + m[0].length;
    const inner = m[1].trim();
    const parts = sentences(/[.!?]$/.test(inner) ? inner : `${inner}.`);
    for (const p of parts) {
      candidates.push({ s: tidy(p), quote: true, jesus, order: order++ });
    }
  }
  if (candidates.length === 0) {
    sentences(flat)
      .slice(1)
      .forEach((p) =>
        candidates.push({
          s: tidy(p),
          quote: false,
          jesus: false,
          order: order++,
        }),
      );
  }

  const ok = candidates.filter(
    (c) => c.s.length >= PHRASE_MIN && c.s.length <= PHRASE_MAX,
  );
  if (ok.length === 0) return null;
  // Empate: la que va antes en el texto.
  ok.sort(
    (a, b) =>
      score(b.s, b.quote, b.jesus) - score(a.s, a.quote, a.jesus) ||
      a.order - b.order,
  );
  return {
    text: ok[0].s,
    source: cita?.trim() || 'Evangelio del día',
    kind: 'evangelio',
  };
}

/**
 * El evangelio tal como lo guarda el scraper en
 * `seccion_oracion/lecturas/<fecha>/evangelio`: varias fuentes a la vez y
 * `activoTexto` / `activoComentario` diciendo cuál vale (dominicos para los
 * días futuros, vidaNueva para hoy). Única copia de esta lectura: la usan
 * `useDailyReadings` y el aviso de la mañana.
 */
export function gospelFromNode(node: unknown): {
  texto: string;
  cita: string;
  comentario: string;
  comentarista: string;
  url: string;
} | null {
  if (!node || typeof node !== 'object') return null;
  const e = node as Record<string, unknown>;
  const str = (k: string) => (typeof e[k] === 'string' ? (e[k] as string) : '');
  const activoTexto = str('activoTexto') || 'vidaNueva';
  const activoComentario = str('activoComentario') || 'vidaNueva';
  return {
    texto: str(`${activoTexto}EvangelioTexto`),
    cita: str(`${activoTexto}Cita`),
    comentario: str(`${activoComentario}Comentario`),
    comentarista: str(`${activoComentario}Comentarista`),
    url: str(`${activoTexto}URL`),
  };
}

// ── Elección del día ──────────────────────────────────────────────────────────

/** Días desde el 1/1/2026 (en UTC: no le afecta el cambio de hora). */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(
    (Date.UTC(y, m - 1, d) - Date.UTC(2026, 0, 1)) / 86_400_000,
  );
}

/** Índice de la frase del catálogo para ese día. Salta por la lista con un
 *  paso grande para que dos días seguidos no den frases vecinas. */
export function catalogIndex(date: string, length: number): number {
  if (length <= 0) return -1;
  const n = dayNumber(date);
  const stride = length > 7 && length % 7 !== 0 ? 7 : 1;
  return (((n * stride) % length) + length) % length;
}

function fromCatalog(p: CatalogPhrase): DailyPhrase {
  return { text: p.texto, source: p.fuente || MARIA_ROSA, kind: 'maria-rosa' };
}

/**
 * La frase de un día. `gospel` es el evangelio de ese día (si ya se tiene) y
 * `catalog`, el nodo `/frases` (si se ha podido leer).
 */
export function choosePhrase(
  date: string,
  gospel: { texto?: string; cita?: string } | null | undefined,
  catalog: PhraseCatalog | null | undefined,
): DailyPhrase | null {
  const fromGospel = () => pickGospelPhrase(gospel?.texto, gospel?.cita);
  if (!catalog) return fromGospel();

  const pinned = catalog.fechas[date] ?? catalog.fechas[date.slice(5)];
  if (pinned !== undefined) {
    const p = typeof pinned === 'number' ? catalog.frases[pinned] : pinned;
    if (p) return fromCatalog(p);
  }

  const idx = catalogIndex(date, catalog.frases.length);
  const fromList = () => (idx >= 0 ? fromCatalog(catalog.frases[idx]) : null);

  if (catalog.modo === 'evangelio') return fromGospel() ?? fromList();
  if (catalog.modo === 'frases') return fromList() ?? fromGospel();
  // Alterna: días pares, María Rosa; impares, evangelio. Si falta una, la otra.
  return dayNumber(date) % 2 === 0
    ? (fromList() ?? fromGospel())
    : (fromGospel() ?? fromList());
}
