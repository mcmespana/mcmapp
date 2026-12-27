/**
 * Renovar la sesión del área, con varias cosas a la vez. El servidor cambia el
 * token de refresco en CADA uso y, si ve uno repetido, cierra la sesión: si la
 * portada (que pide seis cosas de golpe) renovara seis veces, echaría a la
 * persona de la app. Y lo que pasa al entrar, salir o actualizar justo en
 * medio: nada de una persona llega a la siguiente.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComunicaApi } from '@/services/comunica/client';
import { ComunicaApiError } from '@/services/comunica/client';
import type { Me, MeResponse, Tokens } from '@/services/comunica/contract';
import {
  __resetSessionForTests,
  addBeforeSignOut,
  addSignOutCleanup,
  appAccountOptOutMarked,
  BEFORE_SIGN_OUT_MS,
  configureSession,
  currentAccessToken,
  getAccessToken,
  getSessionState,
  initSession,
  memorySecretStore,
  onSessionEnd,
  settleSession,
  signIn,
  signOut,
  updateMe,
  withSession,
  type SecretStore,
} from '@/services/comunica/session';
import {
  memoryBackend,
  readDrawer,
  setStorageBackend,
  writeDrawer,
} from '@/services/comunica/storage';

const person = (personId: string) => ({ personId, name: personId }) as Me;
const tokens = (n: number): Tokens => ({
  accessToken: `acceso-${n}`,
  refreshToken: `refresco-${n}`,
  expiresIn: 900,
});
const denied = () => new ComunicaApiError('unauthenticated', 'x', 401);

/** Una promesa que se resuelve cuando el test quiere. */
function gate<T>() {
  let open!: (v: T) => void;
  let fail!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    open = res;
    fail = rej;
  });
  return { promise, open, fail };
}
const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/**
 * Un servidor mínimo: solo vale el último token de acceso, y el de refresco
 * es de un solo uso.
 */
function server() {
  let valid = 'acceso-1';
  let refreshToken = 'refresco-1';
  let n = 1;
  const seen: (string | null)[] = [];
  return {
    seen,
    /** El servidor deja de aceptar el token de acceso. */
    expire: () => {
      valid = 'ninguno';
    },
    refresh: jest.fn(async (t: string) => {
      await Promise.resolve();
      if (t !== refreshToken) throw denied();
      n += 1;
      refreshToken = `refresco-${n}`;
      valid = `acceso-${n}`;
      return tokens(n);
    }),
    logout: jest.fn(async (_t: string) => {}),
    getMe: jest.fn(async () => {
      const t = currentAccessToken();
      seen.push(t);
      await Promise.resolve();
      if (t !== valid) throw denied();
      return { me: person('ana') } as unknown as MeResponse;
    }),
  };
}

