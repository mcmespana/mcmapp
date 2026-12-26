/**
 * El pago con tarjeta y la forma de pago por dentro (`usePayments`), con el
 * servidor en la mano del test: nunca se dice «pagado» sin que lo diga el
 * servidor, sin saber qué pasó no se dice que haya fallado, cada intento lleva
 * su identificador y lo que se recupera es de ESA persona y ESE perfil.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useCardPayment,
  useResumedAttempt,
  useSavePayAccount,
} from '@/hooks/comunica/usePayments';
import { ComunicaApiError } from '@/services/comunica/client';
import {
  memoryBackend,
  readDrawer,
  setStorageBackend,
  writeDrawer,
} from '@/services/comunica/storage';

const mockApi = {
  createCardAttempt: jest.fn(),
  checkCardAttempt: jest.fn(),
  updateProfilePayAccount: jest.fn(),
};
let mockPerson: string | null = 'madre';
jest.mock('@/services/comunica', () => ({
  getComunicaApi: () => mockApi,
  comunicaNow: () => new Date(),
}));
jest.mock('@/hooks/comunica/useMe', () => ({
  useMe: () => ({ me: mockPerson ? { personId: mockPerson } : null }),
}));

const NOW = new Date('2026-11-14T10:00:00Z');
const offline = () => new ComunicaApiError('network', 'sin red');

let qc: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);

/** Deja pasar `ms` (y lo que se resuelva por el camino). */
const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorageBackend(memoryBackend());
  qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  mockPerson = 'madre';
  let n = 0;
  mockApi.createCardAttempt.mockReset().mockImplementation(async () => ({
    attemptId: `intento-${++n}`,
    launchUrl: 'https://banco.example.org/lanzar',
    returnUrlPrefix: 'https://banco.example.org/vuelta/',
  }));
  mockApi.checkCardAttempt.mockReset();
  mockApi.updateProfilePayAccount.mockReset();
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  qc.clear();
});

const source = { payment: 'pago-1' };
const mountPay = () =>
  renderHook(() => useCardPayment({ pid: 'hija', source }), { wrapper });
/** Lo guardado: una lista; lo de versiones anteriores, uno suelto. */
const savedAttempts = async () => {
  type Row = Record<string, unknown>;
  const raw = await readDrawer<Row | Row[]>('madre', 'payattempt');
  return raw ? [raw].flat() : [];
};
/** El que hay a medias, si hay uno. */
const savedAttempt = async () => (await savedAttempts())[0] ?? null;

