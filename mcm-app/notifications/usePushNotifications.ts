// notifications/usePushNotifications.ts
//
// Hook principal de notificaciones push. Solo funciona en iOS/Android (web no soportado).
//
// Flujo al montar:
//   1. registerAndSaveToken() — pide permisos → obtiene Expo Push Token → lo cachea en AsyncStorage → lo guarda en Firebase
//   2. updateLastActive() — escribe heartbeat en Firebase (se ejecuta después de 1 para que el token ya esté cacheado)
//   3. Se inicia un intervalo de heartbeat cada 5 min
//   4. Se registran dos listeners:
//      a. notificationReceived — app en foreground: guarda la notificación localmente y actualiza badge
//      b. notificationResponse — usuario toca la notificación: navega a la ruta correspondiente y marca como leída
//
import { useEffect, useMemo, useRef } from 'react';
import { useTabNavigation } from '@/hooks/useTabNavigation';
import { parseTabPath } from '@/utils/tabNavigation';
import { AppState, AppStateStatus, Platform } from 'react-native';
import { logger } from '@/utils/logger';
import { isTransientError } from '@/utils/networkErrors';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import {
  saveTokenToFirebase,
  cachePushToken,
  updateLastActive,
  saveReceivedNotificationLocally,
  markNotificationAsRead,
  type TokenProfileMetadata,
} from '@/services/pushNotificationService';
import {
  ReceivedNotification,
  type NotificationCategory,
} from '@/types/notifications';
import {
  normalizeNotificationRoute,
  extractActionButton,
  extractActionButtons,
} from '@/utils/notificationRoutes';
import { notificationDetailHref } from '@/utils/notificationsInbox';
import { routeForEventId } from '@/utils/notificationEventRoute';
import { isContigoReminderData } from '@/utils/contigoReminders';
import { isLiveSurfaceData } from '@/utils/liveActivity/surfaces';
import { syncAndroidNotificationChannels } from '@/notifications/androidChannels';
import { trackEvent } from '@/utils/analytics';
import { useNotifications } from '@/contexts/NotificationsContext';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useEventSubscriptions } from '@/contexts/EventSubscriptionsContext';
import { router } from 'expo-router';
import { useComunicaMode } from '@/hooks/comunica/useComunicaMode';
import { emitComunicaNotice } from '@/services/comunica/bridge';
import {
  isComunicaNotice,
  parseComunicaNotice,
  routeForComunicaNotice,
} from '@/utils/comunica/noticeRoutes';

/**
 * Genera un ID estable y determinístico para una notificación.
 * Si el backend envía `data.id`, lo usa. Si no, genera un hash
 * basado en título+cuerpo para que la misma notificación siempre
 * tenga el mismo ID independientemente de cuántas veces se entregue.
 *
 * Esto soluciona el problema de que `notification.request.identifier`
 * es un UUID aleatorio por cada entrega, lo que causaba que la
 * deduplicación fallara y aparecieran duplicados.
 */
