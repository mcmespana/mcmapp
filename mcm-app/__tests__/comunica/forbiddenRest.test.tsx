/**
 * Lo que el servidor deniega (403) no se vuelve a pedir en bucle: ni con cada
 * pantalla que se monta, ni con cada vuelta a la app, ni con el sondeo del
 * check-in. Deslizar para refrescar sí pregunta.
 */
import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { ComunicaApiError } from '@/services/comunica/client';
import {
  FORBIDDEN_REST_MS,
  areaKey,
  useAreaQuery,
} from '@/hooks/comunica/useAreaQuery';
import {
  CHECKIN_POLL_MS,
  MANAGED_KEYS,
  useCheckinPolling,
} from '@/hooks/comunica/managedEvents';

const mockCheckins = jest.fn();
jest.mock('@/services/comunica', () => ({
  comunicaNow: () => new Date(),
  getComunicaApi: () => ({
    getManagedCheckins: (...a: unknown[]) => mockCheckins(...a),
  }),
}));
jest.mock('@/hooks/useNetworkStatus', () => ({
  __esModule: true,
  default: () => true,
}));

const forbidden = () => new ComunicaApiError('forbidden', 'No', 403);

let qc: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);
beforeEach(() => {
  qc = new QueryClient();
});
afterEach(() => {
  qc.clear();
  focusManager.setFocused(undefined);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const mount = (fetch: () => Promise<{ generatedAt: string }>) =>
  renderHook(() => useAreaQuery({ key: ['coordination', 'x'], fetch }), {
    wrapper,
  });
const comeBack = () =>
  act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });

it('un 403 no se repite al montar otra pantalla ni al volver a la app; a los 5 min sí', async () => {
  const fetch = jest.fn().mockRejectedValue(forbidden());
  const first = await mount(fetch);
  await waitFor(() => expect(first.result.current.isError).toBe(true));
  await comeBack();
  await first.unmount();
  const second = await mount(fetch);
  await comeBack();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(second.result.current.isError).toBe(true);

  // Deslizar para refrescar pregunta siempre.
  await act(async () => {
    await second.result.current.refetch();
  });
  expect(fetch).toHaveBeenCalledTimes(2);

  const later = Date.now() + FORBIDDEN_REST_MS + 1000;
  jest.spyOn(Date, 'now').mockReturnValue(later);
  await comeBack();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('un fallo que no es un «no» se sigue volviendo a pedir', async () => {
  const fetch = jest
    .fn()
    .mockRejectedValue(new ComunicaApiError('validation', 'x', 422));
  const { result } = await mount(fetch);
  await waitFor(() => expect(result.current.isError).toBe(true));
  await comeBack();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('el sondeo del check-in se para si ya no gestiona el evento, y sigue si es la red', async () => {
  jest.useFakeTimers();
  qc.setQueryData(areaKey(MANAGED_KEYS.event('e1')), { since: 's' });
  mockCheckins.mockRejectedValue(new ComunicaApiError('network', 'x'));
  const { unmount } = await renderHook(() => useCheckinPolling('e1', true), {
    wrapper,
  });
  const turns = (n: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(CHECKIN_POLL_MS * n);
    });
  await turns(2);
  expect(mockCheckins).toHaveBeenCalledTimes(2);
  mockCheckins.mockRejectedValue(forbidden());
  await turns(5);
  expect(mockCheckins).toHaveBeenCalledTimes(3);
  await unmount();
});
