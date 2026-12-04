// Guardarraíl del cierre de Android del 2026-12-04 (Sentry MCMAPP-2T).
//
// Pedir el permiso de notificaciones en Android abre una actividad del
// sistema aunque ya esté denegado para siempre: la app se va a segundo plano
// y vuelve al instante. Si al volver a primer plano se vuelve a pedir, el
// bucle no para (~25 veces por segundo) hasta que Android mata la app. Estos
// tests fijan que el registro del token:
//   - NO pide el permiso con `prompt: false` (lo que usa el listener de AppState),
//   - lo pide como mucho una vez por sesión, y solo si el sistema deja preguntar,
//   - no lanza dos registros a la vez.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  __resetPushRegistrationForTests,
  isTransientPushTokenError,
  registerAndSaveToken,
} from '@/notifications/usePushNotifications';
import { saveTokenToFirebase } from '@/services/pushNotificationService';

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

const getPerm = Notifications.getPermissionsAsync as jest.Mock;
const requestPerm = Notifications.requestPermissionsAsync as jest.Mock;

beforeEach(() => {
  __resetPushRegistrationForTests();
  jest.clearAllMocks();
  Platform.OS = 'android';
});

describe('registerAndSaveToken: no entra en bucle pidiendo el permiso', () => {
  it('con prompt:false (vuelta a primer plano) nunca pide el permiso', async () => {
    getPerm.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    for (let i = 0; i < 5; i++) {
      await registerAndSaveToken(null, { prompt: false });
    }
    expect(requestPerm).not.toHaveBeenCalled();
  });

  it('lo pide como mucho una vez por sesión', async () => {
    getPerm.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    requestPerm.mockResolvedValue({ status: 'denied', granted: false });
    await registerAndSaveToken(null);
    await registerAndSaveToken(null);
    await registerAndSaveToken(null);
    expect(requestPerm).toHaveBeenCalledTimes(1);
  });

  it('no lo pide si el sistema ya no deja preguntar', async () => {
    getPerm.mockResolvedValue({ status: 'denied', canAskAgain: false });
    await registerAndSaveToken(null);
    expect(requestPerm).not.toHaveBeenCalled();
  });

  it('las llamadas que se solapan comparten un solo registro', async () => {
    getPerm.mockResolvedValue({ status: 'granted', granted: true });
    await Promise.all([
      registerAndSaveToken(null, { prompt: false }),
      registerAndSaveToken(null, { prompt: false }),
      registerAndSaveToken(null, { prompt: false }),
    ]);
    expect(saveTokenToFirebase).toHaveBeenCalledTimes(1);
  });
});

describe('isTransientPushTokenError', () => {
  it('trata como pasajeros los fallos reales de exp.host / FCM', () => {
    for (const msg of [
      'Fetching the token failed: java.util.concurrent.ExecutionException: java.io.IOException: TOO_MANY_REGISTRATIONS',
      'Error encountered while fetching Expo token, expected an OK response, received: 503 (body: "upstream connect error")',
      'Error encountered while fetching Expo token: Error: fetch failed: java.io.IOException: Required SETTINGS preface not received.',
      'Error encountered while fetching Expo token: Error: fetch failed: La conexión de red se ha perdido..',
    ]) {
      expect(isTransientPushTokenError(new Error(msg))).toBe(true);
    }
  });

  it('no esconde un fallo de verdad', () => {
    expect(isTransientPushTokenError(new Error('projectId is required'))).toBe(
      false,
    );
    expect(
      isTransientPushTokenError(new Error('received: 400 (bad request)')),
    ).toBe(false);
  });
});
