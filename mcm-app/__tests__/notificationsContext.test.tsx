/**
 * Tests de `NotificationsContext`: el contador de no leídas y el historial
 * visible del centro de notificaciones. Dos reglas importantes que no puede
 * ver un test del servicio en solitario:
 *
 *  - El historial se filtra por AUDIENCIA (perfil/delegación/evento) antes de
 *    mostrarse: sin esto, cualquiera vería avisos dirigidos a otro perfil.
 *  - El contador se refresca solo al volver la app a primer plano (AppState),
 *    no solo al montar — si no, el badge se queda con un número viejo tras
 *    recibir un push con la app en background.
 *
 * `services/pushNotificationService` y los contextos/hooks de los que
 * depende la audiencia van mockeados: aquí solo se testea la orquestación.
 */
import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import {
  getUnreadNotificationsCount,
  subscribeToNotifications,
  getReadNotificationIds,
} from '@/services/pushNotificationService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NotificationsProvider,
  useNotifications,
  NOTIFICATIONS_SNAPSHOT_KEY,
  NOTIFICATIONS_PENDING_TIMEOUT_MS,
} from '@/contexts/NotificationsContext';
import type { ProfileType } from '@/types/profileConfig';

jest.mock('@/services/pushNotificationService', () => ({
  getUnreadNotificationsCount: jest.fn(() => Promise.resolve(0)),
  subscribeToNotifications: jest.fn(() => jest.fn()),
  getReadNotificationIds: jest.fn(() => Promise.resolve(new Set())),
}));

let mockProfile: {
  profileType: ProfileType | null;
  delegationId: string | null;
} = { profileType: 'miembro', delegationId: null };
jest.mock('@/contexts/UserProfileContext', () => ({
  useUserProfile: () => ({ profile: mockProfile }),
}));

let mockEventTopics: string[] = [];
jest.mock('@/contexts/EventSubscriptionsContext', () => ({
  useEventSubscriptions: () => ({ eventTopics: mockEventTopics }),
}));

let mockNotificationTopics: string[] = [];
jest.mock('@/hooks/useResolvedProfileConfig', () => ({
  useResolvedProfileConfig: () => ({
    notificationTopics: mockNotificationTopics,
  }),
}));

let onChangeCallback: ((state: string) => void) | null = null;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <NotificationsProvider>{children}</NotificationsProvider>
);

async function mount() {
  return renderHook(() => useNotifications(), { wrapper });
}

beforeEach(async () => {
  await AsyncStorage.removeItem(NOTIFICATIONS_SNAPSHOT_KEY);
  jest.clearAllMocks();
  mockProfile = { profileType: 'miembro', delegationId: null };
  mockEventTopics = [];
  mockNotificationTopics = [];
  onChangeCallback = null;
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_event: any, cb: any) => {
      onChangeCallback = cb;
      return { remove: jest.fn() } as any;
    });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('contador de no leídas', () => {
  it('llama a updateCount al montar y expone el resultado', async () => {
    (getUnreadNotificationsCount as jest.Mock).mockResolvedValueOnce(3);
    (getReadNotificationIds as jest.Mock).mockResolvedValueOnce(
      new Set(['a', 'b']),
    );
    const { result } = await mount();
    await waitFor(() => expect(result.current.unreadCount).toBe(3));
    expect(result.current.readIds).toEqual(new Set(['a', 'b']));
  });

  it('no revienta si el servicio falla', async () => {
    (getUnreadNotificationsCount as jest.Mock).mockRejectedValueOnce(
      new Error('sin red'),
    );
    const { result } = await mount();
    await waitFor(() => expect(getUnreadNotificationsCount).toHaveBeenCalled());
    expect(result.current.unreadCount).toBe(0);
  });

  it('refreshCount y markAllRefresh vuelven a pedir el contador', async () => {
    const { result } = await mount();
    await waitFor(() =>
      expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(1),
    );
    await act(async () => result.current.refreshCount());
    expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(2);
    await act(async () => result.current.markAllRefresh());
    expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(3);
  });

  it('vuelve a pedir el contador cuando la app pasa a primer plano', async () => {
    const { result } = await mount();
    await waitFor(() =>
      expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(1),
    );
    expect(onChangeCallback).not.toBeNull();
    await act(async () => onChangeCallback!('active'));
    expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(2);
  });

  it('NO vuelve a pedir el contador si la app pasa a background', async () => {
    const { result } = await mount();
    await waitFor(() =>
      expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(1),
    );
    await act(async () => onChangeCallback!('background'));
    expect(getUnreadNotificationsCount).toHaveBeenCalledTimes(1);
    expect(result.current.unreadCount).toBe(0);
  });
});

describe('contador sobre el historial en memoria', () => {
  it('pasa al contador el historial de la suscripción (sin otra descarga)', async () => {
    let onNotifications: ((n: any[]) => void) | null = null;
    (subscribeToNotifications as jest.Mock).mockImplementation((cb) => {
      onNotifications = cb;
      return jest.fn();
    });
    await mount();
    const historial = [{ id: '1' }, { id: '2' }];
    await act(async () => onNotifications!(historial));
    await waitFor(() =>
      expect(getUnreadNotificationsCount).toHaveBeenLastCalledWith(
        historial,
        expect.any(Function),
      ),
    );
  });
});

