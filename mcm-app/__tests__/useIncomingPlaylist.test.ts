/**
 * Tests de `useIncomingPlaylist`: importar una playlist abriendo un fichero
 * `.mcm` (desde WhatsApp, Files…). Lo importante:
 *
 *  - Solo procesa URLs `file://`/`content://` — un deep link normal
 *    (`https://…`) no debe intentar leerse como fichero.
 *  - Entiende los dos formatos: el legacy (array plano de filenames) y el v2
 *    (`{ version: 2, songs: [...] }`).
 *  - En web no hace NADA (ni siquiera pregunta la URL inicial): no hay
 *    `file://` real en un navegador.
 *  - El callback siempre es el más reciente (vía ref), aunque cambie sin
 *    que el efecto se vuelva a suscribir.
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import {
  useIncomingPlaylist,
  type IncomingSong,
} from '@/hooks/useIncomingPlaylist';

jest.mock('expo-linking', () => ({
  getInitialURL: jest.fn(() => Promise.resolve(null)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
}));
// La API nueva (`File`): la legacy no leía los `content://` de Android.
const mockText = jest.fn();
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({
    text: () => mockText(uri),
  })),
}));

function setPlatform(os: string) {
  Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true });
}

const realOS = Platform.OS;

beforeEach(() => {
  jest.clearAllMocks();
  setPlatform('ios');
  (Linking.getInitialURL as jest.Mock).mockResolvedValue(null);
  (Linking.addEventListener as jest.Mock).mockReturnValue({
    remove: jest.fn(),
  });
});

afterEach(() => {
  setPlatform(realOS);
});

describe('cold start (getInitialURL)', () => {
  it('importa el .mcm que abrió la app', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'file:///tmp/lista.mcm',
    );
    mockText.mockResolvedValue(JSON.stringify(['a.cho', 'b.cho']));
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith([
        { filename: 'a.cho' },
        { filename: 'b.cho' },
      ]),
    );
  });

  it('ignora una URL que no sea file:// o content://', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'https://mcmapp.example/coro?c=1234',
    );
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() => expect(Linking.getInitialURL).toHaveBeenCalled());
    expect(mockText).not.toHaveBeenCalled();
    expect(onImport).not.toHaveBeenCalled();
  });

  it('acepta también content://', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'content://com.android.providers/lista.mcm',
    );
    mockText.mockResolvedValue(JSON.stringify(['c.cho']));
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith([{ filename: 'c.cho' }]),
    );
  });

  it('sin URL inicial, no llama a onImport', async () => {
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() => expect(Linking.getInitialURL).toHaveBeenCalled());
    expect(onImport).not.toHaveBeenCalled();
  });
});

describe('formatos del fichero', () => {
  it('entiende el formato v2 ({ version: 2, songs: [...] })', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'file:///tmp/lista.mcm',
    );
    mockText.mockResolvedValue(
      JSON.stringify({
        version: 2,
        songs: [{ filename: 'a.cho' }, { filename: 'b.cho' }],
      }),
    );
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith([
        { filename: 'a.cho' },
        { filename: 'b.cho' },
      ]),
    );
  });

  it('el v2 trae el orden, el tono y la cejilla de cada canción', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'file:///tmp/lista.mcm',
    );
    mockText.mockResolvedValue(
      JSON.stringify({
        version: 2,
        songs: [
          { filename: 'b.cho', order: 1, transpose: 0, capoOverride: 0 },
          { filename: 'a.cho', order: 0, transpose: -2, capoOverride: null },
        ],
      }),
    );
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith([
        { filename: 'a.cho', transpose: -2 },
        { filename: 'b.cho', capoOverride: 0 },
      ]),
    );
  });

  it('un array vacío no dispara onImport', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'file:///tmp/lista.mcm',
    );
    mockText.mockResolvedValue(JSON.stringify([]));
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() => expect(mockText).toHaveBeenCalled());
    expect(onImport).not.toHaveBeenCalled();
  });

  it('JSON corrupto no revienta ni llama a onImport', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'file:///tmp/lista.mcm',
    );
    mockText.mockResolvedValue('no-json');
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() => expect(mockText).toHaveBeenCalled());
    expect(onImport).not.toHaveBeenCalled();
  });
});

describe('warm start (evento "url" en caliente)', () => {
  it('procesa la URL que llega mientras la app está abierta', async () => {
    let handler: ((e: { url: string }) => void) | null = null;
    (Linking.addEventListener as jest.Mock).mockImplementation((_e, cb) => {
      handler = cb;
      return { remove: jest.fn() };
    });
    mockText.mockResolvedValue(JSON.stringify(['x.cho']));
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() => expect(handler).not.toBeNull());
    await handler!({ url: 'file:///tmp/otra.mcm' });
    await waitFor(() =>
      expect(onImport).toHaveBeenCalledWith([{ filename: 'x.cho' }]),
    );
  });

  it('usa siempre el onImport más reciente, sin volver a suscribirse', async () => {
    let handler: ((e: { url: string }) => void) | null = null;
    (Linking.addEventListener as jest.Mock).mockImplementation((_e, cb) => {
      handler = cb;
      return { remove: jest.fn() };
    });
    mockText.mockResolvedValue(JSON.stringify(['y.cho']));
    const onImportA = jest.fn();
    const onImportB = jest.fn();
    const { rerender } = await renderHook(
      ({ cb }: { cb: (songs: IncomingSong[]) => void }) =>
        useIncomingPlaylist(cb),
      { initialProps: { cb: onImportA } },
    );
    await rerender({ cb: onImportB });
    expect(Linking.addEventListener).toHaveBeenCalledTimes(1);

    await handler!({ url: 'file:///tmp/lista.mcm' });
    await waitFor(() =>
      expect(onImportB).toHaveBeenCalledWith([{ filename: 'y.cho' }]),
    );
    expect(onImportA).not.toHaveBeenCalled();
  });

  it('quita la suscripción al desmontar', async () => {
    const remove = jest.fn();
    (Linking.addEventListener as jest.Mock).mockReturnValue({ remove });
    const { unmount } = await renderHook(() => useIncomingPlaylist(jest.fn()));
    await unmount();
    expect(remove).toHaveBeenCalled();
  });
});

describe('en web', () => {
  it('no hace nada en absoluto', async () => {
    setPlatform('web');
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    expect(Linking.getInitialURL).not.toHaveBeenCalled();
    expect(Linking.addEventListener).not.toHaveBeenCalled();
  });
});

describe('Android ofrece la app para abrir cualquier archivo (Sentry MCMAPP-V)', () => {
  it('lee un content:// de WhatsApp y, si no es una lista, no avisa a Sentry', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { logger } = require('@/utils/logger');
    const errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    setPlatform('android');
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(
      'content://com.whatsapp.provider.media/item/abc',
    );
    mockText.mockRejectedValue(new Error('Unsupported scheme'));
    const onImport = jest.fn();
    await renderHook(() => useIncomingPlaylist(onImport));
    await waitFor(() =>
      expect(mockText).toHaveBeenCalledWith(
        'content://com.whatsapp.provider.media/item/abc',
      ),
    );
    expect(onImport).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
