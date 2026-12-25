/**
 * `EventAccessContext`: quién ve un evento restringido a los inscritos, de
 * punta a punta en el móvil. La sesión de Comunica, la caché y las
 * suscripciones son las de verdad; solo el servidor es de mentira.
 *
 * Lo que se rompe para la persona si esto falla:
 *   · alguien sin inscripción ve (o sigue viendo) un evento que no le toca;
 *   · con el móvil compartido, el acceso de una ficha vale para la siguiente;
 *   · quien sí está inscrito se queda fuera en un local sin cobertura;
 *   · se le apunta o se le quita de los avisos de un evento sin deber.
 */
import React from 'react';
import { AppState } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onValue } from 'firebase/database';
import {
  EventAccessProvider,
  FOREGROUND_RECHECK_MS,
  useEventAccess,
  useEventAccessContext,
  useIsEventVisible,
} from '@/contexts/EventAccessContext';
import {
  EventSubscriptionsProvider,
  useEventSubscriptions,
} from '@/contexts/EventSubscriptionsContext';
import {
  APP_ACCOUNT_OPT_OUT_KEY,
  __resetSessionForTests,
  configureSession,
  memorySecretStore,
  signIn,
  signOut,
} from '@/services/comunica/session';
import {
  EVENT_ACCESS_CACHE_KEY,
  GRANTED_TTL_MS,
  STALE_IF_ERROR_MS,
} from '@/services/comunica/eventAccess';
import type { Me } from '@/services/comunica/contract';
import type { EventAccessRule } from '@/utils/eventAccess';
import {
  setPendingEventReturnTo,
  takePendingEventReturnTo,
} from '@/utils/eventReturnTo';

const mockApi = { getEventAccess: jest.fn(), appAccount: jest.fn() };
let mockAvailable = true;
let mockEvents: { id: string; access?: EventAccessRule }[] = [];
let mockUser: { uid: string; email: string | null } | null = null;
const mockToast = { show: jest.fn() };
const mockNavigate = jest.fn();

jest.mock('@/services/comunica/index', () => ({
  getComunicaApi: () => mockApi,
  isComunicaApiAvailable: () => mockAvailable,
}));
jest.mock('@/contexts/ActiveEventContext', () => ({
  useActiveMeta: () => ({ events: mockEvents }),
}));
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, loading: false }),
}));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: mockToast }),
}));
jest.mock('expo-router', () => ({
  router: { navigate: (to: unknown) => mockNavigate(to) },
}));
jest.mock('@/utils/firebaseAuth', () => ({
  getFirebaseAuth: () => ({ currentUser: { getIdToken: async () => 'pase' } }),
}));

// La primera salida de sesión carga módulos perezosos: con la caché de Jest
// fría (como en CI) compilarlos se come varios segundos, y no es un cuelgue.
jest.setTimeout(30_000);

const T0 = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
const EV = 'congreso';
const YES = { linked: true, self: true, child: false };
const NO = { linked: true, self: false, child: false };
const CHILD = { linked: true, self: false, child: true };

const rule = (
  mode: EventAccessRule['mode'],
  family = true,
): EventAccessRule => ({ mode, family });
const person = (personId: string) =>
  ({ personId, name: `Ficha ${personId}` }) as unknown as Me;
const tokens = { accessToken: 'a', refreshToken: 'r', expiresIn: 900 };
const answers = (byId: Record<string, typeof YES>) => ({
  generatedAt: '2026-12-09T10:00:00+01:00',
  events: byId,
});
const offline = () => new Error('Network request failed');

let now = T0;
let foreground: (state: string) => void = () => {};

/** Una promesa que se contesta a mano (para mirar mientras está en vuelo). */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <EventSubscriptionsProvider>
    <EventAccessProvider>{children}</EventAccessProvider>
  </EventSubscriptionsProvider>
);

async function mount() {
  return renderHook(
    () => ({
      access: useEventAccess(EV),
      visible: useIsEventVisible()(EV),
      ctx: useEventAccessContext(),
      subs: useEventSubscriptions(),
    }),
    { wrapper },
  );
}

/** Deja pasar lo que esté pendiente (promesas ya resueltas). */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });

