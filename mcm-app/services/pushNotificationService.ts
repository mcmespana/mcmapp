// services/pushNotificationService.ts
import { logger } from '@/utils/logger';
import { reportIfPermissionDenied } from '@/utils/firebaseErrors';
import { getDatabase, ref, set, get, update, onValue } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import {
  DeviceToken,
  NotificationData,
  ReceivedNotification,
} from '@/types/notifications';
import { extractActionButtons } from '@/utils/notificationRoutes';
import { withStorageLock } from '@/utils/storageMutex';

/**
 * Normaliza un registro de notificación de Firebase a la forma canónica que usa
 * la app. Unifica el botón único (`actionButton`, legacy) y el array
 * (`actionButtons`, hasta 3) en el array `actionButtons` que renderiza la
 * pantalla. Se conserva `actionButton` (= primer botón) por compatibilidad.
 */
const normalizeNotificationRecord = (
  key: string,
  val: any,
): NotificationData => {
  const actionButtons = extractActionButtons(val);
  return {
    ...val,
    id: val.id || key,
    ...(actionButtons.length > 0
      ? { actionButtons, actionButton: actionButtons[0] }
      : {}),
  };
};

const DEVICE_ID_KEY = '@mcm_device_id';
const PUSH_TOKEN_KEY = '@mcm_push_token';
const NOTIFICATIONS_HISTORY_KEY = '@mcm_notifications_history';
const READ_NOTIFICATIONS_KEY = '@mcm_read_notifications'; // IDs de notificaciones leídas (Firebase + locales)
// IDs que la persona ha devuelto a «sin leer» A MANO. Mandan sobre la regla de
// «más de 60 días = leída»: sin esto, una notificación vieja no se podía marcar
// como no leída (la app la daba por leída por antigüedad al instante).
const FORCED_UNREAD_KEY = '@mcm_notifications_forced_unread';
const DISMISSED_NOTIFICATIONS_KEY = '@mcm_notifications_dismissed'; // Claves (id + contenido) de notificaciones descartadas/eliminadas

// Token cacheado en memoria para acceso rápido desde updateLastActive
let cachedPushToken: string | null = null;

/**
 * Genera o recupera el ID único del dispositivo
 */
