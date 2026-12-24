/**
 * Hoja de canción (`utils/songSheet.ts`): del ChordPro parseado al modelo de
 * secciones/palabras y al HTML. Lo que se blinda aquí es lo que se veía mal
 * en el móvil: palabras partidas por un acorde, estribillos que no se
 * separaban, numeración a mano y a veces no, marcas de revisión en la letra.
 */
import { ChordProParser } from 'chordsheetjs';
import { preprocessArrangements } from '@/utils/arrangements';
import { markFoldedEnvs } from '@/utils/songFold';
import {
  buildSheet,
  buildSongMap,
  CHORUS_REF_SENTINEL,
  lyricsSimilarity,
  normalizeLyrics,
  renderSheetHtml,
  renderSongMapHtml,
  songMapText,
  songMapWorthShowing,
  splitIntoAtoms,
  type SheetLine,
  type SheetModel,
} from '@/utils/songSheet';

/** Igual que `parseChordPro` de `useSongProcessor`, sin el escapado. */
function sheet(chordPro: string, notation: 'EN' | 'ES' = 'EN'): SheetModel {
  const src = preprocessArrangements(chordPro)
    .replace(/\{soc\}/gi, '{start_of_chorus}')
    .replace(/\{eoc\}/gi, '{end_of_chorus}')
    .replace(
      /\{\s*chorus\s*(?::\s*([^}]*))?\}/gi,
      (_m, label?: string) =>
        `{comment: ${CHORUS_REF_SENTINEL}${(label ?? '').trim()}}`,
    );
  return buildSheet(new ChordProParser().parse(src), { notation });
}

const words = (line: SheetLine) =>
  line.kind === 'lyrics'
    ? line.atoms.map((a) => a.segs.map((s) => s.text).join(''))
    : [];

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&#160;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

describe('splitIntoAtoms — la palabra es la unidad', () => {
  it('un acorde a media palabra queda dentro de su palabra', () => {
    const atoms = splitIntoAtoms([
      { chord: 'C', text: 'Dios está a' },
      { chord: 'G', text: 'quí, tan ' },
      { chord: 'Am', text: 'cierto' },
    ]);
    expect(atoms.map((a) => a.segs.map((s) => s.text).join(''))).toEqual([
      'Dios ',
      'está ',
      'aquí, ',
      'tan ',
      'cierto',
    ]);
    // «aquí» son dos trozos: «a» sin acorde y «quí» con el SOL.
    expect(atoms[2].segs).toEqual([
      { chord: '', text: 'a' },
      { chord: 'G', text: 'quí, ' },
    ]);
    // El acorde de un trozo con varias palabras va con la primera.
    expect(atoms[0].segs[0].chord).toBe('C');
    expect(atoms[1].segs[0].chord).toBe('');
  });

  it('un acorde sobre el hueco entre palabras se va con la siguiente', () => {
    const atoms = splitIntoAtoms([
      { chord: '', text: 'mi voz.' },
      { chord: 'G', text: ' En medio' },
    ]);
    expect(atoms.map((a) => a.segs.map((s) => s.text).join(''))).toEqual([
      'mi ',
      'voz. ',
      'En ',
      'medio',
    ]);
    expect(atoms[2].segs[0].chord).toBe('G');
  });

  it('varios espacios seguidos cuentan como uno', () => {
    const atoms = splitIntoAtoms([
      { chord: '', text: 'sentimiento       que' },
    ]);
    expect(atoms[0].segs[0].text).toBe('sentimiento ');
  });

  it('fuera los espacios del principio de la línea', () => {
    const atoms = splitIntoAtoms([{ chord: '', text: '   Ven' }]);
    expect(atoms).toHaveLength(1);
    expect(atoms[0].segs[0].text).toBe('Ven');
  });
});

