// El motor del área nativa, montado en el `_layout` de la pestaña (plan 01).
// No en la raíz de la app: así no toca al resto y se va con el interruptor.
//
//   · `QueryClient` propio. Refresca lo que está en pantalla al volver la app y
//     al recuperar la conexión.
//   · La sesión (plan 02): se lee al montar.
//   · La caché, guardada en el móvil POR PERSONA: al entrar se recupera (sin
//     cobertura se ve lo de la última vez) y se va guardando. Solo las
//     consultas con `persist: true` (`ROUTES` del contrato), y NUNCA las de
//     salud ni datos personales aunque alguien las marque. Si no cabe, se
//     sacrifican las fichas más viejas, no la caché entera; si el móvil no
//     deja escribir, se queda lo de la vez anterior.
//   · La cola de escrituras de esa persona, que sube al encolar, al
//     reconectar, al volver la app y al abrir una pantalla del área. Sabe
//     subir listas (plan 04), avisos, pañuelos y vincular a un grupo (plan 05),
//     y la lista de monitores, reuniones, seguimientos y la sesión de hoy
//     (plan 06).
//     Se crea al entrar y se APAGA (`dispose`) al salir o cambiar de persona:
//     ni reintentos ni escrituras de A después.

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState, Platform } from 'react-native';
import * as Network from 'expo-network';
import {
  focusManager,
  hydrate,
  IsRestoringProvider,
  onlineManager,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from '@tanstack/react-query';
import {
  getComunicaApi,
  getFakeServer,
  isComunicaApiAvailable,
} from '@/services/comunica';
import type {
  AccompanimentPlans,
  CheckinResult,
  DeviceRegistration,
  ManagedEventDetail,
  FollowUpsResponse,
  FollowUpWrite,
  FollowUpWriteResult,
  MeetingWrite,
  MonitorProfile,
  MonitorsRollWrite,
  EventRollWrite,
  NoticeWrite,
  NoticeWriteResult,
  ParticipantProfile,
  PeopleIndex,
  RollWrite,
  RollWriteResult,
  SetScarf,
} from '@/services/comunica/contract';
import { openPlans } from '@/utils/comunica/accompanimentPlans';
import { createOutbox, type Outbox } from '@/services/comunica/outbox';
import {
  getSessionState,
  initSession,
  onSessionEnd,
  subscribeSession,
  type SessionState,
} from '@/services/comunica/session';
import { readDrawer, writeDrawer } from '@/services/comunica/storage';
import { setWorkingDelegation } from '@/services/comunica/delegation';
import type { MonitorChanges } from '@/utils/comunica/monitorProfile';
import { dehydrateArea, fitForStorage } from '@/services/comunica/persist';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import { useAreaBridge } from '@/hooks/comunica/useAreaBridge';
import { logger } from '@/utils/logger';
import {
  CHECKIN_KIND,
  CHECKIN_NOTE_KIND,
  CHECKIN_ROOM_KIND,
  CHECKIN_PAY_KIND,
  withCheckins,
  type CheckinPayload,
  type NotePayload,
  type RoomPayload,
  type PayPayload,
} from '@/utils/comunica/checkin';

export function createAreaQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Lo guardado se queda: sin cobertura, se sigue viendo.
        gcTime: 24 * 60 * 60_000,
        refetchOnReconnect: true,
        refetchOnWindowFocus: true,
        networkMode: 'offlineFirst',
      },
      mutations: { networkMode: 'offlineFirst' },
    },
  });
}

/**
 * Cambio de persona (entrar, salir, otra persona): nada de la anterior se
 * queda en la caché. No vale `clear()`: deja huérfana cualquier consulta con
 * una pantalla montada, y al abrir una pantalla en frío (un enlace, un aviso,
 * recargar la web) la pantalla pide sus datos ANTES de que la sesión acabe de
 * restaurarse, así que se quedaba en el esqueleto para siempre. Lo que no se
 * ve se borra; lo que se ve vuelve a su estado inicial y, si hay persona, se
 * pide de nuevo como ella.
 */