describe('historial filtrado por audiencia', () => {
  it('oculta del historial visible las notificaciones de otro perfil', async () => {
    let onNotifications: ((n: any[]) => void) | null = null;
    (subscribeToNotifications as jest.Mock).mockImplementation((cb) => {
      onNotifications = cb;
      return jest.fn();
    });
    mockProfile = { profileType: 'monitor', delegationId: null };

    const { result } = await mount();
    const paraMi = {
      id: '1',
      audience: {
        match: 'all',
        todos: false,
        perfiles: ['monitor'],
        delegaciones: [],
        eventId: null,
      },
    };
    const paraOtro = {
      id: '2',
      audience: {
        match: 'all',
        todos: false,
        perfiles: ['familia'],
        delegaciones: [],
        eventId: null,
      },
    };
    const sinAudiencia = { id: '3' };

    await act(async () => onNotifications!([paraMi, paraOtro, sinAudiencia]));

    const ids = result.current.firebaseNotifications.map((n: any) => n.id);
    expect(ids).toEqual(expect.arrayContaining(['1', '3']));
    expect(ids).not.toContain('2');
  });

  it('muestra notificaciones de evento solo si el usuario está suscrito a ese evento', async () => {
    let onNotifications: ((n: any[]) => void) | null = null;
    (subscribeToNotifications as jest.Mock).mockImplementation((cb) => {
      onNotifications = cb;
      return jest.fn();
    });
    mockEventTopics = ['event-jubileo2025'];

    const { result } = await mount();
    const deMiEvento = {
      id: '1',
      audience: {
        match: 'all',
        todos: false,
        perfiles: [],
        delegaciones: [],
        eventId: 'jubileo2025',
      },
    };
    const deOtroEvento = {
      id: '2',
      audience: {
        match: 'all',
        todos: false,
        perfiles: [],
        delegaciones: [],
        eventId: 'otro-evento',
      },
    };

    await act(async () => onNotifications!([deMiEvento, deOtroEvento]));

    const ids = result.current.firebaseNotifications.map((n: any) => n.id);
    expect(ids).toEqual(['1']);
  });
});

describe('copia en disco y hueco reservado (tarjeta de Inicio sin saltos)', () => {
  function captureSubscription() {
    const holder: { cb: ((n: any[]) => void) | null } = { cb: null };
    (subscribeToNotifications as jest.Mock).mockImplementation((cb) => {
      holder.cb = cb;
      return jest.fn();
    });
    return holder;
  }

  it('está pendiente hasta que Firebase responde, y guarda la copia', async () => {
    const sub = captureSubscription();
    const { result } = await mount();
    expect(result.current.pending).toBe(true);

    await act(async () => sub.cb!([{ id: 'n1', title: 'Hola' }]));
    expect(result.current.pending).toBe(false);
    expect(result.current.firebaseNotifications.map((n) => n.id)).toEqual([
      'n1',
    ]);
    const saved = JSON.parse(
      (await AsyncStorage.getItem(NOTIFICATIONS_SNAPSHOT_KEY)) ?? '[]',
    );
    expect(saved.map((n: any) => n.id)).toEqual(['n1']);
  });

  it('pinta la copia en disco antes de que llegue Firebase', async () => {
    await AsyncStorage.setItem(
      NOTIFICATIONS_SNAPSHOT_KEY,
      JSON.stringify([{ id: 'guardada' }]),
    );
    captureSubscription();
    const { result } = await mount();
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.firebaseNotifications.map((n) => n.id)).toEqual([
      'guardada',
    ]);
  });

  it('si Firebase llega antes que el disco, la copia vieja no pisa lo nuevo', async () => {
    await AsyncStorage.setItem(
      NOTIFICATIONS_SNAPSHOT_KEY,
      JSON.stringify([{ id: 'vieja' }]),
    );
    (subscribeToNotifications as jest.Mock).mockImplementation((cb) => {
      cb([{ id: 'nueva' }]);
      return jest.fn();
    });
    const { result } = await mount();
    await act(async () => {});
    expect(result.current.firebaseNotifications.map((n) => n.id)).toEqual([
      'nueva',
    ]);
  });

  it('una copia corrupta no revienta: se espera a Firebase', async () => {
    await AsyncStorage.setItem(NOTIFICATIONS_SNAPSHOT_KEY, '{no es json');
    const sub = captureSubscription();
    const { result } = await mount();
    await act(async () => {});
    expect(result.current.pending).toBe(true);
    await act(async () => sub.cb!([]));
    expect(result.current.pending).toBe(false);
  });

  it('sin copia ni red, deja de reservar el hueco tras el tiempo límite', async () => {
    jest.useFakeTimers();
    try {
      captureSubscription();
      const { result } = await mount();
      expect(result.current.pending).toBe(true);
      await act(async () => {
        jest.advanceTimersByTime(NOTIFICATIONS_PENDING_TIMEOUT_MS);
      });
      expect(result.current.pending).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('fuera del provider', () => {
  it('devuelve los defaults sin reventar', async () => {
    const { result } = await renderHook(() => useNotifications());
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.firebaseNotifications).toEqual([]);
    expect(result.current.readIds).toEqual(new Set());
    // Sin provider no hay nada que esperar: nunca se reserva hueco.
    expect(result.current.pending).toBe(false);
    expect(() => result.current.refreshCount()).not.toThrow();
  });
});
