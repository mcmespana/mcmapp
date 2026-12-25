// Tocar una notificación con la app CERRADA: el sistema entrega el toque antes
// de que el JS ponga el listener, y mientras sale la bienvenida no hay
// navegador. Tiene que acabar abriendo su pantalla, y una sola vez.

import React from 'react';
import { act, render } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import usePushNotifications from '@/notifications/usePushNotifications';

jest.mock('@/services/pushNotificationService', () => ({
  saveTokenToFirebase: jest.fn(() => Promise.resolve()),
  cachePushToken: jest.fn(() => Promise.resolve()),
  updateLastActive: jest.fn(() => Promise.resolve()),
  saveReceivedNotificationLocally: jest.fn(() => Promise.resolve()),
  markNotificationAsRead: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/notifications/androidChannels', () => ({
  syncAndroidNotificationChannels: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/contexts/NotificationsContext', () => ({
  useNotifications: () => ({ refreshCount: jest.fn() }),
}));
jest.mock('@/hooks/useResolvedProfileConfig', () => ({
  useResolvedProfileConfig: () => ({ notificationTopics: [] }),
}));
jest.mock('@/contexts/UserProfileContext', () => ({
  useUserProfile: () => ({
    profile: { profileType: 'monitor', delegationId: null },
  }),
}));
jest.mock('@/contexts/EventSubscriptionsContext', () => ({
  useEventSubscriptions: () => ({ eventTopics: [] }),
}));
jest.mock('@/hooks/comunica/useComunicaMode', () => ({
  useComunicaMode: () => 'native',
}));
jest.mock('@/utils/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));

const tap = (id: string, date = 1) => ({
  actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
  notification: {
    date,
    request: {
      identifier: `req-${id}`,
      content: { title: 'Aviso', body: 'x', data: { id } },
    },
  },
});

function Harness({ ready }: { ready?: boolean }) {
  usePushNotifications(ready);
  return null;
}

let last: unknown = null;
const listener = () =>
  (
    Notifications.addNotificationResponseReceivedListener as jest.Mock
  ).mock.calls.at(-1)[0];

beforeEach(() => {
  jest.clearAllMocks();
  last = null;
  Object.assign(Notifications, {
    getLastNotificationResponse: jest.fn(() => last),
    clearLastNotificationResponse: jest.fn(() => {
      last = null;
    }),
  });
});

describe('tocar una notificación con la app cerrada', () => {
  it('abre su detalle aunque el listener no la haya visto', async () => {
    last = tap('n1');
    await render(<Harness />);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith('/notifications/n1');
  });

  it('espera a que haya navegador', async () => {
    last = tap('n1');
    const view = await render(<Harness ready={false} />);
    expect(router.navigate).not.toHaveBeenCalled();
    await view.rerender(<Harness ready />);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('no la abre dos veces si también llega por el listener', async () => {
    const response = tap('n1');
    last = response;
    await render(<Harness />);
    await act(async () => listener()(response));
    expect(router.navigate).toHaveBeenCalledTimes(1);
    await act(async () => listener()(tap('n1', 2)));
    expect(router.navigate).toHaveBeenCalledTimes(2);
  });

  it('ya atendida, no se reabre al montarse otra vez', async () => {
    last = tap('n1');
    const view = await render(<Harness />);
    await view.unmount();
    await render(<Harness />);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });
});