function forgetPreviousPerson(qc: QueryClient, signedIn: boolean) {
  qc.getMutationCache().clear();
  qc.removeQueries({ predicate: (q) => q.getObserversCount() === 0 });
  if (signedIn) void qc.resetQueries();
  else
    qc.getQueryCache()
      .getAll()
      .forEach((q) => q.reset());
}

let wired = false;
function wireManagers() {
  if (wired || Platform.OS === 'web') return;
  wired = true;
  focusManager.setEventListener((setFocused) => {
    const sub = AppState.addEventListener('change', (s) =>
      setFocused(s === 'active'),
    );
    return () => sub.remove();
  });
  onlineManager.setEventListener((setOnline) => {
    const sub = Network.addNetworkStateListener((s) =>
      setOnline(!!s.isConnected),
    );
    return () => sub.remove();
  });
}

/** Cada cuánto, como mucho, se guarda la caché en el móvil. */
const PERSIST_DEBOUNCE_MS = 1_000;

/** ¿Sigue dentro esta persona? Lo de otra (o de nadie) no se guarda. */
const stillSignedIn = (personId: string) => {
  const s = getSessionState();
  return s.status === 'signedIn' && s.me?.personId === personId;
};

interface AreaContextValue {
  session: SessionState;
  outbox: Outbox | null;
  /** Se ha recuperado ya lo guardado de esta persona. */
  restored: boolean;
}

const AreaContext = createContext<AreaContextValue>({
  session: { status: 'loading', me: null },
  outbox: null,
  restored: false,
});

export const useArea = () => useContext(AreaContext);

const noop = () => () => {};

