import { logger } from '@/utils/logger';
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getUnreadNotificationsCount,
  subscribeToNotifications,
  getReadNotificationIds,
} from '@/services/pushNotificationService';
import { NotificationData } from '@/types/notifications';
import {
  notificationMatchesUser,
  NotificationAudienceUser,
} from '@/utils/notificationAudience';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useEventSubscriptions } from '@/contexts/EventSubscriptionsContext';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';

/**
 * Copia en disco del último historial recibido, para pintar la tarjeta de
 * «Novedades» de Inicio desde el primer momento en vez de esperar a Firebase
 * (al llegar tarde empujaba hacia abajo todo lo de debajo). Solo las más
 * recientes: Inicio enseña la primera y la bandeja vuelve a pedir el resto.
 */
export const NOTIFICATIONS_SNAPSHOT_KEY = '@notifications_snapshot_v1';
const SNAPSHOT_LIMIT = 20;
/** Sin caché ni red, a los pocos segundos se deja de reservar el hueco. */
export const NOTIFICATIONS_PENDING_TIMEOUT_MS = 4000;

interface NotificationsContextValue {
  unreadCount: number;
  firebaseNotifications: NotificationData[];
  /**
   * `true` mientras no se sabe nada del historial (ni caché ni Firebase): la
   * UI reserva el hueco con un skeleton en vez de dejar que la tarjeta
   * aparezca de golpe.
   */
  pending: boolean;
  readIds: Set<string>;
  refreshCount: () => void;
  markAllRefresh: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue>({
  unreadCount: 0,
  firebaseNotifications: [],
  pending: false,
  readIds: new Set(),
  refreshCount: () => {},
  markAllRefresh: () => {},
});

export function NotificationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [unreadCount, setUnreadCount] = useState(0);
  // Historial remoto crudo tal cual llega de Firebase (sin filtrar por audiencia).
  const [rawFirebaseNotifications, setRawFirebaseNotifications] = useState<
    NotificationData[]
  >([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(true);

  // Identidad del usuario para el match de audiencia. Misma forma que la
  // metadata que se guarda en /pushTokens: perfil + delegación + unión de
  // topics (perfil/delegación + suscripciones a eventos). Ver
  // usePushNotifications.ts (la fuente de esa metadata).
  const { profile } = useUserProfile();
  const resolved = useResolvedProfileConfig();
  const { eventTopics } = useEventSubscriptions();

  const audienceUser = useMemo<NotificationAudienceUser>(
    () => ({
      profileType: profile.profileType,
      delegationId: profile.delegationId,
      topics: Array.from(
        new Set([...resolved.notificationTopics, ...eventTopics]),
      ),
    }),
    [
      profile.profileType,
      profile.delegationId,
      resolved.notificationTopics,
      eventTopics,
    ],
  );

  // Ref para que updateCount (expuesto como refreshCount) se mantenga estable y
  // pueda leer siempre la audiencia más reciente sin recrearse.
  const audienceUserRef = useRef(audienceUser);
  useEffect(() => {
    audienceUserRef.current = audienceUser;
  }, [audienceUser]);

  // Historial visible para este usuario: se descartan los avisos dirigidos a
  // otra audiencia (perfil/delegación/evento). Los registros sin `audience` o
  // sin ejes activos se consideran "para todos" y siguen visibles.
  const firebaseNotifications = useMemo(
    () =>
      rawFirebaseNotifications.filter((n) =>
        notificationMatchesUser(n.audience, audienceUser),
      ),
    [rawFirebaseNotifications, audienceUser],
  );

  // Último historial recibido, para que `updateCount` (estable) lo lea sin
  // recrearse ni volver a pedírselo a Firebase.
  const rawFirebaseRef = useRef<NotificationData[]>([]);

  const updateCount = useCallback(async () => {
    try {
      const count = await getUnreadNotificationsCount(
        rawFirebaseRef.current,
        (n) => notificationMatchesUser(n.audience, audienceUserRef.current),
      );
      setUnreadCount(count);
      const ids = await getReadNotificationIds();
      setReadIds(ids);
    } catch (error) {
      logger.error('Error actualizando contador de notificaciones:', error);
    }
  }, []);

  // Suscripción en tiempo real a Firebase. Antes de que responda se pinta la
  // copia en disco; si Firebase llega primero, la copia ya no se usa.
  useEffect(() => {
    let alive = true;
    let fromFirebase = false;

    AsyncStorage.getItem(NOTIFICATIONS_SNAPSHOT_KEY)
      .then((raw) => {
        if (!alive || fromFirebase || !raw) return;
        const cached = JSON.parse(raw);
        if (!Array.isArray(cached)) return;
        rawFirebaseRef.current = cached;
        setRawFirebaseNotifications(cached);
        setPending(false);
      })
      .catch((error) => {
        logger.warn('No se pudo leer la copia de notificaciones:', error);
      });

    const timeout = setTimeout(() => {
      if (alive) setPending(false);
    }, NOTIFICATIONS_PENDING_TIMEOUT_MS);

    const unsubscribe = subscribeToNotifications((notifications) => {
      fromFirebase = true;
      rawFirebaseRef.current = notifications;
      setRawFirebaseNotifications(notifications);
      setPending(false);
      AsyncStorage.setItem(
        NOTIFICATIONS_SNAPSHOT_KEY,
        JSON.stringify(notifications.slice(0, SNAPSHOT_LIMIT)),
      ).catch((error) => {
        logger.warn('No se pudo guardar la copia de notificaciones:', error);
      });
    });
    return () => {
      alive = false;
      clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  // Actualizar count cuando cambian las notificaciones de Firebase, la
  // audiencia del usuario o readIds.
  useEffect(() => {
    updateCount();
  }, [rawFirebaseNotifications, audienceUser, updateCount]);

  // Actualizar cuando la app vuelve al foreground
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        if (nextAppState === 'active') {
          updateCount();
        }
      },
    );
    return () => subscription.remove();
  }, [updateCount]);

  const markAllRefresh = useCallback(() => {
    updateCount();
  }, [updateCount]);

  return (
    <NotificationsContext.Provider
      value={{
        unreadCount,
        firebaseNotifications,
        pending,
        readIds,
        refreshCount: updateCount,
        markAllRefresh,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationsContext);
}
