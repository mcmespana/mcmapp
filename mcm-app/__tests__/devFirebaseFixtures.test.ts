/**
 * Los datos de prueba del peor caso (PLAN_PASADA_EMIL §5.1, `break-ui`).
 * Son la prueba de regresión de la tanda 1: si alguien los «simplifica»,
 * la pasada siguiente vuelve a mirar la app con datos amables.
 */
import {
  devFixtureDelay,
  devFixtureFor,
  devFixtureMode,
  devFixtureWait,
} from '@/utils/devFirebaseFixtures';

type Cat = { categoryTitle: string; songs: { title: string }[] };

describe('devFixtureMode', () => {
  it('sin variable (o a 0) no hay datos de prueba', () => {
    expect(devFixtureMode(undefined)).toBeNull();
    expect(devFixtureMode('')).toBeNull();
    expect(devFixtureMode('0')).toBeNull();
  });
  it('1 son los datos de demo de siempre', () => {
    expect(devFixtureMode('1')).toBe('demo');
  });
  it('reconoce las variantes del peor caso', () => {
    for (const m of ['worst', 'empty', 'one', 'huge'] as const) {
      expect(devFixtureMode(m)).toBe(m);
    }
  });
});

describe('devFixtureFor', () => {
  it('demo: el cantoral de siempre', () => {
    const songs = devFixtureFor('songs', 'demo') as Record<string, Cat>;
    expect(Object.keys(songs)).toEqual(['ordinario', 'entrada', 'comunion']);
  });

  it('worst: trae los casos incómodos que hay que seguir viendo', () => {
    const songs = devFixtureFor('songs', 'worst') as Record<string, Cat>;
    const cats = Object.values(songs);
    // Una categoría con una sola canción (singular) y otra vacía.
    expect(cats.some((c) => c.songs.length === 1)).toBe(true);
    expect(cats.some((c) => c.songs.length === 0)).toBe(true);
    // Un nombre de categoría y un título de canción largos de verdad.
    expect(
      Math.max(...cats.map((c) => c.categoryTitle.length)),
    ).toBeGreaterThan(60);
    const titles = cats.flatMap((c) => c.songs.map((s) => s.title));
    expect(Math.max(...titles.map((t) => t.length))).toBeGreaterThan(60);
    // Diacríticos de las lenguas de casa.
    expect(titles.join(' ')).toMatch(/s’amaga/);
  });

  it('empty, one y huge cambian el tamaño del cantoral', () => {
    expect(devFixtureFor('songs', 'empty')).toEqual({});
    const one = devFixtureFor('songs', 'one') as Record<string, Cat>;
    expect(Object.values(one).flatMap((c) => c.songs)).toHaveLength(1);
    const huge = devFixtureFor('songs', 'huge') as Record<string, Cat>;
    expect(huge.grande.songs).toHaveLength(1284);
  });

  it('un nodo sin variante cae en el de demo', () => {
    expect(devFixtureFor('frases', 'worst')).toEqual(
      devFixtureFor('frases', 'demo'),
    );
  });

  it('un nodo sin datos de prueba se va a Firebase', () => {
    expect(devFixtureFor('profileConfig', 'worst')).toBeUndefined();
  });
});

// Sin retraso los datos llegan antes del primer fotograma y ningún salto de
// pantalla se ve: así se midió CLS 0 con la app llena de saltos.
describe('devFixtureDelay', () => {
  it('sin variable no retrasa nada, ni un turno', () => {
    expect(devFixtureDelay('songs', undefined)).toBe(0);
    expect(devFixtureDelay('songs', '0')).toBe(0);
    expect(devFixtureWait('songs')).toBeUndefined();
  });

  it('cada nodo tarda entre una y dos veces la base, y siempre lo mismo', () => {
    const paths = ['songs', 'albums', 'frases', 'calendars', 'recursos'];
    const delays = paths.map((p) => devFixtureDelay(p, '1000'));
    for (const ms of delays) {
      expect(ms).toBeGreaterThanOrEqual(1000);
      expect(ms).toBeLessThan(2000);
    }
    expect(new Set(delays).size).toBeGreaterThan(1);
    expect(paths.map((p) => devFixtureDelay(p, '1000'))).toEqual(delays);
  });
});
