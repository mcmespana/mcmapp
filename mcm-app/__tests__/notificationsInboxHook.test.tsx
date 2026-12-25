/**
 * La bandeja de notificaciones (`hooks/useNotificationsInbox.ts`) sobre el
 * almacenamiento de verdad: qué se ve, qué está leído y que el número de la
 * campana diga lo mismo que la lista. Y, debajo, que un aviso que llega dos
 * veces salga una.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useNotificationsInbox } from '@/hooks/useNotificationsInbox';
import {
  dismissNotification,
  getLocalNotificationsHistory,
  getUnreadNotificationsCount,
  markNotificationAsUnread,
  saveReceivedNotificationLocally,
} from '@/services/pushNotificationService';
import type {
  NotificationData,
  ReceivedNotification,
} from '@/types/notifications';

jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: () => ({}) }));

let mockRemote: NotificationData[] = [];
const mockRefreshCount = jest.fn();
jest.mock('@/contexts/NotificationsContext', () => ({
  useNotifications: () => ({
    firebaseNotifications: mockRemote,
    refreshCount: mockRefreshCount,
  }),
}));
jest.mock('expo-router/react-navigation', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useFocusEffect: (cb: () => void | (() => void)) => useEffect(cb, [cb]),
  };
});

const NOW = new Date('2027-01-20T12:00:00Z');
const ago = (minutes: number) =>
  new Date(NOW.getTime() - minutes * 60_000).toISOString();
const DAY = 24 * 60;

const remote = (
  id: string,
  createdAt: string,
  extra: Partial<NotificationData> = {},
) =>
  ({
    id,
    title: `Título ${id}`,
    body: `Texto ${id}`,
    createdAt,
    ...extra,
  }) as NotificationData;

const received = (
  id: string,
  receivedAt: string,
  extra: Partial<ReceivedNotification> = {},
) =>
  ({
    id,
    title: `Título ${id}`,
    body: `Texto ${id}`,
    receivedAt,
    isRead: false,
    ...extra,
  }) as ReceivedNotification;

async function open() {
  const { result } = await renderHook(() => useNotificationsInbox());
  await waitFor(() => expect(result.current.loading).toBe(false));
  return result;
}
type Inbox = Awaited<ReturnType<typeof open>>;

const unread = (r: Inbox) =>
  r.current.items.filter((n) => !r.current.isRead(n)).map((n) => n.id);

/** La lista, su contador y el globo de la campana, de acuerdo. */
async function expectUnread(r: Inbox, ids: string[]) {
  expect(unread(r)).toEqual(ids);
  expect(r.current.unreadCount).toBe(ids.length);
  expect(await getUnreadNotificationsCount(mockRemote)).toBe(ids.length);
}

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  mockRemote = [];
  mockRefreshCount.mockReset();
  await AsyncStorage.clear();
  // Alguien que ya usaba la app.
  await AsyncStorage.setItem('@mcm_notifications_initialized', 'true');
});

afterEach(() => {
  jest.useRealTimers();
});

