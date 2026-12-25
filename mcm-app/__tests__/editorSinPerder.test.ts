/**
 * Editar una canción sin estropear lo que no se toca. El editor reescribe el
 * `.cho` ENTERO, y ese texto llega a todo el mundo: una llave de más, un
 * acorde que salta de sílaba o una directiva que se cae son una canción rota
 * para todos los coros.
 *
 * Zona espejo: el mismo fichero vale en MCM Cantoral y en MCM App.
 */
import {
  arrangementAtLine,
  hasArrangements,
  insertArrangementAtLine,
  preprocessArrangements,
  setArrangementAtLine,
} from '@/utils/arrangements';
import { lintChordPro } from '@/utils/chordProLint';
import {
  addChord,
  buildEdition,
  chordToEnglish,
  composeSongContent,
  moveChord,
  parseEditorLine,
  replaceLyrics,
  serializeEditorLine,
  splitSongHeader,
  wrapRows,
  type EditorLine,
  type SongSnapshot,
} from '@/utils/songEditor';

const BODY = [
  '[G]Noche de [D7/F#]paz, [Em]noche de a[C]mor',
  '[Am7]  [D7][G]',
  '  # nota de quien ensaya [G]',
  '{arr: Solo de «flauta» [suave]}',
  '',
  '{soc}',
  'todo duerme [ alrededor',
  'y un ] suelto [] y otro [C]',
  '{eoc}',
].join('\n');

const lyrics = (raw: string) => {
  const line = parseEditorLine(raw);
  if (line.kind !== 'lyrics') throw new Error(`no es letra: ${raw}`);
  return line;
};
const text = (l: EditorLine) => serializeEditorLine(l);

describe('la línea en la que se tocan los acordes', () => {
  it('abrirla y cerrarla sin tocar nada la deja al carácter', () => {
    for (const raw of BODY.split('\n')) {
      expect(serializeEditorLine(parseEditorLine(raw))).toBe(raw);
    }
  });

  it('un comentario sangrado no es letra: sus corchetes no son acordes', () => {
    expect(parseEditorLine('  # [G] nota').kind).toBe('other');
  });

  it('dos acordes en el mismo sitio conservan su orden', () => {
    const line = lyrics('[D7][G]paz');
    expect(text(addChord(line, 0, 'C'))).toBe('[D7][G][C]paz');
    // Se arrastra el primero al final: el otro no se mueve.
    expect(text(moveChord(line, 0, 99))).toBe('[G]paz[D7]');
  });

  it('un acorde arrastrado fuera se queda en el borde, no se pierde', () => {
    const line = lyrics('Noche [G]de paz');
    expect(text(moveChord(line, 0, -4))).toBe('[G]Noche de paz');
    expect(text(moveChord(line, 0, 400))).toBe('Noche de paz[G]');
  });

  it('reescribir la letra no pierde ni desordena ningún acorde', () => {
    const line = lyrics('[C]Noche de [G]paz y a[Am]mor[F]');
    for (const next of [
      '',
      'Noche',
      'Noche de paz y amor eterno',
      'paz',
      'X',
    ]) {
      const out = replaceLyrics(line, next);
      expect(out.lyrics).toBe(next);
      const again = lyrics(text(out));
      expect(again.lyrics).toBe(next);
      expect(again.chords.map((c) => c.name)).toEqual(['C', 'G', 'Am', 'F']);
    }
  });

  it('al añadir una palabra, cada acorde sigue sobre su sílaba', () => {
    const line = lyrics('[C]Noche de [G]paz y a[Am]mor');
    expect(text(replaceLyrics(line, 'Noche santa de paz y amor'))).toBe(
      '[C]Noche santa de [G]paz y a[Am]mor',
    );
    expect(text(replaceLyrics(line, 'Noche de amor'))).toMatch(/a\[Am\]mor$/);
  });

  it('partir una línea larga en filas no se come letras', () => {
    const long = 'Gloria a Dios en el cielo y en la tierra paz a los hombres';
    for (const cols of [8, 13, 20, 200]) {
      const rows = wrapRows(long, cols);
      expect(rows.map((r) => long.slice(r.start, r.end)).join('')).toBe(long);
    }
    // Una palabra que no cabe se parte: si no, no acabaría nunca.
    expect(wrapRows('a'.repeat(20), 8).length).toBe(3);
  });
});

describe('el acorde que se teclea', () => {
  it.each([
    ['si♭', 'Bb'],
    ['fa♯m', 'F#m'],
    ['la-', 'Am'],
    ['sol/si', 'G/B'],
    ['sib7', 'Bb7'],
    ['bb', 'Bb'],
    ['LAm7/SOL', 'Am7/G'],
    ['c#m7', 'C#m7'],
  ])('%s se guarda como %s', (typed, saved) => {
    expect(chordToEnglish(typed)).toBe(saved);
  });

  it('los que ya van en inglés pasan intactos', () => {
    for (const c of ['A', 'Bb', 'C#m7', 'D7/F#', 'Em', 'Gsus4', 'Bdim', 'Fm']) {
      expect(chordToEnglish(c)).toBe(c);
    }
  });
});

const FIELDS = {
  title: 'Noche',
  author: 'Gruber',
  key: 'G',
  capo: 1,
  info: '',
};

