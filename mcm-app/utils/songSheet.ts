/**
 * Hoja de canción: ChordPro (ya parseado por ChordSheetJS) → modelo propio →
 * HTML que pinta el WebView.
 *
 * Por qué no `HtmlDivFormatter` de ChordSheetJS: parte cada línea en columnas
 * que van de acorde a acorde («a|quí»), no en palabras, y el salto de línea en
 * un móvil caía donde caía la columna («Miembro de / un pueblo, tengo
 * familia.»). Aquí cada línea se trocea en PALABRAS (un acorde a media palabra
 * queda dentro de su palabra) y el script de maquetación
 * (`utils/songSheetLayout.ts`) elige dónde partir una línea que no cabe:
 * primero tras un punto o una coma, nunca detrás de un artículo.
 *
 * Además del troceo, el modelo entiende la estructura de la canción:
 *  - Secciones: estrofa, estribillo, puente, intro de solo acordes.
 *  - Un `{soc}` pegado a la estrofa (sin línea en blanco) abre su propia
 *    sección: ChordSheetJS lo metía en el mismo párrafo y el estribillo no se
 *    separaba.
 *  - Estribillos repetidos (idénticos o casi): se marcan para que la vista
 *    compacta los pliegue en una línea «Estribillo».
 *  - `{chorus}` (ChordPro estándar: «aquí va el estribillo») se expande.
 *  - Estrofas numeradas: la numeración a mano («1. Hay muchas…») se quita del
 *    texto y se pinta con el mismo estilo que la automática.
 *  - Las marcas de revisión («♩ REVISAR ACORDES») salen de la letra y van a
 *    la cabecera.
 *
 * El ChordPro llega ESCAPADO (ver `useSongProcessor`): todo el texto que sale
 * del `Song` ya es HTML seguro y aquí no se vuelve a escapar.
 */
import type { Song } from 'chordsheetjs';
import { abcFoldKey, type AbcFold } from './abcFold';
import { ARR_SENTINEL } from './arrangements';
import { convertChord, type Notation } from './chordNotation';
import { foldFromSentinel, foldGroupHtml, isFoldSentinel } from './songFold';
import { chordSignature, foldable, notesSignature } from './songSheetRepeats';

/** Centinela de `{chorus}`: se convierte en comentario antes de parsear. */
export const CHORUS_REF_SENTINEL = '@@CHORUS@@';

/**
 * Centinelas de un `{soc}`…`{eoc}` (o puente, o estrofa) con una partitura
 * dentro. ChordSheetJS pierde el tipo del bloque en cuanto entra el
 * `{start_of_abc}`: las líneas de después salían sin marcar y el estribillo
 * no parecía estribillo (usuario, 10/12/2026). `markEnvsWithAbc` (lo llama
 * `parseChordPro`) cambia la apertura y el cierre por comentarios y
 * `buildSheet` los lee. Sin `& < > "`: el texto se escapa antes de parsear.
 */
export const ENV_SENTINEL = '@@ENV@@';
export const ENV_END_SENTINEL = '@@ENVEND@@';

const ENV_START_RE =
  /^\s*\{\s*start_of_(chorus|bridge|verse)\s*(?::\s*(.*?))?\s*\}\s*$/i;
const ENV_END_RE = /^\s*\{\s*end_of_(chorus|bridge|verse)\s*\}\s*$/i;
const ABC_START_RE = /^\s*\{\s*(?:start_of_abc|soa)\b/i;

/** Ver `ENV_SENTINEL`. Deja el mismo número de líneas. */
export function markEnvsWithAbc(text: string): string {
  if (!/start_of_abc|\{\s*soa\b/i.test(text)) return text;
  const lines = text.split('\n');
  let env: { at: number; type: string; label: string; abc: boolean } | null =
    null;
  for (let i = 0; i < lines.length; i++) {
    const st = ENV_START_RE.exec(lines[i]);
    if (st) {
      env = {
        at: i,
        type: st[1].toLowerCase(),
        label: (st[2] ?? '').trim(),
        abc: false,
      };
      continue;
    }
    if (!env) continue;
    if (ABC_START_RE.test(lines[i])) {
      env.abc = true;
      continue;
    }
    if (ENV_END_RE.test(lines[i])) {
      if (env.abc) {
        lines[env.at] = `{comment: ${ENV_SENTINEL}${env.type}:${env.label}}`;
        lines[i] = `{comment: ${ENV_END_SENTINEL}}`;
      }
      env = null;
    }
  }
  return lines.join('\n');
}

export interface SheetSegment {
  /** Acorde (ya transportado y en la notación pedida) o '' si no hay. */
  chord: string;
  /** Texto bajo el acorde. Puede acabar en espacio (fin de palabra). */
  text: string;
  /**
   * Marcado del cantoral sobre este trozo de letra (`<i>` 2ª voz, `<u>`
   * altas/bajas, `<b>` énfasis), como clases: `'i'`, `'u b'`…
   */
  mk?: string;
  /** El «acorde» es una anotación (`[*CLAP]`): no se transporta. */
  ann?: boolean;
}

/** Una palabra con su espacio final: la unidad que nunca se parte. */
export interface SheetAtom {
  segs: SheetSegment[];
}

export type SheetLine =
  | { kind: 'lyrics'; atoms: SheetAtom[]; src: number | null }
  | { kind: 'chords'; chords: string[]; note: string; src: number | null }
  | { kind: 'comment'; text: string; src: number | null }
  | { kind: 'arr'; text: string; src: number | null }
  /**
   * Partitura ABC (`{start_of_abc: Etiqueta}` … `{end_of_abc}`): el texto ABC
   * tal cual (SIN escapar: el HTML lo codifica al emitirlo) y la etiqueta del
   * bloque, ya escapada como todo lo que sale del `Song`. La pinta abcjs
   * dentro de la hoja (`utils/songSheetAbc.ts`).
   */
  | { kind: 'abc'; abc: string; label: string | null; src: number | null };

export type SectionKind =
  | 'verse'
  | 'chorus'
  | 'bridge'
  | 'instrumental'
  | 'note';

export interface SheetSection {
  kind: SectionKind;
  /** Etiqueta visible («Estribillo», «Puente», «Intro»…), si la hay. */
  label: string | null;
  /** Número de estrofa (solo `verse`). */
  number: number | null;
  lines: SheetLine[];
  /**
   * Si esta sección repite otra anterior: índice de la primera aparición, si
   * la letra es idéntica (`exact`) o solo casi igual, y si lleva los mismos
   * acordes (un estribillo que sube de tono tiene la misma letra y no).
   */
  repeatOf: {
    index: number;
    exact: boolean;
    sameChords: boolean;
    /** Mismos arreglos y notas dentro (sin decir: sí). */
    sameNotes?: boolean;
  } | null;
  /** El estribillo no venía marcado: se deduce porque el bloque se repite. */
  inferred?: boolean;
  /** Parte plegada (`FOLD_SENTINEL`): su etiqueta («Otras estrofas»). */
  fold?: string;
  /**
   * Líneas en blanco que había en el `.cho` justo antes de esta sección (0,
   * 1 o 2 = «dos o más»). Es el hueco que pidió quien maquetó la canción, y
   * se respeta: 0 cuando la sección empieza por un cambio de tipo (un
   * `{soc}` pegado) o por una etiqueta.
   */
  breakBefore: 0 | 1 | 2;
}

export interface SheetModel {
  sections: SheetSection[];
  /** Avisos de revisión pendientes («REVISAR ACORDES»…), fuera de la letra. */
  reviewNotes: string[];
  /** Las estrofas traían número escrito a mano. */
  manualNumbers: boolean;
}

export interface BuildSheetOptions {
  notation: Notation;
}

// ─── Clasificación de comentarios ────────────────────────────────────────────

const REVIEW_RE = /revis|pendiente|\bto ?do\b/i;
const CHORUS_LABEL_RE = /^(estribillo|coro|chorus)\b/i;
const BRIDGE_LABEL_RE = /^(puente|pre-?estribillo|bridge)\b/i;
const INSTRUMENTAL_LABEL_RE =
  /^(intro|instrumental|interludio|final|outro|solo)\b/i;
const VERSE_LABEL_RE = /^estrofa\s*(\d+)?\s*$/i;
/** «1. Hay muchas…», «2) Porque…», «3.- Vas…» */
const MANUAL_NUMBER_RE = /^(\s*)(\d{1,2})\s*(?:[.)º°ª]|\.-)\s+/;

/** Quita emoji/símbolos decorativos del principio y del final de una etiqueta. */
function cleanLabel(text: string): string {
  return text
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}).]+$/u, '')
    .trim();
}

