/**
 * La cola de canciones sin enviar: la app ha dicho «guardado en este móvil»,
 * así que un cambio solo puede salir de ahí enviado o rechazado de verdad.
 */
let mockGetIdToken: () => Promise<string>;
let mockSignedIn = true;
/** Lo que hace la sesión guardada mientras se lee del móvil. */
let mockAuthReady: () => Promise<void>;
let mockConnected: (yes: boolean) => void;
jest.mock('firebase/database', () => ({
  getDatabase: jest.fn(),
  ref: jest.fn(),
  get: jest.fn(async () => ({ val: () => 'https://cantoral.test' })),
  onValue: (_ref: unknown, next: (snap: { val(): unknown }) => void) => {
    mockConnected = (yes) => next({ val: () => yes });
    return () => {};
  },
}));
jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: jest.fn() }));
jest.mock('@/utils/firebaseAuth', () => ({
  getFirebaseAuth: () => ({
    authStateReady: () => mockAuthReady(),
    currentUser: mockSignedIn ? { getIdToken: () => mockGetIdToken() } : null,
  }),
}));

type Service = typeof import('@/services/songEditorService');
type Storage = {
  clear(): Promise<void>;
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};
const KEY = '@song_editor_outbox';
const realFetch = global.fetch;
/** Títulos que han llegado al cantoral. */
let received: string[];
let answer: (title: string) => Promise<number>;
let service: Service;
let AsyncStorage: Storage;

const queued = (title: string) => ({
  id: title,
  at: 1,
  kind: 'new',
  title,
  body: { title },
});
const stored = async (): Promise<string[]> =>
  JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]').map(
    (i: { title: string }) => i.title,
  );
const save = (title: string) =>
  service.createSong({ category: 'himnos', title, content: '[G]La' });

beforeEach(async () => {
  // Cada test arranca la app de cero: el servicio y su almacén, sin estrenar.
  jest.isolateModules(() => {
    service = jest.requireActual('@/services/songEditorService');
    // Del mismo registro que el servicio: `requireMock` daría otro almacén.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    AsyncStorage = require('@react-native-async-storage/async-storage').default;
  });
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEY, JSON.stringify([queued('uno')]));
  mockSignedIn = true;
  mockAuthReady = async () => {};
  mockGetIdToken = async () => 'pase';
  received = [];
  answer = async () => 200;
  global.fetch = jest.fn(async (_url: string, init: { body: string }) => {
    const { title } = JSON.parse(init.body);
    const status = await answer(title);
    if (status === 200) received.push(title);
    // Como el cantoral: un rechazo siempre dice por qué.
    const body = status === 200 ? {} : { error: `No (${status})` };
    return { ok: status === 200, status, json: async () => body };
  }) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

it('sin red para renovar el pase, lo pendiente se queda y sale al volver', async () => {
  mockGetIdToken = async () => {
    throw new Error('auth/network-request-failed');
  };
  expect(await service.flushOutbox()).toBe(1);
  expect(await stored()).toEqual(['uno']);

  mockGetIdToken = async () => 'pase';
  expect(await service.flushOutbox()).toBe(0);
  expect(received).toEqual(['uno']);
});

it('sin red para renovar el pase, lo que se guarda va a la cola', async () => {
  await AsyncStorage.clear();
  mockGetIdToken = async () => {
    throw new Error('auth/network-request-failed');
  };
  expect((await save('dos')).where).toBe('queued');
  expect(await stored()).toEqual(['dos']);
});

it('sin la sesión cargada todavía, lo pendiente se queda', async () => {
  mockSignedIn = false;
  expect(await service.flushOutbox()).toBe(1);
  expect(await stored()).toEqual(['uno']);
});

it.each([401, 408, 429])('un %i es «ahora no»: se queda', async (status) => {
  answer = async () => status;
  expect(await service.flushOutbox()).toBe(1);
  expect(await stored()).toEqual(['uno']);
});

it.each([400, 403, 404])('un %i es un rechazo: se descarta', async (status) => {
  answer = async () => status;
  expect(await service.flushOutbox()).toBe(0);
  expect(await stored()).toEqual([]);
});

it('el control antirrobots de Vercel no es un rechazo: nada se pierde', async () => {
  global.fetch = jest.fn(async () => ({
    ok: false,
    status: 403,
    json: async () => JSON.parse('<!DOCTYPE html>'),
  })) as unknown as typeof fetch;
  expect(await service.flushOutbox()).toBe(1);
  expect((await save('dos')).where).toBe('queued');
  expect(await stored()).toEqual(['uno', 'dos']);
});

it('lo pendiente sale solo al haber conexión, sin abrir el editor', async () => {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  // Recién abierta la app: la sesión aún se está leyendo.
  mockSignedIn = false;
  mockAuthReady = async () => {
    mockSignedIn = true;
  };
  service.flushOutboxWhenOnline();
  mockConnected(false);
  await tick();
  expect(received).toEqual([]);
  mockConnected(true);
  await tick();
  expect(received).toEqual(['uno']);
  expect(await stored()).toEqual([]);
});

describe('dos cosas a la vez', () => {
  it('guardar dos canciones a la vez sin red no pierde ninguna', async () => {
    answer = async () => 503;
    await Promise.all([save('dos'), save('tres')]);
    expect(await stored()).toEqual(['uno', 'dos', 'tres']);
    expect((await service.getOutbox()).map((i) => i.title)).toEqual([
      'uno',
      'dos',
      'tres',
    ]);
  });

  it('recién abierta la app y con la cola vacía, tampoco', async () => {
    await AsyncStorage.clear();
    answer = async () => 503;
    await Promise.all([save('dos'), save('tres')]);
    expect(await stored()).toEqual(['dos', 'tres']);
  });

  it('lo que se encola mientras se envía otra cosa no se borra al acabar', async () => {
    await AsyncStorage.clear();
    const waiting: Record<string, (status: number) => void> = {};
    const hang = (title: string) =>
      new Promise<number>((resolve) => (waiting[title] = resolve));
    const tick = () => new Promise((r) => setTimeout(r, 0));

    // «tres» sale directa y tarda; «dos» falla y se queda en la cola.
    answer = (title) => (title === 'tres' ? hang(title) : Promise.resolve(503));
    const third = save('tres');
    await save('dos');
    // Al volver a la app se reintenta «dos», y «tres» falla entre medias.
    answer = hang;
    const flushing = service.flushOutbox();
    await tick();
    waiting.tres(503);
    expect((await third).where).toBe('queued');
    answer = async () => 503;
    waiting.dos(200);
    expect(await flushing).toBe(1);
    expect(await stored()).toEqual(['tres']);
  });
});
