/**
 * Coros y playlists por la web del editor (`utils/webChoirs.ts`), con Firebase
 * de respaldo: cuándo se usa cada uno y que no se pierda nada por el camino.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import { get, set, update } from 'firebase/database';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import {
  createChoir,
  fetchChoir,
  listChoirs,
  removeChoirPlaylist,
  upsertChoirPlaylist,
} from '@/services/choirDirectoryService';
import {
  allocateFreeCode,
  changeCloudPlaylistCode,
  deleteCloudPlaylist,
  fetchCloudPlaylist,
  uploadCloudPlaylist,
} from '@/services/cloudPlaylistService';
import { sungLogKey } from '@/utils/choirHistory';
import { isOfflineError } from '@/utils/networkErrors';
import {
  __resetWebChoirsForTests,
  WEB_REST_MS,
  WEB_TIMEOUT_MS,
} from '@/utils/webChoirs';
import { WEB_EDITOR_URL } from '@/utils/webEditor';

jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
}));

const CORO = 'coro-uno-ab12';
const song = (filename: string) =>
  ({ filename, transpose: 0, order: 0 }) as unknown as SelectedSong;
const inFirebase = (value: unknown) =>
  (get as jest.Mock).mockResolvedValueOnce({
    exists: () => value != null,
    val: () => value,
  });

type Reply = [number, unknown] | 'cuelga' | 'sin red';
let reply: (method: string, path: string, body: any) => Reply;
let asked: [string, string, any][] = [];
const ok = (more: object = {}): Reply => [
  200,
  { ok: true, copia: true, ...more },
];

const realFetch = global.fetch;
beforeEach(async () => {
  jest.clearAllMocks();
  __resetWebChoirsForTests();
  await AsyncStorage.clear();
  asked = [];
  reply = () => ok();
  global.fetch = ((url: string, init: RequestInit) => {
    const path = url.replace(`${WEB_EDITOR_URL}/api`, '');
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    asked.push([init.method!, path, body]);
    const r = reply(init.method!, path, body);
    if (r === 'sin red')
      return Promise.reject(new TypeError('Network request failed'));
    if (r === 'cuelga')
      return new Promise((_, no) =>
        init.signal!.addEventListener('abort', () => no(new Error('Aborted'))),
      );
    const [status, json] = r;
    return Promise.resolve({
      ok: status < 400,
      status,
      json: async () => {
        if (typeof json === 'string') throw new SyntaxError('no es JSON');
        return json;
      },
    });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
  jest.useRealTimers();
});

describe('la web contesta', () => {
  it('subir a un coro es una sola llamada, con lo cantado', async () => {
    const sent = await uploadCloudPlaylist('1234', [song('01.a.cho')], {
      name: 'Domingo',
      choirId: CORO,
      choirName: 'Coro Uno',
      toChoir: true,
      by: undefined,
    });
    expect(asked).toHaveLength(1);
    const [method, path, body] = asked[0];
    expect([method, path]).toEqual(['PUT', '/listas/1234']);
    expect(body).toMatchObject({
      coro: CORO,
      lista: { name: 'Domingo', updatedAt: sent.updatedAt, choirId: CORO },
      apunte: {
        clave: sungLogKey(sent.updatedAt, '1234'),
        at: sent.updatedAt,
        songs: ['01.a.cho'],
      },
    });
    // Por código, sin tocar la lista del coro ni lo cantado.
    await uploadCloudPlaylist('1234', [song('01.a.cho')], { choirId: CORO });
    expect(Object.keys(asked[1][2])).toEqual(['lista']);
    expect(set).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('todo lo demás, sin tocar Firebase', async () => {
    reply = (_, path) =>
      ok({
        lista: path.includes('9999') ? null : { songs: [], updatedAt: 5 },
        codigo: '0042',
        coros: { [CORO]: { name: 'Coro Uno' }, 'alfa-1': { name: 'Alfa' } },
        coro: path.includes('no-esta')
          ? null
          : { name: 'Coro Uno', playlists: { '1234': { name: 'Misa' } } },
      });
    expect((await fetchCloudPlaylist('1234'))?.updatedAt).toBe(5);
    expect(await fetchCloudPlaylist('9999')).toBeNull();
    expect(await allocateFreeCode()).toBe('0042');
    expect((await listChoirs()).map((c) => c.name)).toEqual([
      'Alfa',
      'Coro Uno',
    ]);
    expect((await fetchChoir(CORO))?.playlists['1234'].name).toBe('Misa');
    expect(await fetchChoir('no-esta')).toBeNull();
    const nuevo = await createChoir('Coro Nuevo', { deviceId: 'd1' });
    await upsertChoirPlaylist(
      CORO,
      { code: '1234', name: 'Misa', createdAt: 1, updatedAt: 2, songCount: 3 },
      ['01.a.cho'],
    );
    await removeChoirPlaylist(CORO, '1234');
    await changeCloudPlaylistCode('1234', '4321');
    await deleteCloudPlaylist('4321');
    expect(asked.slice(-5).map(([m, p]) => `${m} ${p}`)).toEqual([
      `PUT /coros/${nuevo.id}`,
      `PUT /coros/${CORO}/listas/1234`,
      `DELETE /coros/${CORO}/listas/1234`,
      'POST /listas/1234/mover',
      'DELETE /listas/4321',
    ]);
    expect(asked.at(-4)![2].apunte.songs).toEqual(['01.a.cho']);
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('si dice que no, es que no: no se intenta por otro lado', async () => {
    reply = () => [
      409,
      { error: 'Ya existe «Coro Uno». Elígelo en la lista.' },
    ];
    await expect(createChoir('Coro Uno', { deviceId: 'd1' })).rejects.toThrow(
      'Ya existe «Coro Uno». Elígelo en la lista.',
    );
    expect(set).not.toHaveBeenCalled();
    // Y se le sigue preguntando a ella.
    await listChoirs().catch(() => undefined);
    expect(asked).toHaveLength(2);
  });
});

describe('la web no contesta', () => {
  it.each<[string, Reply]>([
    ['aún no tiene esto', [404, '<html>']],
    ['pide entrar', [401, { error: 'Entra con tu usuario' }]],
    ['se ha roto', [500, { error: 'Algo ha fallado' }]],
    ['se ha acabado el cupo de Vercel', [402, 'DEPLOYMENT_DISABLED']],
    ['contesta otra cosa', [200, { hola: 1 }]],
    ['no hay forma de llegar', 'sin red'],
  ])('%s: lo de siempre contra Firebase', async (_, r) => {
    reply = () => r;
    await uploadCloudPlaylist('1234', [song('01.a.cho')], {
      name: 'Domingo',
      choirId: CORO,
      toChoir: true,
      ownerDeviceId: 'yo',
    });
    expect((set as jest.Mock).mock.calls[0][1]).toMatchObject({
      name: 'Domingo',
      choirId: CORO,
    });
    const index = (update as jest.Mock).mock.calls[0][1];
    expect(index['playlists/1234']).toMatchObject({
      name: 'Domingo',
      songCount: 1,
      ownerDeviceId: 'yo',
    });
    expect(Object.keys(index).some((k) => k.startsWith('log/'))).toBe(true);
  });

  it('se espera un poco, y el siguiente ya no espera', async () => {
    jest.useFakeTimers();
    reply = () => 'cuelga';
    inFirebase({ songs: [], updatedAt: 7, expiresAt: Date.now() + 1e9 });
    const first = fetchCloudPlaylist('1234');
    await jest.advanceTimersByTimeAsync(WEB_TIMEOUT_MS);
    expect((await first)?.updatedAt).toBe(7);

    inFirebase(null);
    expect(await fetchCloudPlaylist('1234')).toBeNull();
    expect(asked).toHaveLength(1);

    await jest.advanceTimersByTimeAsync(WEB_REST_MS);
    reply = () => ok({ lista: { updatedAt: 8 } });
    expect((await fetchCloudPlaylist('1234'))?.updatedAt).toBe(8);
    expect(asked).toHaveLength(2);
  });

  it('si lo había hecho pero no llegó la respuesta, vale lo hecho', async () => {
    reply = () => 'sin red';
    const lista = { songs: [], createdAt: 1, expiresAt: Date.now() + 1e9 };
    inFirebase({ ...lista, name: 'Misa', updatedAt: Date.now() - 5000 });
    inFirebase(null); // en el de antes ya no hay nada
    expect((await changeCloudPlaylistCode('1234', '4321')).name).toBe('Misa');
    // Con una de otro día en ese código, no.
    inFirebase({ ...lista, name: 'Otra', updatedAt: Date.now() - 86_400_000 });
    inFirebase(null);
    await expect(changeCloudPlaylistCode('1234', '4321')).rejects.toThrow(
      'ya está en uso',
    );
    expect(update).not.toHaveBeenCalled();

    reply = (method, path, body) => {
      if (method === 'PUT') inFirebase({ [path.split('/')[2]]: body });
      return 'sin red';
    };
    __resetWebChoirsForTests();
    const coro = await createChoir('Coro Nuevo', { deviceId: 'd1' });
    expect(coro.name).toBe('Coro Nuevo');
    expect(set).not.toHaveBeenCalled();
  });

  it('sin conexión se dice al momento y no se deja nada en cola', async () => {
    reply = () => 'sin red';
    (Network.getNetworkStateAsync as jest.Mock).mockResolvedValue({
      isConnected: false,
    });
    const e = await uploadCloudPlaylist('1234', [song('a')]).catch((x) => x);
    expect(e.message).toMatch(/No hay conexión/);
    expect(isOfflineError(e)).toBe(true);
    expect(set).not.toHaveBeenCalled();
  });
});

it('cuando Firebase deja de ser copia, no se vuelve a usar de respaldo', async () => {
  reply = () => [200, { ok: true, copia: false, lista: null }];
  await fetchCloudPlaylist('1234');
  // Aunque se cierre la app, y aunque la primera vez la web no conteste.
  __resetWebChoirsForTests();
  reply = () => [500, 'x'];
  for (let i = 0; i < 2; i++) {
    const e = await fetchCloudPlaylist('1234').catch((x) => x);
    expect(isOfflineError(e)).toBe(true);
  }
  expect(asked).toHaveLength(3);
  expect(get).not.toHaveBeenCalled();
  // Si se vuelve a encender, otra vez como antes.
  reply = () => ok({ lista: null });
  await fetchCloudPlaylist('1234');
  reply = () => [500, 'x'];
  inFirebase(null);
  expect(await fetchCloudPlaylist('1234')).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
});
