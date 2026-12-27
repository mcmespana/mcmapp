/**
 * El check-in de un evento por dentro (`useCheckin`, `useCheckinPolling`): lo
 * que se marca en la puerta sin cobertura sube con lo ÚLTIMO de cada persona,
 * el cobro lleva su importe, deshacer devuelve a cada uno a su habitación y el
 * sondeo no pisa lo que se acaba de marcar. Si falla, en la puerta de un
 * campamento se da por llegado a quien no está o se pierde un cobro.
 */
import React from 'react';
import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import {
  CHECKIN_POLL_MS,
  MANAGED_KEYS,
  useCheckin,
  useCheckinPolling,
} from '@/hooks/comunica/managedEvents';
import { ComunicaApiError } from '@/services/comunica/client';
import type { ManagedEventDetail } from '@/services/comunica/contract';
import {
  createOutbox,
  type Outbox,
  type OutboxEntry,
} from '@/services/comunica/outbox';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';
import {
  CHECKIN_KIND,
  CHECKIN_NOTE_KIND,
  CHECKIN_PAY_KIND,
  CHECKIN_ROOM_KIND,
} from '@/utils/comunica/checkin';

let mockOutbox: Outbox | null = null;
let mockOnline = true;
const mockGetCheckins = jest.fn();
jest.mock('@/components/comunica/comun/ComunicaAreaProvider', () => ({
  useArea: () => ({ outbox: mockOutbox }),
}));
jest.mock('@/hooks/comunica/useMe', () => ({
  useMe: () => ({ me: { name: 'Puerta' } }),
}));
jest.mock('@/hooks/useNetworkStatus', () => ({
  __esModule: true,
  default: () => mockOnline,
}));
jest.mock('@/services/comunica', () => ({
  getComunicaApi: () => ({ getManagedCheckins: mockGetCheckins }),
}));

const EVENT = 'ev-1';
const T0 = '2026-11-14T10:00:00Z';

/** Solo lo que lee el check-in: tres inscritos, con y sin habitación. */
const detail = (over: Partial<ManagedEventDetail> = {}) =>
  ({
    generatedAt: T0,
    since: T0,
    event: { id: EVENT, name: 'Campamento' },
    registrations: ['ana', 'berta', 'carlos'].map((registrationId) => ({
      registrationId,
    })),
    checkins: [
      { registrationId: 'ana', roomId: 'h1', updatedAt: T0 },
      { registrationId: 'berta', roomId: 'h2', updatedAt: T0 },
    ],
    ...over,
  }) as unknown as ManagedEventDetail;

let sent: OutboxEntry[];
let offline: boolean;
let reject: string | null;

const KINDS = [
  CHECKIN_KIND,
  CHECKIN_NOTE_KIND,
  CHECKIN_PAY_KIND,
  CHECKIN_ROOM_KIND,
];

beforeEach(() => {
  setStorageBackend(memoryBackend());
  sent = [];
  offline = true;
  reject = null;
  mockOnline = true;
  const handler = async (e: OutboxEntry) => {
    if (offline) throw new ComunicaApiError('network', 'sin red');
    if (reject === e.kind) throw new ComunicaApiError('forbidden', 'no', 403);
    sent.push({ ...e });
    return {};
  };
  mockOutbox = createOutbox({
    personId: 'p1',
    schedule: () => undefined,
    handlers: Object.fromEntries(KINDS.map((k) => [k, handler])),
  });
});

const mount = async (eventId = EVENT, d = detail()) => {
  const { result } = await renderHook(() => useCheckin(eventId, d));
  return result;
};
/** Vuelve la cobertura y sube todo lo que esperaba. */
const reconnect = () =>
  act(async () => {
    offline = false;
    await mockOutbox!.wake();
  });
const payloads = (kind: string) =>
  sent.filter((e) => e.kind === kind).map((e) => e.payload);

