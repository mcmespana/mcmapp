/**
 * Eventos restringidos: la regla de cada evento llega por separado (cada uno
 * tiene su nodo `_meta`). La que llega mientras se está comprobando otra
 * también se tiene que comprobar.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import {
  EventAccessProvider,
  useEventAccess,
} from '@/contexts/EventAccessContext';
import { fetchEventAccess } from '@/services/comunica/eventAccess';

const mockSession = { status: 'signedIn', me: { personId: 'p1', name: 'Ana' } };
let mockEvents: unknown[] = [];

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('@/contexts/ActiveEventContext', () => ({
  useActiveMeta: () => ({ events: mockEvents }),
}));
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
jest.mock('@/hooks/useAdminStatus', () => ({
  useAdminStatus: () => ({ isAdmin: false }),
}));
jest.mock('@/services/comunica', () => ({
  getComunicaApi: jest.fn(),
  isComunicaApiAvailable: () => true,
}));
jest.mock('@/services/comunica/appAccount', () => ({
  autoEnterForRestrictedEvent: jest.fn(),
}));
jest.mock('@/services/comunica/session', () => ({
  getSessionState: () => mockSession,
  initSession: () => Promise.resolve(),
  subscribeSession: () => () => {},
}));
jest.mock('@/services/comunica/eventAccess', () => ({
  readCachedEventAccess: jest.fn(() => Promise.resolve({})),
  fetchEventAccess: jest.fn(),
}));

const ev = (id: string) => ({ id, access: { mode: 'notice', family: true } });
const yes = { linked: true, self: true, child: false };

it('la regla que llega a mitad de una comprobación no se queda en «comprobando»', async () => {
  const finish: (() => void)[] = [];
  (fetchEventAccess as jest.Mock).mockImplementation(
    (families: Record<string, boolean>) =>
      new Promise((resolve) => {
        const ids = Object.keys(families);
        finish.push(() =>
          resolve({
            kind: 'ok',
            answers: Object.fromEntries(ids.map((id) => [id, yes])),
          }),
        );
      }),
  );

  mockEvents = [ev('uno')];
  const { result, rerender } = await renderHook(() => useEventAccess('dos'), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <EventAccessProvider>{children}</EventAccessProvider>
    ),
  });
  await act(async () => {});
  expect(finish).toHaveLength(1);

  mockEvents = [ev('uno'), ev('dos')];
  await rerender({});
  await act(async () => finish[0]());
  await act(async () => finish[1]?.());

  expect(result.current.state).toBe('granted');
});