describe('cabecera y cuerpo', () => {
  it('guardar varias veces seguidas no va cambiando la canción', () => {
    const once = composeSongContent(FIELDS, BODY);
    const { header, body } = splitSongHeader(once);
    expect(header).toEqual([
      '{title: Noche}',
      '{artist: Gruber}',
      '{key: G}',
      // Cejilla 1 también es cejilla.
      '{capo: 1}',
    ]);
    expect(body.trimEnd()).toBe(BODY);
    expect(composeSongContent(FIELDS, body)).toBe(once);
  });

  it('lo escrito en Windows entra igual, sin retornos escondidos', () => {
    const win = composeSongContent(FIELDS, BODY).replace(/\n/g, '\r\n');
    const { header, body } = splitSongHeader(win);
    expect(header).toHaveLength(4);
    expect(body).not.toContain('\r');
    expect(body.trimEnd()).toBe(BODY);
  });

  it('el cambio de tono en mitad de la canción se queda en su sitio', () => {
    const cho = '{title: X}\n{key: G}\n\n[G]Uno\n{key: A}\n[A]Dos';
    const body = '[G]Uno\n{key: A}\n[A]Dos';
    expect(splitSongHeader(cho).body).toBe(body);
    // También sin línea en blanco tras la cabecera.
    expect(splitSongHeader(cho.replace('\n\n', '\n')).body).toBe(body);
  });

  it('una llave o un salto en el título no rompen la directiva', () => {
    const cho = composeSongContent(
      { ...FIELDS, title: 'Noche}\n{key: A', author: '' },
      '[G]Hola',
    );
    const { header, body } = splitSongHeader(cho);
    expect(header).toHaveLength(3);
    expect(header.filter((l) => l.startsWith('{key'))).toEqual(['{key: G}']);
    expect(body.trim()).toBe('[G]Hola');
  });
});

describe('qué se manda al guardar', () => {
  const base: SongSnapshot = {
    ...FIELDS,
    content: '[G]Hola',
    album: '',
    source: '',
    rhythm: '',
    liturgicalTime: '',
    videoEmbed: '',
    youtubeLinks: [],
    audioLinks: [],
    spotifyLinks: [{ label: 'Oír', url: 'https://a.test' }],
    driveLinks: [],
    otherLinks: [],
    tags: ['adviento'],
  };

  it('un enlace a medio escribir no se manda como cambio', () => {
    const next = {
      ...base,
      spotifyLinks: [...base.spotifyLinks, { label: 'Nuevo', url: '  ' }],
    };
    expect(buildEdition(base, next)).toEqual({ changes: {}, fields: {} });
  });

  it('quitar la cejilla, un enlace o las etiquetas también es un cambio', () => {
    const { fields } = buildEdition(base, {
      ...base,
      capo: 0,
      spotifyLinks: [],
      tags: [],
    });
    expect(fields).toEqual({ capo: 0, spotifyLinks: [], tags: [] });
  });
});

describe('los arreglos de la hoja', () => {
  const cho = '[G]Uno\n{arr: Suave}\n[D]Dos';

  it('añadir uno y quitarlo deja la canción como estaba, en cualquier línea', () => {
    const lines = cho.split('\n').length;
    for (let i = 0; i <= lines; i++) {
      const added = insertArrangementAtLine(cho, i, 'Todos');
      expect(arrangementAtLine(added, i)).toBe('Todos');
      expect(setArrangementAtLine(added, i, '')).toBe(cho);
    }
  });

  it('se reconocen se escriban como se escriban, y todos llegan a la hoja', () => {
    const odd = '{ARR : Uno}\n[G]a\n{ arr:Dos }';
    expect(hasArrangements(odd)).toBe(true);
    expect(arrangementAtLine(odd, 0)).toBe('Uno');
    const ready = preprocessArrangements(odd);
    expect(hasArrangements(ready)).toBe(false);
    expect(ready.split('\n')).toHaveLength(3);
    expect(ready).toMatch(/Uno[\s\S]*Dos/);
  });
});

describe('la revisión del texto', () => {
  it('una canción bien escrita no da avisos, tampoco con partitura o tablatura', () => {
    const score = (name: string) =>
      `{start_of_${name}}\ne|--3--[x]\n{end_of_${name}}`;
    const ok = [
      '{soc}\n[G]Hola [D7/F#]todos\n{eoc}',
      '{sot}\ne|--3-- [ }\n{eot}\n{sov}\n[C]a\n{eov}',
      '{sog: Intro}\n| C . | ]\n{eog}',
      ...['abc', 'tab', 'grid'].map(score),
    ];
    for (const body of ok)
      expect([body, lintChordPro(body)]).toEqual([body, []]);
  });

  it('después de la partitura vuelve a avisar, en la línea que toca', () => {
    for (const [open, close] of [
      ['{sot}', '{eot}'],
      ['{sog}', '{eog}'],
      ['{start_of_grid}', '{end_of_grid}'],
    ]) {
      const issues = lintChordPro(`${open}\n[x\n${close}\n[G\n{soc}\n[C]a`);
      expect(issues.map((i) => i.line)).toEqual([4, 5]);
    }
  });
});
