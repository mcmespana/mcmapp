/**
 * Una canción en otro tono, sin que un corchete raro la eche a perder.
 *
 * `Song.transpose` de ChordSheetJS supone que todo lo que hay entre corchetes
 * es UN acorde inglés. En el cantoral hay más cosas:
 *
 * - `[la-]`, `[vamos]`: lanza, y al cambiar el tono salía la pantalla de error
 *   en vez de la canción. Se deja como está y se transporta el resto.
 * - `[(4ver)]`: lo lee como un grado y lo cambia por `(5ver)`. Igual.
 * - `[C-D]`, `[– G/B – C –]`, `[FG]`: varios acordes en un corchete; movía
 *   solo el primero (`[D-D]`). Aquí se mueven todos.
 *
 * Lo usan la hoja, el PDF y «Dejar este tono en el cantoral»: así lo que se
 * guarda es lo que se veía. Tests: `__tests__/transposeSong.test.ts`.
 */
import { ChordLyricsPair, Key, Tag, type Song } from 'chordsheetjs';

const CHORD =
  '[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|[#b+]?\\d+|\\+|\\([^()]*\\))*(?:/[A-G][#b]?)?';
const PLAIN = new RegExp(`^\\(?${CHORD}\\)?$`);
/** Dos o más acordes seguidos, con lo que los separe. */
const SEVERAL = new RegExp(`^[\\s–—-]*(?:${CHORD}[\\s–—-]*){2,}$`);
const EACH = new RegExp(CHORD, 'g');

/** Los acordes de un corchete con varios, o `null` si no son varios. */
function several(text: string): string[] | null {
  if (PLAIN.test(text) || !SEVERAL.test(text)) return null;
  return text.match(EACH);
}

/** ¿Lo transporta ChordSheetJS como el acorde (de letra) que es? */
function moves(pair: ChordLyricsPair, semitones: number, from: Key | null) {
  if (PLAIN.test(pair.chords.trim())) return true;
  try {
    const { chord } = pair;
    if (!chord) return true; // no es un acorde: tampoco lo toca
    const note = chord.root ?? chord.bass;
    if (!note?.isChordSymbol() && !note?.isChordSolfege()) return false;
    const to = from?.transpose(semitones).normalize() ?? null;
    pair.transpose(semitones, to, { sourceKey: from });
    return true;
  } catch {
    return false;
  }
}

export function transposeSong(song: Song, semitones: number): Song {
  // Lo que no puede pasar tal cual, por orden: sus acordes, o ninguno.
  const odd = new Map<number, { pair: ChordLyricsPair; parts: string[] }>();
  let key: Key | null = null;
  let count = 0;
  for (const line of song.lines) {
    for (const item of line.items) {
      if (item instanceof Tag && item.name === 'key') {
        key = Key.parse(String(item.value).trim());
      }
      if (!(item instanceof ChordLyricsPair)) continue;
      const parts = item.chords ? several(item.chords.trim()) : null;
      if (parts || (item.chords && !moves(item, semitones, key)))
        odd.set(count, { pair: item, parts: parts ?? [] });
      count++;
    }
  }
  if (!odd.size) return song.transpose(semitones);

  // Cada acorde de los varios, en su propio hueco; lo que no es acorde, vacío.
  count = 0;
  const loose = song.mapItems((item) => {
    if (!(item instanceof ChordLyricsPair)) return item;
    const parts = odd.get(count++)?.parts;
    if (!parts) return item;
    if (!parts.length) return item.set({ chords: '' });
    return parts.map((chords) => item.set({ chords, lyrics: '' }));
  });

  // Y de vuelta a su corchete.
  count = 0;
  let moved: string[] = [];
  return loose.transpose(semitones).mapItems((item) => {
    if (!(item instanceof ChordLyricsPair)) return item;
    const was = odd.get(count);
    if (!was) {
      count++;
      return item;
    }
    if (was.parts.length) {
      moved.push(item.chords);
      if (moved.length < was.parts.length) return null;
    }
    const names = moved;
    moved = [];
    count++;
    return was.parts.length
      ? was.pair.set({
          chords: was.pair.chords.replace(EACH, () => names.shift()!),
        })
      : was.pair.clone();
  });
}
