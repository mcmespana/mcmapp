/**
 * El cantoral que da la web del editor (`utils/webCatalog.ts`): se baja solo
 * la categoría que cambia, y lo raro no rompe nada.
 */
import {
  __resetWebCatalogForTests,
  fetchWebIndex,
  fetchWebNode,
  getWebStatus,
  FIREBASE_SLACK_MS,
  isNewerNode,
  publishedVersion,
  type WebIndex,
} from '@/utils/webCatalog';
import { WEB_EDITOR_URL } from '@/utils/webEditor';

const index = (partes: Record<string, string>, foto = '1'): WebIndex => ({
  v: 1,
  foto,
  songs: {
    updatedAt: 10,
    huella: Object.values(partes).join(),
    partes,
    count: 2,
  },
  tags: { updatedAt: 10, huella: 'tags' },
  packs: { updatedAt: 10, huella: 'packs' },
});

const realFetch = global.fetch;
let served: Record<string, unknown> = {};
let asked: string[] = [];

beforeEach(() => {
  __resetWebCatalogForTests();
  asked = [];
  served = {};
  global.fetch = (async (url: string) => {
    const path = url.replace(`${WEB_EDITOR_URL}/api/catalogo`, '');
    asked.push(path);
    const key = path.startsWith('?') ? '?' : path;
    const body = served[key];
    return {
      ok: body !== undefined,
      status: body === undefined ? 404 : 200,
      json: async () => body,
    };
  }) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

it('varias pantallas que preguntan a la vez hacen una sola petición', async () => {
  served[''] = index({ entrada: 'e1' });
  await Promise.all([fetchWebIndex(), fetchWebIndex()]);
  expect(asked).toEqual(['']);
  // Tras guardar se pregunta por esa versión, sin conformarse con la de antes.
  served['?'] = index({ entrada: 'e2' }, '7');
  expect((await fetchWebIndex('7')).foto).toBe('7');
  expect(asked).toEqual(['', '?foto=7']);
});

it('sabe si lo último vino de la web y con qué versión', async () => {
  expect(getWebStatus()).toBeNull();
  await fetchWebIndex().catch(() => {});
  expect(getWebStatus()).toEqual({ ok: false });

  served[''] = index({ entrada: 'e1' }, '7');
  const i = await fetchWebIndex();
  expect(getWebStatus()).toEqual({ ok: true, foto: '7' });

  // El índice llega, pero las canciones no: se tira de Firebase.
  await expect(fetchWebNode(i, 'songs')).rejects.toThrow();
  expect(getWebStatus()).toEqual({ ok: false });
});

it('con la versión que avisa Firebase solo se pregunta si es otra', async () => {
  served[''] = index({ entrada: 'e1' }, '7');
  await fetchWebIndex();
  // Al abrir, Firebase dice la que ya se ha leído.
  expect((await fetchWebIndex('7')).foto).toBe('7');
  expect(asked).toEqual(['']);
  // Publican: canciones y etiquetas preguntan a la vez, y basta una petición.
  served['?'] = index({ entrada: 'e2' }, '8');
  const [a, b] = await Promise.all([fetchWebIndex('8'), fetchWebIndex('8')]);
  expect([a.foto, b.foto]).toEqual(['8', '8']);
  expect(asked).toEqual(['', '?foto=8']);
});

it('lo que no es una versión no avisa de nada', () => {
  expect([null, undefined, '', {}, true].map(publishedVersion)).toEqual(
    Array(5).fill(null),
  );
  expect([publishedVersion('345'), publishedVersion(345)]).toEqual([
    '345',
    '345',
  ]);
});

it('un índice que no se entiende es un fallo, y se vuelve a pedir', async () => {
  served[''] = { v: 2 };
  await expect(fetchWebIndex()).rejects.toThrow('no se entiende');
  served[''] = index({ entrada: 'e1' });
  await expect(fetchWebIndex()).resolves.toMatchObject({ v: 1 });
});

it('de las canciones se baja solo la categoría que cambia', async () => {
  served['/s2.json'] = { songs: ['nueva'] };
  const node = await fetchWebNode(
    index({ entrada: 'e1', salida: 's2' }),
    'songs',
    {
      data: { entrada: { songs: ['igual'] }, salida: {}, borrada: {} },
      partes: { entrada: 'e1', salida: 's1', borrada: 'b1' },
    },
  );
  expect(asked).toEqual(['/s2.json']);
  expect(node.data).toEqual({
    entrada: { songs: ['igual'] },
    salida: { songs: ['nueva'] },
  });
  expect(node.partes).toEqual({ entrada: 'e1', salida: 's2' });
});

it('si publican entre medias, mira otra vez qué hay', async () => {
  served['?'] = index({ entrada: 'e2' });
  served['/e2.json'] = { songs: ['ya'] };
  const node = await fetchWebNode(index({ entrada: 'e1' }), 'songs');
  expect(node.data).toEqual({ entrada: { songs: ['ya'] } });
});

describe('qué manda sobre qué', () => {
  const web = (updatedAt: number, huella = 'a') => ({ updatedAt, huella });
  const firebase = (updatedAt: number) => ({ updatedAt });

  it('entre dos de la web, la huella; y nunca hacia atrás', () => {
    expect(isNewerNode(web(10), web(20))).toBe(false);
    expect(isNewerNode(web(10), web(10, 'b'))).toBe(true);
    expect(isNewerNode(web(10), web(9, 'b'), true)).toBe(false);
  });

  it('lo que la web dice ahora manda sobre Firebase; una semilla vieja no', () => {
    expect(isNewerNode(firebase(20), web(10), true)).toBe(true);
    expect(isNewerNode(firebase(20), web(10))).toBe(false);
  });

  it('Firebase solo pisa lo de la web si es claramente posterior', () => {
    expect(isNewerNode(web(10), firebase(10 + FIREBASE_SLACK_MS))).toBe(false);
    expect(isNewerNode(web(10), firebase(11 + FIREBASE_SLACK_MS))).toBe(true);
    expect(isNewerNode(undefined, firebase(1))).toBe(true);
  });
});
