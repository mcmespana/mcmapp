/**
 * Tests de `services/cloudPlaylistService.ts` — el único sitio de la app
 * donde se BORRAN datos de usuario en la nube (playlists compartidas bajo
 * código de 4 dígitos). Antes sin cobertura, a diferencia de su gemelo
 * estructural `choirSessionService` (mismo patrón, mismo RTDB mockeado).
 *
 * La web del editor no contesta (`jest.setup.js`), así que esto es el respaldo:
 * lo que se hace contra Firebase. Lo de la web, en `webChoirs.test.ts`.
 *
 * Firebase RTDB está mockeado en `__mocks__/firebase.ts` (mapeado en
 * jest.config.js); aquí controlamos las respuestas por llamada con
 * `mockResolvedValueOnce`.
 */
import { get, set, remove, update } from 'firebase/database';
import {
  allocateFreeCode,
  fetchCloudPlaylist,
  uploadCloudPlaylist,
  changeCloudPlaylistCode,
  codeReused,
} from '@/services/cloudPlaylistService';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import { __resetMockDb } from '@/__mocks__/firebase';

const SIX_MONTHS_MS = 1000 * 60 * 60 * 24 * 30 * 6;
const VALID = '1234';
const OTHER = '5678';

// Snapshot factory al estilo del SDK de Firebase (exists() + val()).
const snapshot = (value: unknown) => ({
  exists: () => value !== null && value !== undefined,
  val: () => value,
});

const sampleSong = (filename: string): SelectedSong =>
  ({ filename, title: filename }) as unknown as SelectedSong;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('validación de código (getRef indirecto)', () => {
  it.each([
    ['12', 'demasiado corto'],
    ['abcd', 'no numérico'],
    ['', 'vacío'],
  ])('rechaza el código "%s" (%s)', async (code) => {
    await expect(fetchCloudPlaylist(code)).rejects.toThrow(/inválido/i);
  });
});

