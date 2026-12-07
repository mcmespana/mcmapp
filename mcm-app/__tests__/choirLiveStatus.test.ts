/**
 * «¿Está mi coro en directo?» (`subscribeChoirLiveStatus`). Es lo que marca
 * el icono del coro de la cabecera del cantoral y lo que hace que entrar en el
 * coro en vivo sea darle a tu coro, sin códigos ni QR.
 *
 * Escucha solo `master` y `expiresAt` de la sesión —no la sesión entera, que
 * trae la letra de la canción que suena— y combina los dos.
 *
 * Y la ruta de la Live Activity del coro: tiene que llevar a la canción que
 * suena (`?ahora=1`), no a la portada del cantoral.
 */
import { onValue, ref } from 'firebase/database';
import { subscribeChoirLiveStatus } from '@/services/choirSessionService';
import {
  LIVE_SURFACE_ROUTES,
  LIVE_SURFACE_URLS,
} from '@/utils/liveActivity/surfaces';

const CHOIR = 'consolacion-castellon-4f2a';

const snapshot = (value: unknown) => ({
  exists: () => value !== null && value !== undefined,
  val: () => value,
});

/** Engancha los dos `onValue` y devuelve sus callbacks por ruta. */
function listen() {
  const handlers: Record<string, (snap: unknown) => void> = {};
  const unsubs: jest.Mock[] = [];
  (onValue as jest.Mock).mockImplementation((r: { path: string }, cb) => {
    handlers[r.path] = cb;
    const off = jest.fn();
    unsubs.push(off);
    return off;
  });
  const onChange = jest.fn();
  const cleanup = subscribeChoirLiveStatus(CHOIR, onChange);
  return {
    onChange,
    cleanup,
    unsubs,
    master: (v: unknown) =>
      handlers[`choirSessions/${CHOIR}/master`](snapshot(v)),
    expires: (v: unknown) =>
      handlers[`choirSessions/${CHOIR}/expiresAt`](snapshot(v)),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('escucha solo quién dirige y cuándo caduca, no la sesión entera', () => {
  listen();
  const paths = (ref as jest.Mock).mock.calls.map((c) => c[1]);
  expect(paths).toEqual([
    `choirSessions/${CHOIR}/master`,
    `choirSessions/${CHOIR}/expiresAt`,
  ]);
});

it('no dice nada hasta tener las dos respuestas', () => {
  const l = listen();
  l.master({ deviceId: 'd1', name: 'Juan', lastSeen: 1 });
  expect(l.onChange).not.toHaveBeenCalled();
  l.expires(Date.now() + 60_000);
  expect(l.onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ leaderName: 'Juan', leaderDeviceId: 'd1' }),
  );
});

it('sin líder o caducada, no está en directo', () => {
  const l = listen();
  l.master(null);
  l.expires(Date.now() + 60_000);
  expect(l.onChange).toHaveBeenLastCalledWith(null);

  l.master({ deviceId: 'd1', lastSeen: 1 });
  l.expires(Date.now() - 1);
  expect(l.onChange).toHaveBeenLastCalledWith(null);
});

it('se apaga en cuanto el líder cierra la sesión', () => {
  const l = listen();
  l.master({ deviceId: 'd1', name: 'Juan', lastSeen: 1 });
  l.expires(Date.now() + 60_000);
  l.master(null);
  expect(l.onChange).toHaveBeenLastCalledWith(null);
});

it('la limpieza suelta los dos oyentes', () => {
  const l = listen();
  l.cleanup();
  expect(l.unsubs).toHaveLength(2);
  for (const off of l.unsubs) expect(off).toHaveBeenCalledTimes(1);
});

it('una clave inválida no escucha nada', () => {
  const onChange = jest.fn();
  subscribeChoirLiveStatus('no vale', onChange);
  expect(onValue).not.toHaveBeenCalled();
  expect(onChange).toHaveBeenCalledWith(null);
});

it('la Live Activity y la notificación fija del coro llevan a la canción que suena', () => {
  expect(LIVE_SURFACE_ROUTES.coro).toBe('/coro?ahora=1');
  expect(LIVE_SURFACE_URLS.coro).toBe('mcmapp://coro?ahora=1');
});
