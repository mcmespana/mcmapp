/**
 * Cambiar el tono de una canción con corchetes que no son un acorde inglés
 * (`utils/transposeSong.ts`): la hoja se tiene que seguir viendo, con lo que
 * sí son acordes en el tono nuevo.
 */
import { ChordLyricsPair } from 'chordsheetjs';
import { parseChordPro } from '@/utils/songDocument';
import { retuneContent } from '@/utils/songRetune';
import { transposeSong } from '@/utils/transposeSong';

const chordsOf = (content: string, semitones: number) => {
  const { song } = parseChordPro(content);
  return transposeSong(song!, semitones)
    .lines.flatMap((l) => l.items)
    .filter((i) => i instanceof ChordLyricsPair)
    .map((i) => (i as ChordLyricsPair).chords)
    .filter(Boolean);
};

it('lo que no es un acorde se queda como está y el resto se transporta', () => {
  const song = '{key: Am}\n[Am]Hola [la-]a [vamos]to[SOLO]dos [(4ver)]y [G]más';
  expect(chordsOf(song, 2)).toEqual([
    'Bm',
    'la-',
    'vamos',
    'SOLO',
    '(4ver)',
    'A',
  ]);
});

it('la letra y el orden no se mueven', () => {
  const { song } = parseChordPro('[la-]uno [C-D]dos\n\n[G]tres [vamos]cuatro');
  const lyrics = (s: typeof song) =>
    s!.lines.map((l) =>
      l.items.map((i) => (i as ChordLyricsPair).lyrics ?? '').join(''),
    );
  expect(lyrics(transposeSong(song!, 3))).toEqual(lyrics(song));
});

it.each([
  ['C-D', 2, 'D-E'],
  ['– G/B – C – C/E – F', 2, '– A/C# – D – D/F# – G'],
  ['FG', 2, 'GA'],
  ['Am7 D7', -2, 'Gm7 C7'],
])('varios acordes en un corchete se mueven todos: [%s]', (was, n, now) => {
  expect(chordsOf(`{key: C}\n[${was}]Hola`, n)).toEqual([now]);
});

it.each([
  ['Cm7-5', 'Dm7-5'],
  ['(Em)', '(F#m)'],
  ['D/F#', 'E/G#'],
  ['G7(b9)', 'A7(b9)'],
  ['Cmaj7', 'Dmaj7'],
])('un acorde solo, como siempre: [%s]', (was, now) => {
  expect(chordsOf(`{key: C}\n[${was}]Hola`, 2)).toEqual([now]);
});

it('«Dejar este tono en el cantoral» guarda lo que se veía', () => {
  const r = retuneContent('{key: G}\n[G]Hola [C-D]a [vamos]todos', 2);
  expect(r).toMatchObject({
    ok: true,
    key: 'A',
    content: '{key: A}\n[A]Hola [D-E]a [vamos]todos',
  });
});

it.each(['la-', 'SOL7', 'Re m'])(
  'pero con un acorde en español no se guarda a medias: [%s]',
  (chord) => {
    expect(retuneContent(`{key: G}\n[G]Hola [${chord}]todos`, 2).ok).toBe(
      false,
    );
  },
);

it('ninguna canción del cantoral da error al cambiarle el tono', () => {
  const failed: string[] = [];
  type Songs = Record<
    string,
    { songs: { filename: string; content: string }[] }
  >;
  const seed = jest.requireActual<{ songs: { data: Songs } }>(
    '@/assets/cantoral/semilla.json',
  );
  for (const cat of Object.values(seed.songs.data)) {
    for (const s of cat.songs) {
      const { song } = parseChordPro(s.content);
      for (const n of [-1, 2, 6]) {
        try {
          transposeSong(song!, n);
        } catch {
          failed.push(`${s.filename} ${n}`);
        }
      }
    }
  }
  expect(failed).toEqual([]);
});