export default function ComunicaAreaProvider({
  children,
  client,
}: {
  children: React.ReactNode;
  client?: QueryClient;
}) {
  const [qc] = useState(() => client ?? createAreaQueryClient());
  const available = isComunicaApiAvailable();
  const session = useSyncExternalStore(
    available ? subscribeSession : noop,
    getSessionState,
  );
  const personId =
    session.status === 'signedIn' ? (session.me?.personId ?? null) : null;
  const [restoredFor, setRestoredFor] = useState<string | null>(null);
  // Hasta saber quién es y recuperar lo suyo, las consultas ESPERAN (unos
  // milisegundos). Antes salían ya: una tanda sin sesión (401), otra al
  // entrar y otra más al vaciar la caché de «la persona anterior», y nunca
  // aprovechaban lo guardado aunque fuera de hace un minuto. Abrir la app eran
  // unas 17 peticiones, cada una arrancando un servidor (24/12/2026).
  const waiting =
    available &&
    (session.status === 'loading' || (!!personId && restoredFor !== personId));

  useEffect(() => wireManagers(), []);

  useEffect(() => {
    if (!available) return;
    getComunicaApi(); // configura la sesión
    void initSession();
  }, [available]);

  // Con el servidor falso, tocar un mando (el reloj, sin conexión…) vuelve a
  // pedir lo que hay en pantalla.
  useEffect(() => {
    if (!available) return;
    const fake = getFakeServer();
    if (!fake) return;
    return fake.subscribe(() => {
      qc.invalidateQueries({ queryKey: ['comunica'] });
    });
  }, [qc, available]);

  // La delegación de trabajo de ESTA persona (plan 17): la que eligió, si
  // eligió; al salir o cambiar de persona, la de la ficha.
  useEffect(() => {
    setWorkingDelegation(null);
    if (!personId) return;
    let cancelled = false;
    const offEnd = onSessionEnd(() => setWorkingDelegation(null));
    void readDrawer<string>(personId, 'delegation').then((saved) => {
      if (!cancelled && typeof saved === 'string' && saved)
        setWorkingDelegation(saved);
    });
    return () => {
      cancelled = true;
      offEnd();
    };
  }, [personId]);

  // La caché de ESTA persona: se recupera al entrar y se guarda al cambiar.
  useEffect(() => {
    forgetPreviousPerson(qc, !!personId);
    if (!personId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      timer = null;
    };
    // Al salir, se para ANTES de que se borre nada (no espera a React).
    const offEnd = onSessionEnd(stop);
    readDrawer<DehydratedState>(personId, 'queries')
      .then((saved) => {
        if (cancelled) return;
        if (saved) {
          try {
            hydrate(qc, saved);
          } catch (e) {
            logger.warn('[comunica] caché ilegible', e);
          }
        }
        setRestoredFor(personId);
      })
      .catch((e) => {
        logger.warn('[comunica] caché ilegible', e);
        // Sin lo guardado se sigue igual: que nadie se quede esperando.
        if (!cancelled) setRestoredFor(personId);
      });
    const unsub = qc.getQueryCache().subscribe(() => {
      if (timer || cancelled) return;
      timer = setTimeout(() => {
        timer = null;
        if (cancelled || !stillSignedIn(personId)) return;
        try {
          // `writeDrawer` no lanza: si no cabe, se queda lo de antes.
          void writeDrawer(
            personId,
            'queries',
            fitForStorage(dehydrateArea(qc)),
          );
        } catch (e) {
          logger.warn('[comunica] no se ha podido guardar la caché', e);
        }
      }, PERSIST_DEBOUNCE_MS);
    });
    return () => {
      stop();
      offEnd();
      unsub();
    };
  }, [qc, personId]);

  // La cola de esta persona: se crea al entrar (sin efectos: solo memoria) y
  // se apaga al salir o cambiar de persona (abajo).
  const outbox = useMemo<Outbox | null>(() => {
    if (!personId) return null;
    return createOutbox({
      personId,
      handlers: {
        roll: (e) =>
          getComunicaApi().saveRoll(
            e.meta.sessionId,
            e.meta.groupId,
            // El `clientId` es el de la entrada: el mismo en cada reintento.
            { ...(e.payload as RollWrite), clientId: e.clientId },
          ),
        // Grupos y fichas (plan 05).
        notice: (e) =>
          getComunicaApi().createNotice(e.meta.personId, {
            ...(e.payload as Omit<NoticeWrite, 'clientId'>),
            clientId: e.clientId,
          }),
        scarf: (e) =>
          getComunicaApi().setScarf(e.meta.personId, {
            scarf: (e.payload as { scarf: SetScarf }).scarf,
            clientId: e.clientId,
          }),
        'membership-group': (e) =>
          getComunicaApi().assignGroup(e.meta.membershipId, {
            groupId: (e.payload as { groupId: string }).groupId,
            clientId: e.clientId,
          }),
        // Coordinación (plan 06).
        'monitors-roll': (e) =>
          getComunicaApi().saveMonitorsRoll(e.meta.sessionId, {
            ...(e.payload as Omit<MonitorsRollWrite, 'clientId'>),
            clientId: e.clientId,
          }),
        meeting: (e) =>
          getComunicaApi().createMeeting({
            ...(e.payload as Omit<MeetingWrite, 'clientId'>),
            clientId: e.clientId,
          }),
        'follow-up': (e) =>
          getComunicaApi().createFollowUp(e.meta.monitorId, {
            ...(e.payload as Omit<FollowUpWrite, 'clientId'>),
            clientId: e.clientId,
          }),
        'session-today': (e) =>
          getComunicaApi().createSessionToday(e.meta.eventId, {
            clientId: e.clientId,
          }),
        // Pasar lista en un evento (plan 07): el día viaja en el payload, así
        // que lo que sube mañana crea la sesión de HOY.
        'event-roll': (e) =>
          getComunicaApi().saveEventRoll(e.meta.eventId, {
            ...(e.payload as Omit<EventRollWrite, 'clientId'>),
            clientId: e.clientId,
          }),
        // Avisos en el móvil (plan 08): el alta de este móvil.
        device: (e) =>
          getComunicaApi().registerDevice({
            ...(e.payload as Omit<DeviceRegistration, 'clientId'>),
            clientId: e.clientId,
          }),
        // Gestor de un evento (plan 18): el check-in de Comunica Tools. Sin
        // `clientId` en el contrato: marcar dos veces lo mismo deja lo mismo, y
        // la hora en que se marcó (`at`) viaja en la entrada.
        [CHECKIN_KIND]: (e) =>
          getComunicaApi().checkinManaged(
            e.meta.eventId,
            e.payload as CheckinPayload,
          ),
        [CHECKIN_NOTE_KIND]: (e) =>
          getComunicaApi().noteManaged(
            e.meta.eventId,
            e.payload as NotePayload,
          ),
        [CHECKIN_ROOM_KIND]: (e) =>
          getComunicaApi().setManagedRoom(
            e.meta.eventId,
            e.payload as RoomPayload,
          ),
        [CHECKIN_PAY_KIND]: (e) =>
          getComunicaApi().payManaged(e.meta.eventId, e.payload as PayPayload),
        // La sesión del sábado: «la he abierto» / «ya la he leído».
        'plan-read': (e) =>
          getComunicaApi().readSessionPlan(e.meta.planId, {
            state: (e.payload as { state: 'seen' | 'read' }).state,
            clientId: e.clientId,
          }),
        // Mis datos de monitor (plan 09): solo lo que difiere de lo confirmado.
        'me-monitor': (e) =>
          getComunicaApi().updateMyMonitorProfile({
            changes: (e.payload as { changes: MonitorChanges }).changes,
            clientId: e.clientId,
          }),
      },
      onApplied: (e, result) => {
        if (e.kind === 'roll') {
          const res = result as RollWriteResult;
          const rollKey = areaKey([
            'pasar-lista',
            'roll',
            e.meta.sessionId,
            e.meta.groupId,
          ]);
          // Una lectura que salió antes de subir (al volver la app salen las
          // dos a la vez) y llega ahora traería la lista de antes.
          void qc.cancelQueries({ queryKey: rollKey, exact: true });
          qc.setQueryData(rollKey, res.roll);
          void qc.invalidateQueries({
            queryKey: areaKey(['pasar-lista', 'today']),
          });
        }
        // Lo subido se pone en la caché al momento (sin esperar a releer) y
        // luego se relee: la pantalla no parpadea entre «Subida» y lo nuevo.
        const personKey = areaKey(['grupos', 'person', e.meta.personId]);
        if (e.kind === 'notice') {
          const { notice } = result as NoticeWriteResult;
          qc.setQueryData<ParticipantProfile>(personKey, (old) =>
            old && !old.notices.some((n) => n.id === notice.id)
              ? { ...old, notices: [...old.notices, notice] }
              : old,
          );
          void qc.invalidateQueries({ queryKey: personKey });
        }
        if (e.kind === 'scarf') {
          const { scarf } = e.payload as { scarf: SetScarf };
          qc.setQueryData<ParticipantProfile>(personKey, (old) =>
            old ? { ...old, scarf } : old,
          );
          void qc.invalidateQueries({ queryKey: personKey });
        }
        // Coordinación: lo que diga el servidor es la verdad (la lista de
        // monitores NO se verifica comparando con lo de antes, plan 06 §3).
        if (e.kind === 'monitors-roll' || e.kind === 'session-today') {
          void qc.invalidateQueries({ queryKey: areaKey(['coordination']) });
          void qc.invalidateQueries({
            queryKey: areaKey(['pasar-lista', 'today']),
          });
        }
        if (e.kind === 'meeting') {
          void qc.invalidateQueries({ queryKey: areaKey(['coordination']) });
          void qc.invalidateQueries({
            queryKey: areaKey(['pasar-lista', 'today']),
          });
        }
        if (e.kind === 'follow-up') {
          const { item } = result as FollowUpWriteResult;
          const key = areaKey(['coordination', 'monitor', e.meta.monitorId]);
          qc.setQueryData<FollowUpsResponse>([...key, 'followUps'], (old) =>
            old && !old.items.some((x) => x.id === item.id)
              ? { ...old, items: [item, ...old.items] }
              : old,
          );
          void qc.invalidateQueries({ queryKey: [...key, 'followUps'] });
          // Puede ser un momento de acompañamiento más, y cerrar el que estaba
          // programado: se quita ya, sin que parpadee mientras se relee.
          const plans = areaKey(['coordination', 'accompanimentPlans']);
          const w = e.payload as FollowUpWrite;
          if (w.type === 'accompaniment') {
            const written = { ...w, monitorId: e.meta.monitorId };
            qc.setQueryData<AccompanimentPlans>(plans, (old) =>
              old ? { ...old, plans: openPlans(old.plans, [written]) } : old,
            );
            void qc.invalidateQueries({ queryKey: plans });
          }
          void qc.invalidateQueries({
            queryKey: areaKey(['coordination', 'accompanimentMoments']),
          });
        }
        if (e.kind === 'plan-read') {
          void qc.invalidateQueries({
            queryKey: areaKey(['pasar-lista', 'session-plans']),
          });
        }
        if (e.kind === 'event-roll') {
          void qc.invalidateQueries({
            queryKey: areaKey(['events', e.meta.eventId, 'roll']),
          });
        }
        if (
          e.kind === CHECKIN_KIND ||
          e.kind === CHECKIN_NOTE_KIND ||
          e.kind === CHECKIN_ROOM_KIND ||
          e.kind === CHECKIN_PAY_KIND
        ) {
          // Cómo han quedado, al momento en el evento guardado; la lista de
          // eventos (los «llegados») se relee cuando se vuelva a ella.
          const { checkins } = result as CheckinResult;
          qc.setQueryData<ManagedEventDetail>(
            areaKey(['managed-events', e.meta.eventId]),
            (old) => (old ? withCheckins(old, checkins) : old),
          );
          void qc.invalidateQueries({
            queryKey: areaKey(['managed-events']),
            exact: true,
            refetchType: 'none',
          });
        }
        if (e.kind === 'me-monitor') {
          // Lo subido pasa a ser lo confirmado al momento, y luego se relee.
          const { changes } = e.payload as { changes: MonitorChanges };
          const key = areaKey(['yo', 'monitor']);
          qc.setQueryData<MonitorProfile>(key, (old) =>
            old ? { ...old, ...changes } : old,
          );
          void qc.invalidateQueries({ queryKey: key });
        }
        if (e.kind === 'membership-group') {
          // La portada, la lista de monitores y la ficha de quien se vincula.
          void qc.invalidateQueries({ queryKey: areaKey(['coordination']) });
          const { groupId } = e.payload as { groupId: string };
          qc.setQueryData<PeopleIndex>(
            areaKey(['grupos', 'people']),
            (old) =>
              old && {
                ...old,
                people: old.people.map((p) =>
                  p.unassignedMembershipId === e.meta.membershipId
                    ? { ...p, groupId, unassignedMembershipId: undefined }
                    : p,
                ),
              },
          );
          void qc.invalidateQueries({ queryKey: areaKey(['grupos']) });
          void qc.invalidateQueries({
            queryKey: areaKey(['pasar-lista', 'groups']),
          });
        }
      },
    });
  }, [qc, personId]);

  useEffect(() => {
    if (!outbox) return;
    const box = outbox;
    // Salir la apaga en el acto, antes de borrar el móvil.
    const offEnd = onSessionEnd(() => box.dispose());
    box
      .load()
      .then(() => box.wake())
      .catch((e) => logger.warn('[comunica] cola ilegible', e));
    const offOnline = onlineManager.subscribe((online) => {
      if (online) void box.wake();
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void box.wake();
    });
    return () => {
      offEnd();
      offOnline();
      sub.remove();
      box.dispose();
    };
  }, [outbox]);

  // Avisos (plan 08): la cola para la raíz y refrescar al llegar un aviso.
  useAreaBridge(qc, outbox);

  const value = useMemo(
    () => ({
      session,
      outbox,
      restored: !!personId && restoredFor === personId,
    }),
    [session, outbox, personId, restoredFor],
  );

  return (
    <QueryClientProvider client={qc}>
      <IsRestoringProvider value={waiting}>
        <AreaContext.Provider value={value}>{children}</AreaContext.Provider>
      </IsRestoringProvider>
    </QueryClientProvider>
  );
}