describe('fetchCloudPlaylist', () => {
  it('snapshot inexistente → null, sin remove', async () => {
    (get as jest.Mock).mockResolvedValueOnce(snapshot(null));
    await expect(fetchCloudPlaylist(VALID)).resolves.toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });

  it('playlist caducada → null Y llama a remove una vez', async () => {
    const expired = { v: 2, songs: [], expiresAt: Date.now() - 1000 };
    (get as jest.Mock).mockResolvedValueOnce(snapshot(expired));
    (remove as jest.Mock).mockResolvedValueOnce(undefined);
    await expect(fetchCloudPlaylist(VALID)).resolves.toBeNull();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('playlist vigente → la devuelve Y remove NO se llama', async () => {
    const alive = { v: 2, songs: [], expiresAt: Date.now() + 1000 };
    (get as jest.Mock).mockResolvedValueOnce(snapshot(alive));
    await expect(fetchCloudPlaylist(VALID)).resolves.toEqual(alive);
    expect(remove).not.toHaveBeenCalled();
  });

  it('caducada y remove falla → sigue devolviendo null sin lanzar', async () => {
    const expired = { v: 2, songs: [], expiresAt: Date.now() - 1000 };
    (get as jest.Mock).mockResolvedValueOnce(snapshot(expired));
    (remove as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await expect(fetchCloudPlaylist(VALID)).resolves.toBeNull();
  });
});

describe('uploadCloudPlaylist', () => {
  it('elimina name: undefined del payload escrito y fija expiresAt a +6 meses', async () => {
    const now = 1_700_000_000_000;
    jest.spyOn(Date, 'now').mockReturnValue(now);

    const playlist = [sampleSong('a.cho')];
    const result = await uploadCloudPlaylist(VALID, playlist);

    expect(result.expiresAt).toBe(now + SIX_MONTHS_MS);
    const written = (set as jest.Mock).mock.calls[0][1];
    expect(written).not.toHaveProperty('name');
  });

  it('respeta createdAt si viene en opts', async () => {
    const createdAt = 1_600_000_000_000;
    const result = await uploadCloudPlaylist(VALID, [], { createdAt });
    expect(result.createdAt).toBe(createdAt);
  });
});

describe('changeCloudPlaylistCode', () => {
  it('mismo código: devuelve la actual sin escribir', async () => {
    const current = { v: 2, songs: [], expiresAt: Date.now() + 1000 };
    (get as jest.Mock).mockResolvedValueOnce(snapshot(current));

    await expect(changeCloudPlaylistCode(VALID, VALID)).resolves.toEqual(
      current,
    );
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('mismo código pero ya no existe: lanza "La playlist ya no existe"', async () => {
    (get as jest.Mock).mockResolvedValueOnce(snapshot(null));
    await expect(changeCloudPlaylistCode(VALID, VALID)).rejects.toThrow(
      'La playlist ya no existe',
    );
  });

  it('destino ocupado: lanza y no escribe nada', async () => {
    // newCode → existe
    (get as jest.Mock).mockResolvedValueOnce(snapshot({ v: 2 }));
    await expect(changeCloudPlaylistCode(VALID, OTHER)).rejects.toThrow(
      'El nuevo código ya está en uso',
    );
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('camino feliz: update() atómico — destino recibe el payload, origen se borra en la MISMA llamada', async () => {
    const cur = {
      v: 2,
      songs: [sampleSong('z.cho')],
      name: 'Mi playlist',
      createdAt: 111,
      expiresAt: Date.now() + 1000,
    };
    (get as jest.Mock)
      .mockResolvedValueOnce(snapshot(null)) // newCode libre
      .mockResolvedValueOnce(snapshot(cur)); // fetch del original

    const moved = await changeCloudPlaylistCode(VALID, OTHER);

    expect(moved.songs).toEqual(cur.songs);
    expect(moved.createdAt).toBe(111);

    // Un solo update() con ambas claves: destino=payload, origen=null.
    // Ya NO hay set()+remove() separados para el movimiento.
    expect(update).toHaveBeenCalledTimes(1);
    const payload = (update as jest.Mock).mock.calls[0][1];
    expect(payload[OTHER].songs).toEqual(cur.songs);
    expect(payload[VALID]).toBeNull();
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});

describe('allocateFreeCode', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    // `mockResolvedValue` (sin Once) sobrevive a `clearAllMocks`.
    __resetMockDb();
  });

  it('salta los códigos ocupados y devuelve el primero libre', async () => {
    // 0.1234 → "1234" (ocupado), 0.5678 → "5678" (libre).
    jest
      .spyOn(Math, 'random')
      .mockReturnValueOnce(0.1234)
      .mockReturnValueOnce(0.5678);
    (get as jest.Mock)
      .mockResolvedValueOnce(snapshot({ songs: [] }))
      .mockResolvedValueOnce(snapshot(null));

    await expect(allocateFreeCode()).resolves.toBe(OTHER);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('se rinde tras N intentos en vez de pisar la playlist de otro coro', async () => {
    (get as jest.Mock).mockResolvedValue(snapshot({ songs: [] }));
    await expect(allocateFreeCode(3)).rejects.toThrow(/código libre/);
    expect(get).toHaveBeenCalledTimes(3);
    expect(set).not.toHaveBeenCalled();
  });

  it('los códigos generados tienen siempre 4 dígitos (0.0042 → "0042")', async () => {
    jest.spyOn(Math, 'random').mockReturnValueOnce(0.0042);
    (get as jest.Mock).mockResolvedValueOnce(snapshot(null));
    await expect(allocateFreeCode()).resolves.toBe('0042');
  });
});

describe('codeReused: «Borrar de la nube» no borra la lista de otro', () => {
  const link = { choirId: 'coro-a', syncedAt: 1000 };

  it.each([
    ['la mía, tal cual', { createdAt: 900, choirId: 'coro-a' }, false],
    ['la mía sin coro', { createdAt: 900 }, false],
    ['de otro coro', { createdAt: 900, choirId: 'coro-b' }, true],
    [
      'otra del mismo coro, estrenada después',
      { createdAt: 2000, choirId: 'coro-a' },
      true,
    ],
    [
      'subida desde este móvil',
      { createdAt: 2000, choirId: 'coro-b', ownerDeviceId: 'yo' },
      false,
    ],
  ])('%s', (_name, remote, reused) => {
    expect(codeReused(link, remote, 'yo')).toBe(reused);
  });
});