describe('marcar en la puerta sin cobertura', () => {
  it('se ve al momento, con la firma de quien marca, y sigue en la cola', async () => {
    const r = await mount();
    await act(async () => void (await r.current.mark(['ana'], 'in')));
    expect(r.current.effective.get('ana')).toMatchObject({
      status: 'in',
      arrivedBy: 'Puerta',
      queued: true,
      roomId: 'h1',
    });
    expect(r.current.effective.get('berta')?.status).toBe('pending');
    expect(r.current.unsent).toBe(1);
  });

  it('marcar y corregir a una persona de una tanda: cada una sube UNA vez y con lo último', async () => {
    const r = await mount();
    await act(
      async () => void (await r.current.mark(['ana', 'berta', 'carlos'], 'in')),
    );
    await act(async () => void (await r.current.mark(['berta'], 'absent')));
    expect(r.current.effective.get('berta')?.status).toBe('absent');
    expect(r.current.effective.get('ana')?.status).toBe('in');
    await reconnect();
    const ops = payloads(CHECKIN_KIND).flatMap((p) => {
      const b = p as { registrationIds: string[]; to: string };
      return b.registrationIds.map((id) => `${id}:${b.to}`);
    });
    expect(ops.sort()).toEqual(['ana:in', 'berta:absent', 'carlos:in']);
    expect(r.current.unsent).toBe(0);
  });

  it('la llegada sube con la hora en que se marcó, no con la de cuando volvió la red', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-14T16:00:00Z') });
    const r = await mount();
    await act(async () => void (await r.current.mark(['ana'], 'in')));
    jest.setSystemTime(new Date('2026-11-14T19:30:00Z'));
    await reconnect();
    expect(payloads(CHECKIN_KIND)).toEqual([
      { registrationIds: ['ana'], to: 'in', at: '2026-11-14T16:00:00Z' },
    ]);
    jest.useRealTimers();
  });

  it('corregir la nota deja solo la última y no se lleva la llegada', async () => {
    const r = await mount();
    await act(async () => void (await r.current.mark(['ana'], 'in')));
    await act(async () => void (await r.current.setNote('ana', 'primera')));
    await act(async () => void (await r.current.setNote('ana', ' segunda ')));
    expect(r.current.effective.get('ana')).toMatchObject({
      status: 'in',
      note: 'segunda',
    });
    await reconnect();
    expect(payloads(CHECKIN_NOTE_KIND)).toEqual([
      { registrationId: 'ana', note: 'segunda' },
    ]);
    expect(payloads(CHECKIN_KIND)).toHaveLength(1);
  });

  it('lo de un evento no se ve ni se toca desde otro', async () => {
    const one = await mount();
    await act(async () => void (await one.current.mark(['ana'], 'in')));
    const two = await mount('ev-2');
    expect(two.current.effective.get('ana')?.status).toBe('pending');
    await act(async () => void (await two.current.mark(['ana'], 'absent')));
    await reconnect();
    expect(
      sent.map((e) => [e.meta.eventId, (e.payload as { to: string }).to]),
    ).toEqual([
      [EVENT, 'in'],
      ['ev-2', 'absent'],
    ]);
  });

  it('sin la cola preparada o sin nadie elegido no dice que lo ha apuntado', async () => {
    const r = await mount();
    await act(async () => expect(await r.current.mark([], 'in')).toBe(false));
    mockOutbox = null;
    const none = await mount();
    await act(async () => {
      expect(await none.current.mark(['ana'], 'in')).toBe(false);
      expect(await none.current.setNote('ana', 'x')).toBe(false);
      expect(await none.current.setPay('ana', 'cash', 20)).toBe(false);
      expect(await none.current.setRoom(['ana'], 'h9')).toBeNull();
    });
  });
});

