/**
 * El algoritmo de cortes de línea de la hoja de canción. Corre dentro del
 * WebView como string (Hermes no guarda el fuente de las funciones), así que
 * se evalúa aquí tal cual, sin DOM: solo `penalty` y `chooseBreaks`.
 */
import { SHEET_CSS, SHEET_LAYOUT_JS } from '@/utils/songSheetLayout';

interface Span {
  first: number;
  last: number;
  height: number;
  top: number;
}

interface Layout {
  turnsPage: (sp: Span, k: number, pageH: number) => boolean;
  keepChordsIn: (items: { line: unknown }[]) => void;
  penalty: (prev: string, next: string, nextHasChord: boolean) => number;
  chooseBreaks: (
    w: number[],
    pen: number[],
    first: number,
    rest: number,
    ov?: number[],
  ) => number[];
}

function load(): Layout {
  const win: { __SONG_LAYOUT__?: Layout } = {};
  // `document` indefinido: el script registra la API y no toca el DOM.
  new Function('window', 'document', SHEET_LAYOUT_JS)(win, undefined);
  return win.__SONG_LAYOUT__!;
}

const L = load();

/** Palabras de ancho = nº de letras (incluido el espacio final). */
function breaksFor(sentence: string, width: number, indent = 0) {
  const words = sentence.match(/\S+\s*/g)!;
  const w = words.map((x) => x.length);
  const pen = words
    .slice(0, -1)
    .map((x, i) => L.penalty(x, words[i + 1], false));
  const br = L.chooseBreaks(w, pen, width, width - indent);
  const rows: string[] = [];
  let start = 0;
  for (const b of [...br, words.length]) {
    rows.push(words.slice(start, b).join('').trim());
    start = b;
  }
  return rows;
}

describe('penalty — dónde se puede partir', () => {
  it('tras un punto es lo mejor, tras una coma casi', () => {
    expect(L.penalty('aquí. ', 'Aquí', false)).toBeLessThan(
      L.penalty('aquí, ', 'ahora', false),
    );
    expect(L.penalty('aquí, ', 'ahora', false)).toBeLessThan(
      L.penalty('felicidad ', 'ligada', false),
    );
  });

  it('antes de «y» o «que» es buen sitio', () => {
    expect(L.penalty('cielo ', 'y', false)).toBeLessThan(
      L.penalty('cielo ', 'de', false),
    );
  });

  it('nunca detrás de un artículo o una preposición', () => {
    expect(L.penalty('la ', 'felicidad', false)).toBeGreaterThan(
      L.penalty('felicidad ', 'ligada', false),
    );
    expect(L.penalty('de ', 'nación', false)).toBeGreaterThan(
      L.penalty('nación ', 'Piedra', false),
    );
  });

  it('partir justo antes de un acorde suma un poco', () => {
    expect(L.penalty('cielo ', 'ligada', true)).toBeLessThan(
      L.penalty('cielo ', 'ligada', false),
    );
  });
});

describe('chooseBreaks — cortes óptimos', () => {
  it('si cabe, no parte', () => {
    expect(breaksFor('Seas quien seas', 40)).toEqual(['Seas quien seas']);
  });

  it('parte por la coma aunque quede menos equilibrado', () => {
    // «Miembro de un pueblo, / tengo familia.» y no «Miembro de / un pueblo…»
    expect(breaksFor('Miembro de un pueblo, tengo familia.', 26)).toEqual([
      'Miembro de un pueblo,',
      'tengo familia.',
    ]);
  });

  it('usa el menor número de renglones posible', () => {
    const rows = breaksFor(
      'Esta paz que hoy nos das, viva siempre estará, en la tierra como en el cielo.',
      30,
    );
    expect(rows).toEqual([
      'Esta paz que hoy nos das,',
      'viva siempre estará,',
      'en la tierra como en el cielo.',
    ]);
  });

  it('no deja un artículo colgando al final del renglón', () => {
    const rows = breaksFor('Siempre imaginé la felicidad ligada al poder', 24);
    for (const r of rows.slice(0, -1)) {
      expect(r).not.toMatch(/\b(la|al|de|el)$/);
    }
  });

  it('gasta un renglón más antes que dejar un «de» colgando', () => {
    // «Seas quien seas» en el móvil a pantalla completa: con dos renglones
    // solo cabía «Hay muchas formas de / orar, tantas como personas».
    const rows = breaksFor(
      'Hay muchas formas de orar, tantas como personas',
      21,
    );
    expect(rows[0]).toBe('Hay muchas formas');
    for (const r of rows.slice(0, -1)) expect(r).not.toMatch(/\b(de|la|el)$/);
  });

  it('los renglones de continuación respetan la sangría', () => {
    const rows = breaksFor('uno dos tres cuatro cinco seis siete ocho', 20, 4);
    for (const r of rows.slice(1)) expect(r.length + 4).toBeLessThanOrEqual(20);
  });

  it('una palabra más ancha que la línea va sola, sin bucles', () => {
    expect(L.chooseBreaks([50, 5, 5], [8, 8], 20, 20)).toEqual([1]);
  });

  it('cuenta lo que sobresale un acorde al final del renglón', () => {
    // Sin sobresaliente, cabe entero; con 6 de acorde al final, no.
    expect(L.chooseBreaks([8, 8], [8], 16, 16)).toEqual([]);
    expect(L.chooseBreaks([8, 8], [8], 16, 16, [0, 6])).toEqual([1]);
  });
});