let secrets: SecretStore;
function start(s: Pick<ComunicaApi, 'refresh' | 'logout'>) {
  __resetSessionForTests();
  setStorageBackend(memoryBackend());
  secrets = memorySecretStore();
  configureSession({ refresh: s.refresh, logout: s.logout, secrets });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('renovar una sola vez', () => {
  it('seis lecturas a la vez con el token caducado: UN refresco y todas llegan', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    s.expire();
    const api = withSession(s as unknown as ComunicaApi);
    const all = await Promise.all(Array.from({ length: 6 }, () => api.getMe()));
    expect(all).toHaveLength(6);
    expect(s.refresh).toHaveBeenCalledTimes(1);
    expect(getSessionState().status).toBe('signedIn');
    // El de refresco nuevo queda guardado: con el viejo, la próxima vez echaría.
    expect(await readRefresh()).toBe('refresco-2');
  });

  it('el token a punto de caducar se renueva ANTES de pedir (sin gastar un 401)', async () => {
    jest.useFakeTimers({ now: new Date('2026-10-24T10:00:00Z') });
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    const api = withSession(s as unknown as ComunicaApi);
    jest.setSystemTime(new Date('2026-10-24T10:13:00Z'));
    await api.getMe();
    expect(s.refresh).not.toHaveBeenCalled();
    // A 30 segundos de caducar.
    jest.setSystemTime(new Date('2026-10-24T10:14:30Z'));
    await api.getMe();
    expect(s.refresh).toHaveBeenCalledTimes(1);
    expect(s.seen).toEqual(['acceso-1', 'acceso-2']);
  });

  it('si tras renovar sigue el 401, se da por vencida: ni bucle ni más refrescos', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    s.getMe.mockImplementation(async () => {
      if (s.getMe.mock.calls.length > 10) throw new Error('en bucle');
      throw denied();
    });
    const api = withSession(s as unknown as ComunicaApi);
    await expect(api.getMe()).rejects.toMatchObject({
      code: 'unauthenticated',
    });
    expect(s.getMe).toHaveBeenCalledTimes(2);
    expect(s.refresh).toHaveBeenCalledTimes(1);
  });

  it('un 403 o un fallo del CRM no renueva nada', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    const api = withSession(s as unknown as ComunicaApi);
    for (const [code, status] of [
      ['forbidden', 403],
      ['crm_unavailable', 503],
    ] as const) {
      s.getMe.mockRejectedValueOnce(new ComunicaApiError(code, 'x', status));
      await expect(api.getMe()).rejects.toMatchObject({ code });
    }
    expect(s.refresh).not.toHaveBeenCalled();
    expect(s.getMe).toHaveBeenCalledTimes(2);
  });
});

/** Lo que ha quedado guardado para la próxima vez que se abra la app. */
async function readRefresh() {
  // El valor, sin saber la clave: el único secreto del área.
  let value: string | null = null;
  const probe = jest.fn(async (t: string) => {
    value = t;
    return tokens(99);
  });
  __resetSessionForTests();
  configureSession({ refresh: probe, logout: async () => {}, secrets });
  await initSession();
  await getAccessToken(true);
  return value;
}

describe('una persona sale y entra otra', () => {
  it('una respuesta de A que llega cuando ya está B no se le enseña a B', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    const slow = gate<MeResponse>();
    s.getMe.mockReturnValueOnce(slow.promise);
    const api = withSession(s as unknown as ComunicaApi);
    const pending = api.getMe();
    await settle();
    await signOut();
    await signIn(tokens(5), person('blas'));
    slow.open({ me: person('ana') } as unknown as MeResponse);
    await expect(pending).rejects.toMatchObject({ code: 'unauthenticated' });
    expect(getSessionState().me?.personId).toBe('blas');
  });

  it('un refresco de A que falla con B dentro no echa a B', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    const slow = gate<Tokens>();
    s.refresh.mockReturnValueOnce(slow.promise);
    const pending = getAccessToken(true);
    await settle();
    await signIn(tokens(5), person('blas'));
    slow.fail(denied());
    await expect(pending).resolves.toBeNull();
    expect(getSessionState()).toMatchObject({
      status: 'signedIn',
      me: { personId: 'blas' },
    });
    expect(currentAccessToken()).toBe('acceso-5');
  });

  it('un `Me` que llega después de salir no vuelve a dejar escrito quién era', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    await signOut();
    await updateMe({ ...person('ana'), name: 'Ana Nueva' });
    expect(getSessionState().status).toBe('signedOut');
    const stored = JSON.stringify(
      await Promise.all(
        (await AsyncStorage.getAllKeys()).map((k) => AsyncStorage.getItem(k)),
      ),
    );
    expect(stored).not.toContain('Ana Nueva');
  });

  it('entrar con un enlace mientras se abre la app: gana quien entra, no lo guardado', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    // Se cierra la app y se vuelve a abrir, con un llavero lento.
    __resetSessionForTests();
    const slow = gate<string | null>();
    configureSession({
      refresh: s.refresh,
      logout: s.logout,
      secrets: { ...secrets, get: () => slow.promise },
    });
    const opening = initSession();
    await signIn(tokens(5), person('blas'));
    slow.open('refresco-1');
    await opening;
    expect(getSessionState().me?.personId).toBe('blas');
  });
});