describe('qué se ve y qué está leído', () => {
  it('lo recibido por push y lo de Firebase salen juntos y una sola vez', async () => {
    mockRemote = [remote('a', ago(60)), remote('b', ago(30))];
    // La misma «a», que además llegó por push con otro id.
    await saveReceivedNotificationLocally(
      received('push-1', ago(59), { title: 'Título a', body: 'Texto a' }),
    );
    const r = await open();
    expect(r.current.items.map((n) => n.title)).toEqual([
      'Título b',
      'Título a',
    ]);
    await expectUnread(r, ['b', 'push-1']);
  });

  it('leer una la deja leída también al volver a abrir la bandeja', async () => {
    mockRemote = [remote('a', ago(60)), remote('b', ago(30))];
    const r = await open();
    mockRefreshCount.mockClear();
    await act(() => r.current.markRead('a'));
    await expectUnread(r, ['b']);
    expect(mockRefreshCount).toHaveBeenCalled();
    await expectUnread(await open(), ['b']);
  });

  it('devolverla a «sin leer» funciona, también con una de hace meses', async () => {
    mockRemote = [remote('nueva', ago(30)), remote('vieja', ago(90 * DAY))];
    const r = await open();
    await expectUnread(r, ['nueva']);
    await act(() => r.current.markRead('nueva'));
    await act(() => r.current.markUnread('nueva'));
    await act(() => r.current.markUnread('vieja'));
    await expectUnread(r, ['nueva', 'vieja']);
  });

  it('«marcar todas» no deja ninguna, ni las devueltas a mano a «sin leer»', async () => {
    mockRemote = [remote('a', ago(30)), remote('vieja', ago(90 * DAY))];
    await saveReceivedNotificationLocally(received('push', ago(10)));
    await markNotificationAsUnread('vieja');
    const r = await open();
    await expectUnread(r, ['push', 'a', 'vieja']);
    await act(() => r.current.markAllRead());
    await expectUnread(r, []);
    await expectUnread(await open(), []);
  });

  it('las que se borraron en versiones anteriores siguen sin salir', async () => {
    mockRemote = [remote('a', ago(30)), remote('b', ago(60))];
    await dismissNotification(mockRemote[0]);
    const r = await open();
    expect(r.current.items.map((n) => n.id)).toEqual(['b']);
    expect(r.current.findById('a')).toBeNull();
    expect(r.current.findById('b')?.title).toBe('Título b');
  });

  it('un aviso corregido en el panel cuenta una vez, no dos', async () => {
    await saveReceivedNotificationLocally(received('a', ago(30)));
    mockRemote = [remote('a', ago(31), { title: 'Título corregido' })];
    const r = await open();
    expect(r.current.items).toHaveLength(1);
    await expectUnread(r, ['a']);
  });

  it('un historial ilegible no deja la bandeja cargando ni esconde lo de Firebase', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    await AsyncStorage.setItem('@mcm_notifications_history', '{roto');
    mockRemote = [remote('a', ago(30))];
    const r = await open();
    expect(r.current.items.map((n) => n.id)).toEqual(['a']);
    log.mockRestore();
  });

  it('quien abre la bandeja por primera vez no encuentra todo el histórico sin leer', async () => {
    await AsyncStorage.removeItem('@mcm_notifications_initialized');
    mockRemote = [1, 2, 3, 4, 5, 6].map((n) => remote(`n${n}`, ago(n * DAY)));
    const r = await open();
    await waitFor(() => expect(r.current.unreadCount).toBe(3));
    await expectUnread(r, ['n1', 'n2', 'n3']);
  });
});

describe('un aviso que llega más de una vez', () => {
  const ids = async () =>
    (await getLocalNotificationsHistory()).map((n) => n.id);

  it('con el mismo id se guarda una vez y no pierde que ya estaba leído', async () => {
    await saveReceivedNotificationLocally(
      received('a', ago(60), { isRead: true }),
    );
    await saveReceivedNotificationLocally(
      received('a', ago(1), { title: 'Otro título' }),
    );
    expect(await getLocalNotificationsHistory()).toEqual([
      received('a', ago(60), { isRead: true }),
    ]);
  });

  it('repetido al momento con otro id, una vez; el mismo texto otro día, dos', async () => {
    const same = { title: 'Reunión', body: 'Hoy a las seis' };
    await saveReceivedNotificationLocally(received('a', ago(7 * DAY), same));
    await saveReceivedNotificationLocally(
      received('a-bis', ago(7 * DAY - 1), same),
    );
    expect(await ids()).toEqual(['a']);
    await saveReceivedNotificationLocally(received('b', ago(0), same));
    expect(await ids()).toEqual(['b', 'a']);
  });

  it('«marcar todas» marca también sus copias con otro id', async () => {
    const same = { title: 'Reunión', body: 'Hoy a las seis' };
    await saveReceivedNotificationLocally(received('a', ago(7 * DAY), same));
    await saveReceivedNotificationLocally(received('b', ago(0), same));
    const r = await open();
    await act(() => r.current.markAllRead());
    expect((await getLocalNotificationsHistory()).map((n) => n.isRead)).toEqual(
      [true, true],
    );
  });
});