describe('buildSheet — secciones', () => {
  it('un {soc} pegado a la estrofa abre su propia sección', () => {
    // En «Fieles» no hay línea en blanco antes de {soc}: ChordSheetJS lo
    // metía en el mismo párrafo y el estribillo no se separaba.
    const m = sheet(
      '[G]Haznos fieles como eres Tú.\n{soc}\n[Em]FIELES, [Bm]FIELES\n{eoc}',
    );
    expect(m.sections.map((s) => s.kind)).toEqual(['verse', 'chorus']);
  });

  it('una línea de solo acordes es una línea de acordes, no letra', () => {
    const m = sheet('{c: INTRO}\n [G] [C] [D] x2\n\n[G]Letra');
    const intro = m.sections[0];
    expect(intro.kind).toBe('instrumental');
    expect(intro.label).toBe('INTRO');
    expect(intro.lines[0]).toMatchObject({
      kind: 'chords',
      chords: ['G', 'C', 'D'],
      note: 'x2',
    });
  });

  it('las marcas de revisión salen de la letra', () => {
    const m = sheet('{comment: ♩ REVISAR ACORDES}\n[G]Letra');
    expect(m.reviewNotes).toEqual(['REVISAR ACORDES']);
    expect(renderSheetHtml(m)).not.toContain('REVISAR');
  });

  it('{c: Estribillo} sin {soc} marca el bloque como estribillo', () => {
    const m = sheet('{c: Estribillo}\n[G]Cristo está aquí\n\n[C]Estrofa');
    expect(m.sections[0]).toMatchObject({
      kind: 'chorus',
      label: 'Estribillo',
    });
    expect(m.sections[1].kind).toBe('verse');
  });

  it('los acordes salen en la notación pedida', () => {
    const m = sheet('[Am]Hola [G7]mundo', 'ES');
    const line = m.sections[0].lines[0];
    expect(line.kind === 'lyrics' && line.atoms[0].segs[0].chord).toBe('lam');
    expect(line.kind === 'lyrics' && line.atoms[1].segs[0].chord).toBe('SOL7');
  });
});

describe('buildSheet — numeración de estrofas', () => {
  it('numera sola a partir de dos estrofas', () => {
    const m = sheet('[G]Una\n\n{soc}\n[C]Coro\n{eoc}\n\n[G]Dos');
    expect(
      m.sections.filter((s) => s.kind === 'verse').map((s) => s.number),
    ).toEqual([1, 2]);
  });

  it('con una sola estrofa no numera', () => {
    const m = sheet('[G]Una\n\n{soc}\n[C]Coro\n{eoc}');
    expect(m.sections[0].number).toBeNull();
  });

  it('el número escrito a mano se quita de la letra y se respeta', () => {
    const m = sheet('2. Porque [C]juntas somos más\n\n3. Vas no[C]tando');
    expect(m.manualNumbers).toBe(true);
    expect(m.sections.map((s) => s.number)).toEqual([2, 3]);
    expect(words(m.sections[0].lines[0])[0]).toBe('Porque ');
  });

  it('si el acorde iba sobre el número, pasa a la primera palabra', () => {
    const m = sheet('[C]1. Hay muchas formas\n\n2. Otra');
    const line = m.sections[0].lines[0];
    expect(line.kind === 'lyrics' && line.atoms[0].segs[0]).toEqual({
      chord: 'C',
      text: 'Hay ',
    });
  });
});

describe('buildSheet — estribillos repetidos', () => {
  const CHORUS =
    '{soc}\n[C]Seas quien seas y como [G]seas\n[F]esta es tu casa\n{eoc}';

  it('el mismo estribillo dos veces: la segunda es repetición exacta', () => {
    const m = sheet(`${CHORUS}\n\n[C]Estrofa uno\n\n${CHORUS}`);
    const [first, , again] = m.sections;
    expect(first.repeatOf).toBeNull();
    expect(again.repeatOf).toEqual({
      index: 0,
      exact: true,
      sameChords: true,
      sameNotes: true,
    });
  });

  it('misma letra en otro tono: repetición con otros acordes', () => {
    const otherKey = CHORUS.replace('[C]', '[D]');
    const m = sheet(`${CHORUS}\n\n[C]Estrofa\n\n${otherKey}`);
    expect(m.sections[2].repeatOf).toMatchObject({
      exact: true,
      sameChords: false,
    });
  });

  it('casi igual (una palabra cambia) cuenta como repetición «con cambios»', () => {
    const changed = CHORUS.replace('esta es tu casa', 'esta es nuestra casa');
    const m = sheet(`${CHORUS}\n\n[C]Estrofa\n\n${changed}`);
    expect(m.sections[2].repeatOf).toMatchObject({ index: 0, exact: false });
  });

  it('dos estribillos distintos no se pliegan uno en otro', () => {
    const m = sheet(
      '{soc}\n[D]CON TU PAZ IREMOS POR EL MUNDO\n{eoc}\n\n[A]Estrofa\n\n{soc}\n[D]ES TU PAZ UNA HUELLA EN LA HISTORIA\n{eoc}',
    );
    expect(m.sections[2].repeatOf).toBeNull();
  });

  it('{chorus} repite el último estribillo', () => {
    const m = sheet(`${CHORUS}\n\n[C]Estrofa\n\n{chorus}`);
    const ref = m.sections[2];
    expect(ref.kind).toBe('chorus');
    expect(ref.repeatOf).toMatchObject({ index: 0, exact: true });
    expect(ref.lines).toBe(m.sections[0].lines);
  });

  it('una línea que solo dice «ESTRIBILLO» es una referencia', () => {
    // Patrón de «Ruah» y otras 28 canciones del cantoral.
    const m = sheet(`${CHORUS}\n\n[C]Estrofa\n\n{soc}\nESTRIBILLO\n{eoc}`);
    expect(m.sections).toHaveLength(3);
    expect(m.sections[2].repeatOf).toMatchObject({ index: 0 });
    expect(text(renderSheetHtml(m))).not.toMatch(/ESTRIBILLO ESTRIBILLO/);
  });

  it('un bloque de estrofa que se repite idéntico es un estribillo sin marcar', () => {
    const block = '[G]Lerelerié lerelerié\n[C]lerelerié lerelé';
    const m = sheet(`${block}\n\n[C]Estrofa\n\n${block}`);
    expect(m.sections[0]).toMatchObject({ kind: 'chorus', inferred: true });
    expect(m.sections[2].repeatOf).toMatchObject({ index: 0, exact: true });
  });
});

