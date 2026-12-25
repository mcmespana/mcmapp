/**
 * Un intercambio del pañuelo, de punta a punta y con dos móviles: las piezas
 * se conservan. Después de cualquier corte, cada pieza la tiene UNA persona,
 * en su móvil y en la nube: ni se duplica ni se pierde.
 *
 * Se monta lo de verdad (colección, intercambio, servicio y subida) contra una
 * base de datos en memoria. Un «móvil» es su almacenamiento: abrir la app es
 * montar los hooks con lo que tenía guardado, y cerrarla, desmontarlos.
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { usePanuelo } from '@/hooks/usePanuelo';
import {
  TRADE_MINE_KEY,
  TRADE_PENDING_KEY,
  usePanueloTrade,
} from '@/hooks/usePanueloTrade';
import {
  TRADE_KEEP_MS,
  TRADE_TIMEOUT_MS,
} from '@/services/panueloTradeService';
import { sanitizeCatalog, sanitizeUserState } from '@/utils/panuelo';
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
jest.mock('@/hooks/useNetworkStatus', () => ({
  __esModule: true,
  default: () => true,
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

type Who = 'ana' | 'luis';
let server: ReturnType<typeof installFakeRtdb>;
let phones: Record<Who, [string, string][]>;

const settle = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

/** Lo guardado ahora mismo en el móvil que está abierto. */
async function snapshot(): Promise<[string, string][]> {
  const keys = await AsyncStorage.getAllKeys();
  return Promise.all(
    keys.map(async (k): Promise<[string, string]> => [
      k,
      (await AsyncStorage.getItem(k)) ?? '',
    ]),
  );
}

async function openApp(who: Who) {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet(phones[who]);
  mockAuth.user = { uid: who, displayName: who };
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
    pieces: () => Object.keys(hook.result.current.panuelo.state.items).sort(),
    do: async (action: (t: typeof hook.result.current.trade) => unknown) => {
      await act(async () => {
        await action(hook.result.current.trade);
      });
      await settle();
    },
    close: async () => {
      phones[who] = await snapshot();
      await hook.unmount();
      await settle();
    },
    /** El sistema mata la app: vale lo que ya estuviera escrito. */
    kill: async () => {
      phones[who] = await snapshot();
      server.cut();
      await hook.unmount();
      await settle();
      server.restore();
    },
  };
}

const inCloud = (who: Who) =>
  Object.keys(
    sanitizeUserState(server.at(`users/${who}/panuelo`)).items,
  ).sort();
/** Lo que tiene alguien al volver a abrir la app con cobertura. */
async function piecesOnReopen(who: Who) {
  const app = await openApp(who);
  await settle();
  const pieces = app.pieces();
  await app.close();
  expect(inCloud(who)).toEqual(pieces);
  return pieces;
}

const pieceAt = (at: number) => ({ at, via: 'code' });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  server = installFakeRtdb();
  phones = { ana: [], luis: [] };
  server.put('users/ana/panuelo', {
    items: { roja: pieceAt(1) },
    layout: { roja: { u: 0, v: 0.3, rot: 0 } },
    layoutAt: 1,
  });
  server.put('users/luis/panuelo', {
    items: { azul: pieceAt(1) },
    layout: { azul: { u: 0, v: 0.3, rot: 0 } },
    layoutAt: 1,
  });
});
afterEach(() => {
  jest.useRealTimers();
});

/** Ana ofrece la roja y cierra la app; Luis propone la azul y la cierra. */
async function proposed() {
  const ana = await openApp('ana');
  await ana.do((t) => t.offer('roja'));
  const code = ana.trade.trade!.code;
  await ana.close();
  const luis = await openApp('luis');
  await luis.do((t) => t.join(code));
  await luis.do((t) => t.answer('azul'));
  expect(luis.trade.phase).toBe('waiting');
  await luis.close();
  return code;
}

async function expectSwapped() {
  expect(await piecesOnReopen('ana')).toEqual(['azul']);
  expect(await piecesOnReopen('luis')).toEqual(['roja']);
  // Y otra vez: reabrir no lo repite.
  expect(await piecesOnReopen('ana')).toEqual(['azul']);
  expect(await piecesOnReopen('luis')).toEqual(['roja']);
}

