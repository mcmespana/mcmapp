/**
 * Piezas del pañuelo que se perdían. Se monta lo de verdad —colección, intercambio, servicio y subida—
 * contra una base de datos en memoria. Cada MÓVIL tiene su almacenamiento, y
 * en un mismo móvil pueden entrar varias cuentas.
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { usePanuelo } from '@/hooks/usePanuelo';
import { TRADE_PENDING_KEY, usePanueloTrade } from '@/hooks/usePanueloTrade';
import { TRADE_TIMEOUT_MS } from '@/services/panueloTradeService';
import { sanitizeCatalog } from '@/utils/panuelo';
import { TRADE_TTL_MS } from '@/utils/panueloTrade';
import { installFakeRtdb } from './helpers/fakeRtdb';

const mockAuth: { user: { uid: string; displayName: string } | null } = {
  user: null,
};
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockAuth.user }),
}));
const mockCatalog: { data: unknown } = { data: null };
jest.mock('@/hooks/useFirebaseData', () => ({
  useFirebaseData: () => ({ data: mockCatalog.data }),
}));
const mockNet: { online: boolean } = { online: true };
jest.mock('@/hooks/useNetworkStatus', () => ({
  __esModule: true,
  default: () => mockNet.online,
}));
jest.mock('@/utils/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('@/utils/logger', () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() },
}));

const NOW = Date.UTC(2026, 11, 1, 10, 0, 0);
mockCatalog.data = sanitizeCatalog({
  roja: { kind: 'pulsera', name: 'Roja', look: { colors: ['#f00'] } },
  azul: { kind: 'pulsera', name: 'Azul', look: { colors: ['#00f'] } },
  verde: { kind: 'pulsera', name: 'Verde', look: { colors: ['#0f0'] } },
});

type Who = 'ana' | 'luis' | 'eva';
let server: ReturnType<typeof installFakeRtdb>;
let phones: Record<string, [string, string][]>;

const settle = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const login = (who: Who | null) => {
  mockAuth.user = who ? { uid: who, displayName: who } : null;
};

/** Abre el pañuelo en un móvil (por defecto, el de esa persona). */
async function openApp(who: Who | null, phone: string = who ?? 'nadie') {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet(phones[phone] ?? []);
  login(who);
  const hook = await renderHook(() => {
    const panuelo = usePanuelo();
    const trade = usePanueloTrade({
      ready: panuelo.ready,
      catalog: panuelo.catalog,
      state: panuelo.state,
      applyTradeHalf: panuelo.applyTradeHalf,
    });
    return { panuelo, trade };
  });
  await settle();
  return {
    get trade() {
      return hook.result.current.trade;
    },
    get panuelo() {
      return hook.result.current.panuelo;
    },
    pieces: () => Object.keys(hook.result.current.panuelo.state.items).sort(),
    do: async (action: (t: typeof hook.result.current.trade) => unknown) => {
      await act(async () => {
        await action(hook.result.current.trade);
      });
      await settle();
    },
    /** Pulsa algo cuya respuesta se pierde, y espera a que se rinda. */
    doLosingReply: async (
      action: (t: typeof hook.result.current.trade) => unknown,
    ) => {
      server.loseNextReply();
      await act(async () => {
        void action(hook.result.current.trade);
      });
      await settle(TRADE_TIMEOUT_MS + 1);
    },
    rerender: async () => {
      await hook.rerender({});
      await settle();
    },
    close: async () => {
      const keys = await AsyncStorage.getAllKeys();
      phones[phone] = await Promise.all(
        keys.map(async (k): Promise<[string, string]> => [
          k,
          (await AsyncStorage.getItem(k)) ?? '',
        ]),
      );
      await hook.unmount();
      await settle();
    },
  };
}

async function piecesOnReopen(who: Who, phone?: string) {
  const app = await openApp(who, phone);
  await settle();
  const pieces = app.pieces();
  await app.close();
  return pieces;
}
const cloudPieces = (who: Who) =>
  Object.keys((server.at(`users/${who}/panuelo/items`) as object) ?? {}).sort();

const piece = (id: string) => ({
  items: { [id]: { at: 1, via: 'code' } },
  layout: { [id]: { u: 0, v: 0.3, rot: 0 } },
  layoutAt: 1,
});

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  mockNet.online = true;
  server = installFakeRtdb();
  phones = {};
  server.put('users/ana/panuelo', piece('roja'));
  server.put('users/luis/panuelo', piece('azul'));
  server.put('users/eva/panuelo', piece('verde'));
});
afterEach(() => {
  jest.useRealTimers();
});

