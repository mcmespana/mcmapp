/**
 * La Cloud Function `cacheCalendarIcs`, entera, con Firebase simulado: un feed
 * que contesta 200 con HTML no vacía el calendario, y un feed caído no cambia
 * `updatedAt` si no ha cambiado nada (los móviles volverían a bajarlo todo).
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const mockStore: { tree: Record<string, any> } = { tree: {} };
const mockUpdate = jest.fn();
jest.mock(
  'firebase-functions/v2/scheduler',
  () => ({ onSchedule: (_o: unknown, fn: () => Promise<void>) => fn }),
  { virtual: true },
);
jest.mock(
  'firebase-functions/v2',
  () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  }),
  { virtual: true },
);
jest.mock('firebase-admin/app', () => ({ initializeApp: jest.fn() }), {
  virtual: true,
});
jest.mock(
  'firebase-admin/database',
  () => ({
    getDatabase: () => ({
      ref: (path: string) => ({
        once: async () => {
          const value = mockStore.tree[path] ?? null;
          return { exists: () => value !== null, val: () => value };
        },
        set: async () => {},
        update: async (v: unknown) => mockUpdate(v),
      }),
    }),
  }),
  { virtual: true },
);
jest.mock(
  '../functions/src/generated/icsParser',
  () => jest.requireActual('../utils/icsParser'),
  { virtual: true },
);

const ICS = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'SUMMARY:Reunión',
  'LOCATION:Salón',
  'DTSTART:20261226T100000Z',
  'DTEND:20261226T110000Z',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');
const ok = (text: string) => ({ ok: true, text: async () => text });

/** Como lo devuelve Realtime Database: las claves, en orden alfabético. */
const asRtdb = (v: any): any =>
  Array.isArray(v)
    ? v.map(asRtdb)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, asRtdb(v[k])]),
        )
      : v;

const run = () =>
  (
    require('../functions/src/index') as {
      cacheCalendarIcs: () => Promise<void>;
    }
  ).cacheCalendarIcs();

const realFetch = global.fetch;
const mockFetch = jest.fn();
beforeEach(async () => {
  global.fetch = mockFetch as never;
  mockUpdate.mockReset();
  mockStore.tree = {
    'calendars/data': [{ id: 'mcm', url: 'https://example.com/a.ics' }],
  };
  mockFetch.mockReset().mockResolvedValue(ok(ICS));
  await run();
  mockStore.tree.calendarEvents = asRtdb(mockUpdate.mock.calls[0][0]);
  mockUpdate.mockReset();
});
afterAll(() => {
  global.fetch = realFetch;
});

it('la primera vez guarda los eventos', () => {
  expect(mockStore.tree.calendarEvents.data.mcm.events).toHaveLength(1);
});

it('un 200 con HTML no vacía el calendario ni cambia `updatedAt`', async () => {
  mockFetch.mockResolvedValue(ok('<!doctype html><title>Error</title>'));
  await run();
  expect(mockUpdate).not.toHaveBeenCalled();
});

it('un feed caído, sin nada nuevo, no cambia `updatedAt`', async () => {
  mockFetch.mockRejectedValue(new Error('timeout'));
  await run();
  expect(mockUpdate).not.toHaveBeenCalled();
});

it('un evento cambiado sí se escribe', async () => {
  mockFetch.mockResolvedValue(ok(ICS.replace('Reunión', 'Convivencia')));
  await run();
  expect(mockUpdate).toHaveBeenCalledTimes(1);
});
