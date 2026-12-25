/**
 * «Dejar este tono en el cantoral» (`utils/songRetune.ts`): solo cambian los
 * acordes y el `{key:}`, como los pinta la hoja; lo demás, al carácter. Las
 * playlists guardadas se corrigen en `savedPlaylists.test.ts`.
 */
import { ChordLyricsPair, ChordProParser } from 'chordsheetjs';
import { retuneContent, shiftAfterRetune } from '@/utils/songRetune';

const SONG = `{title: Salmo 150 - A ti te Alabo}
{artist: Hakuna}
{key: G}

{soc}
A ti te al[G]abo Señor en tu templo
A ti te al[D/F#]abo con [Em7]todo el [ C ]firmamento
{eoc}
{c: Intro: [G] [D]}
# [C] apunte de quien lo pasó
[*Rasgueo]Y a [Bb]ti [N.C.]sola
`;

/** Lo que pinta la hoja con ese transporte (`utils/songDocument.ts`). */
function sheetChords(content: string, n: number): string[] {
  const song = new ChordProParser().parse(content);
  const moved = n ? song.transpose(n) : song;
  const out: string[] = [];
  for (const line of moved.lines) {
    for (const it of line.items) {
      if (it instanceof ChordLyricsPair && it.chords)
        out.push(it.chords.trim());
    }
  }
  return out;
}

describe('dejar un tono en el cantoral', () => {
  it('cambia los acordes como la hoja y el {key:}; nada más', () => {
    const r = retuneContent(SONG, 2);
    if (!r.ok) throw new Error(r.reason);
    expect(r.key).toBe('A');
    // Guardado en el tono nuevo, se ve como se veía transportado.
    expect(sheetChords(r.content, 0)).toEqual(sheetChords(SONG, 2));
    expect(r.content).toContain('{key: A}');
    expect(r.content).toContain(
      'al[E/G#]abo con [F#m7]todo el [ D ]firmamento',
    );
    // Comentarios, anotaciones y lo que no es acorde, igual.
    expect(r.content).toContain('{c: Intro: [G] [D]}');
    expect(r.content).toContain('# [C] apunte de quien lo pasó');
    expect(r.content).toContain('[*Rasgueo]Y a [C]ti [N.C.]sola');
    // La letra, al carácter.
    const strip = (t: string) =>
      t.replace(/\[[^\]]*\]/g, '').replace(/\{key: \w+\}/, '');
    expect(strip(r.content)).toBe(strip(SONG));
    expect(r.chords).toBe(5); // [N.C.] no es un acorde que se mueva
  });

  it('bajando también, y con modulación (cada {key:} el suyo)', () => {
    const r = retuneContent('{key: F}\n[F]a [Bb]b\n{key: G}\n[G]c', -2);
    if (!r.ok) throw new Error(r.reason);
    expect(r.content).toBe('{key: Eb}\n[Eb]a [Ab]b\n{key: F}\n[F]c');
  });

  it('no toca lo que la hoja no transporta igual', () => {
    expect(
      retuneContent('{key: G}\n{start_of_abc}\nK:G\n{end_of_abc}', 2),
    ).toEqual({
      ok: false,
      reason: 'score',
    });
    expect(retuneContent('{sot}\ne|--3--\n{eot}\n[G]a', 2)).toEqual({
      ok: false,
      reason: 'score',
    });
    expect(retuneContent('{start_of_grid}\n| G . |\n{end_of_grid}', 2)).toEqual(
      {
        ok: false,
        reason: 'score',
      },
    );
  });

  it('sin transporte, o una octava, no hay nada que guardar', () => {
    expect(retuneContent(SONG, 0)).toEqual({ ok: false, reason: 'nothing' });
    expect(retuneContent(SONG, 12)).toEqual({ ok: false, reason: 'nothing' });
  });

  it('lo que ChordSheetJS no entiende, a mano (no se toca)', () => {
    expect(retuneContent('{key: Aadd9}\n[Aadd9]la', 2)).toEqual({
      ok: false,
      reason: 'mismatch',
    });
  });
});

it('el transporte se queda entre −5 y +6', () => {
  expect(shiftAfterRetune(2, 2)).toBe(0);
  expect(shiftAfterRetune(-5, 3)).toBe(4);
  expect(shiftAfterRetune(6, -1)).toBe(-5);
});

describe('retuneContent con acordes de paso', () => {
  it('los transporta como a los demás, con sus paréntesis', () => {
    const out = retuneContent('{key: C}\n[C]Hola [(Em)]que [(D/F#)]tal', 2);
    expect(out).toMatchObject({
      ok: true,
      content: '{key: D}\n[D]Hola [(F#m)]que [(E/G#)]tal',
    });
  });
});