const saveGrant = (personId: string, at: number) =>
  AsyncStorage.setItem(
    EVENT_ACCESS_CACHE_KEY,
    JSON.stringify({ [personId]: { [EV]: { ...YES, at } } }),
  );

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  __resetSessionForTests();
  configureSession({
    refresh: async () => tokens,
    logout: async () => undefined as never,
    secrets: memorySecretStore(),
  });
  takePendingEventReturnTo();
  now = T0;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  // Los cortes de red de estos tests se registran: aquí no aportan nada.
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    cb: (s: string) => void,
  ) => {
    foreground = cb;
    return { remove: () => {} };
  }) as never);
  mockAvailable = true;
  mockUser = null;
  mockEvents = [{ id: EV, access: rule('strict') }];
  mockApi.getEventAccess.mockReset().mockResolvedValue(answers({ [EV]: YES }));
  mockApi.appAccount.mockReset().mockRejectedValue(offline());
  (onValue as jest.Mock).mockReset().mockImplementation(() => jest.fn());
});

afterEach(() => jest.restoreAllMocks());

describe('sin eventos restringidos', () => {
  it('todo abierto, y ni se pregunta al servidor ni se mira si es admin', async () => {
    mockEvents = [{ id: EV }, { id: 'otro', access: rule('open') }];
    mockUser = { uid: 'u1', email: 'ana@ejemplo.org' };
    const { result } = await mount();
    await settle();
    expect(result.current.access.state).toBe('open');
    expect(result.current.visible).toBe(true);
    expect(mockApi.getEventAccess).not.toHaveBeenCalled();
    expect(mockApi.appAccount).not.toHaveBeenCalled();
    expect(onValue).not.toHaveBeenCalled();
  });
});

describe('quién entra', () => {
  it('sin sesión de Comunica, el evento invisible no se ve', async () => {
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.access.state).toBe('needs-comunica'),
    );
    expect(result.current.visible).toBe(false);
    expect(mockApi.getEventAccess).not.toHaveBeenCalled();
  });

  it('mientras el servidor no contesta, el evento invisible sigue sin verse', async () => {
    const reply = deferred<unknown>();
    mockApi.getEventAccess.mockReturnValue(reply.promise);
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await settle();
    expect(result.current.access.state).toBe('checking');
    expect(result.current.visible).toBe(false);
    await act(async () => reply.resolve(answers({ [EV]: YES })));
    await waitFor(() => expect(result.current.visible).toBe(true));
    expect(result.current.access.state).toBe('granted');
  });

  it('con la ficha de un hijo inscrito solo se entra si el evento cuenta a la familia', async () => {
    mockEvents = [
      { id: EV, access: rule('strict', false) },
      { id: 'familiar', access: rule('strict', true) },
    ];
    mockApi.getEventAccess.mockResolvedValue(
      answers({ [EV]: CHILD, familiar: CHILD }),
    );
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.access.state).toBe('not-enrolled'),
    );
    expect(result.current.visible).toBe(false);
    expect(result.current.ctx.get('familiar').state).toBe('granted');
  });

  it('un admin de la app lo ve, y si le quitan el permiso deja de verlo al momento', async () => {
    let push: (snap: { val: () => unknown }) => void = () => {};
    (onValue as jest.Mock).mockImplementation((_ref, next) => {
      push = next;
      return jest.fn();
    });
    mockUser = { uid: 'admin', email: null };
    const { result } = await mount();
    await act(async () => push({ val: () => true }));
    expect(result.current.visible).toBe(true);
    expect(result.current.access.adminBypass).toBe(true);
    await act(async () => push({ val: () => null }));
    expect(result.current.visible).toBe(false);
    expect(result.current.access.adminBypass).toBe(false);
  });

  it('sin servidor de Comunica en el bundle no se abre nada', async () => {
    mockAvailable = false;
    mockUser = { uid: 'u1', email: 'ana@ejemplo.org' };
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.access.state).toBe('needs-comunica'),
    );
    expect(result.current.visible).toBe(false);
    expect(mockApi.appAccount).not.toHaveBeenCalled();
  });
});

describe('sin red', () => {
  it('quien ya entró sigue entrando en el local sin cobertura', async () => {
    await saveGrant('p1', T0 - 2 * DAY);
    mockApi.getEventAccess.mockRejectedValue(offline());
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await settle();
    expect(result.current.access.state).toBe('granted');
    expect(result.current.visible).toBe(true);
  });

  it('pasados los 21 días vale solo porque no hay red; pasados 60, ya no', async () => {
    mockApi.getEventAccess.mockRejectedValue(offline());
    await saveGrant('p1', T0 - GRANTED_TTL_MS - DAY);
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(result.current.access.state).toBe('granted'));

    now = T0 - GRANTED_TTL_MS - DAY + STALE_IF_ERROR_MS + 1;
    await act(async () => result.current.ctx.recheck());
    await waitFor(() =>
      expect(result.current.access.state).toBe('unavailable'),
    );
    expect(result.current.visible).toBe(false);
  });

  it('sin nada guardado no se deja pasar: se dice que no se puede comprobar', async () => {
    mockApi.getEventAccess.mockRejectedValue(offline());
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.access.state).toBe('unavailable'),
    );
    expect(result.current.visible).toBe(false);
    // Vuelve la red y pulsa «Reintentar».
    mockApi.getEventAccess.mockResolvedValue(answers({ [EV]: YES }));
    await act(async () => result.current.ctx.recheck());
    await waitFor(() => expect(result.current.access.state).toBe('granted'));
  });
});