describe('el cobro en la puerta', () => {
  it('«Llega» que cobra: el importe tal cual y la llegada, los dos', async () => {
    const r = await mount();
    await act(
      async () => void (await r.current.setPay('ana', 'cash', 12.5, true)),
    );
    expect(r.current.effective.get('ana')).toMatchObject({
      status: 'in',
      door: { pay: 'cash', amount: 12.5 },
    });
    await reconnect();
    expect(payloads(CHECKIN_PAY_KIND)).toEqual([
      { registrationId: 'ana', pay: 'cash', amount: 12.5 },
    ]);
    expect(payloads(CHECKIN_KIND)).toMatchObject([
      { registrationIds: ['ana'], to: 'in' },
    ]);
  });

  it('entrar sin pagar no lleva importe (no suma a la caja) y cobrar sin llegar no marca la llegada', async () => {
    const r = await mount();
    await act(async () => void (await r.current.setPay('ana', 'unpaid', 20)));
    await act(async () => void (await r.current.setPay('berta', 'cash', 20)));
    await reconnect();
    expect(payloads(CHECKIN_PAY_KIND)).toEqual([
      { registrationId: 'ana', pay: 'unpaid' },
      { registrationId: 'berta', pay: 'cash', amount: 20 },
    ]);
    expect(payloads(CHECKIN_KIND)).toEqual([]);
  });

  it('quitar un cobro apuntado por error: sube solo la corrección', async () => {
    const r = await mount();
    await act(async () => void (await r.current.setPay('ana', 'cash', 20)));
    await act(async () => void (await r.current.setPay('ana', null)));
    expect(r.current.effective.get('ana')?.door).toBeUndefined();
    await reconnect();
    expect(payloads(CHECKIN_PAY_KIND)).toEqual([
      { registrationId: 'ana', pay: null },
    ]);
  });
});

describe('las habitaciones', () => {
  it('«Deshacer» devuelve a cada uno a la SUYA (y a quien no tenía, a ninguna)', async () => {
    const r = await mount();
    let undo: (() => Promise<void>) | null = null;
    await act(async () => {
      undo = await r.current.setRoom(['ana', 'berta', 'carlos'], 'h9');
    });
    expect(r.current.effective.get('carlos')?.roomId).toBe('h9');
    await act(async () => undo!());
    expect(
      ['ana', 'berta', 'carlos'].map(
        (id) => r.current.effective.get(id)?.roomId,
      ),
    ).toEqual(['h1', 'h2', undefined]);
    await reconnect();
    const ops = payloads(CHECKIN_ROOM_KIND).flatMap((p) => {
      const b = p as { registrationIds: string[]; roomId: string | null };
      return b.registrationIds.map((id) => `${id}:${b.roomId}`);
    });
    expect(ops.sort()).toEqual(['ana:h1', 'berta:h2', 'carlos:null']);
  });

  it('«Deshacer» también vale si ya se ha salido de la pantalla (el aviso sigue a la vista)', async () => {
    const { result, unmount } = await renderHook(() =>
      useCheckin(EVENT, detail()),
    );
    let undo: (() => Promise<void>) | null = null;
    await act(async () => {
      undo = await result.current.setRoom(['ana', 'berta', 'carlos'], 'h9');
    });
    await act(async () => void (await unmount()));
    await act(async () => undo!());
    await reconnect();
    // Lo que queda en el servidor: la última habitación que subió de cada uno.
    const last = new Map<string, string | null>();
    for (const p of payloads(CHECKIN_ROOM_KIND)) {
      const b = p as { registrationIds: string[]; roomId: string | null };
      for (const id of b.registrationIds) last.set(id, b.roomId);
    }
    expect(Object.fromEntries(last)).toEqual({
      ana: 'h1',
      berta: 'h2',
      carlos: null,
    });
  });
});