describe('cada pieza la tiene una sola persona', () => {
  it('cerrando los dos la app entre paso y paso, el cambio llega entero', async () => {
    await proposed();
    const ana = await openApp('ana');
    expect(ana.trade.phase).toBe('reviewing');
    await ana.do((t) => t.accept());
    expect(ana.trade.phase).toBe('done');
    expect(ana.pieces()).toEqual(['azul']);
    await ana.close();
    await expectSwapped();
  });

  it('a Ana la app se le muere nada más aceptar, antes de saberlo', async () => {
    await proposed();
    const ana = await openApp('ana');
    // El servidor lo apunta, pero ni la respuesta ni el aviso le llegan.
    const { onValue } = jest.requireMock('firebase/database');
    onValue.mockImplementation(() => () => {});
    await ana.kill();
    const again = await openApp('ana');
    server.loseNextReply();
    await act(async () => {
      void again.trade.accept();
    });
    await settle();
    expect(again.pieces()).toEqual(['roja']);
    await again.kill();
    server = reinstall(server);
    await expectSwapped();
  });

  it('se pierde la respuesta al aceptar: se aplica al verlo en vivo, una vez', async () => {
    await proposed();
    const ana = await openApp('ana');
    server.loseNextReply();
    await act(async () => {
      void ana.trade.accept();
    });
    await settle(TRADE_TIMEOUT_MS + 1);
    expect(ana.trade.phase).toBe('done');
    expect(ana.pieces()).toEqual(['azul']);
    await ana.close();
    await expectSwapped();
  });

  it('aceptar con dos toques seguidos no da dos piezas ni quita dos', async () => {
    await proposed();
    const ana = await openApp('ana');
    await ana.do((t) => Promise.all([t.accept(), t.accept()]));
    expect(ana.pieces()).toEqual(['azul']);
    await ana.close();
    await expectSwapped();
  });

  it('aceptado, pero la subida de su mitad no llega: al reabrir, la nube se pone al día', async () => {
    await proposed();
    const ana = await openApp('ana');
    const { update } = jest.requireMock('firebase/database');
    update.mockImplementationOnce(async () => {
      throw new Error('network down');
    });
    await ana.do((t) => t.accept());
    expect(ana.pieces()).toEqual(['azul']);
    expect(inCloud('ana')).toEqual(['roja']); // la nube sigue atrás
    await ana.kill();
    await expectSwapped();
  });

  it('Luis abre sin cobertura con el trato ya aceptado: no se olvida, se aplica después', async () => {
    await proposed();
    const ana = await openApp('ana');
    await ana.do((t) => t.accept());
    await ana.close();

    server.cut();
    const luis = await openApp('luis');
    await settle(TRADE_TIMEOUT_MS * 3);
    expect(luis.pieces()).toEqual(['azul']);
    await luis.close();
    server.restore();

    await expectSwapped();
  });

  it('Luis se echa atrás: nadie da ni recibe nada, y Ana ya no puede aceptar', async () => {
    const code = await proposed();
    const luis = await openApp('luis');
    await luis.do((t) => t.cancel());
    expect(luis.trade.phase).toBe('idle');
    await luis.close();
    expect(server.at(`panueloTrades/${code}/status`)).toBe('cancelled');
    expect(await piecesOnReopen('ana')).toEqual(['roja']);
    expect(await piecesOnReopen('luis')).toEqual(['azul']);
  });

  it('a la vez: Ana acepta y Luis cancela un instante después; vale lo aceptado', async () => {
    await proposed();
    const ana = await openApp('ana');
    await ana.do((t) => t.accept());
    await ana.close();
    // El móvil de Luis todavía lo ve propuesto cuando pulsa «Cancelar».
    const { get } = jest.requireMock('firebase/database');
    const luis = await openApp('luis');
    await luis.do((t) => t.cancel());
    expect(get).toHaveBeenCalled();
    await luis.close();
    await expectSwapped();
  });

  it('dos contestan al mismo código: el segundo no se queda sin su pieza', async () => {
    const code = await proposed();
    server.put('users/eva/panuelo', { items: { verde: pieceAt(1) } });
    const eva = await openApp('eva' as Who);
    await eva.do((t) => t.join(code));
    expect(eva.trade.phase).not.toBe('answering');
    await eva.do((t) => t.answer('verde'));
    await eva.close();
    const ana = await openApp('ana');
    await ana.do((t) => t.accept());
    await ana.close();
    await expectSwapped();
    expect(await piecesOnReopen('eva' as Who)).toEqual(['verde']);
  });

  it('un regalo: Ana la da, Luis no pierde la suya', async () => {
    const ana = await openApp('ana');
    await ana.do((t) => t.offer('roja'));
    const code = ana.trade.trade!.code;
    await ana.close();
    const luis = await openApp('luis');
    await luis.do((t) => t.join(code));
    await luis.do((t) => t.answer(null));
    await luis.close();
    const back = await openApp('ana');
    await back.do((t) => t.accept());
    expect(back.trade.received).toBeNull();
    await back.close();
    expect(await piecesOnReopen('ana')).toEqual([]);
    expect(await piecesOnReopen('luis')).toEqual(['azul', 'roja']);
  });

  it('Ana ya no tiene lo que ofreció: no hay trato y Luis conserva lo suyo', async () => {
    const code = await proposed();
    // Desde el Panel se la han retirado (o la dio con otro aparato).
    server.put('users/ana/panuelo', {
      gone: { roja: NOW },
      layoutAt: NOW,
    });
    const ana = await openApp('ana');
    await ana.do((t) => t.accept());
    expect(ana.trade.phase).toBe('error');
    await ana.close();
    expect(server.at(`panueloTrades/${code}/status`)).toBe('cancelled');
    expect(await piecesOnReopen('ana')).toEqual([]);
    expect(await piecesOnReopen('luis')).toEqual(['azul']);
  });
});

