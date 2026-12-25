/**
 * La cola de canciones sin enviar: la app ha dicho «guardado en este móvil»,
 * así que un cambio solo puede salir de ahí enviado o rechazado de verdad.
 */
let mockGetIdToken: () => Promise<string>;
let mockSignedIn = true;
jest.mock('firebase/database', () => ({
  getDatabase: jest.fn(),
  ref: jest.fn(),
  get: jest.fn(async () => ({ val: () => 'https://cantoral.test' })),
}));
jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: jest.fn() }));
jest.mock('@/utils/firebaseAuth', () => ({
  getFirebaseAuth: () => ({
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
    service = require('@/services/songEditorService');
    AsyncStorage = require('@react-native-async-storage/async-storage').default;
  });
  await AsyncStorage.clear();
  await AsyncStorage.setItem(KEY, JSON.stringify([queued('uno')]));
  mockSignedIn = true;
  mockGetIdToken = async () => 'pase';
  received = [];
  answer = async () => 200;
  global.fetch = jest.fn(async (_url: string, init: { body: string }) => {
    const { title } = JSON.parse(init.body);
    const status = await answer(title);
    if (status === 200) received.push(title);
    return { ok: status === 200, status, json: async () => ({}) };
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