describe('pagar con tarjeta', () => {
  it('el banco dice «ok» pero se corta la red al preguntar: ni pagado ni fallido, se sigue esperando y el intento queda guardado', async () => {
    mockApi.checkCardAttempt.mockRejectedValue(offline());
    const { result } = await mountPay();
    await act(async () => result.current.start(3500));
    await act(async () => result.current.onGateway('ok'));
    expect(result.current.phase).toMatchObject({
      kind: 'result',
      // No `confirming`: su pantalla dice «Pago hecho», y aún no se sabe.
      result: 'waiting',
    });
    expect(await savedAttempt()).toMatchObject({ attemptId: 'intento-1' });

    // Vuelve la red: el siguiente sondeo lo resuelve y ya no queda nada guardado.
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-1',
      state: 'paid',
    });
    await pass(2_000);
    expect(result.current.phase).toMatchObject({ result: 'paid' });
    expect(await savedAttempt()).toBeNull();
    // Y con la respuesta en la mano, se deja de preguntar.
    const asked = mockApi.checkCardAttempt.mock.calls.length;
    await pass(5 * 60_000);
    expect(mockApi.checkCardAttempt).toHaveBeenCalledTimes(asked);
  });

  it('un corte a mitad del sondeo no lo para: se vuelve a preguntar por el MISMO intento', async () => {
    mockApi.checkCardAttempt
      .mockResolvedValueOnce({ attemptId: 'intento-1', state: 'confirming' })
      .mockRejectedValueOnce(offline())
      .mockResolvedValue({ attemptId: 'intento-1', state: 'paid' });
    const { result } = await mountPay();
    await act(async () => result.current.start(3500));
    await act(async () => result.current.onGateway('ok'));
    await pass(2_000);
    expect(result.current.phase).toMatchObject({ result: 'confirming' });
    await pass(4_000);
    expect(result.current.phase).toMatchObject({ result: 'paid' });
    for (const [pid, attemptId] of mockApi.checkCardAttempt.mock.calls) {
      expect([pid, attemptId]).toEqual(['hija', 'intento-1']);
    }
  });

  it('si el banco no confirma en unos minutos se deja de insistir, sin decir «pagado» ni «fallido», y queda guardado para luego', async () => {
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-1',
      state: 'confirming',
    });
    const { result } = await mountPay();
    await act(async () => result.current.start(3500));
    await act(async () => result.current.onGateway('ok'));
    await pass(5 * 60_000);
    expect(result.current.phase).toMatchObject({ result: 'waiting' });
    const asked = mockApi.checkCardAttempt.mock.calls.length;
    await pass(5 * 60_000);
    expect(mockApi.checkCardAttempt).toHaveBeenCalledTimes(asked);
    expect(await savedAttempt()).toMatchObject({ attemptId: 'intento-1' });
  });

  it('cerrar la hoja a medias habiendo pagado: la segunda comprobación lo descubre y no dice «cancelado»', async () => {
    mockApi.checkCardAttempt
      .mockResolvedValueOnce({ attemptId: 'intento-1', state: 'started' })
      .mockResolvedValue({ attemptId: 'intento-1', state: 'paid' });
    const { result } = await mountPay();
    await act(async () => result.current.start(3500));
    let closing: Promise<void> = Promise.resolve();
    await act(async () => {
      closing = result.current.onGateway('closed');
    });
    expect(result.current.phase).toMatchObject({ kind: 'checking' });
    await pass(3_000);
    await act(async () => closing);
    expect(result.current.phase).toMatchObject({ result: 'paid' });
  });

  it('salir de la pantalla corta el sondeo', async () => {
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-1',
      state: 'confirming',
    });
    const { result, unmount } = await mountPay();
    await act(async () => result.current.start(3500));
    await act(async () => result.current.onGateway('ok'));
    await act(async () => unmount());
    const asked = mockApi.checkCardAttempt.mock.calls.length;
    await pass(5 * 60_000);
    expect(mockApi.checkCardAttempt).toHaveBeenCalledTimes(asked);
  });

  it('reintentar cobra el MISMO importe del mismo pago, con otro identificador', async () => {
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-1',
      state: 'failed',
    });
    const { result } = await mountPay();
    await act(async () => result.current.start(2050));
    await act(async () => result.current.onGateway('ko'));
    expect(result.current.phase).toMatchObject({ result: 'failed' });
    expect(await savedAttempt()).toBeNull();
    await act(async () => result.current.retry());
    const [first, second] = mockApi.createCardAttempt.mock.calls;
    expect(first[0]).toBe('hija');
    expect(second[0]).toBe('hija');
    expect(second[1]).toMatchObject({ source, amountCents: 2050 });
    expect(second[1].clientId).not.toBe(first[1].clientId);
    expect(result.current.phase).toEqual({
      kind: 'paying',
      attemptId: 'intento-2',
    });
  });

  it('si no se puede crear el intento, no queda nada a medias en el móvil', async () => {
    mockApi.createCardAttempt.mockRejectedValue(offline());
    const { result } = await mountPay();
    await act(async () => result.current.start(3500));
    expect(result.current.phase).toEqual({
      kind: 'result',
      result: 'create_failed',
    });
    expect(await savedAttempt()).toBeNull();
    // Sin pasarela abierta, una vuelta suelta no pregunta por nada.
    await act(async () => result.current.onGateway('ok'));
    expect(mockApi.checkCardAttempt).not.toHaveBeenCalled();
  });

  it('por el navegador, aunque la vuelta diga «ok», manda el servidor', async () => {
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-1',
      state: 'failed',
    });
    const { result } = await mountPay();
    await act(async () => result.current.startBrowser(3500, async () => 'ok'));
    expect(mockApi.createCardAttempt.mock.calls[0][1]).toMatchObject({
      channel: 'browser',
      amountCents: 3500,
    });
    expect(result.current.phase).toMatchObject({ result: 'failed' });
  });
});