export const getDeviceId = async (): Promise<string> => {
  try {
    let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!deviceId) {
      deviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
    return deviceId;
  } catch (error) {
    logger.error('Error obteniendo device ID:', error);
    // Fallback: generar ID sin guardarlo
    return `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
};

/**
 * Cachea el token en memoria y AsyncStorage para que updateLastActive pueda usarlo
 */
export const cachePushToken = async (token: string): Promise<void> => {
  cachedPushToken = token;
  try {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  } catch (error) {
    logger.error('Error cacheando token en AsyncStorage:', error);
  }
};

/**
 * Recupera el token cacheado (memoria > AsyncStorage)
 */
export const getCachedPushToken = async (): Promise<string | null> => {
  if (cachedPushToken) return cachedPushToken;
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (token) cachedPushToken = token;
    return token;
  } catch {
    return null;
  }
};

export interface TokenProfileMetadata {
  profileType: 'familia' | 'monitor' | 'miembro' | null;
  delegationId: string | null;
  topics: string[];
}

/**
 * Construye el objeto DeviceToken con los datos actuales del dispositivo.
 * IMPORTANTE: sanea explícitamente todos los valores para evitar `undefined`,
 * que Firebase RTDB rechaza silenciosamente con un error de serialización.
 */
const buildTokenData = (
  token: string,
  profileMetadata?: TokenProfileMetadata,
): DeviceToken => {
  // Constants.deviceName está deprecado en SDK 50+, puede ser undefined
  const deviceName =
    (Constants.expoConfig as any)?.name ||
    (Constants as any)?.deviceName ||
    'Desconocido';

  const osVersion =
    (Platform.Version != null ? String(Platform.Version) : null) ||
    'Desconocida';

  const data: DeviceToken = {
    token: String(token),
    platform: Platform.OS as 'ios' | 'android' | 'web',
    registeredAt: new Date().toISOString(),
    lastActive: new Date().toISOString(),
    appVersion: String(Constants.expoConfig?.version || '1.0.0'),
    deviceInfo: {
      model: String(deviceName),
      osVersion: String(osVersion),
    },
    profileType: profileMetadata?.profileType ?? null,
    delegationId: profileMetadata?.delegationId ?? null,
    topics: profileMetadata?.topics ?? [],
  };

  // Eliminar cualquier campo undefined que Firebase no acepte
  return JSON.parse(JSON.stringify(data)) as DeviceToken;
};

/**
 * Guarda el token de push en Firebase Realtime Database
 *
 * Estructura en Firebase:
 * /pushTokens
 *   /{deviceId}
 *     token: "ExponentPushToken[...]"
 *     platform: "ios" | "android" | "web"
 *     registeredAt: "2025-01-15T10:30:00.000Z"
 *     lastActive: "2025-01-15T10:30:00.000Z"
 *     appVersion: "1.0.1"
 *     deviceInfo: { ... }
 */
export const saveTokenToFirebase = async (
  token: string,
  profileMetadata?: TokenProfileMetadata,
): Promise<void> => {
  try {
    // Nota: el caller (`registerAndSaveToken`) ya cachea el token antes de
    //   llamar aquí, así que NO volvemos a cachear — evitamos doble escritura
    //   en AsyncStorage.

    // Usar el propio token sanitizado como ID en Firebase en lugar de un deviceId aleatorio.
    // Esto evita que reinstalaciones dejen tokens "huerfanos" en la base de datos a los que
    // el backend seguiría enviando notificaciones (generando pushes duplicados en el mismo dispositivo).
    const safeTokenId = 'token_' + token.replace(/[^a-zA-Z0-9]/g, '_');
    const db = getDatabase(getFirebaseApp());
    const tokenData = buildTokenData(token, profileMetadata);

    await set(ref(db, `pushTokens/${safeTokenId}`), tokenData);
  } catch (error: any) {
    // Sin token registrado no llega ni una notificación, así que una
    // denegación de reglas aquí es de las más caras: se reporta con su path.
    if (reportIfPermissionDenied(error, 'write', 'pushTokens/<token>')) {
      throw error;
    }
    // Log detallado para diagnosticar errores de Firebase (serialización, etc.)
    logger.error('❌ Error guardando token en Firebase:');
    logger.error('  message:', error?.message);
    logger.error('  code:', error?.code);
    logger.error('  stack:', error?.stack);
    throw error;
  }
};

/**
 * Actualiza la última actividad del dispositivo.
 * Si detecta que el token no está en Firebase, lo escribe también (fallback).
 */
export const updateLastActive = async (
  profileMetadata?: TokenProfileMetadata,
): Promise<void> => {
  try {
    const db = getDatabase(getFirebaseApp());
    const token = await getCachedPushToken();

    if (token) {
      const safeTokenId = 'token_' + token.replace(/[^a-zA-Z0-9]/g, '_');
      const deviceRef = ref(db, `pushTokens/${safeTokenId}`);
      // Tenemos token en caché: verificar si ya está en Firebase
      const snapshot = await get(deviceRef);
      const existingData = snapshot.exists() ? snapshot.val() : null;

      if (!existingData?.token) {
        const tokenData = buildTokenData(token, profileMetadata);
        // Preservar registeredAt original si existe
        if (existingData?.registeredAt) {
          tokenData.registeredAt = existingData.registeredAt;
        }
        await set(deviceRef, tokenData);
        return;
      }

      // El nodo existe con token: actualizar lastActive y la metadata del perfil
      // si se proporcionó (cambios de perfil/delegación se propagan aquí).
      const updates: Record<string, unknown> = {
        lastActive: new Date().toISOString(),
      };
      if (profileMetadata) {
        updates.profileType = profileMetadata.profileType ?? null;
        updates.delegationId = profileMetadata.delegationId ?? null;
        updates.topics = profileMetadata.topics ?? [];
      }
      await update(deviceRef, updates);
    } else {
      // Sin token en caché: no podemos determinar el nodo en Firebase.
      // No hacer nada — evita crear nodos "zombi" con solo lastActive.
    }
  } catch (error) {
    if (reportIfPermissionDenied(error, 'write', 'pushTokens/<token>')) return;
    logger.error('Error actualizando lastActive:', error);
  }
};

/**
 * Obtiene el historial de notificaciones desde Firebase
 *
 * Estructura en Firebase:
 * /notifications
 *   /{notificationId}
 *     id: "uuid-v4"
 *     title: "Título"
 *     body: "Descripción"
 *     icon: "https://..."
 *     imageUrl: "https://..." (opcional)
 *     actionButton: { ... } (opcional)
 *     createdAt: "2025-01-15T10:30:00.000Z"
 *     sentAt: "2025-01-15T10:35:00.000Z"
 *     category: "general"
 *     priority: "high"
 *     internalRoute: "/(tabs)/calendario" (opcional)
 *     data: { ... } (opcional)
 */
export const getNotificationsHistory = async (): Promise<
  NotificationData[]
> => {
  try {
    const db = getDatabase(getFirebaseApp());
    const notificationsRef = ref(db, 'notifications');

    const snapshot = await get(notificationsRef);

    if (!snapshot.exists()) {
      return [];
    }

    const notificationsData = snapshot.val();
    const notifications: NotificationData[] = Object.entries(
      notificationsData,
    ).map(([key, val]: [string, any]) => normalizeNotificationRecord(key, val));

    // Ordenar por fecha de creación (más recientes primero)
    return notifications.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  } catch (error) {
    logger.error('Error obteniendo historial de notificaciones:', error);
    return [];
  }
};

/**
 * Suscribirse a cambios en tiempo real del historial de notificaciones
 */
export const subscribeToNotifications = (
  callback: (notifications: NotificationData[]) => void,
): (() => void) => {
  // Datos de prueba de desarrollo: solo con `EXPO_PUBLIC_FIREBASE_FIXTURES=1`.
  // Sin la variable, esta rama no existe y todo va a Firebase.
  if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fixtures = require('@/utils/devFirebaseFixtures');
    const send = () =>
      callback(
        (
          fixtures.devNotificationsFixture() as Array<Record<string, unknown>>
        ).map((v) => normalizeNotificationRecord(String(v.id), v)),
      );
    const ms = fixtures.devFixtureDelay('notifications');
    if (ms) {
      const timer = setTimeout(send, ms);
      return () => clearTimeout(timer);
    }
    send();
    return () => {};
  }
  try {
    const db = getDatabase(getFirebaseApp());
    const notificationsRef = ref(db, 'notifications');

    const unsubscribe = onValue(notificationsRef, (snapshot) => {
      if (snapshot.exists()) {
        const notificationsData = snapshot.val();
        const notifications: NotificationData[] = Object.entries(
          notificationsData,
        ).map(([key, val]: [string, any]) =>
          normalizeNotificationRecord(key, val),
        );

        // Ordenar por fecha
        const sorted = notifications.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );

        callback(sorted);
      } else {
        callback([]);
      }
    });

    // Retornar función de cleanup: el propio Unsubscribe de onValue
    return unsubscribe;
  } catch (error) {
    logger.error('Error suscribiéndose a notificaciones:', error);
    return () => {};
  }
};

/**
 * Guarda una notificación recibida en el historial local (AsyncStorage)
 * Esto permite que el usuario vea notificaciones incluso sin conexión
 */
export const saveReceivedNotificationLocally = async (
  notification: ReceivedNotification,
): Promise<void> => {
  await withStorageLock(NOTIFICATIONS_HISTORY_KEY, async () => {
    try {
      const existingData = await AsyncStorage.getItem(
        NOTIFICATIONS_HISTORY_KEY,
      );
      const notifications: ReceivedNotification[] = existingData
        ? JSON.parse(existingData)
        : [];

      // Evitar duplicados por ID o por contenido (título + cuerpo) si llegaron casi al mismo tiempo
      const isDuplicate = notifications.some((n) => {
        // Dedup por ID explícito del backend (no IDs locales generados)
        if (n.id === notification.id) return true;
        // Dedup por contenido — ventana de 5 minutos (captura entregas duplicadas casi simultáneas)
        if (n.title === notification.title && n.body === notification.body) {
          const timeA = new Date(n.receivedAt).getTime();
          const timeB = new Date(notification.receivedAt).getTime();
          if (Math.abs(timeA - timeB) < 5 * 60 * 1000) {
            return true;
          }
        }
        return false;
      });

      if (!isDuplicate) {
        notifications.unshift(notification); // Añadir al principio

        // Limitar a 100 notificaciones más recientes
        const limited = notifications.slice(0, 100);

        await AsyncStorage.setItem(
          NOTIFICATIONS_HISTORY_KEY,
          JSON.stringify(limited),
        );
      }
    } catch (error) {
      logger.error('Error guardando notificación localmente:', error);
    }
  });
};

/**
 * Obtiene el historial local de notificaciones recibidas
 */
export const getLocalNotificationsHistory = async (): Promise<
  ReceivedNotification[]
> => {
  try {
    const data = await AsyncStorage.getItem(NOTIFICATIONS_HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    logger.error('Error obteniendo historial local:', error);
    return [];
  }
};

/**
 * Obtiene el conjunto de IDs de notificaciones leídas
 */
export const getReadNotificationIds = async (): Promise<Set<string>> => {
  try {
    const data = await AsyncStorage.getItem(READ_NOTIFICATIONS_KEY);
    return data ? new Set(JSON.parse(data)) : new Set();
  } catch (error) {
    logger.error('Error obteniendo notificaciones leídas:', error);
    return new Set();
  }
};

/** IDs devueltos a «sin leer» a mano (ver `FORCED_UNREAD_KEY`). */
export const getForcedUnreadIds = async (): Promise<Set<string>> => {
  try {
    const data = await AsyncStorage.getItem(FORCED_UNREAD_KEY);
    return data ? new Set(JSON.parse(data)) : new Set();
  } catch (error) {
    logger.error('Error obteniendo no leídas forzadas:', error);
    return new Set();
  }
};

const saveForcedUnreadIds = (ids: Set<string>) =>
  AsyncStorage.setItem(FORCED_UNREAD_KEY, JSON.stringify(Array.from(ids)));

/**
 * Marca una notificación como leída (tanto locales como de Firebase)
 */
export const markNotificationAsRead = async (
  notificationId: string,
): Promise<void> => {
  await withStorageLock(NOTIFICATIONS_HISTORY_KEY, async () => {
    try {
      // Actualizar notificaciones locales si existe
      const data = await AsyncStorage.getItem(NOTIFICATIONS_HISTORY_KEY);
      if (data) {
        const notifications: ReceivedNotification[] = JSON.parse(data);

        // Encontrar la notificación para obtener su contenido
        const target = notifications.find((n) => n.id === notificationId);

        const updated = notifications.map((n) => {
          // Marcar por ID exacto
          if (n.id === notificationId) return { ...n, isRead: true };
          // También marcar por contenido idéntico (cubre IDs inconsistentes entre fuentes)
          if (target && n.title === target.title && n.body === target.body) {
            return { ...n, isRead: true };
          }
          return n;
        });
        await AsyncStorage.setItem(
          NOTIFICATIONS_HISTORY_KEY,
          JSON.stringify(updated),
        );
      }

      // Añadir a la lista de notificaciones leídas (para Firebase también)
      const readIds = await getReadNotificationIds();
      readIds.add(notificationId);
      await AsyncStorage.setItem(
        READ_NOTIFICATIONS_KEY,
        JSON.stringify(Array.from(readIds)),
      );
      const forced = await getForcedUnreadIds();
      if (forced.delete(notificationId)) await saveForcedUnreadIds(forced);
    } catch (error) {
      logger.error('Error marcando notificación como leída:', error);
    }
  });
};

/**
 * Deshace «leída»: la notificación vuelve a contar como sin leer. Es la inversa
 * de `markNotificationAsRead` (copia local, por id y por contenido idéntico, y
 * su id fuera de la lista de leídas). Además queda anotada como «forzada»: las
 * de más de 60 días se dan por leídas por antigüedad, y sin esa nota
 * volverían a salir leídas al instante.
 */
export const markNotificationAsUnread = async (
  notificationId: string,
): Promise<void> => {
  await withStorageLock(NOTIFICATIONS_HISTORY_KEY, async () => {
    try {
      const data = await AsyncStorage.getItem(NOTIFICATIONS_HISTORY_KEY);
      const releasedIds = new Set<string>([notificationId]);
      if (data) {
        const notifications: ReceivedNotification[] = JSON.parse(data);
        const target = notifications.find((n) => n.id === notificationId);
        const updated = notifications.map((n) => {
          const sameContent =
            !!target && n.title === target.title && n.body === target.body;
          if (n.id === notificationId || sameContent) {
            releasedIds.add(n.id);
            return { ...n, isRead: false };
          }
          return n;
        });
        await AsyncStorage.setItem(
          NOTIFICATIONS_HISTORY_KEY,
          JSON.stringify(updated),
        );
      }

      const readIds = await getReadNotificationIds();
      releasedIds.forEach((id) => readIds.delete(id));
      await AsyncStorage.setItem(
        READ_NOTIFICATIONS_KEY,
        JSON.stringify(Array.from(readIds)),
      );
      const forced = await getForcedUnreadIds();
      releasedIds.forEach((id) => forced.add(id));
      await saveForcedUnreadIds(forced);
    } catch (error) {
      logger.error('Error marcando notificación como no leída:', error);
    }
  });
};

/**
 * Marca varias notificaciones como leídas a la vez
 */
export const markAllNotificationsAsRead = async (
  notificationIds: string[],
): Promise<void> => {
  await withStorageLock(NOTIFICATIONS_HISTORY_KEY, async () => {
    try {
      // Actualizar notificaciones locales
      const data = await AsyncStorage.getItem(NOTIFICATIONS_HISTORY_KEY);
      if (data) {
        const notifications: ReceivedNotification[] = JSON.parse(data);
        const idsSet = new Set(notificationIds);

        // Buscar el contenido de las notificaciones a marcar para poder
        // también marcar sus equivalentes con ID diferente.
        const contentKeys = new Set<string>();
        for (const notif of notifications) {
          if (idsSet.has(notif.id)) {
            contentKeys.add(`${notif.title}|${notif.body}`);
          }
        }

        const updated = notifications.map((n) => {
          if (idsSet.has(n.id)) return { ...n, isRead: true };
          // También marcar por contenido idéntico
          if (contentKeys.has(`${n.title}|${n.body}`))
            return { ...n, isRead: true };
          return n;
        });
        await AsyncStorage.setItem(
          NOTIFICATIONS_HISTORY_KEY,
          JSON.stringify(updated),
        );
      }

      // Añadir todos a la lista de leídas
      const readIds = await getReadNotificationIds();
      notificationIds.forEach((id) => readIds.add(id));
      await AsyncStorage.setItem(
        READ_NOTIFICATIONS_KEY,
        JSON.stringify(Array.from(readIds)),
      );
      const forced = await getForcedUnreadIds();
      let changed = false;
      notificationIds.forEach((id) => {
        if (forced.delete(id)) changed = true;
      });
      if (changed) await saveForcedUnreadIds(forced);
    } catch (error) {
      logger.error(
        'Error marcando todas las notificaciones como leídas:',
        error,
      );
    }
  });
};

/**
 * Cuenta las notificaciones sin leer
 * Combina notificaciones locales y de Firebase
 */

/**
 * Verifica si una notificación tiene más de 60 días
 */
export const isNotificationOlderThan60Days = (dateStr?: string): boolean => {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  const now = new Date();
  const diffTime = now.getTime() - date.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);
  return diffDays > 60;
};

/**
 * Cuenta las notificaciones sin leer (locales + historial de Firebase).
 *
 * El historial de Firebase lo pasa quien llama: el `NotificationsContext` ya lo
 * tiene en memoria por su suscripción en tiempo real. Antes esta función hacía
 * su propio `get()` del nodo `/notifications` entero en cada llamada —con cada
 * cambio del nodo, de audiencia y en cada vuelta a primer plano—, o sea que
 * descargaba y procesaba dos veces el histórico completo.
 */
export const getUnreadNotificationsCount = async (
  firebaseHistory: NotificationData[],
  // Filtro opcional para las notificaciones de Firebase (historial remoto). Lo
  // usa el NotificationsContext para descontar del badge los avisos dirigidos a
  // otra audiencia (perfil/delegación/evento). Sin filtro → se cuentan todas.
  filterFirebaseNotification?: (n: NotificationData) => boolean,
): Promise<number> => {
  try {
    const readIds = await getReadNotificationIds();
    const forcedUnread = await getForcedUnreadIds();
    const dismissed = await getDismissedNotificationKeys();
    const localNotifications = await getLocalNotificationsHistory();
    // Las borradas no se ven en la lista: tampoco cuentan (hoy borrar también
    // marca como leída, pero las borradas con versiones antiguas no lo están).
    const isVisible = (n: NotificationData | ReceivedNotification) =>
      !dismissed.has(n.id) && !dismissed.has(notificationContentKey(n));
    // Las de más de 60 días cuentan como leídas (salvo las devueltas a «sin
    // leer» a mano): se descartan ANTES de ordenar y deduplicar, que es lo
    // caro, en vez de recorrer el histórico entero.
    const isRecent = (n: NotificationData | ReceivedNotification) =>
      forcedUnread.has(n.id) ||
      !isNotificationOlderThan60Days(
        'receivedAt' in n ? n.receivedAt : n.createdAt,
      );
    const recentFirebase = firebaseHistory.filter(isRecent).filter(isVisible);
    const firebaseNotifications = filterFirebaseNotification
      ? recentFirebase.filter(filterFirebaseNotification)
      : recentFirebase;
    const recentLocal = localNotifications.filter(isRecent).filter(isVisible);

    // Combinar, priorizando locales
    const combined = [...recentLocal, ...firebaseNotifications].sort((a, b) => {
      const dateA = new Date('receivedAt' in a ? a.receivedAt : a.createdAt);
      const dateB = new Date('receivedAt' in b ? b.receivedAt : b.createdAt);
      return dateB.getTime() - dateA.getTime();
    });

    // Deduplicar
    const seenContentKeys = new Set<string>();
    const seenIds = new Set<string>();
    const deduplicated = combined.filter((n) => {
      const contentKey = `${n.title}|${n.body}`;
      if (seenContentKeys.has(contentKey)) return false;
      if (n.id && seenIds.has(n.id)) return false;
      seenContentKeys.add(contentKey);
      if (n.id) seenIds.add(n.id);
      return true;
    });

    const isNotificationRead = (n: any) => {
      if (forcedUnread.has(n.id)) return false;
      if (readIds.has(n.id)) return true;
      if ('isRead' in n && n.isRead) return true;
      const dateStr = 'receivedAt' in n ? n.receivedAt : n.createdAt;
      if (isNotificationOlderThan60Days(dateStr)) return true;
      return false;
    };

    return deduplicated.filter((n) => !isNotificationRead(n)).length;
  } catch (error) {
    logger.error('Error contando notificaciones sin leer:', error);
    return 0;
  }
};

/**
 * Limpia el historial local de notificaciones
 */
export const clearLocalNotifications = async (): Promise<void> => {
  // También pasa por la cola: si el borrado cayera entre el read y el write de
  // otra operación sobre el historial, esa otra lo resucitaría entero.
  await withStorageLock(NOTIFICATIONS_HISTORY_KEY, async () => {
    try {
      await AsyncStorage.removeItem(NOTIFICATIONS_HISTORY_KEY);
    } catch (error) {
      logger.error('Error limpiando historial local:', error);
    }
  });
};

/**
 * Clave de contenido usada para deduplicar/descartar notificaciones cuando los
 * IDs no son fiables entre orígenes (local vs Firebase).
 */
const notificationContentKey = (
  n: NotificationData | ReceivedNotification,
): string => `${n.title}|${n.body}`;

/**
 * Devuelve el set de claves descartadas (ids + claves de contenido). Las
 * notificaciones de Firebase no se pueden borrar localmente, así que las
 * "ocultamos" guardando su clave aquí y filtrándolas al pintar la lista.
 */
export const getDismissedNotificationKeys = async (): Promise<Set<string>> => {
  try {
    const data = await AsyncStorage.getItem(DISMISSED_NOTIFICATIONS_KEY);
    return data ? new Set(JSON.parse(data)) : new Set();
  } catch (error) {
    logger.error('Error obteniendo notificaciones descartadas:', error);
    return new Set();
  }
};

/**
 * Elimina una notificación: la quita del historial local (si está) y registra
 * su id + clave de contenido como descartada para que su equivalente de
 * Firebase no vuelva a aparecer.
 */
export const dismissNotification = async (
  notification: NotificationData | ReceivedNotification,
): Promise<void> => {
  // Cuarto ciclo read-modify-write sobre el historial: dejar la clave con solo
  // tres de sus cuatro escritores serializados es peor que no serializarla,
  // porque el lock da una falsa sensación de seguridad. De paso queda
  // serializado DISMISSED_NOTIFICATIONS_KEY, cuyo único escritor es esta
  // función: dos descartes rápidos ya no se pisan.
  await withStorageLock(NOTIFICATIONS_HISTORY_KEY, async () => {
    try {
      const contentKey = notificationContentKey(notification);

      // 1) Quitar del historial local (por id o por contenido equivalente).
      const data = await AsyncStorage.getItem(NOTIFICATIONS_HISTORY_KEY);
      if (data) {
        const notifications: ReceivedNotification[] = JSON.parse(data);
        const filtered = notifications.filter(
          (n) =>
            n.id !== notification.id &&
            notificationContentKey(n) !== contentKey,
        );
        await AsyncStorage.setItem(
          NOTIFICATIONS_HISTORY_KEY,
          JSON.stringify(filtered),
        );
      }

      // 2) Registrar como descartada (id + clave de contenido).
      const dismissed = await getDismissedNotificationKeys();
      if (notification.id) dismissed.add(notification.id);
      dismissed.add(contentKey);
      await AsyncStorage.setItem(
        DISMISSED_NOTIFICATIONS_KEY,
        JSON.stringify(Array.from(dismissed)),
      );
    } catch (error) {
      logger.error('Error eliminando notificación:', error);
    }
  });
};

const NOTIFICATIONS_INITIALIZED_KEY = '@mcm_notifications_initialized';

/**
 * Inicialización de primer uso: marca como leídas las notificaciones históricas
 * para que un usuario nuevo no vea todo el historial como no leído.
 *
 * Regla: las 3 más recientes (dentro de los últimos 4 meses) permanecen no leídas.
 * El resto se marca como leídas automáticamente.
 *
 * Devuelve true si se ejecutó la inicialización (primera vez), false si ya se hizo.
 */
export const initializeNewUserReadStatus = async (
  notifications: NotificationData[],
): Promise<boolean> => {
  try {
    const initialized = await AsyncStorage.getItem(
      NOTIFICATIONS_INITIALIZED_KEY,
    );
    if (initialized) return false;

    // Marcar como inicializado antes de procesar (evita doble ejecución)
    await AsyncStorage.setItem(NOTIFICATIONS_INITIALIZED_KEY, 'true');

    const fourMonthsAgo = new Date();
    fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);

    // Notificaciones recientes (últimos 4 meses), ordenadas de más nueva a más antigua
    const recent = notifications
      .filter((n) => new Date(n.createdAt) > fourMonthsAgo)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    // Las 3 más recientes permanecen no leídas
    const keepUnreadIds = new Set(recent.slice(0, 3).map((n) => n.id));

    // Marcar como leídas todas las demás
    const toMarkRead = notifications
      .filter((n) => !keepUnreadIds.has(n.id))
      .map((n) => n.id);

    if (toMarkRead.length > 0) {
      await markAllNotificationsAsRead(toMarkRead);
    }

    return true;
  } catch (error) {
    logger.error('Error en inicialización de primer uso:', error);
    return false;
  }
};
