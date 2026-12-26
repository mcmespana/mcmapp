/**
 * Las canciones de MCM App salen de la web del editor (`useFirebaseData` con
 * `songs`): solo baja la categoría que cambia y, si la web no contesta,
 * Firebase como siempre. Y «Tu selección» sigue a la canción que cambia de
 * número (`components/playlist/SelectionKeeper.tsx`).
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  act,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react-native';
import { get, onValue } from 'firebase/database';
import { __resetMockDb, __setMockNode } from '@/__mocks__/firebase';
import CatalogBackground from '@/components/CatalogBackground';
import SelectionKeeper from '@/components/playlist/SelectionKeeper';
import {
  SelectedSongsProvider,
  useSelectedSongs,
} from '@/contexts/SelectedSongsContext';
import {
  __resetNodeCacheForTests,
  patchCachedNode,
  revalidateNode,
  useFirebaseData,
} from '@/hooks/useFirebaseData';
import { playlistSignature } from '@/utils/playlistSync';
import { __resetWebCatalogForTests } from '@/utils/webCatalog';
import { WEB_EDITOR_URL } from '@/utils/webEditor';

jest.mock('@/utils/analytics', () => ({ trackEvent: jest.fn() }));
// Sin la semilla de la app: aquí se mira de dónde baja.
jest.mock('@/utils/catalogSeed', () => ({ catalogSeedFor: () => null }));
jest.mock('@/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const cat = (...files: string[]) => ({
  categoryTitle: 'X',
  songs: files.map((filename) => ({ title: filename, filename })),
});
type Songs = Record<string, ReturnType<typeof cat>>;

const T = 1_800_000_000_000;
const web = { songs: {} as Songs, at: T, down: false, foto: '1', index: 0 };
let asked: string[] = [];
const huella = (x: unknown) =>
  encodeURIComponent(JSON.stringify(x)).replace(/%/g, '_');
const realFetch = global.fetch;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  __resetMockDb();
  __resetNodeCacheForTests();
  __resetWebCatalogForTests();
  asked = [];
  web.songs = { entrada: cat('01. Hoy.cho'), salida: cat('01. Ven.cho') };
  web.at = T;
  web.down = false;
  web.foto = '1';
  web.index = 0;
  global.fetch = (async (url: string) => {
    if (web.down) throw new TypeError('Network request failed');
    const path = url.replace(`${WEB_EDITOR_URL}/api/catalogo`, '');
    const parts = Object.fromEntries(
      Object.entries(web.songs).map(([k, v]) => [k, huella(v)]),
    );
    const other = { updatedAt: T, huella: 'x' };
    const index = {
      v: 1,
      foto: web.foto,
      songs: { updatedAt: web.at, huella: huella(parts), partes: parts },
      tags: other,
      packs: other,
    };
    if (!path || path.startsWith('?')) {
      web.index += 1;
      return { ok: true, json: async () => index };
    }
    const key = Object.keys(parts).find((k) => path === `/${parts[k]}.json`);
    asked.push(key ?? path);
    return { ok: !!key, status: 404, json: async () => web.songs[key!] };
  }) as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

async function openSongs() {
  const hook = await renderHook(() => useFirebaseData<Songs>('songs', 'songs'));
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}
/** Cerrar y volver a abrir la app: la memoria se pierde, el móvil no. */
const reopen = () => {
  __resetNodeCacheForTests();
  __resetWebCatalogForTests();
  asked = [];
};
/** Guardar en el editor contesta con la versión: se pide esa. */
const saved = () =>
  act(async () => void (await revalidateNode('songs', 'songs', '2')));

it('la primera vez todo; después, al reabrir, solo lo que ha cambiado', async () => {
  expect((await openSongs()).result.current.data).toEqual(web.songs);
  expect(asked).toEqual(['entrada', 'salida']);
  expect(get).not.toHaveBeenCalled();

  reopen();
  await openSongs();
  expect(asked).toEqual([]);

  reopen();
  web.songs = { ...web.songs, salida: cat('01. Ven.cho', '02. Paz.cho') };
  web.at += 1000;
  expect((await openSongs()).result.current.data).toEqual(web.songs);
  expect(asked).toEqual(['salida']);
});