describe('renderSheetHtml', () => {
  it('no cambia la letra que se ve', () => {
    const m = sheet('[C]Dios está a[G]quí, tan [Am]cierto');
    const lyrics = renderSheetHtml(m).replace(/<b class="c">[^<]*<\/b>/g, '');
    expect(text(lyrics)).toBe('Dios está aquí, tan cierto');
  });

  it('la repetición sale completa y plegada (la vista elige con CSS)', () => {
    const c = '{soc}\n[C]Seas quien seas\n[F]esta es tu casa\n{eoc}';
    const html = renderSheetHtml(sheet(`${c}\n\n[C]Estrofa\n\n${c}\n\n${c}`));
    expect(html).toContain('rep-full');
    // Dos repeticiones seguidas → un solo plegado «×2».
    expect(html.match(/<details/g)).toHaveLength(1);
    expect(html).toContain('×2');
    expect(html).toContain('<span class="pv">Seas quien seas</span>');
  });

  describe('qué se pliega (usuario, 10/12 y 14/12/2026)', () => {
    const C = '{soc}\n[C]Seas quien seas\n[F]esta es tu casa\n{eoc}';
    const withArr = (a: string) =>
      `{soc}\n[C]Seas quien seas\n{arr: ${a}}\n[F]esta es tu casa\n{eoc}`;

    it('cada plegado dice de qué estribillo es (`data-of`)', () => {
      const html = renderSheetHtml(sheet(`${C}\n\n[C]Estrofa\n\n${C}`));
      expect(html).toMatch(
        /class="sec chorus rep" data-i="2" data-n="1" data-of="0"/,
      );
    });

    it('otros acordes: sale entero, sin plegar', () => {
      const other = C.replace('[C]', '[D]');
      const html = renderSheetHtml(sheet(`${C}\n\n[C]Estrofa\n\n${other}`));
      expect(html).not.toContain('<details');
    });

    it('solo cambia un arreglo: plegado, con el arreglo debajo de la línea', () => {
      const html = renderSheetHtml(
        sheet(`${C}\n\n[C]Estrofa\n\n${withArr('Solo voces')}`),
      );
      expect(html.match(/<details class="rep-fold"/g)).toHaveLength(1);
      expect(html).toMatch(
        /<\/details><div class="rep-notes"><div class="arrangement">\| Solo voces<\/div><\/div><\/section>/,
      );
    });

    it('lo mismo dentro (sin cambios): sin notas debajo', () => {
      const html = renderSheetHtml(
        sheet(`${withArr('Suave')}\n\n[C]Estrofa\n\n${withArr('Suave')}`),
      );
      expect(html).toContain('<details');
      expect(html).not.toContain('rep-notes');
    });

    it('dos seguidas con arreglos distintos no se juntan en «×2»', () => {
      const html = renderSheetHtml(
        sheet(
          `${C}\n\n[C]Estrofa\n\n${withArr('Todos')}\n\n${withArr('Solo mujeres')}`,
        ),
      );
      expect(html.match(/<details/g)).toHaveLength(2);
      expect(html).not.toContain('×2');
    });

    it('con una partitura dentro que cambia, sale entero', () => {
      const abc =
        '{soc}\n[C]Seas quien seas\n{start_of_abc}\nX:1\nK:C\nCDEF|\n{end_of_abc}\n[F]esta es tu casa\n{eoc}';
      const html = renderSheetHtml(sheet(`${C}\n\n[C]Estrofa\n\n${abc}`));
      expect(html).not.toContain('<details');
    });

    it('«×2» desplegado: la marca va solo en la etiqueta de la primera vuelta', () => {
      const html = renderSheetHtml(sheet(`${C}\n\n[C]Estrofa\n\n${C}\n\n${C}`));
      const full = html.match(/<div class="rep-full">.*?<details/)![0];
      expect(full.match(/class="x xn"> ×2</g)).toHaveLength(1);
      expect(full.indexOf('xn')).toBeLessThan(
        full.indexOf('</div><div class="rep-one">'),
      );
    });
  });

  it('cada línea lleva su número de línea del ChordPro (modo admin)', () => {
    const m = sheet('{title: X}\n[C]Uno\n{arr: Suave}\n[G]Dos');
    expect(renderSheetHtml(m)).not.toContain('data-line');
    const html = renderSheetHtml(m, { lineNumbers: true });
    expect(html).toMatch(/<div class="ln ly" data-line="1">/);
    expect(html).toMatch(
      /<div class="arrangement" data-line="2">\| Suave<\/div>/,
    );
    expect(html).toMatch(/<div class="ln ly" data-line="3">/);
  });

  it('marca (Bis) y x2 como indicación, no como letra', () => {
    const html = renderSheetHtml(sheet('[G]haznos fieles como eres Tú. (Bis)'));
    expect(html).toContain('class="w bis"');
  });

  it('un acorde sobre un hueco no desaparece (espacios duros)', () => {
    const html = renderSheetHtml(sheet('BEBER [G] [G7]'));
    expect(html).toMatch(/<b class="c">G<\/b><span class="t">&#160;<\/span>/);
  });

  // «| Solo: violín» con una línea en blanco antes y después anuncia lo que
  // viene: va pegado a ello (y pasa de página con ello, `songSheetPages`).
  // El 10/12/2026 se veía al pie de la página 1 con su estrofa en la 2.
  it('un arreglo suelto va pegado a la sección que anuncia', () => {
    const html = renderSheetHtml(
      sheet(
        '[C]Uno\n\n{arr: Solo: violín}\n\n[G]Dos\n\n{arr: Fuerte}\n\n{soc}\n[F]Coro\n{eoc}\n\n{arr: Final con silbidos}',
      ),
    );
    const secs = html.match(/<section class="[^"]*"/g)!;
    expect(secs).toEqual([
      '<section class="sec verse gap0"',
      '<section class="sec note cue"',
      '<section class="sec verse cued"',
      '<section class="sec note cue cue-big"',
      '<section class="sec chorus cued"',
      // Al final no anuncia nada: nota normal.
      '<section class="sec note"',
    ]);
    // Cada uno sigue siendo su sección: los índices del directo no cambian.
    expect(html.match(/data-i="\d+"/g)).toEqual(
      [0, 1, 2, 3, 4, 5].map((i) => `data-i="${i}"`),
    );
  });

  it('un arreglo dentro de una estrofa no es un arreglo suelto', () => {
    const html = renderSheetHtml(
      sheet('{arr: Suave}\n[C]Uno\n\n[G]Dos\n{arr: Golpes}\n\n[F]Tres'),
    );
    expect(html).not.toMatch(/\bcue/);
  });
});

describe('normalizeLyrics / lyricsSimilarity', () => {
  it('ignora mayúsculas, tildes, puntuación y (bis)', () => {
    expect(normalizeLyrics('¡Qué BONITA es tu Iglesia! (Bis)')).toBe(
      'que bonita es tu iglesia',
    );
  });

  it('mide el parecido por palabras', () => {
    expect(lyricsSimilarity('a b c d e', 'a b c d e')).toBe(1);
    expect(lyricsSimilarity('a b c d e', 'a b x d e')).toBeCloseTo(0.8);
    expect(lyricsSimilarity('a b', '')).toBe(0);
  });
});

describe('buildSheet — huecos y líneas partidas', () => {
  it('cuenta las líneas en blanco antes de cada sección (0, 1, 2+)', () => {
    const m = sheet(
      '[G]Una\n\n[C]Dos\n\n\n[D]Tres\n{soc}\n[G]Coro pegado\n{eoc}',
    );
    expect(m.sections.map((s) => s.breakBefore)).toEqual([0, 1, 2, 0]);
    const html = renderSheetHtml(m);
    expect(html).toContain('class="sec verse gap2"');
    expect(html).toContain('class="sec chorus gap0"');
  });

  it('une una línea partida por el ancho de un PDF con la siguiente', () => {
    // «El amor», de Maite López: cada línea del .cho es un trozo de estrofa.
    const m = sheet(
      'El [G]amor, ha de [C]traducirse en [D]hechos, es mu[G]cho más que pa[Em]labras, mucho [Bm]más que\n' +
        'sentimientos, o[C]bras son [D]amores [G]y no buenas razones.',
    );
    expect(m.sections[0].lines).toHaveLength(1);
    expect(words(m.sections[0].lines[0])).toContain('que ');
    expect(words(m.sections[0].lines[0])).toContain('sentimientos, ');
  });

  it('no une versos cortos aunque el siguiente empiece en minúscula', () => {
    const m = sheet('[C]Siempre imaginé la fe[F]licidad\nligada al [C]poder');
    expect(m.sections[0].lines).toHaveLength(2);
  });

  it('no une una línea larga con otra que empieza en mayúscula', () => {
    const long =
      'Esta [A]paz que hoy nos das, viva [D]siempre estará, en la tierra como en el cielo.';
    const m = sheet(`${long}\n[A]Esta paz que hoy nos das`);
    expect(m.sections[0].lines).toHaveLength(2);
  });
});

describe('buildSheet — numeración siempre igual', () => {
  it('las estrofas sin número siguen la cuenta de las numeradas a mano', () => {
    const m = sheet('1. Una [G]estrofa\n\nOtra [C]estrofa\n\n3. La [D]tercera');
    expect(m.sections.map((s) => s.number)).toEqual([1, 2, 3]);
  });
});

describe('mapa de la canción', () => {
  const CHORUS = '{soc}\n[C]Seas quien seas\n[F]esta es tu casa\n{eoc}';
  const map = (src: string, o?: { instrumentals?: boolean }) =>
    songMapText(buildSongMap(sheet(src), o));

  it('estrofas por su número y el estribillo con «E»', () => {
    expect(
      map(`[G]Una\n\n${CHORUS}\n\n[G]Dos\n\n${CHORUS}\n\n[G]Tres\n\n${CHORUS}`),
    ).toBe('1 · E · 2 · E · 3 · E');
  });

  it('las repeticiones seguidas se juntan («E×2»)', () => {
    expect(map(`[G]Una\n\n${CHORUS}\n\n[G]Dos\n\n${CHORUS}\n\n{chorus}`)).toBe(
      '1 · E · 2 · E×2',
    );
  });

  it('puente «P» e intro por su nombre', () => {
    expect(
      map(
        `{c: INTRO}\n [G] [C]\n\n[G]Una\n\n${CHORUS}\n\n{c: Puente}\n[Am]Puente\n\n${CHORUS}\n\n[G]Dos`,
      ),
    ).toBe('Intro · 1 · E · P · E · 2');
  });

  it('con una sola estrofa (sin número), «Estrofa»; sin intros, lo que queda se vuelve a juntar', () => {
    const src = `[G]Una\n\n${CHORUS}\n\n{c: Solo}\n [G] [C]\n\n${CHORUS}`;
    expect(map(src)).toBe('Estrofa · E · Solo · E');
    expect(map(src, { instrumentals: false })).toBe('Estrofa · E×2');
  });

  it('solo merece la pena con estribillo o puente y tres pasos', () => {
    const worth = (src: string) =>
      songMapWorthShowing(buildSongMap(sheet(src)));
    expect(worth('[G]Una\n\n[G]Dos\n\n[G]Tres')).toBe(false);
    expect(worth(`[G]Una\n\n${CHORUS}`)).toBe(false);
    expect(worth(`[G]Una\n\n${CHORUS}\n\n[G]Dos`)).toBe(true);
  });

  it('HTML: una línea con su lectura para el lector de pantalla', () => {
    const html = renderSongMapHtml(
      sheet(`[G]Una\n\n${CHORUS}\n\n[G]Dos\n\n${CHORUS}\n\n{chorus}`),
    );
    expect(html).toContain('class="song-map mp-all"');
    expect(html).toContain(
      'aria-label="Orden de la canción: Estrofa 1, Estribillo, Estrofa 2, Estribillo (2 veces)"',
    );
    expect(text(html)).toBe('1E2E×2');
    expect(renderSongMapHtml(sheet('[G]Una\n\n[G]Dos'))).toBe('');
  });

  it('HTML: si sin acordes cambia, van las dos versiones', () => {
    const html = renderSongMapHtml(
      sheet(
        `{c: Intro}\n [G] [C]\n\n[G]Una\n\n${CHORUS}\n\n[G]Dos\n\n${CHORUS}`,
      ),
    );
    expect(html).toContain('song-map mp-all has-alt');
    expect(html).toContain('song-map mp-lyr');
  });
});

// ─── Marcado del cantoral y anotaciones (Fase 1 de Navidad) ───────────────────
// El generador manda `<i>` (2ª voz), `<u>` (altas/bajas) y `<b>` (énfasis)
// dentro de la letra, y `[*CLAP]` como anotación. La app recibe el ChordPro
// ESCAPADO (`&lt;i&gt;`): nunca se tiene que ver la etiqueta.
describe('marcado <i>/<u>/<b> y anotaciones', () => {
  const esc = (s: string) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  it('el marcado se pinta como clase y la etiqueta no se ve', () => {
    const html = renderSheetHtml(
      sheet(esc('[C]Noche <i>de [G]paz</i> y <b>amor</b>')),
    );
    expect(html).not.toContain('&lt;');
    expect(html).toMatch(/class="t mk-i">de /);
    expect(html).toMatch(/class="t mk-i">paz/);
    expect(html).toMatch(/class="t mk-b">amor/);
  });

  it('una etiqueta sin cerrar no pasa a la línea siguiente', () => {
    const html = renderSheetHtml(sheet(esc('<u>Todos a una\nSegunda línea')));
    expect(html).toMatch(/mk-u">Todos/);
    expect(html).not.toMatch(/mk-u">Segunda/);
  });

  it('el marcado no cuenta para detectar estribillos repetidos', () => {
    const model = sheet(
      esc(
        '{soc}\n[C]Gloria a Dios\n{eoc}\n\nEstrofa uno\n\n{soc}\n[C]<i>Gloria</i> a Dios\n{eoc}',
      ),
    );
    const choruses = model.sections.filter((s) => s.kind === 'chorus');
    expect(choruses[1].repeatOf?.exact).toBe(true);
  });

  it('una anotación [*CLAP] va donde un acorde, con su clase, sin transportar', () => {
    const html = renderSheetHtml(sheet('[*CLAP]Ya [D]viene'));
    expect(html).toContain('<b class="c an">CLAP</b>');
    expect(html).toContain('<b class="c">D</b>');
  });

  it('en un comentario el marcado se quita', () => {
    const html = renderSheetHtml(sheet(esc('{c: <i>voces graves</i>}\nLetra')));
    expect(html).toContain('voces graves');
    expect(html).not.toContain('&lt;');
  });
});

describe('partes plegadas ({x_mcm_collapsed})', () => {
  const cho = `{title: T}
[C]Uno canta
[G]y sigue

{start_of_verse: label="Otras estrofas"}
{x_mcm_collapsed}
[C]Dos no se canta

[G]Tres tampoco
{end_of_verse}
`;
  const parse = (t: string) =>
    new ChordProParser().parse(markFoldedEnvs(preprocessArrangements(t)));
  it('marca las secciones y las pliega en un solo details', () => {
    const model = buildSheet(parse(cho), { notation: 'EN' });
    expect(model.sections.map((s) => s.fold)).toEqual([
      undefined,
      'Otras estrofas',
      'Otras estrofas',
    ]);
    const html = renderSheetHtml(model);
    expect(html.match(/<details class="extra-fold"/g)).toHaveLength(1);
    expect(html).toContain('Otras estrofas');
    expect(html).toContain('Tres');
  });
  it('sin la marca es una estrofa normal', () => {
    const model = buildSheet(parse(cho.replace('{x_mcm_collapsed}\n', '')), {
      notation: 'EN',
    });
    expect(model.sections.every((s) => !s.fold)).toBe(true);
  });
});