describe('pasar de canción desde la hoja (pantalla completa)', () => {
  // Con un DOM, el script arma el temporizador del velo (1,3 s): con relojes
  // de verdad saltaba en mitad de otra suite y la tumbaba (CI, 10/12/2026).
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** Un DOM mínimo: lo justo para los manejadores de toque y teclado. */
  function mount(paged: boolean) {
    const handlers: Record<string, ((e: any) => void)[]> = {};
    const sent: unknown[] = [];
    const doc = {
      readyState: 'complete',
      body: { classList: { contains: (c: string) => paged && c === 'paged' } },
      querySelector: () => null,
      addEventListener: (type: string, fn: (e: any) => void) => {
        (handlers[type] ??= []).push(fn);
      },
    };
    const win = {
      innerWidth: 300,
      innerHeight: 600,
      ReactNativeWebView: {
        postMessage: (m: string) => sent.push(JSON.parse(m)),
      },
      addEventListener: () => {},
      requestAnimationFrame: () => 0,
    };
    new Function('window', 'document', SHEET_LAYOUT_JS)(win, doc);
    const fire = (type: string, e: object) =>
      (handlers[type] ?? []).forEach((fn) =>
        fn({ preventDefault: () => {}, target: null, ...e }),
      );
    return { fire, sent };
  }

  it('en atril, pasar de la última página pide la siguiente canción', () => {
    const { fire, sent } = mount(true);
    fire('click', { clientX: 250 });
    fire('keydown', { key: 'PageDown' });
    fire('click', { clientX: 20 });
    expect(sent).toEqual([
      { type: 'sheet-nav', dir: 1 },
      { type: 'sheet-nav', dir: 1 },
      { type: 'sheet-nav', dir: -1 },
    ]);
  });

  it('con scroll, solo las flechas laterales y el deslizar en horizontal', () => {
    const { fire, sent } = mount(false);
    fire('keydown', { key: 'PageDown' });
    fire('click', { clientX: 250 });
    fire('keydown', { key: 'ArrowLeft' });
    fire('touchstart', { touches: [{ clientX: 200, clientY: 100 }] });
    fire('touchend', { changedTouches: [{ clientX: 60, clientY: 110 }] });
    // Un deslizar casi vertical es scroll, no pasar de canción.
    fire('touchstart', { touches: [{ clientX: 200, clientY: 100 }] });
    fire('touchend', { changedTouches: [{ clientX: 100, clientY: 400 }] });
    expect(sent).toEqual([
      { type: 'sheet-nav', dir: -1 },
      { type: 'sheet-nav', dir: 1 },
    ]);
  });
});

describe('aviso de girar la pantalla', () => {
  const rotate = (
    load() as unknown as {
      canRotate: (
        w: number,
        h: number,
        touch: number,
        forced?: boolean,
      ) => boolean;
    }
  ).canRotate;

  it('en un monitor (sin pantalla táctil) no sale', () => {
    expect(rotate(1200, 800, 0)).toBe(false);
  });

  it('en una tablet sí, y el admin lo puede forzar en su vista de iPad', () => {
    expect(rotate(1024, 768, 5)).toBe(true);
    expect(rotate(1024, 768, 0, true)).toBe(true);
  });

  it('en un móvil nunca: en horizontal caben muy pocas líneas', () => {
    expect(rotate(390, 844, 5)).toBe(false);
  });
});

