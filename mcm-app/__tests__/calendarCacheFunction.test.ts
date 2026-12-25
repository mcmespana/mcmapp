/**
 * Cloud Functions (`functions/src/index.ts`): el precacheo de los calendarios y
 * la limpieza de lo compartido que ha caducado.
 *
 * Es código que corre solo, cada dos horas, para TODOS los móviles: si vacía
 * un calendario o borra una lista que aún valía, nadie ve un error, solo
 * desaparecen cosas.
 *
 * El paquete de las functions no está instalado aquí (tiene su propio
 * `package.json`), así que sus dependencias se simulan como módulos virtuales
 * y la base de datos es un árbol en memoria que se porta como RTDB en lo que
 * importa: rechaza `undefined`, no guarda listas vacías y devuelve las claves
 * ordenadas. El parser es el de verdad.
 */

type Tree = Record<string, unknown>;

let mockRoot: Tree = {};

/** Lo que RTDB haría con un valor al escribirlo. */
function mockNormalize(value: unknown): unknown {
  if (value === undefined) {
    throw new Error('RTDB: el valor contiene undefined');
  }
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    const list = value.map(mockNormalize);
    return list.length > 0 ? list : null;
  }
  const out: Tree = {};
  for (const key of Object.keys(value).sort()) {
    if (/[.#$/[\]]/.test(key)) throw new Error(`RTDB: clave ${key} no válida`);
    const child = mockNormalize((value as Tree)[key]);
    if (child !== null) out[key] = child;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function mockWrite(path: string, value: unknown): void {
  const keys = path.split('/').filter(Boolean);
  const last = keys.pop();
  const clean = mockNormalize(value);
  let node = mockRoot;
  for (const k of keys) {
    node[k] = { ...((node[k] as Tree | undefined) ?? {}) };
    node = node[k] as Tree;
  }
  if (last === undefined) mockRoot = (clean as Tree | null) ?? {};
  else if (clean === null) delete node[last];
  else node[last] = clean;
}

function mockRead(path: string): unknown {
  return path
    .split('/')
    .filter(Boolean)
    .reduce<unknown>((n, k) => (n as Tree | undefined)?.[k], mockRoot);
}

const mockRef = (path = '') => ({
  once: async () => {
    const value = mockRead(path) ?? null;
    return { exists: () => value !== null, val: () => value };
  },
  set: async (value: unknown) => mockWrite(path, value),
  update: async (values: Tree) => {
    // Se valida todo antes de escribir nada: `update` es atómico.
    Object.values(values).forEach(mockNormalize);
    for (const [k, v] of Object.entries(values)) mockWrite(`${path}/${k}`, v);
  },
});

jest.mock(
  'firebase-functions/v2/scheduler',
  () => ({ onSchedule: (_opts: unknown, run: () => Promise<void>) => run }),
  { virtual: true },
);
jest.mock(
  'firebase-functions/v2',
  () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }),
  { virtual: true },
);
jest.mock('firebase-admin/app', () => ({ initializeApp: jest.fn() }), {
  virtual: true,
});
jest.mock(
  'firebase-admin/database',
  () => ({ getDatabase: () => ({ ref: mockRef }) }),
  { virtual: true },
);
// La copia del parser la genera `npm run build` de las functions.
jest.mock(
  '../functions/src/generated/icsParser',
  () => jest.requireActual('@/utils/icsParser'),
  { virtual: true },
);

const { cacheCalendarIcs, purgeExpiredShares } = jest.requireActual<{
  cacheCalendarIcs: () => Promise<void>;
  purgeExpiredShares: () => Promise<void>;
}>('../functions/src/index');

const MADRID = 'https://calendarios.test/madrid.ics';
const REUS = 'https://calendarios.test/reus.ics';

const ics = (...titles: string[]) =>
  [
    'BEGIN:VCALENDAR',
    ...titles.flatMap((t) => [
      'BEGIN:VEVENT',
      `UID:${t}@test`,
      'DTSTART;TZID=Europe/Madrid:20270115T180000',
      'DTEND;TZID=Europe/Madrid:20270115T193000',
      `SUMMARY:${t}`,
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ].join('\r\n');

/** Qué contesta cada dirección: un ICS, un código de error o sin conexión. */
let feeds: Record<string, string | number | Error>;
const realFetch = global.fetch;

const titlesOf = (id: string) =>
  (
    (mockRead(`calendarEvents/data/${id}/events`) as
      | { title: string }[]
      | undefined) ?? []
  ).map((e) => e.title);
const meta = () =>
  mockRead('calendarEvents/meta') as {
    updatedAt: string;
    checkedAt: string;
    calendarIds: string[];
  };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-01-10T08:00:00Z') });
  mockRoot = {};
  mockWrite('calendars/data', [
    { id: 'madrid', name: 'Madrid', url: MADRID },
    { id: 'reus', name: 'Reus', url: REUS },
  ]);
  feeds = { [MADRID]: ics('Oración'), [REUS]: ics('Convivencia') };
  global.fetch = jest.fn(async (url: string) => {
    const answer = feeds[url];
    if (answer instanceof Error) throw answer;
    if (typeof answer === 'number') {
      return new Response('<html>error</html>', { status: answer });
    }
    return new Response(answer, { status: 200 });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  global.fetch = realFetch;
  jest.useRealTimers();
});

const twoHoursLater = () =>
  jest.setSystemTime(new Date(Date.now() + 2 * 3600_000));

describe('precacheo de los calendarios', () => {
  it('guarda los eventos de cada calendario bajo su id', async () => {
    await cacheCalendarIcs();
    expect(titlesOf('madrid')).toEqual(['Oración']);
    expect(titlesOf('reus')).toEqual(['Convivencia']);
    expect(meta().calendarIds).toEqual(['madrid', 'reus']);
  });

  it.each([
    ['contesta un 500', 500],
    ['contesta un 404', 404],
    ['no contesta', new Error('timeout')],
  ])(
    'un calendario que %s conserva lo suyo y no frena a los demás',
    async (_caso, fallo) => {
      await cacheCalendarIcs();
      feeds[MADRID] = fallo;
      feeds[REUS] = ics('Convivencia', 'Pascua');
      twoHoursLater();
      await cacheCalendarIcs();
      expect(titlesOf('madrid')).toEqual(['Oración']);
      expect(titlesOf('reus')).toEqual(['Convivencia', 'Pascua']);
      expect(meta().calendarIds).toEqual(['madrid', 'reus']);
    },
  );

  it('uno que falla sin nada guardado no figura como cacheado: la app lo bajará ella', async () => {
    feeds[MADRID] = 500;
    await cacheCalendarIcs();
    expect(meta().calendarIds).toEqual(['reus']);
    expect(titlesOf('reus')).toEqual(['Convivencia']);
  });

  it('con todos caídos desde el principio no escribe nada (ni da señal de vida)', async () => {
    feeds = { [MADRID]: 500, [REUS]: new Error('sin red') };
    await cacheCalendarIcs();
    expect(mockRead('calendarEvents')).toBeUndefined();
  });

  it('sin cambios no invalida la copia de los móviles, solo dice que sigue vivo', async () => {
    await cacheCalendarIcs();
    const before = meta();
    twoHoursLater();
    await cacheCalendarIcs();
    expect(meta().updatedAt).toBe(before.updatedAt);
    expect(meta().checkedAt).toBe('2027-01-10T10:00:00.000Z');
  });

  it('si cambia un evento, los móviles se enteran', async () => {
    await cacheCalendarIcs();
    twoHoursLater();
    feeds[REUS] = ics('Convivencia (nueva fecha)');
    await cacheCalendarIcs();
    expect(meta().updatedAt).toBe('2027-01-10T10:00:00.000Z');
    expect(titlesOf('reus')).toEqual(['Convivencia (nueva fecha)']);
  });

  it('un calendario quitado en el panel deja de repartirse', async () => {
    await cacheCalendarIcs();
    mockWrite('calendars/data', [{ id: 'reus', url: REUS }]);
    await cacheCalendarIcs();
    expect(titlesOf('madrid')).toEqual([]);
    expect(titlesOf('reus')).toEqual(['Convivencia']);
  });

  it('un calendario mal dado de alta no deja sin agenda al resto', async () => {
    // Con huecos RTDB devuelve un objeto, no una lista.
    mockRoot.calendars = {
      data: {
        0: null,
        1: { id: 'a/b', url: MADRID },
        2: { id: 'sin-url' },
        3: { id: 'reus', url: REUS },
      },
    };
    await cacheCalendarIcs();
    expect(meta().calendarIds).toEqual(['reus']);
    expect(titlesOf('reus')).toEqual(['Convivencia']);
  });
});

describe('limpieza de lo compartido caducado', () => {
  it('borra solo lo que ya ha caducado, en playlists y en coros', async () => {
    const now = Date.now();
    mockWrite('playlistShares', {
      VIEJA: { expiresAt: now - 1, songs: ['a'] },
      VIVA: { expiresAt: now + 60_000, songs: ['b'] },
      SINFECHA: { songs: ['c'] },
      RARA: { expiresAt: 'ayer' },
    });
    mockWrite('choirSessions', {
      VIEJO: { expiresAt: now - 1 },
      VIVO: { expiresAt: now + 60_000 },
    });
    await purgeExpiredShares();
    expect(Object.keys(mockRead('playlistShares') as Tree)).toEqual([
      'RARA',
      'SINFECHA',
      'VIVA',
    ]);
    expect(Object.keys(mockRead('choirSessions') as Tree)).toEqual(['VIVO']);
    expect(mockRead('calendars/data')).toHaveLength(2);
  });

  it('un coro abierto no se borra porque no haya ninguna playlist', async () => {
    mockWrite('choirSessions', { VIVO: { expiresAt: Date.now() + 1 } });
    await purgeExpiredShares();
    expect(mockRead('choirSessions/VIVO')).toBeDefined();
  });
});
