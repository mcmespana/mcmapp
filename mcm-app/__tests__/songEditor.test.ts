import {
  addChord,
  buildEdition,
  chordToEnglish,
  chordsUsed,
  composeSongContent,
  moveChord,
  parseEditorLine,
  removeChord,
  replaceLyrics,
  serializeEditorLine,
  splitSongHeader,
  wrapRows,
  type SongSnapshot,
} from '@/utils/songEditor';

const lyr = (raw: string) => {
  const l = parseEditorLine(raw);
  if (l.kind !== 'lyrics') throw new Error('no es letra');
  return l;
};

describe('songEditor · líneas', () => {
  it('ida y vuelta sin perder nada', () => {
    for (const raw of [
      'Ve[C]nid, ben[F]ditos de mi [C]Padre,',
      '[G] [G7]',
      'sin acordes',
      '',
      'b[C]eber.  [G] [G7]',
    ]) {
      expect(serializeEditorLine(parseEditorLine(raw))).toBe(raw);
    }
  });

  it('las directivas no se tocan', () => {
    expect(parseEditorLine('{soc}')).toEqual({ kind: 'other', raw: '{soc}' });
  });

  it('mover, añadir y quitar', () => {
    const l = lyr('Ve[C]nid');
    expect(serializeEditorLine(moveChord(l, 0, 0))).toBe('[C]Venid');
    expect(serializeEditorLine(moveChord(l, 0, 99))).toBe('Venid[C]');
    expect(serializeEditorLine(addChord(l, 4, 'G'))).toBe('Ve[C]ni[G]d');
    expect(serializeEditorLine(removeChord(l, 0))).toBe('Venid');
  });

  it('cambiar la letra no descoloca los acordes', () => {
    const l = lyr('[C]Hola [G]mundo');
    expect(serializeEditorLine(replaceLyrics(l, 'Hola gran mundo'))).toBe(
      '[C]Hola gran [G]mundo',
    );
  });

  it('parte por palabras', () => {
    const rows = wrapRows('uno dos tres cuatro', 9);
    expect(
      rows.map((r) => 'uno dos tres cuatro'.slice(r.start, r.end)),
    ).toEqual(['uno dos ', 'tres ', 'cuatro']);
  });
});

describe('songEditor · título', () => {
  it('quita el número que pone el generador', () => {
    const { stripSongNumber } = jest.requireActual('@/utils/songUtils');
    expect(stripSongNumber('03. Parenostre')).toBe('Parenostre');
    expect(stripSongNumber('Parenostre')).toBe('Parenostre');
    expect(stripSongNumber('3 . Señor')).toBe('Señor');
    expect(stripSongNumber('1999 ya')).toBe('1999 ya');
  });
});

describe('songEditor · acordes', () => {
  it('lo que se teclea pasa a cifrado inglés', () => {
    expect(chordToEnglish('Sol7')).toBe('G7');
    expect(chordToEnglish('lam')).toBe('Am');
    expect(chordToEnglish('FA#m')).toBe('F#m');
    expect(chordToEnglish('sib')).toBe('Bb');
    expect(chordToEnglish('do/mi')).toBe('C/E');
    expect(chordToEnglish('g')).toBe('G');
    expect(chordToEnglish('Am7')).toBe('Am7');
  });

  it('acordes usados, sin repetir', () => {
    expect(chordsUsed('[C]a [G]b [C]c')).toEqual(['C', 'G']);
  });
});