describe('perder el acceso', () => {
  it('si se anula la inscripción, lo guardado deja de valer en cuanto contesta el servidor', async () => {
    await saveGrant('p1', T0 - DAY);
    const reply = deferred<unknown>();
    mockApi.getEventAccess.mockReturnValue(reply.promise);
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(result.current.access.state).toBe('granted'));
    await act(async () => reply.resolve(answers({ [EV]: NO })));
    await waitFor(() =>
      expect(result.current.access.state).toBe('not-enrolled'),
    );
    expect(result.current.visible).toBe(false);
  });

  it('con la app abierta se vuelve a mirar al traerla delante, no más de una vez cada 5 min', async () => {
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(result.current.access.state).toBe('granted'));
    mockApi.getEventAccess.mockClear().mockResolvedValue(answers({ [EV]: NO }));

    now += FOREGROUND_RECHECK_MS - 1;
    await act(async () => foreground('active'));
    expect(mockApi.getEventAccess).not.toHaveBeenCalled();

    now += 1;
    await act(async () => foreground('background'));
    expect(mockApi.getEventAccess).not.toHaveBeenCalled();
    await act(async () => foreground('active'));
    await waitFor(() =>
      expect(result.current.access.state).toBe('not-enrolled'),
    );
    expect(result.current.visible).toBe(false);
  });

  it('al salir de Comunica se cierra al momento', async () => {
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(result.current.visible).toBe(true));
    await act(async () => signOut());
    expect(result.current.access.state).toBe('needs-comunica');
    expect(result.current.visible).toBe(false);
    expect(result.current.ctx.personName).toBeNull();
  });
});

describe('cambiar de ficha en el mismo móvil', () => {
  it('el acceso de quien estaba antes no le vale a quien entra después', async () => {
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(result.current.access.state).toBe('granted'));

    const reply = deferred<unknown>();
    mockApi.getEventAccess.mockReturnValue(reply.promise);
    await act(async () => {
      await signOut();
      await signIn(tokens, person('p2'));
    });
    await settle();
    // Aún sin respuesta para la ficha nueva: comprobando, no «concedido».
    expect(result.current.access.state).toBe('checking');
    expect(result.current.visible).toBe(false);
    expect(result.current.ctx.personName).toBe('Ficha p2');

    await act(async () => reply.resolve(answers({ [EV]: NO })));
    await waitFor(() =>
      expect(result.current.access.state).toBe('not-enrolled'),
    );
    expect(await AsyncStorage.getItem(EVENT_ACCESS_CACHE_KEY)).not.toContain(
      'p1',
    );
  });

  it('una respuesta que llega tarde, ya sin sesión, ni abre el evento ni se guarda', async () => {
    const reply = deferred<unknown>();
    mockApi.getEventAccess.mockReturnValue(reply.promise);
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(mockApi.getEventAccess).toHaveBeenCalled());
    await act(async () => signOut());
    await act(async () => reply.resolve(answers({ [EV]: YES })));
    await settle();
    expect(result.current.visible).toBe(false);
    expect(await AsyncStorage.getItem(EVENT_ACCESS_CACHE_KEY)).toBeNull();
  });
});