it('tras guardar una canción se ve la publicada en todas las pantallas', async () => {
  const a = await openSongs();
  const b = await openSongs();
  await act(() =>
    patchCachedNode('songs', (d: Songs) => ({ ...d, salida: cat('mía.cho') })),
  );
  expect(b.result.current.data!.salida).toEqual(cat('mía.cho'));
  asked = [];
  web.songs = { ...web.songs, extra: cat('03. Otra.cho') };
  web.at += 1000;
  await saved();
  // Lo que se tocó aquí vuelve a bajar, por si allí es otra cosa.
  expect(asked).toEqual(['extra', 'salida']);
  expect(a.result.current.data).toEqual(web.songs);
  expect(b.result.current.data).toEqual(web.songs);
});

it('si la web no contesta, de Firebase; y la misma lista no baja dos veces', async () => {
  await openSongs();
  reopen();
  web.down = true;
  // Firebase apunta la hora unos minutos después de publicar.
  __setMockNode('songs', { updatedAt: T / 1000 + 300, data: { vieja: cat() } });
  expect((await openSongs()).result.current.data).toEqual(web.songs);

  reopen();
  const later = { nueva: cat('01. Del día siguiente.cho') };
  __setMockNode('songs', { updatedAt: T / 1000 + 86_400, data: later });
  expect((await openSongs()).result.current.data).toEqual(later);

  // Vuelve la web: manda lo que ella dice, y se baja entero.
  reopen();
  web.down = false;
  expect((await openSongs()).result.current.data).toEqual(web.songs);
  expect(asked).toEqual(['entrada', 'salida']);
});

it('«Tu selección» sigue a la canción que cambia de número y de categoría', async () => {
  const songs = [
    { filename: '01. Hoy.cho', categoryHint: 'entrada', transpose: 2 },
    { filename: '01. Ven.cho', categoryHint: 'salida', transpose: 0 },
    { filename: 'borrada.cho', categoryHint: 'salida', transpose: 0 },
  ].map((s, order) => ({ ...s, order, addedAt: order }));
  await AsyncStorage.setItem(
    '@mcm_playlist_v2',
    JSON.stringify({ version: 2, songs }),
  );
  await AsyncStorage.setItem(
    '@mcm_playlist_link_v1',
    JSON.stringify({
      code: '1234',
      signature: playlistSignature(songs),
      syncedAt: 1,
      owned: false,
    }),
  );
  web.songs = {
    entrada: cat('05. Hoy.cho', '06. Ven.cho'),
    salida: cat('x.cho'),
  };
  const { result } = await renderHook(() => useSelectedSongs(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <SelectedSongsProvider>
        <SelectionKeeper />
        {children}
      </SelectedSongsProvider>
    ),
  });
  await waitFor(() =>
    expect(result.current.selectedFilenames).toEqual([
      '05. Hoy.cho',
      '06. Ven.cho',
      'borrada.cho',
    ]),
  );
  expect(result.current.selectedSongs[0]).toMatchObject({ transpose: 2 });
  expect(result.current.selectedSongs[1].categoryHint).toBe('entrada');
  // No es un cambio de nadie: sigue «guardada» en la nube.
  const link = JSON.parse(
    (await AsyncStorage.getItem('@mcm_playlist_link_v1'))!,
  );
  expect(link.signature).toBe(playlistSignature(result.current.selectedSongs));
});

it('al publicar, Firebase avisa y la pantalla abierta cambia sola', async () => {
  const listen = (onValue as unknown as jest.Mock)
    .mockReset()
    .mockReturnValue(jest.fn());
  await render(<CatalogBackground />);
  expect(listen.mock.calls[0][0]).toEqual({ path: 'songs/version' });
  const avisa = (version: unknown) =>
    act(async () => listen.mock.calls[0][1]({ val: () => version }));

  // Sin haber abierto el cantoral no se baja nada.
  await avisa('1');
  expect(web.index).toBe(0);

  const { result } = await renderHook(() =>
    useFirebaseData<Songs>('songs', 'songs'),
  );
  await waitFor(() => expect(result.current.data?.salida).toBeDefined());
  expect(web.index).toBe(1);
  // La versión que ya se tiene: ni una petición.
  await avisa('1');
  expect(web.index).toBe(1);

  asked = [];
  web.songs = { ...web.songs, salida: cat('01. Ven.cho', '02. Nueva.cho') };
  web.at += 1000;
  web.foto = '2';
  await avisa('2');
  await waitFor(() =>
    expect(result.current.data?.salida.songs).toHaveLength(2),
  );
  expect(asked).toEqual(['salida']);
  expect(web.index).toBe(2);
});
