/**
 * Eventos restringidos: la llamada al servidor, su caché en el móvil
 * (21 días / 10 min / stale-if-error 60 días) y la entrada automática en
 * Comunica con todas sus condiciones (PLAN_EVENTOS_RESTRINGIDOS §2.4-2.5).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockApi = {
  getEventAccess: jest.fn(),
  appAccount: jest.fn(),
};
let mockSession: {
  status: 'loading' | 'signedOut' | 'signedIn';
  me: { personId: string; name: string } | null;
} = { status: 'signedIn', me: { personId: 'p1', name: 'Ana' } };
const mockSignIn = jest.fn(async (_t: unknown, me: never) => {
  mockSession = { status: 'signedIn', me };
});

jest.mock('@/services/comunica/index', () => ({
  getComunicaApi: () => mockApi,
  isComunicaApiAvailable: () => true,
}));
jest.mock('@/services/comunica/session', () => ({
  APP_ACCOUNT_OPT_OUT_KEY: 'comunica.appAccount.optOut',
  appAccountOptOutMarked: () => false,
  getSessionState: () => mockSession,
  initSession: async () => {},
  onSessionEnd: () => () => {},
  signIn: (t: unknown, me: never) => mockSignIn(t, me),
}));
jest.mock('@/utils/firebaseAuth', () => ({
  getFirebaseAuth: () => ({
    currentUser: { getIdToken: async () => 'pase' },
  }),
}));

import {
  DENIED_TTL_MS,
  EVENT_ACCESS_CACHE_KEY,
  GRANTED_TTL_MS,
  STALE_IF_ERROR_MS,
  clearEventAccessCache,
  fetchEventAccess,
  readCachedEventAccess,
  validCachedAnswer,
} from '@/services/comunica/eventAccess';
import {
  AUTO_ENTER_AFTER_NO_MATCH_MS,
  AUTO_ENTER_EVERY_MS,
  AUTO_ENTER_LAST_TRY_KEY,
  autoEnterDue,
  autoEnterForRestrictedEvent,
} from '@/services/comunica/appAccount';
import { ComunicaApiError } from '@/services/comunica/client';

const T0 = 1_800_000_000_000;
const yes = { linked: true, self: true, child: false };
const no = { linked: true, self: false, child: false };

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockSession = { status: 'signedIn', me: { personId: 'p1', name: 'Ana' } };
});

describe('validCachedAnswer', () => {
  it('concedido: 21 días; con la red caída, 60', () => {
    const e = { ...yes, at: T0 };
    expect(validCachedAnswer(e, true, T0 + GRANTED_TTL_MS)).toEqual(yes);
    expect(validCachedAnswer(e, true, T0 + GRANTED_TTL_MS + 1)).toBeNull();
    expect(validCachedAnswer(e, true, T0 + STALE_IF_ERROR_MS, true)).toEqual(
      yes,
    );
    expect(
      validCachedAnswer(e, true, T0 + STALE_IF_ERROR_MS + 1, true),
    ).toBeNull();
  });

  it('no concedido: 10 minutos, y nunca como stale-if-error', () => {
    const e = { ...no, at: T0 };
    expect(validCachedAnswer(e, true, T0 + DENIED_TTL_MS)).toEqual(no);
    expect(validCachedAnswer(e, true, T0 + DENIED_TTL_MS + 1)).toBeNull();
    expect(validCachedAnswer(e, true, T0 + 1000, true)).toBeNull();
  });

  it('un hijo cuenta como concedido solo con family', () => {
    const e = { linked: true, self: false, child: true, at: T0 };
    expect(validCachedAnswer(e, true, T0 + DENIED_TTL_MS + 1)).not.toBeNull();
    expect(validCachedAnswer(e, false, T0 + DENIED_TTL_MS + 1)).toBeNull();
  });

  it('ignora basura', () => {
    expect(validCachedAnswer({ at: 'x' }, true, T0)).toBeNull();
    expect(validCachedAnswer(null, true, T0)).toBeNull();
  });
});

describe('fetchEventAccess', () => {
  it('pregunta, contesta y guarda por persona', async () => {
    mockApi.getEventAccess.mockResolvedValue({
      generatedAt: '2026-12-09T10:00:00+01:00',
      events: { congreso: yes },
    });
    const r = await fetchEventAccess({ congreso: true, otro: true }, () => T0);
    expect(mockApi.getEventAccess).toHaveBeenCalledWith(['congreso', 'otro']);
    expect(r).toEqual({
      kind: 'ok',
      // El que no devuelve el servidor, como no enlazado.
      answers: {
        congreso: yes,
        otro: { linked: false, self: false, child: false },
      },
    });
    expect(
      await readCachedEventAccess('p1', { congreso: true }, T0 + 1000),
    ).toEqual({ congreso: yes });
    // Otra persona no ve nada de p1.
    expect(await readCachedEventAccess('p2', { congreso: true }, T0)).toEqual(
      {},
    );
  });

  it('sin sesión no pregunta', async () => {
    mockSession = { status: 'signedOut', me: null };
    expect(await fetchEventAccess({ congreso: true })).toEqual({
      kind: 'signedOut',
    });
    expect(mockApi.getEventAccess).not.toHaveBeenCalled();
  });

  it('red caída: vale el concedido de hasta 60 días (stale-if-error)', async () => {
    await AsyncStorage.setItem(
      EVENT_ACCESS_CACHE_KEY,
      JSON.stringify({
        p1: { congreso: { ...yes, at: T0 }, otro: { ...no, at: T0 } },
      }),
    );
    mockApi.getEventAccess.mockRejectedValue(
      new ComunicaApiError('crm_unavailable', 'x', 503, 'switched_off'),
    );
    const r = await fetchEventAccess(
      { congreso: true, otro: true },
      () => T0 + 30 * 24 * 3600 * 1000,
    );
    expect(r).toEqual({ kind: 'error', answers: { congreso: yes } });
  });

  it('parte las peticiones de 10 en 10', async () => {
    mockApi.getEventAccess.mockImplementation(async (ids: string[]) => ({
      generatedAt: '2026-12-09T10:00:00+01:00',
      events: Object.fromEntries(ids.map((i) => [i, yes])),
    }));
    const fams = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`e${i}`, true]),
    );
    await fetchEventAccess(fams);
    expect(mockApi.getEventAccess).toHaveBeenCalledTimes(2);
    expect(mockApi.getEventAccess.mock.calls[0][0]).toHaveLength(10);
  });

  it('se borra al salir', async () => {
    await AsyncStorage.setItem(EVENT_ACCESS_CACHE_KEY, '{}');
    await clearEventAccessCache();
    expect(await AsyncStorage.getItem(EVENT_ACCESS_CACHE_KEY)).toBeNull();
  });
});

describe('autoEnterForRestrictedEvent', () => {
  const ME = { personId: 'p9', name: 'Ana' };
  const ready = {
    accessToken: 'a',
    refreshToken: 'r',
    expiresIn: 900,
    me: ME,
  };

  beforeEach(() => {
    mockSession = { status: 'signedOut', me: null };
  });

  it('una ficha: entra sola y apunta el intento', async () => {
    mockApi.appAccount.mockResolvedValue(ready);
    const r = await autoEnterForRestrictedEvent({
      hasRestrictedEvent: true,
      email: 'ana@gmail.com',
      now: T0,
    });
    expect(r).toEqual({ kind: 'entered', me: ME });
    expect(mockSignIn).toHaveBeenCalled();
    expect(
      JSON.parse((await AsyncStorage.getItem(AUTO_ENTER_LAST_TRY_KEY))!),
    ).toEqual({ at: T0, noMatch: false });
  });

  it('varias fichas: devuelve las opciones, no entra', async () => {
    mockApi.appAccount.mockResolvedValue({
      choose: [{ personId: 'a', name: 'A' }],
    });
    const r = await autoEnterForRestrictedEvent({
      hasRestrictedEvent: true,
      email: 'ana@gmail.com',
    });
    expect(r.kind).toBe('choose');
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it.each([
    ['sin evento restringido', { hasRestrictedEvent: false, email: 'a@b.es' }],
    ['sin cuenta', { hasRestrictedEvent: true, email: null }],
    [
      'correo oculto de Apple',
      { hasRestrictedEvent: true, email: 'x@privaterelay.appleid.com' },
    ],
  ])('no lo intenta: %s', async (_n, opts) => {
    const r = await autoEnterForRestrictedEvent(opts);
    expect(r.kind).toBe('skipped');
    expect(mockApi.appAccount).not.toHaveBeenCalled();
  });

  it('no lo intenta con sesión abierta', async () => {
    mockSession = { status: 'signedIn', me: ME };
    const r = await autoEnterForRestrictedEvent({
      hasRestrictedEvent: true,
      email: 'ana@gmail.com',
    });
    expect(r).toEqual({ kind: 'skipped', why: 'session' });
  });

  it('respeta a quien salió a propósito', async () => {
    await AsyncStorage.setItem('comunica.appAccount.optOut', '1');
    const r = await autoEnterForRestrictedEvent({
      hasRestrictedEvent: true,
      email: 'ana@gmail.com',
    });
    expect(r).toEqual({ kind: 'skipped', why: 'opt_out' });
    expect(mockApi.appAccount).not.toHaveBeenCalled();
  });

  it('como mucho cada 6 h; tras no_match, cada 24 h', async () => {
    expect(autoEnterDue(null, T0)).toBe(true);
    expect(autoEnterDue({ at: T0 }, T0 + AUTO_ENTER_EVERY_MS - 1)).toBe(false);
    expect(autoEnterDue({ at: T0 }, T0 + AUTO_ENTER_EVERY_MS)).toBe(true);
    expect(
      autoEnterDue({ at: T0, noMatch: true }, T0 + AUTO_ENTER_EVERY_MS),
    ).toBe(false);
    expect(
      autoEnterDue(
        { at: T0, noMatch: true },
        T0 + AUTO_ENTER_AFTER_NO_MATCH_MS,
      ),
    ).toBe(true);

    mockApi.appAccount.mockRejectedValue(
      new ComunicaApiError('validation', 'x', 422, 'no_match'),
    );
    const first = await autoEnterForRestrictedEvent({
      hasRestrictedEvent: true,
      email: 'ana@gmail.com',
      now: T0,
    });
    expect(first).toEqual({ kind: 'nothing', check: 'no_match' });
    const again = await autoEnterForRestrictedEvent({
      hasRestrictedEvent: true,
      email: 'ana@gmail.com',
      now: T0 + AUTO_ENTER_EVERY_MS,
    });
    expect(again).toEqual({ kind: 'skipped', why: 'too_soon' });
    expect(mockApi.appAccount).toHaveBeenCalledTimes(1);
  });
});