describe('volver tras cerrar la app a mitad de un pago', () => {
  const left = (at: number, pid = 'hija') =>
    writeDrawer('madre', 'payattempt', {
      attemptId: 'intento-9',
      pid,
      source,
      at,
    });
  const mountResumed = (pid = 'hija') =>
    renderHook(() => useResumedAttempt(pid), { wrapper });

  it('con dos pagos a medias se recuerdan los dos: pagar otra cosa no tapa el primero', async () => {
    await left(NOW.getTime() - 60_000);
    mockApi.checkCardAttempt.mockRejectedValue(offline());
    const pay = await mountPay();
    await act(async () => pay.result.current.start(3500));
    expect((await savedAttempts()).map((a) => a.attemptId)).toEqual([
      'intento-9',
      'intento-1',
    ]);
    await pay.unmount();

    // Uno cobrado y otro esperando al banco: se dice el cobrado y el otro sigue guardado.
    mockApi.checkCardAttempt.mockImplementation(
      async (_pid: string, attemptId: string) => ({
        attemptId,
        state: attemptId === 'intento-9' ? 'paid' : 'confirming',
      }),
    );
    const { result } = await mountResumed();
    await pass(0);
    expect(result.current).toMatchObject({
      attemptId: 'intento-9',
      state: 'paid',
    });
    expect((await savedAttempts()).map((a) => a.attemptId)).toEqual([
      'intento-1',
    ]);
  });

  it('se pregunta por él, se dice y se borra', async () => {
    await left(NOW.getTime() - 60_000);
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-9',
      state: 'paid',
    });
    const { result } = await mountResumed();
    await pass(0);
    expect(result.current?.state).toBe('paid');
    expect(mockApi.checkCardAttempt.mock.calls[0].slice(0, 2)).toEqual([
      'hija',
      'intento-9',
    ]);
    expect(await savedAttempt()).toBeNull();
  });

  it('viendo a OTRO hijo no se pregunta ni se borra: es del primero', async () => {
    await left(NOW.getTime() - 60_000);
    const { result } = await mountResumed('hijo-pequeño');
    await pass(0);
    expect(result.current).toBeNull();
    expect(mockApi.checkCardAttempt).not.toHaveBeenCalled();
    expect(await savedAttempt()).toMatchObject({ pid: 'hija' });
  });

  it('si ha entrado otra persona en el móvil, no ve el pago de la anterior', async () => {
    await left(NOW.getTime() - 60_000);
    mockPerson = 'otra-persona';
    const { result } = await mountResumed();
    await pass(0);
    expect(result.current).toBeNull();
    expect(mockApi.checkCardAttempt).not.toHaveBeenCalled();
  });

  it('el banco sigue confirmando, o no hay red: se conserva para la próxima vez', async () => {
    await left(NOW.getTime() - 60_000);
    mockApi.checkCardAttempt.mockResolvedValue({
      attemptId: 'intento-9',
      state: 'confirming',
    });
    const first = await mountResumed();
    await pass(0);
    expect(first.result.current?.state).toBe('confirming');
    expect(await savedAttempt()).toMatchObject({ attemptId: 'intento-9' });
    await act(async () => first.unmount());

    mockApi.checkCardAttempt.mockRejectedValue(offline());
    const second = await mountResumed();
    await pass(0);
    expect(second.result.current).toBeNull();
    expect(await savedAttempt()).toMatchObject({ attemptId: 'intento-9' });
  });

  it('uno de hace más de un día ya no se cuenta', async () => {
    await left(NOW.getTime() - 25 * 60 * 60_000);
    const { result } = await mountResumed();
    await pass(0);
    expect(result.current).toBeNull();
    expect(mockApi.checkCardAttempt).not.toHaveBeenCalled();
    expect(await savedAttempt()).toBeNull();
  });
});

describe('guardar la forma de pago', () => {
  const body = {
    kind: 'direct_debit',
    iban: 'ES0000000000000000000000',
    holder: 'Titular de prueba',
  } as unknown as Parameters<ReturnType<typeof useSavePayAccount>['save']>[0];
  const answer = { current: { kind: 'direct_debit', ibanMasked: '•• 0000' } };
  const mountSave = () =>
    renderHook(() => useSavePayAccount('hija'), { wrapper });
  const ids = () =>
    mockApi.updateProfilePayAccount.mock.calls.map((c) => c[1].clientId);

  it('repetir lo mismo tras un corte va con el mismo identificador; el siguiente «Guardar», con otro', async () => {
    mockApi.updateProfilePayAccount
      .mockRejectedValueOnce(offline())
      .mockResolvedValue(answer);
    const { result } = await mountSave();
    await act(async () => {
      await expect(result.current.save(body)).rejects.toThrow('sin red');
    });
    expect(result.current.saving).toBe(false);
    await act(async () => void (await result.current.save(body)));
    await act(async () => void (await result.current.save(body)));
    const [a, b, c] = ids();
    expect(b).toBe(a);
    expect(c).not.toBe(a);
  });

  it('tras un rechazo (IBAN mal), la corrección es otra escritura', async () => {
    mockApi.updateProfilePayAccount
      .mockRejectedValueOnce(
        new ComunicaApiError('validation', 'mal', 422, undefined),
      )
      .mockResolvedValue(answer);
    const { result } = await mountSave();
    await act(async () => {
      await expect(result.current.save(body)).rejects.toThrow('mal');
    });
    await act(async () => void (await result.current.save(body)));
    const [a, b] = ids();
    expect(b).not.toBe(a);
  });

  it('en memoria queda lo que devolvió el servidor, nunca el IBAN escrito', async () => {
    mockApi.updateProfilePayAccount.mockResolvedValue(answer);
    const { result } = await mountSave();
    await act(async () => void (await result.current.save(body)));
    const cache = JSON.stringify(
      qc
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(cache).toContain('•• 0000');
    expect(cache).not.toContain('ES0000000000000000000000');
  });
});
