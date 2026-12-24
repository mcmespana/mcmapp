/**
 * Cuándo la repetición de un estribillo es «la misma» (zona espejo con MCM
 * App, como el resto de `utils/songSheet*.ts`): qué cuenta como mismos
 * acordes, mismos arreglos y si se puede plegar en una línea. Lo usan
 * `buildSheet` (al marcar las repeticiones) y `renderSheetHtml` (al
 * plegarlas), en `utils/songSheet.ts`.
 */
import type { SheetSection } from './songSheet';

/** Arreglos, notas y partituras de una sección (un cambio = no se pliega). */
export function notesSignature(s: SheetSection): string {
  return s.lines
    .map((l) =>
      l.kind === 'arr' || l.kind === 'comment'
        ? `${l.kind}:${l.text}`
        : l.kind === 'abc'
          ? `abc:${l.abc}`
          : '',
    )
    .filter(Boolean)
    .join('|');
}

/**
 * Los acordes de una sección, renglón a renglón. Solo cuentan la letra y las
 * líneas de acordes: un `{arr:}` o un comentario en medio no cambia los
 * acordes (antes la repetición salía como «otros acordes»).
 */
export function chordSignature(s: SheetSection): string {
  return s.lines
    .filter((l) => l.kind === 'lyrics' || l.kind === 'chords')
    .map((l) =>
      l.kind === 'lyrics'
        ? l.atoms
            .flatMap((a) => a.segs.map((x) => x.chord))
            .filter(Boolean)
            .join(' ')
        : l.kind === 'chords'
          ? l.chords.join(' ')
          : '',
    )
    .join('|');
}

/**
 * ¿Se puede plegar esta repetición? Solo si la letra y los acordes son los
 * mismos. Si cambian los arreglos o los comentarios, también: se pliega con
 * ellos debajo de la línea (`repNotes`; usuario, 14/12/2026). Una
 * partitura dentro, no: va con su sitio en el estribillo y sale entero.
 */
export function foldable(s: SheetSection): boolean {
  const r = s.repeatOf;
  if (!r || !r.exact || !r.sameChords) return false;
  return r.sameNotes !== false || !s.lines.some((l) => l.kind === 'abc');
}