describe('songEditor · cabecera y edición', () => {
  const content = '{title: Uno}\n{key: C}\n\n{soc}\n[C]la\n{eoc}';
  it('separa y recompone', () => {
    const { header, body } = splitSongHeader(content);
    expect(header).toHaveLength(2);
    expect(body).toBe('{soc}\n[C]la\n{eoc}');
    expect(
      composeSongContent(
        { title: 'Dos', author: 'Yo', key: 'D', capo: 2, info: '' },
        body,
      ),
    ).toBe(
      '{title: Dos}\n{artist: Yo}\n{key: D}\n{capo: 2}\n\n{soc}\n[C]la\n{eoc}\n',
    );
  });

  it.each([
    ['Fadd9', 'Fadd9'],
    ['fadd9', 'Fadd9'],
    ['Faug', 'Faug'],
    ['Do/Fadd9', 'C/Fadd9'],
    ['Faadd9', 'Fadd9'],
    ['Fa7', 'F7'],
    ['fam', 'Fm'],
  ])('«%s» se guarda «%s»', (typed, saved) => {
    expect(chordToEnglish(typed)).toBe(saved);
  });

  describe('cabecera con otras cosas en medio', () => {
    const fields = { title: 'Uno', author: 'Yo', key: 'G', capo: 0, info: '' };
    const HEAD = '{title: Uno}\n{artist: Yo}\n{key: G}\n\n';
    it.each([
      [
        'una línea en blanco delante',
        '\n{title: Uno}\n{artist: Yo}\n{key: F}\n{capo: 2}\n\n[F]la',
        '[F]la\n',
      ],
      [
        'un comentario delante',
        '{comment: TO DO}\n{title: Uno}\n{key: F}\n\n[F]la',
        '{comment: TO DO}\n\n[F]la\n',
      ],
      [
        'un comentario, una nota y lo que no se conoce, en medio',
        '{title: Uno}\n{c: Mejor sin cejilla}\n# nota\n{key: F}\n{composer: Él}\n{artist: Yo}\n[F]la\n\n{c: Fin}',
        '{c: Mejor sin cejilla}\n# nota\n{composer: Él}\n[F]la\n\n{c: Fin}\n',
      ],
    ])('%s: no se queda dos veces', (_name, was, body) => {
      expect(composeSongContent(fields, splitSongHeader(was).body)).toBe(
        HEAD + body,
      );
    });

    it('un cambio de tono a mitad de canción no es cabecera', () => {
      const body = '{c: Intro}\n{soc}\n[C]la\n{eoc}\n{key: D}\n[D]la';
      expect(splitSongHeader(`{key: C}\n\n${body}`).body).toBe(body);
    });

    it('en el cantoral de verdad: ni cabecera repetida ni líneas perdidas', () => {
      const field = /^\s*\{\s*(title|t|artist|author|key|capo|info)\s*:/i;
      const lines = (text: string) =>
        text.split('\n').filter((l) => l.trim() && !field.test(l));
      type Songs = Record<
        string,
        { songs: { filename: string; content: string }[] }
      >;
      const seed = jest.requireActual<{ songs: { data: Songs } }>(
        '@/assets/cantoral/semilla.json',
      );
      const repeated: string[] = [];
      for (const cat of Object.values(seed.songs.data)) {
        for (const { filename, content } of cat.songs) {
          const { header, body } = splitSongHeader(content);
          if (body.split('\n').some((l) => field.test(l)))
            repeated.push(filename);
          expect(lines(body)).toEqual(lines(content));
          expect(header.every((l) => field.test(l))).toBe(true);
        }
      }
      expect(repeated).toEqual([]);
    });
  });

  it('la edición solo lleva lo que cambia', () => {
    const base: SongSnapshot = {
      title: 'Uno',
      author: '',
      key: 'C',
      capo: 0,
      info: '',
      content,
      album: '',
      source: '',
      rhythm: '',
      liturgicalTime: '',
      videoEmbed: '',
      youtubeLinks: [],
      audioLinks: [],
      spotifyLinks: [],
      driveLinks: [],
      otherLinks: [],
      tags: [],
    };
    expect(buildEdition(base, base).changes).toEqual({});
    const out = buildEdition(base, {
      ...base,
      key: 'D',
      audioLinks: [{ label: 'x', url: 'https://a' }],
    });
    expect(out.changes).toEqual({
      keyOld: 'C',
      keyNew: 'D',
      audioLinksOld: [],
      audioLinksNew: [{ label: 'x', url: 'https://a' }],
    });
    expect(Object.keys(out.fields)).toEqual(['key', 'audioLinks']);
    expect(
      buildEdition(base, { ...base, tags: ['Adviento', 'misa joven'] }).changes,
    ).toEqual({ tagsOld: [], tagsNew: ['adviento', 'misa-joven'] });
  });
});

describe('songEditor · catálogo en el móvil', () => {
  const { applyEditToCatalog } = jest.requireActual('@/utils/songEditor');
  const data = {
    padrenuestro: {
      categoryTitle: 'G',
      songs: [
        { filename: '03.parenostre.cho', title: '03. Parenostre', key: '' },
      ],
    },
  };
  it('cambia la canción y conserva el número del título', () => {
    const out = applyEditToCatalog(data, 'padrenuestro', '03.parenostre.cho', {
      title: 'Pare nostre',
      key: 'G',
    });
    expect(out.padrenuestro.songs[0]).toEqual({
      filename: '03.parenostre.cho',
      title: '03. Pare nostre',
      key: 'G',
    });
    expect(data.padrenuestro.songs[0].title).toBe('03. Parenostre');
  });
  it('si no está, no toca nada', () => {
    expect(
      applyEditToCatalog(data, 'padrenuestro', 'x.cho', {}),
    ).toBeUndefined();
    expect(applyEditToCatalog(data, 'otra', 'x.cho', {})).toBeUndefined();
  });
});

describe('chordToEnglish con acordes de paso', () => {
  it('traduce lo de dentro de los paréntesis', () => {
    expect(['(lam)', '(em)', '(do/mi)', 'C(add9)'].map(chordToEnglish)).toEqual(
      ['(Am)', '(Em)', '(C/E)', 'C(add9)'],
    );
  });
});