describe('caducidad y limpieza', () => {
  it('pasados los diez minutos ya no se puede aceptar: cada cual con lo suyo', async () => {
    await proposed();
    const ana = await openApp('ana');
    jest.setSystemTime(NOW + TRADE_TTL_MS + 5000);
    await ana.do((t) => t.accept());
    expect(ana.trade.phase).toBe('error');
    await ana.close();
    expect(await piecesOnReopen('ana')).toEqual(['roja']);
    expect(await piecesOnReopen('luis')).toEqual(['azul']);
  });

  it('lo aceptado se guarda un día para quien no lo ha recogido; luego se borra', async () => {
    const code = await proposed();
    const ana = await openApp('ana');
    await ana.do((t) => t.accept());
    await ana.close();

    // Ana vuelve a abrir a las pocas horas: Luis aún no lo ha recogido.
    jest.setSystemTime(NOW + TRADE_KEEP_MS / 2);
    await piecesOnReopen('ana');
    expect(server.at(`panueloTrades/${code}/status`)).toBe('accepted');
    expect(await piecesOnReopen('luis')).toEqual(['roja']);

    jest.setSystemTime(NOW + TRADE_TTL_MS + TRADE_KEEP_MS + 5000);
    const later = await openApp('ana');
    expect(server.at(`panueloTrades/${code}`)).toBeUndefined();
    expect(await AsyncStorage.getItem(TRADE_MINE_KEY)).toBeNull();
    await later.close();
  });

  it('sin cobertura no se olvida de limpiar: lo intenta otro día', async () => {
    const ana = await openApp('ana');
    await ana.do((t) => t.offer('roja'));
    const code = ana.trade.trade!.code;
    await ana.close();
    jest.setSystemTime(NOW + TRADE_TTL_MS + 5000);
    server.cut();
    const offline = await openApp('ana');
    await settle(TRADE_TIMEOUT_MS * 4);
    expect(await AsyncStorage.getItem(TRADE_MINE_KEY)).toContain(code);
    await offline.close();
    server.restore();
    await (await openApp('ana')).close();
    expect(server.at(`panueloTrades/${code}`)).toBeUndefined();
  });

  it('lo guardado a medio escribir no rompe el pañuelo', async () => {
    phones.ana = [
      [TRADE_PENDING_KEY, '{"code":"AB'],
      [TRADE_MINE_KEY, '[null,{"code":"zz"},7]'],
    ];
    const ana = await openApp('ana');
    expect(ana.pieces()).toEqual(['roja']);
    await ana.do((t) => t.offer('roja'));
    expect(ana.trade.phase).toBe('offering');
  });
});