/** Alguien ofrece una pieza desde su móvil y lo cierra. */
async function offers(who: Who, itemId: string) {
  const app = await openApp(who);
  await app.do((t) => t.offer(itemId));
  const code = app.trade.trade!.code;
  await app.close();
  return code;
}
async function accepts(who: Who) {
  const app = await openApp(who);
  expect(app.trade.phase).toBe('reviewing');
  await app.do((t) => t.accept());
  expect(app.trade.phase).toBe('done');
  await app.close();
}

describe('se pierde la respuesta al proponer', () => {
  it('Luis cierra la app sin saber que llegó, Ana acepta: al volver, recibe su pieza', async () => {
    const code = await offers('ana', 'roja');
    const luis = await openApp('luis');
    await luis.do((t) => t.join(code));
    server.muteListeners();
    await luis.doLosingReply((t) => t.answer('azul'));
    expect(luis.trade.message).toMatch(/Sin conexión/);
    await luis.do((t) => t.close());
    await luis.close();
    await accepts('ana');
    expect(await piecesOnReopen('ana')).toEqual(['azul']);
    expect(await piecesOnReopen('luis')).toEqual(['roja']);
  });

  it('si vuelve a pulsar, ve que su propuesta llegó, y no que «otra persona ha contestado»', async () => {
    const code = await offers('ana', 'roja');
    const luis = await openApp('luis');
    await luis.do((t) => t.join(code));
    server.muteListeners();
    await luis.doLosingReply((t) => t.answer('azul'));
    await luis.do((t) => t.answer('azul'));
    expect(luis.trade.message).toBeNull();
    expect(luis.trade.phase).toBe('waiting');
    await luis.close();
    await accepts('ana');
    expect(await piecesOnReopen('luis')).toEqual(['roja']);
  });

  it('si la propuesta no se admite, no queda nada apuntado', async () => {
    const code = await offers('ana', 'roja');
    const luis = await openApp('luis');
    await luis.do((t) => t.join(code));
    server.put(`panueloTrades/${code}/status`, 'cancelled');
    await luis.do((t) => t.answer('azul'));
    expect(luis.trade.phase).toBe('error');
    expect(await AsyncStorage.getItem(TRADE_PENDING_KEY)).toBeNull();
    await luis.close();
  });
});

describe('un intercambio aceptado que aún no se ha recogido', () => {
  /** Luis propone, cierra, y Ana acepta: a Luis le deben la roja. */
  async function owedToLuis(phone = 'luis') {
    const code = await offers('ana', 'roja');
    const luis = await openApp('luis', phone);
    await luis.do((t) => t.join(code));
    await luis.do((t) => t.answer('azul'));
    await luis.close();
    await accepts('ana');
  }

  it('no se pierde por ofrecer otra pieza antes de recogerlo', async () => {
    server.put('users/luis/panuelo/items/verde', { at: 1, via: 'code' });
    await owedToLuis();
    server.cut();
    const luis = await openApp('luis');
    await settle(TRADE_TIMEOUT_MS * 3);
    server.restore();
    await luis.do((t) => t.offer('verde'));
    expect(luis.trade.phase).toBe('offering');
    await luis.close();
    expect(await piecesOnReopen('luis')).toEqual(['roja', 'verde']);
    // Y el que acababa de abrir sigue ahí.
    const back = await openApp('luis');
    expect(back.trade.phase).toBe('offering');
    await back.close();
  });

  it('se recoge en cuanto vuelve la red, sin tener que cerrar y abrir', async () => {
    await owedToLuis();
    server.cut();
    mockNet.online = false;
    const luis = await openApp('luis');
    await settle(TRADE_TIMEOUT_MS * 3);
    expect(luis.pieces()).toEqual(['azul']);
    server.restore();
    mockNet.online = true;
    await luis.rerender();
    await settle();
    expect(luis.pieces()).toEqual(['roja']);
    await luis.close();
  });

  it('Ana acepta y la respuesta se pierde; cierra ya caducado: al volver, recibe la suya', async () => {
    const code = await offers('ana', 'roja');
    const luis = await openApp('luis');
    await luis.do((t) => t.join(code));
    await luis.do((t) => t.answer('azul'));
    await luis.close();
    const ana = await openApp('ana');
    server.muteListeners();
    await ana.doLosingReply((t) => t.accept());
    await settle(TRADE_TTL_MS);
    await ana.do((t) => t.close());
    await ana.close();
    expect(await piecesOnReopen('luis')).toEqual(['roja']);
    expect(await piecesOnReopen('ana')).toEqual(['azul']);
  });
});