function getStableNotificationId(
  content: Notifications.NotificationContent,
): string {
  // 1. ID explícito del backend — siempre preferido
  if (content.data?.id && typeof content.data.id === 'string') {
    return content.data.id;
  }

  // 2. ID determinístico basado en contenido (título + cuerpo)
  // Simple hash numérico convertido a string — suficiente para deduplicación
  const raw = `${content.title || ''}|${content.body || ''}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32-bit integer
  }
  return `local_${Math.abs(hash).toString(36)}`;
}

// Mapeo de actionIdentifier de iOS a rutas internas.
// Los valores se pasan por `normalizeNotificationRoute` antes de navegar, así
// que basta con que apunten a una ruta real (p. ej. el centro de notificaciones
// es `/notifications`, no `/(tabs)/notifications`).
const ACTION_ROUTES: Record<string, string> = {
  view: '/notifications',
  view_event: '/(tabs)/calendario',
  view_photos: '/(tabs)/fotos',
};

// Metadata más reciente conocida del perfil. Se mantiene a nivel de módulo
// para que `tryRegisterPushToken()` (invocado desde el banner de permisos)
// pueda registrar el token con los topics correctos sin tener que pasar
// la metadata como argumento.
let latestMetadata: TokenProfileMetadata | null = null;

/**
 * Intenta registrar el token push usando la metadata de perfil más reciente
 * conocida por el hook. Es idempotente y seguro de llamar desde cualquier
 * punto: si los permisos no están concedidos, devuelve sin error.
 *
 * Pensado para el flujo del banner de permisos: tras conceder los permisos
 * (in-app prompt o vuelta desde Ajustes), se llama esta función para que el
 * token quede registrado sin esperar al siguiente arranque de la app.
 */
export async function tryRegisterPushToken(): Promise<void> {
  // Quien llama ya ha pedido el permiso (banner, avisos de Comunica).
  await registerAndSaveToken(latestMetadata, { prompt: false });
}

/** Una entrega concreta (los avisos locales repiten `identifier` cada día). */
function responseKey(response: Notifications.NotificationResponse): string {
  const { notification, actionIdentifier } = response;
  return `${notification.request.identifier}|${notification.date}|${actionIdentifier}`;
}

/**
 * El toque que ABRIÓ la app cuando estaba cerrada. El sistema lo entrega antes
 * de que el JS tenga puesto el listener, así que ese no lo ve: hay que pedirlo.
 */
function takeLaunchResponse(): Notifications.NotificationResponse | null {
  try {
    return Notifications.getLastNotificationResponse();
  } catch {
    return null;
  }
}

/** Atendido: que no se vuelva a abrir si este hook se monta otra vez. */
function clearLaunchResponse(): void {
  try {
    Notifications.clearLastNotificationResponse();
  } catch {}
}

/**
 * @param navigatorReady ¿Está ya montado el navegador? Mientras sale la
 *   bienvenida (o la pantalla de actualizar) no lo está: lo tocado espera.
 */
export default function usePushNotifications(navigatorReady = true) {
  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const navigatorReadyRef = useRef(navigatorReady);
  const pendingResponse = useRef<Notifications.NotificationResponse | null>(
    null,
  );
  const handleResponse = useRef<
    ((response: Notifications.NotificationResponse) => void) | null
  >(null);
  const { refreshCount } = useNotifications();
  // Ref al último `goToPath`: el listener se registra una sola vez y tiene que
  // ver siempre el reparto de tabs actual (en iOS un tab de overflow no tiene ruta).
  const { goToPath } = useTabNavigation();
  const goToPathRef = useRef(goToPath);
  goToPathRef.current = goToPath;

  const resolved = useResolvedProfileConfig();
  const { profile } = useUserProfile();
  const { eventTopics } = useEventSubscriptions();
  // ¿Área nativa de Comunica encendida? Sus avisos van a la nativa o, si no,
  // a la pestaña (la WebView). Plan 08 de `docs/planes/area-nativa/`.
  const comunicaMode = useComunicaMode();
  const comunicaNativeRef = useRef(comunicaMode === 'native');
  useEffect(() => {
    comunicaNativeRef.current = comunicaMode === 'native';
  }, [comunicaMode]);

  // Metadata para segmentación en Firebase. Solo la construimos cuando el
  // usuario ya tiene perfil/delegación definidos (post onboarding). Antes,
  // pasamos `null` para marcar "todavía sin clasificar".
  //
  // `topics` = topics del perfil/delegación + topics `event-<id>` de las
  // suscripciones opt-in a eventos (deduplicados). Así un mismo token recibe
  // tanto los envíos segmentados por perfil como los de los eventos a los que
  // se haya apuntado.
  const profileMetadata = useMemo<TokenProfileMetadata>(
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

  // Mantener una referencia mutable para que los efectos puedan leer el valor
  // más reciente sin recrearse (evita duplicar listeners y reescribir el token).
  const metadataRef = useRef(profileMetadata);
  const didRegisterRef = useRef(false);
  useEffect(() => {
    metadataRef.current = profileMetadata;
    // Espejo a nivel de módulo para `tryRegisterPushToken()`.
    latestMetadata = profileMetadata;
    // Propaga cambios de perfil/delegación/suscripciones a eventos al token
    // de Firebase de inmediato (sin esperar al heartbeat de 5 min). En el
    // primer render el token aún no está cacheado: `updateLastActive` es un
    // no-op seguro y el registro inicial (efecto de abajo) hace la escritura.
    if (didRegisterRef.current) {
      updateLastActive(metadataRef.current).catch(() => {});
    }
  }, [profileMetadata]);

  useEffect(() => {
    // Registrar token y guardar en Firebase, luego heartbeat inicial
    registerAndSaveToken(metadataRef.current).then(() => {
      didRegisterRef.current = true;
      updateLastActive(metadataRef.current).catch(() => {});
    });

    // Actualizar última actividad periódicamente (cada 5 minutos)
    const intervalId = setInterval(
      () => {
        updateLastActive(metadataRef.current).catch(() => {});
      },
      5 * 60 * 1000,
    );

    // Listener para notificaciones recibidas (app en foreground)
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        // Avisos del área de Comunica (plan 08): NO van a la campana (son
        // operativos y su sitio es la portada del área). Se refresca lo que
        // tocan para que la pantalla ya lo enseñe.
        const comunica = notification.request.content.data;
        // Recordatorios de Contigo (los programa el móvil): tampoco van a la
        // campana. Se acabaría llenando de un «evangelio de hoy» por día.
        if (isContigoReminderData(comunica)) return;
        // La notificación fija del horario o del coro: tampoco.
        if (isLiveSurfaceData(comunica)) return;
        if (isComunicaNotice(comunica)) {
          const parsed = parseComunicaNotice(comunica);
          if (parsed) emitComunicaNotice(parsed);
          return;
        }
        const notificationId = getStableNotificationId(
          notification.request.content,
        );
        const receivedNotification: ReceivedNotification = {
          id: notificationId,
          title: notification.request.content.title || 'Notificación',
          body: notification.request.content.body || '',
          bodyLong: notification.request.content.data?.bodyLong as
            | string
            | undefined,
          icon: notification.request.content.data?.icon as string | undefined,
          imageUrl: notification.request.content.data?.imageUrl as
            | string
            | undefined,
          actionButton: extractActionButton(notification.request.content.data),
          actionButtons: extractActionButtons(
            notification.request.content.data,
          ),
          receivedAt: new Date().toISOString(),
          isRead: false,
          category: notification.request.content.data?.category as any,
          internalRoute: notification.request.content.data?.internalRoute as
            | string
            | undefined,
          eventId: notification.request.content.data?.eventId as
            | string
            | undefined,
          data: notification.request.content.data,
        };

        saveReceivedNotificationLocally(receivedNotification)
          .then(() => {
            // Actualizar badge en tiempo real al recibir en foreground
            refreshCount();
          })
          .catch(() => {});
      });

    // Listener para cuando el usuario toca la notificación
    const openResponse = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data;
      const actionIdentifier = response.actionIdentifier;

      // Avisos del área de Comunica (plan 08), lo primero: el destino lo
      // decide la app (nunca una ruta que venga en el aviso) y no pasan por
      // la campana. Analítica sin ids.
      if (isComunicaNotice(data)) {
        trackEvent('notificacion_abierta', { categoria: 'comunica' });
        try {
          router.navigate(
            routeForComunicaNotice(data, {
              nativeOn: comunicaNativeRef.current,
            }),
          );
        } catch {}
        return;
      }

      // Recordatorios de Contigo: van directos a su pantalla, sin pasar por
      // la campana ni por el centro de notificaciones. El destino sale de una
      // lista cerrada (`isContigoReminderData`), nunca de texto libre.
      // Horario o coro en la pantalla de bloqueo (Android): a su pantalla,
      // por una ruta de lista cerrada.
      if (isLiveSurfaceData(data)) {
        try {
          router.navigate(data.internalRoute as any);
        } catch {}
        return;
      }

      if (isContigoReminderData(data)) {
        trackEvent('notificacion_abierta', { categoria: 'contigo' });
        try {
          router.navigate(data.internalRoute as any);
        } catch {}
        return;
      }

      // ID estable de la notificación (lo necesitamos también para el
      // deep-link al centro de notificaciones).
      const notificationId = getStableNotificationId(
        response.notification.request.content,
      );

      // Analítica: qué tipo de aviso se abre de verdad. Solo la categoría,
      // nunca el título ni el id — eso identificaría el envío concreto.
      trackEvent('notificacion_abierta', {
        categoria:
          (data?.category as NotificationCategory | undefined) ??
          'sin_categoria',
      });

      // Determinar ruta de navegación
      let targetRoute: string | undefined;

      // 1. iOS action buttons (view, view_event, view_photos)
      if (
        actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER &&
        ACTION_ROUTES[actionIdentifier]
      ) {
        targetRoute = ACTION_ROUTES[actionIdentifier];
      }
      // 2. Deep link a un evento concreto (data.eventId → ruta del hub).
      //    Tiene prioridad sobre internalRoute cuando el id resuelve.
      else if (
        typeof data?.eventId === 'string' &&
        routeForEventId(data.eventId)
      ) {
        targetRoute = routeForEventId(data.eventId) as string;
      }
      // 3. Ruta interna especificada en la notificación
      else if (data?.internalRoute) {
        targetRoute = data.internalRoute as string;
      }

      // 3. Por defecto (sin ruta específica): abrir el centro de
      //    notificaciones mostrando esta notificación en grande.
      if (!targetRoute) {
        targetRoute = '/notifications';
      }

      const normalized = normalizeNotificationRoute(targetRoute);
      try {
        // Si vamos al centro de notificaciones, hacemos deep-link a ESTA
        // notificación concreta para abrir su detalle (vista "en grande").
        if (normalized === '/notifications') {
          router.navigate(notificationDetailHref(notificationId) as any);
        } else {
          // Los tabs (puede estar en "Más" en iOS) los resuelve `goToPath`;
          // el resto de rutas sigue con `navigate`, que no apila duplicados.
          if (parseTabPath(normalized)) goToPathRef.current(normalized);
          else router.navigate(normalized as any);
        }
      } catch {}

      // Guardar y marcar como leída
      const receivedNotification: ReceivedNotification = {
        id: notificationId,
        title: response.notification.request.content.title || 'Notificación',
        body: response.notification.request.content.body || '',
        bodyLong: data?.bodyLong as string | undefined,
        icon: data?.icon as string | undefined,
        imageUrl: data?.imageUrl as string | undefined,
        actionButton: extractActionButton(data),
        actionButtons: extractActionButtons(data),
        receivedAt: new Date().toISOString(),
        isRead: false,
        category: data?.category as any,
        internalRoute: data?.internalRoute as string | undefined,
        eventId: data?.eventId as string | undefined,
        data,
      };

      saveReceivedNotificationLocally(receivedNotification)
        .then(() => markNotificationAsRead(receivedNotification.id))
        .then(() => refreshCount())
        .catch(() => {});
    };
    handleResponse.current = openResponse;

    const onResponse = (response: Notifications.NotificationResponse) => {
      clearLaunchResponse();
      if (navigatorReadyRef.current) openResponse(response);
      else pendingResponse.current = response;
    };
    const launch = takeLaunchResponse();
    if (launch) onResponse(launch);
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        // Si además llega por el listener, ya está atendido.
        if (launch && responseKey(launch) === responseKey(response)) return;
        onResponse(response);
      });

    // Cleanup
    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
      clearInterval(intervalId);
    };
  }, [refreshCount]);

  // Lo tocado antes de que hubiera navegador se abre en cuanto lo hay.
  useEffect(() => {
    navigatorReadyRef.current = navigatorReady;
    const response = pendingResponse.current;
    if (!navigatorReady || !response) return;
    pendingResponse.current = null;
    handleResponse.current?.(response);
  }, [navigatorReady]);

  // Cuando cambie el perfil/delegación después del onboarding, re-publica la
  // metadata en Firebase (updateLastActive con metadata hace merge). Esto es
  // barato y mantiene segmentación actualizada.
  useEffect(() => {
    updateLastActive(profileMetadata).catch(() => {});
  }, [profileMetadata]);

  // Al volver al foreground, reintenta el registro. Cubre el caso de
  // "vuelvo de Ajustes tras conceder permisos" y el de "arranqué sin red".
  //
  // ⚠️ AQUÍ NUNCA SE PIDE EL PERMISO (`prompt: false`). En Android, pedirlo
  // abre una actividad del sistema aunque el usuario ya lo haya denegado para
  // siempre: la app pasa a segundo plano y vuelve al instante, este listener
  // lo volvía a pedir… y así ~25 veces por segundo hasta que Android mataba la
  // app (Sentry MCMAPP-2T, 2026-12-04: «se cierra al abrir»). Lo vigila
  // `__tests__/pushRegistrationLoop.test.ts`.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'active' && !registeredThisSession) {
        registerAndSaveToken(metadataRef.current, { prompt: false }).catch(
          () => {},
        );
      }
    });
    return () => sub.remove();
  }, []);
}

/** ¿Ya se guardó el token en esta sesión? Entonces volver a primer plano no
 * repite el registro (ni la petición a exp.host). */
let registeredThisSession = false;
/** El permiso se pide como mucho una vez por sesión. */
let promptedThisSession = false;
/** Registro en curso: las llamadas que se solapan esperan a la misma. */
let inFlight: Promise<void> | null = null;

/** Solo para tests. */
export function __resetPushRegistrationForTests(): void {
  registeredThisSession = false;
  promptedThisSession = false;
  inFlight = null;
}

/** ¿El fallo al pedir el token es pasajero? Ver `isTransientError`. */
export const isTransientPushTokenError = isTransientError;

export function registerAndSaveToken(
  profileMetadata: TokenProfileMetadata | null,
  { prompt = true }: { prompt?: boolean } = {},
): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  if (inFlight) return inFlight;
  inFlight = doRegisterAndSaveToken(profileMetadata, prompt).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doRegisterAndSaveToken(
  profileMetadata: TokenProfileMetadata | null,
  prompt: boolean,
): Promise<void> {
  try {
    // 1. Canales de Android. Antes que los permisos a propósito: crear canales
    // no requiere permiso, y así los ajustes del sistema ya salen poblados
    // cuando el usuario va a mirarlos.
    await syncAndroidNotificationChannels();

    // 2. Permisos
    // Cast to any: TS no resuelve `expo-modules-core` (anidado bajo expo/) y
    // por eso no ve los campos heredados de PermissionResponse (`status`,
    // `granted`...). En runtime sí existen.
    const existing = await Notifications.getPermissionsAsync();
    let granted: boolean = !!existing.granted;

    // Pedirlo solo si toca: al arrancar (no al volver a primer plano), una
    // vez por sesión y si el sistema aún deja preguntar. Ver el listener de
    // AppState de arriba para el porqué.
    if (
      !granted &&
      prompt &&
      !promptedThisSession &&
      existing.canAskAgain !== false
    ) {
      promptedThisSession = true;
      const requested = await Notifications.requestPermissionsAsync();
      granted = !!requested.granted;
    }

    if (!granted) {
      return;
    }

    // 3. Obtener token
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    const token = tokenResponse.data;
    if (!token) {
      return;
    }

    // 4. Cachear
    await cachePushToken(token);

    // 5. Guardar en Firebase
    await saveTokenToFirebase(token, profileMetadata ?? undefined);
    registeredThisSession = true;
  } catch (e) {
    // Sin red (p. ej. `UnknownHostException` al pedir el token a exp.host) o
    // exp.host/FCM con un mal momento no es un fallo: se reintenta solo al
    // volver la app al primer plano. No se manda a Sentry para no tapar los
    // errores de verdad.
    if (isTransientPushTokenError(e)) {
      logger.debug('[push] registerAndSaveToken sin red, se reintentará:', e);
      return;
    }
    // Sin esto, cualquier fallo de permisos/token/escritura era invisible y
    // "no me llegan notificaciones" resultaba indepurable en campo.
    logger.error('[push] registerAndSaveToken:', e);
  }
}