describe('abrir la app', () => {
  it('con quién es pero sin su secreto (o al revés) no se entra a medias', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    __resetSessionForTests();
    configureSession({ ...s, secrets: memorySecretStore() });
    await initSession();
    expect(getSessionState()).toMatchObject({ status: 'signedOut', me: null });
  });

  it('con lo guardado ilegible se pide entrar, no se queda cargando', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    for (const k of await AsyncStorage.getAllKeys())
      await AsyncStorage.setItem(k, '{roto');
    __resetSessionForTests();
    configureSession({ ...s, secrets });
    await initSession();
    expect(getSessionState().status).toBe('signedOut');
  });
});

describe('salir', () => {
  it('sin red también se sale y se borra todo lo de la persona', async () => {
    const s = server();
    s.logout.mockRejectedValue(new ComunicaApiError('network', 'sin red'));
    start(s);
    await signIn(tokens(1), person('ana'));
    await writeDrawer('ana', 'drafts', { a: 1 });
    await expect(signOut()).resolves.toBeUndefined();
    expect(getSessionState().reason).toBe('signedOut');
    expect(await readDrawer('ana', 'drafts')).toBeNull();
    expect(currentAccessToken()).toBeNull();
  });

  it('lo de antes de salir corre con la sesión viva, y si se cuelga se sale igual', async () => {
    jest.useFakeTimers();
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    let tokenThen: string | null = null;
    addBeforeSignOut(async () => {
      tokenThen = currentAccessToken();
      await new Promise(() => {});
    });
    const out = signOut();
    await jest.advanceTimersByTimeAsync(BEFORE_SIGN_OUT_MS - 1);
    expect(getSessionState().status).toBe('signedIn');
    await jest.advanceTimersByTimeAsync(1);
    await out;
    expect(tokenThen).toBe('acceso-1');
    expect(getSessionState().status).toBe('signedOut');
  });

  it('una limpieza que revienta no impide las demás ni salir', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    onSessionEnd(() => {
      throw new Error('uno');
    });
    const ended = jest.fn();
    onSessionEnd(ended);
    addSignOutCleanup(async () => {
      throw new Error('dos');
    });
    const cleaned = jest.fn();
    addSignOutCleanup(cleaned);
    await signOut();
    expect(ended).toHaveBeenCalledTimes(1);
    expect(cleaned).toHaveBeenCalledTimes(1);
    expect(getSessionState().status).toBe('signedOut');
  });

  it('a propósito: no se vuelve a entrar solo con la cuenta de la app hasta que entre ella', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    const marked: boolean[] = [];
    // En cuanto la pantalla de acceso se entera, ya tiene que estar puesto.
    onSessionEnd(() => marked.push(appAccountOptOutMarked()));
    await signOut();
    expect(marked).toEqual([true]);
    await signIn(tokens(5), person('ana'));
    expect(appAccountOptOutMarked()).toBe(false);
  });
});

describe('antes de recargar la app por una actualización', () => {
  it('espera a que el token nuevo quede guardado', async () => {
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    const slow = gate<Tokens>();
    s.refresh.mockReturnValueOnce(slow.promise);
    void getAccessToken(true);
    await settle();
    let done = false;
    const wait = settleSession().then(() => (done = true));
    await settle();
    expect(done).toBe(false);
    slow.open(tokens(2));
    await wait;
    expect(await readRefresh()).toBe('refresco-2');
  });

  it('con un refresco que no contesta, no bloquea la actualización', async () => {
    jest.useFakeTimers();
    const s = server();
    start(s);
    await signIn(tokens(1), person('ana'));
    s.refresh.mockReturnValueOnce(new Promise(() => {}));
    void getAccessToken(true);
    await settle();
    const wait = settleSession(1_000);
    await jest.advanceTimersByTimeAsync(1_000);
    await expect(wait).resolves.toBeUndefined();
  });
});
