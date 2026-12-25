/**
 * El `{key:}` de una canción puede traer un acorde («Aadd9») o cualquier
 * cosa: al cambiar el tono, la hoja se tiene que seguir viendo.
 */
import { parseChordPro } from '@/utils/songDocument';

const chords = (key: string, semitones: number) => {
  const { song } = parseChordPro(`{key: ${key}}\n[Aadd9]Hola [D]mundo`);
  return song!
    .transpose(semitones)
    .lines.flatMap((l) => l.items)
    .map((i) => (i as { chords?: string }).chords)
    .filter(Boolean);
};

it.each(['Aadd9', 'Asus4', 'A7', 'A2', 'Amaj7', 'A', 'La', 'la menor', ''])(
  'con {key: %s} se puede transportar',
  (key) => {
    expect(chords(key, 2)).toEqual(['Badd9', 'E']);
  },
);
