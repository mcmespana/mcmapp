/**
 * @jest-environment jsdom
 */
/**
 * Cambiar el tono de una canción, visto desde lo que se lee en la hoja: cada
 * acorde sube (o baja) lo mismo, el bajo con él, la letra no se mueve y la
 * partitura va con los acordes. Se comprueba con aritmética propia (nota =
 * número del 0 al 11), no con las tablas de la app: si algo de esto falla, el
 * coro toca un acorde que no es.
 *
 * Zona espejo: el mismo fichero vale en MCM Cantoral y en MCM App.
 */
import { convertChord, type Notation } from '@/utils/chordNotation';
import {
  abcTransposeFor,
  renderSongDocument,
  type SongStyleState,
} from '@/utils/songDocument';
import { retuneContent } from '@/utils/songRetune';
import { keyLabel } from '@/utils/transposeKey';

const style: SongStyleState = {
  fontSize: 1,
  fontFamily: 'system-ui',
  isDark: false,
  chordsVisible: true,
  arrangementsVisible: true,
  compact: false,
  verseNumbers: true,
  chorusStyle: 'negrita',
  chorusLabel: true,
  airy: false,
  paged: false,
  topPadding: 16,
  bottomPadding: 40,
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const;
const up = (pc: number, n: number) => (((pc + n) % 12) + 12) % 12;

/** «F#m7b5/C#» → «6m7b5/1»: la misma nota, se escriba como se escriba. */
function heard(chord: string, n = 0): string {
  return chord.replace(
    /(^|\/)([A-G])([#b]?)/g,
    (_m, bar: string, root: keyof typeof PC, alt: string) =>
      `${bar}${up(PC[root] + (alt === '#' ? 1 : alt === 'b' ? -1 : 0), n)}`,
  );
}

interface Options {
  transpose?: number;
  capo?: number;
  notation?: Notation;
  key?: string;
  abcFollowCapo?: boolean;
}

/** Lo que se ve: el HTML de la hoja, leído como lo lee una persona. */
function sheet(cho: string, o: Options = {}) {
  const { html, error } = renderSongDocument(cho, {
    currentTranspose: o.transpose ?? 0,
    notation: o.notation ?? 'EN',
    capo: o.capo,
    key: o.key,
    abcFollowCapo: o.abcFollowCapo,
    style,
  });
  expect(error).toBeNull();
  const from = html.indexOf('<h1>') < 0 ? 0 : html.lastIndexOf('<h1>');
  const page = document.createElement('div');
  page.innerHTML = html.slice(from, html.indexOf('<script', from));
  const texts = (sel: string) =>
    [...page.querySelectorAll(sel)].map((e) => e.textContent ?? '');
  return {
    /** Los acordes, en orden (sin las anotaciones tipo «CLAP»). */
    chords: texts('b.c:not(.an)'),
    notes: texts('b.an'),
    /** La letra, línea a línea. */
    lyrics: [...page.querySelectorAll('.ln')].map((l) =>
      [...l.querySelectorAll('.t')].map((t) => t.textContent).join(''),
    ),
    badges: texts('.meta-badge'),
    /** Semitonos con que se pinta la partitura. */
    score: Number(
      page.querySelector('[data-abc]')?.getAttribute('data-tr') ?? 0,
    ),
    music: page.querySelector('[data-abc]')?.getAttribute('data-abc'),
  };
}

const SONGS: Record<string, string> = {
  'en SOL, con bajos y acordes raros': [
    '{title: Uno}',
    '{key: G}',
    '[G]Noche de [D7/F#]paz, [Em]noche de a[C]mor',
    '[Am7] [D7sus4] [Gmaj7] [Bdim]',
    'todo [Cadd9]duerme a[B7]lrededor[D/A]',
  ].join('\n'),
  'en SI♭, de bemoles': [
    '{title: Dos}',
    '{key: Bb}',
    '[Bb]Entre los [Eb/G]astros que es[F7/Eb]parcen su [Gm]luz',
    '[Cm7] [Ab] [Db/F] [Bbmaj7]',
  ].join('\n'),
  'en FA♯ menor, y el estribillo sube': [
    '{title: Tres}',
    '{key: F#m}',
    '[F#m]Bella anun[C#7/E#]ciando al ni[F#m7b5]ñito Je[G#m]sús',
    '{soc}',
    '{key: Am}',
    '[Am]Brilla la es[E7/G#]trella de [F]paz',
    '{eoc}',
  ].join('\n'),
  'sin tono escrito': '{title: Cuatro}\n[C]Ven a nues[G/B]tras almas, [Am]ven',
};
const STEPS = [-11, -7, -6, -5, -3, -2, -1, 1, 2, 3, 4, 5, 6, 8, 11];

describe.each(Object.entries(SONGS))('una canción %s', (_name, cho) => {
  const base = sheet(cho);

  it('cada acorde y cada bajo se mueven lo que se pide, y nada más', () => {
    expect(base.chords.length).toBeGreaterThan(2);
    for (const n of STEPS) {
      expect([
        n,
        sheet(cho, { transpose: n }).chords.map((c) => heard(c)),
      ]).toEqual([n, base.chords.map((c) => heard(c, n))]);
    }
  });

  it('la letra no cambia ni una coma', () => {
    for (const n of STEPS) {
      expect(sheet(cho, { transpose: n }).lyrics).toEqual(base.lyrics);
    }
  });

  it('una octava arriba o abajo es la misma hoja', () => {
    for (const n of [12, -12]) {
      expect(sheet(cho, { transpose: n }).chords).toEqual(base.chords);
    }
  });

  it('guardarla en ese tono deja en el .cho los mismos acordes que se veían', () => {
    for (const n of STEPS) {
      const saved = retuneContent(cho, n);
      if (!saved.ok) throw new Error(`${n}: ${saved.reason}`);
      const again = sheet(saved.content);
      expect(again.chords).toEqual(sheet(cho, { transpose: n }).chords);
      expect(again.lyrics).toEqual(base.lyrics);
      // Y deshacerlo devuelve la canción: mismas notas, misma letra.
      const back = retuneContent(saved.content, -n);
      if (!back.ok) throw new Error(`vuelta de ${n}: ${back.reason}`);
      expect(sheet(back.content).chords.map((c) => heard(c))).toEqual(
        base.chords.map((c) => heard(c)),
      );
    }
  });
});

describe('lo que va entre los acordes', () => {
  it('una línea de solo acordes también se ve y también se mueve', () => {
    const cho = '{key: G}\n[G]Hola\n[C] [D]';
    expect(sheet(cho).chords).toEqual(['G', 'C', 'D']);
    expect(sheet(cho, { transpose: 2 }).chords).toEqual(['A', 'D', 'E']);
  });

  it('una anotación («palmas») no se lee como un acorde', () => {
    const cho = '{key: G}\n[G]Hola [*A palmas]todos [D]juntos';
    const s = sheet(cho, { transpose: 2, notation: 'ES' });
    expect(s.notes).toEqual(['A palmas']);
    expect(s.chords).toEqual(['LA', 'MI']);
  });

  it('un {transpose:} olvidado en el .cho no sube la canción por su cuenta', () => {
    const cho = '{key: G}\n{transpose: 2}\n[G]Hola [D]todos';
    expect(sheet(cho).chords).toEqual(['G', 'D']);
    expect(sheet(cho, { transpose: 2 }).chords).toEqual(['A', 'E']);
  });

  it('después de verla en otro tono, la original sigue siendo la original', () => {
    const cho = SONGS['en SI♭, de bemoles'];
    const before = sheet(cho).chords;
    sheet(cho, { transpose: 5 });
    expect(sheet(cho).chords).toEqual(before);
  });
});

describe('la partitura va con los acordes', () => {
  const cho = [
    '{key: C}',
    '[C]Hola [F]todos',
    '{start_of_abc: Violín}',
    'K:C',
    'CDEF|]',
    '{end_of_abc}',
  ].join('\n');

  it('sube lo mismo que ellos, y las notas escritas no se tocan', () => {
    const base = sheet(cho);
    for (const n of STEPS) {
      const s = sheet(cho, { transpose: n });
      expect([n, up(0, s.score)]).toEqual([n, Number(heard(s.chords[0]))]);
      expect(s.music).toBe(base.music);
    }
  });

  it('con cejilla va en lo que suena la guitarra, sin irse de octava', () => {
    for (let transpose = -11; transpose <= 11; transpose++) {
      for (let capo = 0; capo <= 11; capo++) {
        const n = abcTransposeFor(transpose, capo);
        expect(up(0, n)).toBe(up(transpose, capo));
        expect(Math.abs(n)).toBeLessThanOrEqual(6);
        // Quien la quiere como los acordes, sin contar la cejilla.
        expect(up(0, abcTransposeFor(transpose, capo, false))).toBe(
          up(0, transpose),
        );
      }
    }
    expect(sheet(cho, { transpose: 2, capo: 3 }).score).toBe(5);
  });
});

describe('el tono de la cabecera', () => {
  const MAJORS = [
    'C',
    'Db',
    'D',
    'Eb',
    'E',
    'F',
    'F#',
    'G',
    'Ab',
    'A',
    'Bb',
    'B',
  ];
  const MINORS = [
    'Am',
    'Bbm',
    'Bm',
    'Cm',
    'C#m',
    'Dm',
    'Ebm',
    'Em',
    'Fm',
    'F#m',
    'Gm',
  ];

  it('dice lo mismo, y escrito igual, que el acorde de la canción', () => {
    for (const key of [...MAJORS, ...MINORS]) {
      for (const n of [-5, -3, -1, 1, 2, 3, 6]) {
        const s = sheet(`{title: X}\n{key: ${key}}\n[${key}]Hola`, {
          transpose: n,
          key,
        });
        const label = keyLabel(key, n, 'EN');
        expect([key, n, label]).toEqual([key, n, s.chords[0]]);
        expect([key, n, s.badges[0]]).toEqual([key, n, label.toUpperCase()]);
      }
    }
  });
});

describe('los acordes en español', () => {
  it.each([
    ['C', 'DO'],
    ['Bb', 'SIb'],
    ['F#7', 'FA#7'],
    ['D7/F#', 'RE7/FA#'],
    ['Eb/Bb', 'MIb/SIb'],
    ['Cadd9', 'DOadd9'],
    ['Dsus4', 'REsus4'],
    // «maj7» lleva una «m» y no es menor: en minúscula sería otro acorde.
    ['Cmaj7', 'DOmaj7'],
    ['Bbmaj7', 'SIbmaj7'],
    ['Bdim', 'SIdim'],
    ['Am', 'lam'],
    ['Bbm', 'sibm'],
    ['F#m7b5', 'fa#m7b5'],
    ['Em/G', 'mim/sol'],
    // Dos acordes en el mismo sitio.
    ['C-G', 'DO-SOL'],
    ['C|G', 'DO|SOL'],
  ])('%s se lee %s', (en, es) => {
    expect(convertChord(en, 'ES')).toBe(es);
    expect(sheet(`[${en}]Hola`, { notation: 'ES' }).chords).toEqual([es]);
    expect(sheet(`[${en}]Hola`, { notation: 'EN' }).chords).toEqual([en]);
  });

  it('en español y en inglés se transporta igual', () => {
    const cho = SONGS['en SOL, con bajos y acordes raros'];
    for (const transpose of STEPS) {
      const en = sheet(cho, { transpose }).chords;
      expect(sheet(cho, { transpose, notation: 'ES' }).chords).toEqual(
        en.map((c) => convertChord(c, 'ES')),
      );
    }
  });
});

describe('guardar un tono en el cantoral, sin estropear el texto', () => {
  it('un .cho escrito en Windows no se lía con los finales de línea', () => {
    expect(
      retuneContent('{key: G}\r\n[G]Hola\r\n[D]todos\r\n', 2),
    ).toMatchObject({
      ok: true,
      content: '{key: A}\n[A]Hola\n[E]todos\n',
    });
  });

  it('dos octavas tampoco cambian nada', () => {
    for (const n of [0, 12, -12, 24]) {
      expect(retuneContent('{key: G}\n[G]Hola', n)).toEqual({
        ok: false,
        reason: 'nothing',
      });
    }
  });
});