// ─── Utilidades de texto ─────────────────────────────────────────────────────

/** Texto de letra normalizado para comparar estribillos. */
export function normalizeLyrics(text: string): string {
  return text
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(?\s*\b(bis|x\s?\d+)\b\s*\)?/g, ' ')
    .replace(/[^a-zñ0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parecido entre dos letras normalizadas: 1 − distancia de edición por palabras. */
export function lyricsSimilarity(a: string, b: string): number {
  const wa = a ? a.split(' ') : [];
  const wb = b ? b.split(' ') : [];
  if (wa.length === 0 && wb.length === 0) return 1;
  if (wa.length === 0 || wb.length === 0) return 0;
  let prev = Array.from({ length: wb.length + 1 }, (_, j) => j);
  for (let i = 1; i <= wa.length; i++) {
    const cur = [i];
    for (let j = 1; j <= wb.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (wa[i - 1] === wb[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return 1 - prev[wb.length] / Math.max(wa.length, wb.length);
}

/** A partir de este parecido, un estribillo cuenta como «casi igual». */
export const NEAR_REPEAT_THRESHOLD = 0.8;

function lineText(line: SheetLine): string {
  if (line.kind !== 'lyrics') return '';
  return line.atoms.map((a) => a.segs.map((s) => s.text).join('')).join('');
}

function sectionLyrics(section: SheetSection): string {
  return normalizeLyrics(section.lines.map(lineText).join(' '));
}

// ─── Troceo de una línea en palabras ─────────────────────────────────────────

interface RawSeg {
  chord: string;
  text: string;
  mk?: string;
  ann?: boolean;
}

/** Etiqueta de marcado ya escapada (`&lt;i&gt;`, `&lt;/u&gt;`…). */
const MARKUP_RE = /&lt;(\/?)([iub])&gt;/gi;

/**
 * Quita el marcado del cantoral de un texto (comentarios, etiquetas): donde
 * no se pinta, no tiene que verse «&lt;i&gt;».
 */
export function stripMarkup(text: string): string {
  return text.replace(MARKUP_RE, '');
}

/**
 * Reparte el marcado de una línea (`<i>2ª voz</i>`, que puede cruzar
 * acordes) en trozos con su clase. `state` es lo abierto al empezar y se
 * actualiza: así una etiqueta que se abre en un par y se cierra en otro
 * marca todo lo de en medio. Las etiquetas no se pintan nunca.
 */
export function applyMarkup(
  seg: { chord: string; text: string; ann?: boolean },
  state: Set<string>,
): RawSeg[] {
  const out: RawSeg[] = [];
  let first = true;
  let last = 0;
  const push = (text: string) => {
    const mk = state.size ? [...state].sort().join(' ') : undefined;
    if (!text && !first) return;
    out.push({
      chord: first ? seg.chord : '',
      text,
      ...(mk ? { mk } : {}),
      ...(first && seg.ann ? { ann: true } : {}),
    });
    first = false;
  };
  for (const m of seg.text.matchAll(MARKUP_RE)) {
    const before = seg.text.slice(last, m.index);
    if (before || first) push(before);
    const tag = m[2].toLowerCase();
    if (m[1]) state.delete(tag);
    else state.add(tag);
    last = (m.index ?? 0) + m[0].length;
  }
  const rest = seg.text.slice(last);
  if (rest || first) push(rest);
  // Un par que solo era etiquetas deja un trozo vacío sin acorde: fuera.
  return out.filter((r, i) => i === 0 || r.text !== '' || r.chord !== '');
}

/**
 * Parte los pares acorde+letra de una línea en palabras. Un acorde a media
 * palabra («a[G]quí») queda como segundo segmento de la misma palabra; un
 * segmento con varias palabras («[C]Seas quien seas ») se reparte: el acorde
 * va con la primera y las demás salen sin acorde.
 */
export function splitIntoAtoms(raw: RawSeg[]): SheetAtom[] {
  const atoms: SheetAtom[] = [];
  let cur: SheetSegment[] = [];
  const flush = () => {
    if (cur.length) atoms.push({ segs: cur });
    cur = [];
  };
  for (const { chord, text, mk, ann } of raw) {
    const extra = (c: string): Partial<SheetSegment> => ({
      ...(mk ? { mk } : {}),
      ...(c && ann ? { ann: true } : {}),
    });
    // Trozos de «palabra + espacios»; el primero puede ser solo espacios.
    // Varios espacios seguidos cuentan como uno: en la letra no significan
    // nada y harían una palabra más ancha que la pantalla.
    const parts = (text.match(/[^\s]+\s*|\s+/g) ?? ['']).map((p) =>
      p.replace(/\s+$/, (sp) => (sp ? ' ' : '')),
    );
    parts.forEach((part, i) => {
      const segChord = i === 0 ? chord : '';
      const startsWithSpace = /^\s/.test(part);
      if (startsWithSpace) {
        // Espacio suelto: cierra la palabra en curso (o es un acorde «al
        // aire», sobre un hueco, como en «[G] [C] [D]»).
        if (cur.length && !segChord) {
          cur[cur.length - 1] = {
            ...cur[cur.length - 1],
            text: cur[cur.length - 1].text + part,
          };
          flush();
          return;
        }
        flush();
        cur.push({ chord: segChord, text: part, ...extra(segChord) });
        flush();
        return;
      }
      cur.push({ chord: segChord, text: part, ...extra(segChord) });
      if (/\s$/.test(part)) flush();
    });
  }
  flush();
  // Un acorde sobre el hueco ENTRE dos palabras («[G] al oírlo») va con la
  // palabra siguiente: suena con ella, y así el renglón nunca empieza por un
  // hueco. Al final de la línea («BEBER [G] [G7]») se queda donde está.
  for (let i = 0; i < atoms.length - 1; i++) {
    const a = atoms[i];
    const next = atoms[i + 1];
    const onSpace =
      a.segs.length === 1 && a.segs[0].chord && a.segs[0].text.trim() === '';
    const nextIsWord = next.segs.some((s) => s.text.trim() !== '');
    if (onSpace && nextIsWord && !next.segs[0].chord) {
      next.segs[0] = {
        ...next.segs[0],
        chord: a.segs[0].chord,
        ...(a.segs[0].ann ? { ann: true } : {}),
      };
      if (i > 0) {
        const prev = atoms[i - 1];
        const tail = prev.segs[prev.segs.length - 1];
        prev.segs[prev.segs.length - 1] = {
          ...tail,
          text: tail.text.replace(/\s*$/, ' '),
        };
      }
      atoms.splice(i, 1);
      i--;
    }
  }
  // Fuera los espacios del principio de la línea («  [G]Ven…»).
  while (
    atoms.length &&
    atoms[0].segs.every((s) => !s.chord && s.text.trim() === '')
  ) {
    atoms.shift();
  }
  return atoms;
}

const PLACEHOLDER_RE =
  /^\(?\s*(estribillo|coro)\s*\)?\s*(\(?\s*(bis|x\s?\d+)\s*\)?)?\s*[.:]?$/i;

/** «ESTRIBILLO», «(Coro)», «Estribillo x2»: la línea que manda repetirlo. */
function isChorusPlaceholder(raw: RawSeg[]): boolean {
  if (raw.some((r) => r.chord)) return false;
  return PLACEHOLDER_RE.test(
    raw
      .map((r) => r.text)
      .join('')
      .trim(),
  );
}

/** Texto de una línea que, sin acordes, no es letra: «x4», «|», «(bis)». */
const CHORD_LINE_NOISE_RE = /^[\s|/\-–·.,()x×\d]*$/i;

function toLine(raw: RawSeg[], src: number | null): SheetLine | null {
  const atoms = splitIntoAtoms(raw);
  if (atoms.length === 0) return null;
  const chords = raw.map((r) => r.chord).filter(Boolean);
  const text = raw
    .map((r) => r.text)
    .join('')
    .trim();
  if (chords.length > 0 && CHORD_LINE_NOISE_RE.test(text)) {
    return { kind: 'chords', chords, note: text, src };
  }
  return { kind: 'lyrics', atoms, src };
}

// ─── Construcción del modelo ─────────────────────────────────────────────────

interface TagLike {
  name: string;
  value: string | null;
}

function isTag(item: unknown): item is TagLike {
  return (
    !!item &&
    typeof (item as TagLike).name === 'string' &&
    !('chords' in (item as object))
  );
}

interface PairLike {
  chords: string;
  lyrics: string | null;
  annotation?: string | null;
}

function isPair(item: unknown): item is PairLike {
  return !!item && typeof (item as PairLike).chords === 'string';
}

const COMMENT_TAGS = new Set(['comment', 'c', 'comment_italic', 'ci']);

/** Línea de texto literal de un entorno delegado (`{start_of_abc}`…). */
function isLiteral(item: unknown): item is { string: string } {
  return (
    !!item &&
    typeof (item as { string?: unknown }).string === 'string' &&
    !isPair(item)
  );
}

/**
 * Deshace `escapeHtml` (`utils/songDocument.ts`): el ChordPro se escapa antes
 * de parsear, y el ABC necesita sus `"`, `<` y `>` de verdad («"Am"A>B»).
 */
function unescapeHtml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** ¿Lleva la hoja alguna partitura ABC? (Solo entonces va abcjs en el HTML.) */
export function sheetHasAbc(model: SheetModel): boolean {
  return model.sections.some((s) => s.lines.some((l) => l.kind === 'abc'));
}

export function buildSheet(song: Song, opts: BuildSheetOptions): SheetModel {
  const sections: SheetSection[] = [];
  const reviewNotes: string[] = [];
  let manualNumbers = false;
  let current: SheetSection | null = null;
  let currentType = '';
  /** Dentro de un bloque con partitura (`ENV_SENTINEL`): su tipo y etiqueta. */
  let forced: { type: string; label: string | null } | null = null;
  /** Dentro de una parte plegada (`FOLD_SENTINEL`): su etiqueta. */
  let folding: string | null = null;
  /** Etiqueta de un `{c: …}` a la espera de la sección que encabeza. */
  let pendingLabel: {
    kind: SectionKind;
    label: string | null;
    number: number | null;
  } | null = null;

  /** Hueco del párrafo en curso: lo hereda la PRIMERA sección que se abra. */
  let paraBreak: 0 | 1 | 2 = 0;
  const open = (kind: SectionKind, label: string | null, type: string) => {
    current = {
      kind,
      label,
      number: null,
      lines: [],
      repeatOf: null,
      breakBefore: paraBreak,
    };
    if (folding !== null) current.fold = folding;
    paraBreak = 0;
    currentType = type;
    sections.push(current);
    return current;
  };
  const close = () => {
    current = null;
    currentType = '';
  };
  const ensure = (type: string): SheetSection => {
    const wanted: SectionKind =
      type === 'chorus' ? 'chorus' : type === 'bridge' ? 'bridge' : 'verse';
    if (current && currentType === type) return current;
    if (pendingLabel) {
      const p = pendingLabel;
      pendingLabel = null;
      const kind = wanted === 'verse' ? p.kind : wanted;
      const s = open(kind, p.label, type);
      s.number = p.number;
      return s;
    }
    return open(wanted, null, type);
  };

  /**
   * Bloque ABC en curso. ChordSheetJS da cada línea del bloque como un
   * `Literal` de tipo `abc` (y, si lleva etiqueta, una primera línea con el
   * `{start_of_abc: …}`); aquí se juntan y salen como UNA sección propia,
   * sin número ni sitio en el mapa (`note`), o como la intro si iba justo
   * debajo de un `{c: Intro}`. Antes estas líneas se perdían.
   */
  let abc: {
    lines: string[];
    label: string | null;
    src: number | null;
    last: number | null;
  } | null = null;
  const flushAbc = () => {
    if (!abc) return;
    const block = abc;
    abc = null;
    const text = block.lines.join('\n').trim();
    if (!text) return;
    close();
    const p = pendingLabel?.kind === 'instrumental' ? pendingLabel : null;
    if (p) pendingLabel = null;
    const s = open(p ? 'instrumental' : 'note', p?.label ?? null, 'abc');
    s.lines.push({
      kind: 'abc',
      abc: text,
      label: block.label,
      src: block.src,
    });
    close();
  };

  // Dos líneas en blanco seguidas dejan un párrafo vacío en medio: así se
  // cuenta cuánto hueco pidió quien maquetó.
  let blankRun = 0;
  for (const paragraph of song.paragraphs) {
    flushAbc();
    close();
    if (paragraph.lines.length === 0) {
      blankRun++;
      continue;
    }
    paraBreak = sections.length === 0 ? 0 : blankRun >= 1 ? 2 : 1;
    blankRun = 0;
    const paraLabel = paragraph.label;
    for (const line of paragraph.lines) {
      const src = line.lineNumber ?? null;
      if ((line.type as string) === 'abc') {
        // Un `{start_of_abc}` nuevo (con etiqueta trae su propia línea; sin
        // ella, se nota en el salto de número de línea) cierra el anterior.
        const start = line.items.find(
          (it) => isTag(it) && it.name.toLowerCase() === 'start_of_abc',
        ) as TagLike | undefined;
        if (
          abc &&
          (start || (src !== null && abc.last !== null && src !== abc.last + 1))
        ) {
          flushAbc();
        }
        if (!abc) abc = { lines: [], label: null, src, last: src };
        abc.last = src;
        if (start) {
          abc.label = stripMarkup((start.value ?? '').trim()) || null;
        }
        for (const it of line.items) {
          if (isLiteral(it)) abc.lines.push(unescapeHtml(it.string));
        }
        continue;
      }
      flushAbc();
      const type = forced
        ? forced.type
        : line.type === 'chorus' || line.type === 'bridge'
          ? line.type
          : 'verse';
      const raw: RawSeg[] = [];
      // Marcado abierto en esta línea (`<i>`, `<u>`, `<b>`): no pasa a la
      // siguiente, así una etiqueta sin cerrar no tiñe la canción entera.
      const markup = new Set<string>();
      for (const item of line.items) {
        if (isPair(item)) {
          const chord = item.annotation
            ? item.annotation
            : item.chords
              ? convertChord(item.chords, opts.notation)
              : '';
          raw.push(
            ...applyMarkup(
              { chord, text: item.lyrics ?? '', ann: !!item.annotation },
              markup,
            ),
          );
          continue;
        }
        if (!isTag(item)) continue;
        const name = item.name.toLowerCase();
        const value = stripMarkup((item.value ?? '').trim());
        if (!COMMENT_TAGS.has(name) || !value) continue;

        if (value.startsWith(ARR_SENTINEL)) {
          ensure(type).lines.push({
            kind: 'arr',
            text: value.slice(ARR_SENTINEL.length).trim(),
            src,
          });
          continue;
        }
        if (isFoldSentinel(value)) {
          close();
          folding = foldFromSentinel(value);
          continue;
        }
        if (value.startsWith(ENV_END_SENTINEL)) {
          close();
          forced = null;
          continue;
        }
        if (value.startsWith(ENV_SENTINEL)) {
          const rest = value.slice(ENV_SENTINEL.length);
          const colon = rest.indexOf(':');
          const t = colon < 0 ? rest : rest.slice(0, colon);
          close();
          forced = {
            type: t === 'chorus' || t === 'bridge' ? t : 'verse',
            label: (colon < 0 ? '' : rest.slice(colon + 1).trim()) || null,
          };
          continue;
        }
        if (value.startsWith(CHORUS_REF_SENTINEL)) {
          // `{chorus}`: se resuelve al final, cuando ya conocemos los estribillos.
          close();
          const ref = open(
            'chorus',
            value.slice(CHORUS_REF_SENTINEL.length).trim() || null,
            '@ref',
          );
          ref.repeatOf = { index: -1, exact: true, sameChords: true };
          close();
          continue;
        }
        if (REVIEW_RE.test(value)) {
          reviewNotes.push(cleanLabel(value) || value);
          continue;
        }
        const label = cleanLabel(value);
        const verse = label.match(VERSE_LABEL_RE);
        if (CHORUS_LABEL_RE.test(label) && label.length <= 24) {
          close();
          pendingLabel = { kind: 'chorus', label, number: null };
          continue;
        }
        if (BRIDGE_LABEL_RE.test(label) && label.length <= 24) {
          close();
          pendingLabel = { kind: 'bridge', label, number: null };
          continue;
        }
        if (verse) {
          close();
          pendingLabel = {
            kind: 'verse',
            label: null,
            number: verse[1] ? Number(verse[1]) : null,
          };
          if (verse[1]) manualNumbers = true;
          continue;
        }
        if (INSTRUMENTAL_LABEL_RE.test(label) && !label.includes(':')) {
          close();
          pendingLabel = { kind: 'instrumental', label, number: null };
          continue;
        }
        ensure(type).lines.push({ kind: 'comment', text: value, src });
      }
      if (raw.length === 0) continue;
      if (isChorusPlaceholder(raw)) {
        // Una línea que solo dice «ESTRIBILLO» (dentro o fuera de un
        // `{soc}`) es una referencia, como `{chorus}`: se pinta el estribillo.
        close();
        const ref = open('chorus', null, '@ref');
        ref.repeatOf = { index: -1, exact: true, sameChords: true };
        close();
        continue;
      }
      const sheetLine = toLine(raw, src);
      if (!sheetLine) continue;
      const section = ensure(type);
      if (type !== 'verse' && paraLabel && section.label === null) {
        section.label = paraLabel;
      }
      if (forced?.label && type !== 'verse' && section.label === null) {
        section.label = forced.label;
      }
      section.lines.push(sheetLine);
    }
  }

  flushAbc();

  // Una etiqueta al final, sin nada debajo («{c: Final}»), se queda como nota.
  if (pendingLabel?.label) {
    sections.push({
      kind: 'note',
      label: null,
      number: null,
      lines: [{ kind: 'comment', text: pendingLabel.label, src: null }],
      repeatOf: null,
      breakBefore: 1,
    });
  }

  const cleaned = sections.filter(
    (s) => s.lines.length > 0 || s.repeatOf?.index === -1,
  );
  classify(cleaned);
  joinHardWraps(cleaned);
  manualNumbers = extractManualNumbers(cleaned) || manualNumbers;
  resolveRepeats(cleaned);
  numberVerses(cleaned, manualNumbers);
  return { sections: cleaned, reviewNotes, manualNumbers };
}

/**
 * Líneas partidas a mano por el ancho de un PDF («…mucho más que» /
 * «sentimientos, obras son amores…»): si la línea siguiente empieza en
 * minúscula, es la MISMA estrofa que sigue, y se unen cuando
 *  - la línea es larga (más de 60 caracteres) y no acaba en puntuación, o
 *  - es tan larga (más de 70) que no puede ser un verso: es un trozo de
 *    estrofa copiado de un PDF, acabe como acabe.
 * La maquetación la vuelve a partir por frases, con la sangría de
 * continuación, así que una estrofa se lee igual venga como venga. Un verso
 * de verdad casi nunca pasa de 50 caracteres: las canciones escritas por
 * versos no se tocan (mismo umbral que `scripts/arreglar_cho.py` del cantoral).
 */
const HARD_WRAP_MIN = 60;
const HARD_WRAP_ALWAYS = 70;
const ENDS_PHRASE_RE = /[.,;:!?…)»"'”]\s*$/;
const STARTS_LOWER_RE = /^[a-záéíóúüñ]/;

function isHardWrap(prev: string, next: string): boolean {
  const len = prev.trim().length;
  if (!STARTS_LOWER_RE.test(next.trim())) return false;
  if (len > HARD_WRAP_ALWAYS) return true;
  return len > HARD_WRAP_MIN && !ENDS_PHRASE_RE.test(prev);
}

function joinHardWraps(sections: SheetSection[]) {
  for (const s of sections) {
    const out: SheetLine[] = [];
    for (const line of s.lines) {
      const prev = out[out.length - 1];
      if (
        prev?.kind === 'lyrics' &&
        line.kind === 'lyrics' &&
        isHardWrap(lineText(prev), lineText(line))
      ) {
        const last = prev.atoms[prev.atoms.length - 1];
        const tail = last.segs[last.segs.length - 1];
        last.segs[last.segs.length - 1] = {
          ...tail,
          text: tail.text.replace(/\s*$/, ' '),
        };
        prev.atoms.push(...line.atoms);
        continue;
      }
      out.push(line);
    }
    s.lines = out;
  }
}

/** Secciones de solo acordes → instrumental; de solo notas → nota. */
function classify(sections: SheetSection[]) {
  for (const s of sections) {
    if (s.kind !== 'verse') continue;
    const hasLyrics = s.lines.some((l) => l.kind === 'lyrics');
    if (hasLyrics) continue;
    s.kind = s.lines.some((l) => l.kind === 'chords') ? 'instrumental' : 'note';
  }
}

/** Quita «1. » del principio de la estrofa y lo guarda como número. */
function extractManualNumbers(sections: SheetSection[]): boolean {
  let found = false;
  for (const s of sections) {
    if (s.kind !== 'verse') continue;
    const first = s.lines.find((l) => l.kind === 'lyrics');
    if (!first || first.kind !== 'lyrics' || !first.atoms[0]) continue;
    // Solo cuando el número va en su propia palabra («1. Hay»): «1.Hay»
    // es raro y ambiguo, y se queda como está.
    const atomText = first.atoms[0].segs.map((x) => x.text).join('');
    const m = atomText.match(MANUAL_NUMBER_RE);
    if (!m || atomText.trim().length > m[0].trim().length) continue;
    const chord = first.atoms[0].segs.find((x) => x.chord)?.chord ?? '';
    first.atoms.shift();
    // Si el acorde iba sobre el número, pasa a la primera palabra.
    const head = first.atoms[0]?.segs[0];
    if (chord && head && !head.chord) {
      first.atoms[0].segs[0] = { ...head, chord };
    }
    s.number = Number(m[2]);
    found = true;
  }
  return found;
}

/**
 * Marca los estribillos que repiten uno anterior y resuelve `{chorus}`. Un
 * bloque de estrofa que aparece dos veces idéntico es un estribillo sin
 * marcar: se trata como tal.
 */
function resolveRepeats(sections: SheetSection[]) {
  const texts = sections.map((s) =>
    s.repeatOf?.index === -1 ? '' : sectionLyrics(s),
  );

  // Estribillos sin marcar: estrofas de 2+ líneas que se repiten idénticas.
  // Solo si la canción no marca ninguno: si hay `{soc}`, lo que no va dentro
  // no es estribillo aunque se repita («I wanna wish you» de Feliz Navidad
  // salía como ESTRIBILLO; usuario, 10/12/2026).
  const marked = sections.some(
    (s) => s.kind === 'chorus' && s.repeatOf?.index !== -1,
  );
  const byText = new Map<string, number[]>();
  sections.forEach((s, i) => {
    if (marked || s.kind !== 'verse') return;
    const lyricLines = s.lines.filter((l) => l.kind === 'lyrics').length;
    if (lyricLines < 2 || texts[i].length < 12) return;
    byText.set(texts[i], [...(byText.get(texts[i]) ?? []), i]);
  });
  for (const idx of byText.values()) {
    if (idx.length < 2) continue;
    for (const i of idx) {
      sections[i].kind = 'chorus';
      sections[i].inferred = true;
    }
  }

  const sigs = sections.map(chordSignature);
  // Estribillos distintos, en orden. Cada estribillo marcado se compara con
  // los anteriores: si la letra es la misma (o casi), es una repetición.
  const distinct: number[] = [];
  const refs: number[] = [];
  sections.forEach((s, i) => {
    if (s.kind !== 'chorus') return;
    if (s.repeatOf?.index === -1) {
      refs.push(i);
      return;
    }
    let best = -1;
    let bestScore = 0;
    for (const c of distinct) {
      const score =
        texts[c] === texts[i] ? 1 : lyricsSimilarity(texts[c], texts[i]);
      if (score > bestScore) {
        best = c;
        bestScore = score;
      }
    }
    if (best >= 0 && bestScore >= NEAR_REPEAT_THRESHOLD) {
      s.repeatOf = {
        index: best,
        exact: texts[best] === texts[i],
        sameChords: sigs[best] === sigs[i],
        sameNotes: notesSignature(sections[best]) === notesSignature(s),
      };
      return;
    }
    distinct.push(i);
  });

  // `{chorus}`, `{chorus: Etiqueta}` o una línea «ESTRIBILLO»: como en
  // ChordPro, el último estribillo antes de la referencia (o el de esa
  // etiqueta); si aún no había ninguno, el primero que venga después.
  for (const i of refs) {
    const s = sections[i];
    const before = distinct.filter((c) => c < i);
    const target =
      (s.label
        ? distinct.find((c) => sections[c].label === s.label)
        : undefined) ??
      before[before.length - 1] ??
      distinct[0];
    if (target === undefined) {
      s.repeatOf = null;
      s.kind = 'note';
      s.lines = [{ kind: 'comment', text: s.label ?? 'Estribillo', src: null }];
      continue;
    }
    s.lines = sections[target].lines;
    s.label = s.label ?? sections[target].label;
    s.repeatOf = { index: target, exact: true, sameChords: true };
  }
}

/**
 * Números de estrofa, siempre con la misma regla: a partir de dos estrofas
 * (o si alguna trae número escrito), cada una lleva el suyo — el escrito si
 * lo hay, si no el de la anterior más uno.
 */
function numberVerses(sections: SheetSection[], manual: boolean) {
  const verses = sections.filter((s) => s.kind === 'verse');
  if (verses.length < 2 && !manual) {
    verses.forEach((v) => (v.number = null));
    return;
  }
  let prev = 0;
  for (const v of verses) {
    v.number = v.number ?? prev + 1;
    prev = v.number;
  }
}

// ─── HTML ────────────────────────────────────────────────────────────────────

const REPEAT_MARK_RE = /^\(?\s*(bis|x\s?\d+|\d+\s?veces)\s*\)?[.,;:]?\s*$/i;

function atomHtml(atom: SheetAtom, extra = ''): string {
  const text = atom.segs.map((s) => s.text).join('');
  const cls = REPEAT_MARK_RE.test(text) ? 'w bis' : 'w';
  const segs = atom.segs
    .map((s, i) => {
      const mid = i < atom.segs.length - 1 ? ' m' : '';
      const chord = s.chord
        ? `<b class="c${s.ann ? ' an' : ''}">${s.chord}</b>`
        : '';
      const mk = s.mk
        ? s.mk
            .split(' ')
            .map((c) => ` mk-${c}`)
            .join('')
        : '';
      // Un texto de solo espacios (acorde «al aire», sobre un hueco) no se
      // pintaría dentro de un flex: se escribe como espacios duros.
      const text = /^\s+$/.test(s.text)
        ? s.text.replace(/\s/g, '&#160;')
        : s.text;
      return `<span class="s${mid}">${chord}<span class="t${mk}">${text}</span></span>`;
    })
    .join('');
  return `<span class="${cls}">${extra}${segs}</span>`;
}

/** Cómo se pinta el cuerpo de una sección (lo que no está en el modelo). */
interface BodyOpts {
  lineNumbers: boolean;
  abcTranspose: number;
  abcFold?: AbcFold;
}

function lineHtml(
  line: SheetLine,
  number: number | null,
  { lineNumbers, abcTranspose, abcFold }: BodyOpts,
): string {
  const data =
    lineNumbers && line.src !== null ? ` data-line="${line.src}"` : '';
  switch (line.kind) {
    case 'lyrics': {
      const hasChords = line.atoms.some((a) => a.segs.some((s) => s.chord));
      const atoms = line.atoms
        .map((a, i) =>
          atomHtml(
            a,
            i === 0 && number !== null
              ? `<span class="vn">${number}</span>`
              : '',
          ),
        )
        .join('');
      return `<div class="ln ly${hasChords ? '' : ' nc'}"${data}>${atoms}</div>`;
    }
    case 'chords': {
      const chords = line.chords.map((c) => `<b class="c">${c}</b>`).join('');
      const note = line.note ? `<span class="cn">${line.note}</span>` : '';
      return `<div class="ln co"${data}>${chords}${note}</div>`;
    }
    case 'comment':
      return `<div class="cm"${data}>${line.text}</div>`;
    case 'arr': {
      const text = /^\s*\|/.test(line.text) ? line.text : `| ${line.text}`;
      return `<div class="arrangement"${data}>${text}</div>`;
    }
    case 'abc': {
      // Un marcador de UNA línea, vacío: lo pinta abcjs al cargar la hoja
      // (`utils/songSheetAbc.ts`). Sin `data-line`: un toque largo aquí no
      // puede meter un `{arr:}` ni un apunte dentro del bloque ABC. El ABC
      // va con `encodeURIComponent` (sin comillas ni `<`), y la etiqueta ya
      // viene escapada.
      const abc = `data-abc="${encodeURIComponent(line.abc)}"`;
      const tr = abcTranspose ? ` data-tr="${abcTranspose}"` : '';
      if (!abcFold) {
        const label = line.label ? ` data-label="${line.label}"` : '';
        return `<div class="abc" ${abc}${label}${tr}></div>`;
      }
      // Plegada: una barra «▸ Partitura · Trompeta» y, debajo, el marcador
      // (que abcjs no pinta hasta que se abre). La etiqueta va en la barra,
      // no dentro de la partitura, para no salir dos veces.
      const k = abcFoldKey(line.label);
      const isOpen = abcFold.open.includes(k);
      const name = line.label
        ? `<span class="abc-tog-l">${line.label}</span>`
        : '';
      return (
        `<div class="abc-fold${isOpen ? ' is-open' : ''}" data-k="${k}">` +
        `<button type="button" class="abc-tog" aria-expanded="${isOpen}">` +
        `<span class="abc-tog-t">Partitura</span>${name}</button>` +
        `<div class="abc" ${abc}${tr}></div></div>`
      );
    }
  }
}

const KIND_LABEL: Record<SectionKind, string> = {
  verse: 'Estrofa',
  chorus: 'Estribillo',
  bridge: 'Puente',
  instrumental: 'Instrumental',
  note: '',
};

function sectionBody(s: SheetSection, opts: BodyOpts): string {
  let numberPending = s.kind === 'verse' ? s.number : null;
  return s.lines
    .map((l) => {
      if (l.kind === 'lyrics' && numberPending !== null) {
        const n = numberPending;
        numberPending = null;
        return lineHtml(l, n, opts);
      }
      return lineHtml(l, null, opts);
    })
    .join('');
}

/** Primera línea de letra de una sección, en texto plano, para el plegado. */
function firstLyric(s: SheetSection): string {
  const l = s.lines.find((x) => x.kind === 'lyrics');
  return l ? lineText(l).trim() : '';
}

/**
 * HTML de la hoja. Las repeticiones se emiten DOS veces dentro de su
 * sección: completas (`.rep-full`) y plegadas (`.rep-fold`); la clase
 * `compact` del `<body>` decide cuál se ve, así cambiar de vista no recarga
 * el WebView. Las clases `gap0`/`gap2` dicen cuántas líneas en blanco había
 * antes en el `.cho` (ninguna / dos o más).
 */
export interface RenderSheetOptions {
  /**
   * Modo admin: cada línea lleva `data-line` con su número de línea en el
   * ChordPro original, para insertar un `{arr:}` con un toque largo.
   */
  lineNumbers?: boolean;
  /**
   * Semitonos de transporte para las partituras ABC (`data-tr`, que abcjs
   * aplica con `visualTranspose`). Los acordes ya llegan transportados en el
   * modelo; el ABC no, porque es texto literal.
   */
  abcTranspose?: number;
  /**
   * Partituras ABC plegadas tras una barra «Partitura · Trompeta» que se
   * abre con un toque (la app). `open` lleva las claves (`abcFoldKey`) de
   * los instrumentos que salen ya abiertos: los que se abrieron la última
   * vez (`utils/abcFoldPref.ts`). Sin esto, a la vista y sin barra: el PDF y
   * la vista previa del admin.
   */
  abcFold?: AbcFold;
}

/**
 * Los arreglos y comentarios de una repetición plegada que no lleva los
 * mismos que el estribillo: van debajo de su línea, que es lo que cambia.
 */
function repNotes(s: SheetSection, opts: BodyOpts): string {
  if (s.repeatOf?.sameNotes !== false) return '';
  const notes = s.lines.filter((l) => l.kind === 'arr' || l.kind === 'comment');
  if (notes.length === 0) return '';
  const body = notes.map((l) => lineHtml(l, null, opts)).join('');
  return `<div class="rep-notes">${body}</div>`;
}

/**
 * Un arreglo suelto: una sección de solo `{arr:}` («| Solo: violín» con una
 * línea en blanco antes y después). Anuncia la sección que viene detrás, así
 * que en la hoja va pegado a ella (`cue` + `cued`) y, en páginas, pasa de
 * página con ella: al pie de una página, sin su estrofa, no se lee a tiempo.
 * Sigue siendo su propia sección (los `data-i` son los del directo).
 */
function isCue(s: SheetSection): boolean {
  return (
    s.kind === 'note' &&
    s.lines.length > 0 &&
    s.lines.every((l) => l.kind === 'arr')
  );
}

/** Clases del arreglo suelto (`cue`, y `cue-big` si lo que anuncia lleva hueco de bloque) y de lo que anuncia (`cued`). */
function cueClasses(sections: readonly SheetSection[], i: number): string {
  const s = sections[i];
  const next = sections[i + 1];
  let cls = '';
  if (next && isCue(s)) {
    cls += ' cue';
    if (
      next.kind === 'chorus' ||
      next.kind === 'bridge' ||
      next.breakBefore === 2
    ) {
      cls += ' cue-big';
    }
  }
  if (i > 0 && isCue(sections[i - 1])) cls += ' cued';
  return cls;
}

export function renderSheetHtml(
  model: SheetModel,
  { lineNumbers = false, abcTranspose = 0, abcFold }: RenderSheetOptions = {},
): string {
  const body: BodyOpts = { lineNumbers, abcTranspose, abcFold };
  const parts: string[] = [];
  let i = 0;
  const { sections } = model;
  while (i < sections.length) {
    const s = sections[i];
    const kindCls =
      s.kind +
      (s.inferred ? ' inferred' : '') +
      (s.breakBefore === 2 ? ' gap2' : s.breakBefore === 0 ? ' gap0' : '') +
      cueClasses(sections, i);
    const label =
      s.label ??
      (s.kind === 'chorus' || s.kind === 'bridge' ? KIND_LABEL[s.kind] : null);
    if (s.fold) {
      const g = foldGroupHtml(sections, i, (r) => sectionBody(r, body));
      parts.push(g.html);
      i += g.n;
      continue;
    }
    // Solo se pliega lo que se repite TAL CUAL: un estribillo con otros
    // acordes, cambios en la letra o un arreglo nuevo dentro sale entero
    // (plegado, el cambio no se veía; usuario, 10/12/2026).
    if (s.repeatOf && foldable(s)) {
      // Repeticiones seguidas del mismo estribillo → «Estribillo ×2».
      // Con los mismos arreglos: si no, cada una lleva los suyos debajo.
      let times = 1;
      while (
        i + times < sections.length &&
        sections[i + times].repeatOf?.index === s.repeatOf.index &&
        foldable(sections[i + times]) &&
        notesSignature(sections[i + times]) === notesSignature(s)
      ) {
        times++;
      }
      // La repetición va en UNA sección con sus dos versiones dentro: así
      // el hueco con la sección de al lado no depende de cuál se ve.
      // Desplegada en una página donde no se ve el estribillo entero
      // (`unfold`, lo pone el atril), una vuelta con «×2» basta: la
      // marca va en la etiqueta de la primera y solo se ve entonces.
      const lbl = label ? `<div class="lbl">${label}</div>` : '';
      const lblN =
        label && times > 1
          ? `<div class="lbl">${label}<span class="x xn"> ×${times}</span></div>`
          : lbl;
      const full = sections
        .slice(i, i + times)
        .map(
          (r, n) =>
            `<div class="rep-one">${n === 0 ? lblN : lbl}${sectionBody(r, body)}</div>`,
        )
        .join('');
      const preview = firstLyric(s);
      const foldLabel =
        (label ?? KIND_LABEL[s.kind]) +
        (times > 1 ? ` <span class="x">×${times}</span>` : '') +
        (s.repeatOf.exact
          ? s.repeatOf.sameChords
            ? ''
            : ' <span class="x xc">otros acordes</span>'
          : ' <span class="x">con cambios</span>');
      const fold =
        `<details class="rep-fold"><summary>` +
        `<span class="lbl">${foldLabel}</span>` +
        (preview ? `<span class="pv">${preview}</span>` : '') +
        `</summary>${sectionBody(s, body)}</details>`;
      // `data-of`: de qué estribillo es (el atril lo despliega en una
      // página donde ese estribillo no se lee entero).
      parts.push(
        `<section class="sec ${kindCls} rep" data-i="${i}" data-n="${times}" data-of="${s.repeatOf.index}"><div class="rep-full">${full}</div>${fold}${repNotes(s, body)}</section>`,
      );
      i += times;
      continue;
    }
    const lbl =
      label && s.kind !== 'verse' ? `<div class="lbl">${label}</div>` : '';
    parts.push(
      `<section class="sec ${kindCls}" data-i="${i}">${lbl}${sectionBody(s, body)}</section>`,
    );
    i++;
  }
  return `<div class="sheet">${parts.join('')}</div>`;
}

// ─── Mapa de la canción ──────────────────────────────────────────────────────

/** Un paso del mapa: «1», «E», «P», «Intro»… y cuántas veces seguidas va. */
export interface SongMapToken {
  /** Lo que se pinta. */
  label: string;
  /** Lo que lee el lector de pantalla («Estrofa 1», «Estribillo»). */
  name: string;
  times: number;
  /** Intro, solo, final…: con los acordes ocultos no se tocan. */
  instrumental: boolean;
}

function mapStep(s: SheetSection): Omit<SongMapToken, 'times'> | null {
  switch (s.kind) {
    case 'verse':
      return s.number !== null
        ? {
            label: String(s.number),
            name: `Estrofa ${s.number}`,
            instrumental: false,
          }
        : { label: 'Estrofa', name: 'Estrofa', instrumental: false };
    case 'chorus':
      return { label: 'E', name: 'Estribillo', instrumental: false };
    case 'bridge':
      return { label: 'P', name: s.label ?? 'Puente', instrumental: false };
    case 'instrumental': {
      // «Intro», «Final», «Solo»…: la primera palabra de la etiqueta basta,
      // en minúscula con mayúscula inicial («INTRO» → «Intro»).
      const first = (s.label ?? '').split(/\s+/)[0].toLowerCase();
      const word = first
        ? first.charAt(0).toUpperCase() + first.slice(1)
        : 'Instrumental';
      return { label: word, name: word, instrumental: true };
    }
    case 'note':
      return null;
  }
}

/**
 * El orden de la canción de un vistazo («1 · E · 2 · E · 3 · E×2»), sacado
 * del modelo sin tocar el `.cho`: estrofa → su número, estribillo → «E»,
 * puente → «P», intro/solo/final → su nombre. Los pasos iguales seguidos se
 * juntan («E×2»). Con `instrumentals: false` se quitan las intros (la vista
 * sin acordes no las pinta), y lo que queda se vuelve a juntar.
 */
export function buildSongMap(
  model: SheetModel,
  { instrumentals = true }: { instrumentals?: boolean } = {},
): SongMapToken[] {
  const out: SongMapToken[] = [];
  for (const s of model.sections) {
    const step = mapStep(s);
    if (!step || (step.instrumental && !instrumentals)) continue;
    const last = out[out.length - 1];
    if (last && last.label === step.label) last.times++;
    else out.push({ ...step, times: 1 });
  }
  return out;
}

/**
 * ¿Merece la pena el mapa? Solo si hay estribillo o puente que ubicar y al
 * menos tres pasos: «1 · 2» o «E» no dicen nada que no se vea ya.
 */
export function songMapWorthShowing(tokens: SongMapToken[]): boolean {
  return (
    tokens.length >= 3 && tokens.some((t) => t.label === 'E' || t.label === 'P')
  );
}

/** «1 · E · 2 · E×2»: el mapa en texto plano (tests y lector de pantalla). */
export function songMapText(tokens: SongMapToken[]): string {
  return tokens
    .map((t) => t.label + (t.times > 1 ? `×${t.times}` : ''))
    .join(' · ');
}

function songMapBlock(tokens: SongMapToken[], cls: string): string {
  const aria = tokens
    .map((t) => t.name + (t.times > 1 ? ` (${t.times} veces)` : ''))
    .join(', ');
  const steps = tokens
    .map(
      (t) =>
        `<span class="mp${t.label === 'E' ? ' mp-e' : ''}">${t.label}` +
        (t.times > 1 ? `<span class="mx">×${t.times}</span>` : '') +
        `</span>`,
    )
    .join('');
  return `<div class="song-map ${cls}" role="img" aria-label="Orden de la canción: ${aria}">${steps}</div>`;
}

/**
 * HTML del mapa, o '' si no merece la pena. Va oculto: lo enseña la clase
 * `show-map` del `<body>` (ajuste «Mapa», en vivo por el puente). Si sin
 * acordes cambia (había intros), van las dos versiones y la clase
 * `chords-hidden` elige: así ocultar acordes tampoco recarga la página.
 */
export function renderSongMapHtml(model: SheetModel): string {
  const all = buildSongMap(model);
  if (!songMapWorthShowing(all)) return '';
  const lyr = buildSongMap(model, { instrumentals: false });
  if (songMapText(lyr) === songMapText(all)) return songMapBlock(all, 'mp-all');
  return (
    songMapBlock(all, 'mp-all has-alt') +
    (songMapWorthShowing(lyr) ? songMapBlock(lyr, 'mp-lyr') : '')
  );
}