describe('lo que el servidor rechaza', () => {
  it('no se pinta como hecho, se cuenta aparte y «Descartar» no toca lo demás', async () => {
    reject = CHECKIN_PAY_KIND;
    offline = false;
    const r = await mount();
    await act(async () => {
      await r.current.setPay('ana', 'cash', 20);
      await mockOutbox!.flush();
    });
    expect(r.current.effective.get('ana')?.door).toBeUndefined();
    expect(r.current.rejected).toHaveLength(1);
    offline = true;
    await act(async () => void (await r.current.mark(['berta'], 'in')));
    await act(async () => r.current.discardRejected());
    expect(r.current.rejected).toHaveLength(0);
    expect(mockOutbox!.entries().map((e) => e.kind)).toEqual([CHECKIN_KIND]);
  });
});

describe('el sondeo de lo que marcan otros', () => {
  let qc: QueryClient;
  let emit: (s: string) => void;
  const key = areaKey(MANAGED_KEYS.event(EVENT));
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const poll = (active = true) =>
    renderHook(() => useCheckinPolling(EVENT, active), { wrapper });
  const pass = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });
  const berta = () =>
    qc
      .getQueryData<ManagedEventDetail>(key)!
      .checkins.find((c) => c.registrationId === 'berta');

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, cb) => {
      emit = cb as unknown as typeof emit;
      return { remove: () => {} } as ReturnType<
        typeof AppState.addEventListener
      >;
    });
    qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    qc.setQueryData(key, detail());
    mockGetCheckins.mockReset().mockResolvedValue({
      since: '2026-11-14T10:05:00Z',
      checkins: [
        {
          registrationId: 'berta',
          arrivedAt: '2026-11-14T10:04:00Z',
          updatedAt: '2026-11-14T10:04:00Z',
        },
      ],
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
    qc.clear();
  });

  it('mezcla lo nuevo sin perder a los demás y pregunta desde donde se quedó', async () => {
    await poll();
    await pass(CHECKIN_POLL_MS);
    expect(berta()?.arrivedAt).toBe('2026-11-14T10:04:00Z');
    expect(
      qc
        .getQueryData<ManagedEventDetail>(key)!
        .checkins.some((c) => c.registrationId === 'ana'),
    ).toBe(true);
    await pass(CHECKIN_POLL_MS);
    expect(mockGetCheckins.mock.calls).toEqual([
      [EVENT, T0],
      [EVENT, '2026-11-14T10:05:00Z'],
    ]);
  });

  it('una respuesta atrasada no deshace algo más nuevo', async () => {
    qc.setQueryData(
      key,
      detail({
        checkins: [
          {
            registrationId: 'berta',
            absent: true,
            updatedAt: '2026-11-14T10:10:00Z',
          },
        ] as unknown as ManagedEventDetail['checkins'],
      }),
    );
    await poll();
    await pass(CHECKIN_POLL_MS);
    expect(berta()).toMatchObject({ absent: true });
  });

  it('un corte no lo para ni se acumulan preguntas', async () => {
    mockGetCheckins.mockRejectedValueOnce(new Error('sin red'));
    await poll();
    await pass(CHECKIN_POLL_MS);
    expect(berta()?.arrivedAt).toBeUndefined();
    mockGetCheckins.mockReturnValueOnce(new Promise(() => {}));
    await pass(CHECKIN_POLL_MS * 5);
    // La que falló y la que sigue sin contestar: ninguna más encima.
    expect(mockGetCheckins).toHaveBeenCalledTimes(2);
  });

  it('en segundo plano, sin red o con la pantalla tapada no gasta batería; al volver, pregunta ya', async () => {
    const hidden = await poll(false);
    await pass(CHECKIN_POLL_MS * 3);
    await act(async () => hidden.unmount());
    mockOnline = false;
    const cut = await poll();
    await pass(CHECKIN_POLL_MS * 3);
    await act(async () => cut.unmount());
    mockOnline = true;
    expect(mockGetCheckins).not.toHaveBeenCalled();

    await poll();
    emit('background');
    await pass(CHECKIN_POLL_MS * 3);
    expect(mockGetCheckins).not.toHaveBeenCalled();
    await act(async () => emit('active'));
    expect(mockGetCheckins).toHaveBeenCalledTimes(1);
  });
});
