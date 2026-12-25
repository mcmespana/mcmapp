export type Notation = 'EN' | 'ES';

const EN_TO_ES_MAP: Record<string, string> = {
  A: 'LA',
  B: 'SI',
  C: 'DO',
  D: 'RE',
  E: 'MI',
  F: 'FA',
  G: 'SOL',
};

/** `(Em)` es un acorde de paso: se queda en lo de dentro, o `null` si no lo es. */
export function passingChord(chord: string): string | null {
  return (
    /^\(\s*([^()]+(?:\([^()]*\)[^()]*)*)\)$/.exec(chord.trim())?.[1].trim() ??
    null
  );
}

export function convertChord(chord: string, notation: Notation): string {
  if (notation === 'EN') return chord;
  const converted = chord.replace(
    /(^\(?|[\\/|-])([A-G])/g,
    (_, prefix: string, root: string) => {
      return prefix + (EN_TO_ES_MAP[root] || root);
    },
  );

  // «Cm7» es menor y «CM7», mayor; pero el tono de la canción llega en
  // mayúsculas («AM» es Am), y ahí la M va sola.
  const isMinor = /[A-G][#b]?(?:m(?![a-z])|M(?=$|[/)]))/.test(chord);
  return isMinor ? converted.toLowerCase() : converted;
}

export function convertHtmlChords(html: string, notation: Notation): string {
  if (notation === 'EN') return html;
  return html.replace(
    /(<div class="chord"[^>]*>)([^<]*)(<\/div>)/g,
    (_m, p1: string, chord: string, p3: string) => {
      return p1 + convertChord(chord, notation) + p3;
    },
  );
}
