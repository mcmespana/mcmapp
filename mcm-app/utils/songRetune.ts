/**
 * «Dejar este tono en el cantoral» (MCM Cantoral, admin): reescribe los
 * acordes del `.cho` en el tono nuevo **tocando solo los acordes** y el
 * `{key:}`. La letra, las directivas, los comentarios y el orden quedan al
 * carácter.
 *
 * Los acordes nuevos salen de la misma transposición que pinta la hoja
 * (`utils/transposeSong.ts`): lo que se guarda es lo que quien dirige
 * estaba viendo. Se colocan uno a uno, en
 * orden, sobre los `[…]` del texto; si no cuadran exactamente con lo que
 * ChordSheetJS ha leído, no se toca nada (`mismatch`).
 *
 * No se cambia el tono a mano de lo que la hoja no transporta igual: las
 * partituras (ABC), las tablaturas y las rejillas (`score`).
 *
 * Lógica PURA: `__tests__/songRetune.test.ts`.
 */
import { ChordLyricsPair, ChordProParser, Tag, type Song } from 'chordsheetjs';
import { transposeSong } from './transposeSong';

export type RetuneResult =
  | {
      ok: true;
      content: string;
      /** El `{key:}` nuevo (vacío si la canción no tiene). */
      key: string;
      /** Cuántos acordes han cambiado. */
      chords: number;
    }
  | { ok: false; reason: 'nothing' | 'score' | 'mismatch' };

/** Secciones que la hoja no transporta (o no como los acordes). */
const LITERAL_SECTION =
  /^\s*\{\s*(start_of_(abc|tab|grid|ly|svg|textblock)|sot|sog)\b/im;
const DIRECTIVE_LINE = /^\s*\{.*\}\s*$/;
const COMMENT_LINE = /^\s*#/;
const KEY_LINE = /^(\s*\{\s*key\s*:\s*)(.*?)(\s*\}\s*)$/i;
const CHORD_TOKEN = /\[([^\]]*)\]/g;
/** Un acorde en español («la-», «SOL7»): la hoja no lo mueve. */
const SPANISH_CHORD =
  /^\(?(do|re|mi|fa|sol|la|si)[#b]?(m|-|\+|maj|min|dim|aug|sus|add|\d|[/)\s]|$)/i;

function chordsOf(song: Song): string[] {
  const out: string[] = [];
  for (const line of song.lines) {
    for (const it of line.items) {
      if (it instanceof ChordLyricsPair && it.chords) out.push(it.chords);
    }
  }
  return out;
}

function keysOf(song: Song): string[] {
  const out: string[] = [];
  for (const line of song.lines) {
    for (const it of line.items) {
      if (it instanceof Tag && it.name === 'key') out.push(String(it.value));
    }
  }
  return out;
}

/** El texto sin acordes (para comprobar que la letra no se ha movido). */
const lyricsOf = (text: string) =>
  text
    .split('\n')
    .filter((l) => !KEY_LINE.test(l))
    .map((l) => l.replace(CHORD_TOKEN, ''))
    .join('\n');

/**
 * Los acordes de `content` `semitones` más arriba (o abajo), escritos en el
 * propio texto. `semitones` es el transporte con el que se estaba viendo.
 */
export function retuneContent(
  content: string,
  semitones: number,
): RetuneResult {
  if (!semitones || semitones % 12 === 0) {
    return { ok: false, reason: 'nothing' };
  }
  if (LITERAL_SECTION.test(content)) return { ok: false, reason: 'score' };
  const text = content.replace(/\r\n?/g, '\n');
  let before: string[];
  let after: string[];
  let keys: string[];
  try {
    const song = new ChordProParser().parse(text);
    const moved = transposeSong(song, semitones);
    before = chordsOf(song);
    after = chordsOf(moved);
    keys = keysOf(moved);
  } catch {
    // Un `{key:}` o un acorde que ChordSheetJS no entiende: mejor a mano.
    return { ok: false, reason: 'mismatch' };
  }
  if (before.length !== after.length) return { ok: false, reason: 'mismatch' };

  let i = 0;
  let k = 0;
  let changed = 0;
  let broken = false;
  const lines = text.split('\n').map((line) => {
    const keyLine = KEY_LINE.exec(line);
    if (keyLine) {
      const next = keys[k++];
      if (next === undefined) {
        broken = true;
        return line;
      }
      return `${keyLine[1]}${next}${keyLine[3]}`;
    }
    if (DIRECTIVE_LINE.test(line) || COMMENT_LINE.test(line)) return line;
    return line.replace(CHORD_TOKEN, (token, inner: string) => {
      if (inner.trim().startsWith('*')) return token; // anotación, no acorde
      const was = before[i];
      const now = after[i];
      i++;
      if (was === undefined || was.trim() !== inner.trim()) {
        broken = true;
        return token;
      }
      if (now.trim() === inner.trim()) {
        // Al verla da igual; guardada, quedaría medio en un tono y medio en otro.
        if (SPANISH_CHORD.test(inner.trim())) broken = true;
        return token;
      }
      changed++;
      // Se respetan los espacios de dentro de los corchetes, si los hay.
      return `[${inner.replace(inner.trim(), now.trim())}]`;
    });
  });
  if (broken || i !== before.length || k !== keys.length) {
    return { ok: false, reason: 'mismatch' };
  }
  const out = lines.join('\n');
  // Cinturón y tirantes: la letra, al carácter.
  if (lyricsOf(out) !== lyricsOf(text))
    return { ok: false, reason: 'mismatch' };
  if (!changed) return { ok: false, reason: 'nothing' };
  return { ok: true, content: out, key: keys[0] ?? '', chords: changed };
}

/**
 * Un transporte relativo al tono de antes, visto desde el nuevo (los
 * repertorios guardan semitonos sobre el original): `+2` en Sol, con el
 * cantoral ya en La, es `0`.
 */
export function shiftAfterRetune(transpose: number, semitones: number): number {
  const t = transpose - semitones;
  const n = ((t % 12) + 12) % 12;
  return n > 6 ? n - 12 : n;
}