describe('avisos del evento', () => {
  it('al entrar se apunta a los avisos una vez; si los quita a mano, no se le vuelven a poner', async () => {
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.subs.isSubscribed(EV)).toBe(true),
    );
    await act(async () => result.current.subs.unsubscribe(EV));
    await act(async () => result.current.ctx.recheck());
    await settle();
    expect(result.current.access.state).toBe('granted');
    expect(result.current.subs.isSubscribed(EV)).toBe(false);
  });

  it('quien pierde un evento invisible deja de recibir sus avisos', async () => {
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.subs.isSubscribed(EV)).toBe(true),
    );
    mockApi.getEventAccess.mockResolvedValue(answers({ [EV]: NO }));
    await act(async () => result.current.ctx.recheck());
    await waitFor(() =>
      expect(result.current.subs.isSubscribed(EV)).toBe(false),
    );
  });

  it('también al salir de Comunica, aunque la app se haya cerrado entre medias', async () => {
    await signIn(tokens, person('p1'));
    const first = await mount();
    await waitFor(() =>
      expect(first.result.current.subs.isSubscribed(EV)).toBe(true),
    );
    await settle();
    await first.unmount();
    const { result } = await mount();
    await waitFor(() => expect(result.current.visible).toBe(true));
    expect(result.current.subs.isSubscribed(EV)).toBe(true);
    await act(async () => signOut());
    await waitFor(() =>
      expect(result.current.subs.isSubscribed(EV)).toBe(false),
    );
  });

  it('sin poder comprobarlo (sin red) no se le quitan los avisos', async () => {
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.subs.isSubscribed(EV)).toBe(true),
    );
    await settle();
    now += STALE_IF_ERROR_MS + 1;
    mockApi.getEventAccess.mockRejectedValue(offline());
    await act(async () => result.current.ctx.recheck());
    await waitFor(() =>
      expect(result.current.access.state).toBe('unavailable'),
    );
    expect(result.current.subs.isSubscribed(EV)).toBe(true);
  });

  it('en un evento con aviso (que se ve igual) no se tocan los avisos al no estar inscrito', async () => {
    mockEvents = [{ id: EV, access: rule('notice') }];
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.subs.isSubscribed(EV)).toBe(true),
    );
    mockApi.getEventAccess.mockResolvedValue(answers({ [EV]: NO }));
    await act(async () => result.current.ctx.recheck());
    await waitFor(() =>
      expect(result.current.access.state).toBe('not-enrolled'),
    );
    expect(result.current.visible).toBe(true);
    expect(result.current.subs.isSubscribed(EV)).toBe(true);
  });
});

describe('entrar solo con la cuenta de la app', () => {
  beforeEach(() => {
    mockUser = { uid: 'u1', email: 'ana@ejemplo.org' };
  });

  it('con una sola ficha entra y ve el evento, y se le dice con qué cuenta', async () => {
    mockApi.appAccount.mockResolvedValue({ ...tokens, me: person('p1') });
    const { result } = await mount();
    await waitFor(() => expect(result.current.access.state).toBe('granted'));
    expect(mockToast.show).toHaveBeenCalledWith({
      label: expect.stringContaining('ana@ejemplo.org'),
    });
  });

  it('con varias fichas no entra por nadie: ofrece elegir, y la oferta se va al entrar', async () => {
    const choices = [{ personId: 'p1' }, { personId: 'p2' }];
    mockApi.appAccount.mockResolvedValue({ choose: choices });
    const { result } = await mount();
    await waitFor(() =>
      expect(result.current.ctx.choose).toEqual({ idToken: 'pase', choices }),
    );
    expect(result.current.access.state).toBe('needs-comunica');
    await act(async () => signIn(tokens, person('p2')));
    await waitFor(() => expect(result.current.ctx.choose).toBeNull());
  });

  it('quien ha salido de Comunica a propósito se queda fuera', async () => {
    mockApi.appAccount.mockResolvedValue({ ...tokens, me: person('p1') });
    await signIn(tokens, person('p1'));
    const { result } = await mount();
    await waitFor(() => expect(result.current.visible).toBe(true));
    await act(async () => signOut());
    await settle();
    expect(result.current.access.state).toBe('needs-comunica');
    expect(mockApi.appAccount).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(APP_ACCOUNT_OPT_OUT_KEY)).toBe('1');
  });
});

describe('volver al evento tras entrar', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['Date'] }));
  afterEach(() => jest.useRealTimers());

  it('quien entra en Comunica desde la puerta vuelve al evento', async () => {
    const { result } = await mount();
    await settle();
    expect(result.current.access.state).toBe('needs-comunica');
    setPendingEventReturnTo('/mas/evento?eventId=congreso');
    await act(async () => signIn(tokens, person('p1')));
    await act(async () => jest.runOnlyPendingTimers());
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/mas/evento?eventId=congreso');
  });

  it('abrir la app con la sesión ya puesta no mueve a nadie de pantalla', async () => {
    await AsyncStorage.setItem(
      '@comunica/session-person',
      JSON.stringify(person('p1')),
    );
    const secrets = memorySecretStore();
    await secrets.set('@comunica/refresh', 'r');
    __resetSessionForTests();
    configureSession({
      refresh: async () => tokens,
      logout: async () => undefined as never,
      secrets,
    });
    setPendingEventReturnTo('/mas/evento');
    const { result } = await mount();
    await settle();
    expect(result.current.access.state).toBe('granted');
    await act(async () => jest.runOnlyPendingTimers());
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