// Medido con el laboratorio (`node scripts/lab/atril.js --villancicos`): en el iPad 6 en
// directo, 11 de los 26 villancicos pasaban de página a media estrofa.
describe('turnsPage — una estrofa no se parte al pasar de página', () => {
  const H = 500; // alto de columna
  it('si cabe en una página y empieza al final de la anterior, pasa entera', () => {
    // Dos columnas por página: empieza en la 2.ª (índice 1) y sigue en la 3.ª.
    expect(
      L.turnsPage({ first: 1, last: 2, height: 400, top: 300 }, 2, H),
    ).toBe(true);
    // Una columna por página (pantalla completa): igual.
    expect(
      L.turnsPage({ first: 3, last: 4, height: 300, top: 250 }, 1, H),
    ).toBe(true);
  });
  it('dentro de la misma página sí se reparte entre columnas', () => {
    expect(
      L.turnsPage({ first: 0, last: 1, height: 600, top: 300 }, 2, H),
    ).toBe(false);
    expect(L.turnsPage({ first: 2, last: 2, height: 200, top: 0 }, 2, H)).toBe(
      false,
    );
  });
  it('no deja una columna entera vacía ni mueve lo que no cabe en una página', () => {
    // Empieza arriba del todo de su columna: moverla la dejaría vacía.
    expect(L.turnsPage({ first: 1, last: 2, height: 700, top: 10 }, 2, H)).toBe(
      false,
    );
    // Empieza en la 1.ª columna de tres: moverla dejaría dos vacías.
    expect(
      L.turnsPage({ first: 0, last: 3, height: 1400, top: 300 }, 3, H),
    ).toBe(false);
    // Más alta que una página: se parte sí o sí.
    expect(
      L.turnsPage({ first: 1, last: 3, height: 1100, top: 300 }, 2, H),
    ).toBe(false);
  });
  it('la hoja tiene la regla que la lleva a la página siguiente', () => {
    expect(SHEET_CSS).toMatch(/body\.paged \.turn \{\s*break-before: column;/);
  });
  it('una sección de una sola línea no se pega a la de antes ni a la de después', () => {
    // La regla de la primera línea y la de la última pasan al borde de la
    // sección: con una sola línea, la pegaban a sus dos vecinas y arrastraban
    // la estrofa de antes a la columna siguiente (11/12/2026).
    const css = SHEET_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
    const sels = [
      ...css.matchAll(/([^{}]+)\{[^}]*break-(?:after|before): avoid;/g),
    ]
      .flatMap((m) => m[1].split(',').map((x) => x.trim()))
      .filter((x) => x.startsWith('body.paged') && x.includes('.ln'));
    expect(sels.length).toBeGreaterThanOrEqual(5);
    for (const sel of sels) {
      expect(sel).toMatch(
        /\.ln(:first-child|:last-child)?:not\(:(first|last)-child\)$/,
      );
    }
  });
});

describe('palabras más anchas que el renglón', () => {
  it('se parten entre sílabas en vez de salirse (letra grande en el móvil)', () => {
    const w = SHEET_CSS.match(/\n  \.w \{([^}]*)\}/);
    expect(w?.[1]).toMatch(/flex-wrap: wrap;/);
    expect(w?.[1]).toMatch(/max-width: 100%;/);
  });
  it('también con la sangría de los renglones de continuación', () => {
    const w = SHEET_CSS.match(/\n  \.w\.cont \{([^}]*)\}/);
    expect(w?.[1]).toMatch(/max-width: calc\(100% - var\(--sh-cont-indent/);
  });
});

describe('keepChordsIn — el último acorde del renglón no se corta', () => {
  /** Un renglón de 300 px desde x = 0 y sus acordes, de [izquierda, derecha]. */
  function row(scrollWidth: number, chords: [number, number][]) {
    const spans = chords.map(() => ({ style: { minWidth: '' } }));
    const cs = chords.map((_, i) => ({ i, parentNode: spans[i] }));
    const ownerDocument = {
      createRange: () => {
        let at = 0;
        return {
          selectNodeContents: (c: { i: number }) => (at = c.i),
          getBoundingClientRect: () => ({
            width: chords[at][1] - chords[at][0],
            right: chords[at][1],
          }),
        };
      },
    };
    const line = {
      scrollWidth,
      clientWidth: 300,
      ownerDocument,
      getBoundingClientRect: () => ({ left: 0 }),
      querySelectorAll: () => cs,
    };
    return { line, spans };
  }

  it('el que se sale por la derecha ocupa su ancho y pasa al renglón siguiente', () => {
    const { line, spans } = row(345, [
      [100, 130],
      [290, 345],
    ]);
    L.keepChordsIn([{ line }]);
    expect(spans[0].style.minWidth).toBe('');
    expect(spans[1].style.minWidth).toBe('55px');
  });

  it('en una línea que no se sale no toca nada', () => {
    const { line, spans } = row(300, [[260, 298]]);
    L.keepChordsIn([{ line }]);
    expect(spans[0].style.minWidth).toBe('');
  });

  it('no encoge un trozo que ya medía más (el hueco para otro acorde)', () => {
    const { line, spans } = row(330, [[290, 330]]);
    spans[0].style.minWidth = '80px';
    L.keepChordsIn([{ line }]);
    expect(spans[0].style.minWidth).toBe('80px');
  });
});
