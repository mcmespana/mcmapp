// contexts/EventAccessContext.tsx
//
// Eventos restringidos a los inscritos (PLAN_EVENTOS_RESTRINGIDOS, archivado).
// Calcula, para CADA evento del registro con regla (`_meta.access` en modo
// `notice` o `strict`), en qué estado está la persona (`decideEventAccess`) y
// lo expone con `useEventAccess(eventId)`.
//
//   · Sin ningún evento con regla no hace NADA: ni sesión de Comunica, ni
//     llamada al servidor, ni escucha de `isAdmin`. La app, como siempre.
//   · Comprueba al arrancar, al cambiar la sesión de Comunica, al volver a
//     primer plano (como mucho cada 5 min) y con «Comprobar otra vez».
//   · Sin sesión, intenta entrar sola en Comunica con la cuenta de la app
//     (`autoEnterForRestrictedEvent`, con todas sus condiciones).
//   · Al pasar a «concedido», suscribe al tema `event-<id>` (una vez); en modo
//     `strict`, al perderlo, quita la suscripción que puso.
//   · Tras entrar en Comunica desde la puerta, vuelve al evento
//     (`utils/eventReturnTo.ts`).

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useActiveMeta } from '@/contexts/ActiveEventContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/AppToastContext';
import { useEventSubscriptions } from '@/contexts/EventSubscriptionsContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { getComunicaApi, isComunicaApiAvailable } from '@/services/comunica';
import { autoEnterForRestrictedEvent } from '@/services/comunica/appAccount';
import {
  fetchEventAccess,
  readCachedEventAccess,
} from '@/services/comunica/eventAccess';
import {
  getSessionState,
  initSession,
  subscribeSession,
  type SessionState,
} from '@/services/comunica/session';
import type { PersonChoice } from '@/services/comunica/contract';
import {
  decideEventAccess,
  isApplePrivateRelay,
  isRestricted,
  type EventAccessDecision,
  type EventAccessRule,
  type RemoteEventAccess,
} from '@/utils/eventAccess';
import { takePendingEventReturnTo } from '@/utils/eventReturnTo';
import { logger } from '@/utils/logger';

/** Al volver a primer plano, como mucho una comprobación cada 5 min. */
export const FOREGROUND_RECHECK_MS = 5 * 60 * 1000;
const AUTO_SUBSCRIBED_KEY = '@eventAccess/autoSubscribed';

export interface EventAccessView extends EventAccessDecision {
  rule: EventAccessRule | null;
}

export interface ChooseOffer {
  idToken: string;
  choices: PersonChoice[];
}

interface EventAccessContextValue {
  get: (eventId: string) => EventAccessView;
  recheck: () => void;
  /** El correo de la cuenta de la app es de varias fichas: «¿Quién eres?». */
  choose: ChooseOffer | null;
  /** La cuenta de la app es de Apple con el correo oculto. */
  hiddenEmail: boolean;
  /** Nombre de quien ha entrado en Comunica (para «Has entrado como…»). */
  personName: string | null;
}

const OPEN: EventAccessView = {
  state: 'open',
  visible: true,
  adminBypass: false,
  rule: null,
};

const EventAccessContext = createContext<EventAccessContextValue>({
  get: () => OPEN,
  recheck: () => {},
  choose: null,
  hiddenEmail: false,
  personName: null,
});

const SIGNED_OUT: SessionState = { status: 'signedOut', me: null };

export function EventAccessProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { events } = useActiveMeta();
  const { user } = useAuth();
  const { toast } = useToast();
  const subs = useEventSubscriptions();

  const ruled = useMemo(
    () => events.filter((e) => isRestricted(e.access)),
    [events],
  );
  const rulesKey = ruled
    .map((e) => `${e.id}:${e.access?.mode}:${e.access?.family ? 1 : 0}`)
    .join('|');
  const hasRules = ruled.length > 0;
  // `id -> family`: lo que necesita la caché y el servidor.
  const families = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const e of ruled) out[e.id] = e.access?.family ?? true;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clave estable es `rulesKey`
  }, [rulesKey]);
  const familiesRef = useRef(families);
  familiesRef.current = families;

  const { isAdmin } = useAdminStatus(hasRules);

  // ── Sesión de Comunica (solo si hay reglas) ───────────────────────────────
  const [session, setSession] = useState<SessionState>(SIGNED_OUT);
  const [sessionKnown, setSessionKnown] = useState(false);
  useEffect(() => {
    if (!hasRules) return;
    if (!isComunicaApiAvailable()) {
      setSession(SIGNED_OUT);
      setSessionKnown(true);
      return;
    }
    try {
      getComunicaApi(); // configura la sesión (dónde vive el refresco)
    } catch (e) {
      logger.warn('[eventAccess] sin servidor de Comunica', e);
      setSessionKnown(true);
      return;
    }
    let prev = getSessionState().status;
    const sync = () => {
      const s = getSessionState();
      setSession(s);
      if (s.status !== 'loading') setSessionKnown(true);
      // Acaba de entrar (desde la puerta de un evento): de vuelta al evento.
      if (prev === 'signedOut' && s.status === 'signedIn') {
        const back = takePendingEventReturnTo();
        if (back) setTimeout(() => router.navigate(back as never), 0);
      }
      prev = s.status;
    };
    void initSession().then(sync);
    sync();
    return subscribeSession(sync);
  }, [hasRules]);

  const sessionStatus = sessionKnown ? session.status : 'loading';
  const personId = session.status === 'signedIn' ? session.me?.personId : null;

  // ── Respuestas del servidor (por persona) ─────────────────────────────────
  const [remote, setRemote] = useState<{
    personId: string | null;
    byId: Record<string, RemoteEventAccess>;
  }>({ personId: null, byId: {} });
  const inflight = useRef(false);
  // Algo cambió (persona, reglas) a mitad de una comprobación: otra al acabar.
  const again = useRef(false);
  const lastCheck = useRef(0);

  const runCheck = useCallback(async function check(
    force: boolean,
  ): Promise<void> {
    const ids = Object.keys(familiesRef.current);
    if (ids.length === 0) return;
    const s = getSessionState();
    if (s.status !== 'signedIn' || !s.me) return;
    if (inflight.current) {
      if (force) again.current = true;
      return;
    }
    if (!force && Date.now() - lastCheck.current < FOREGROUND_RECHECK_MS)
      return;
    inflight.current = true;
    again.current = false;
    lastCheck.current = Date.now();
    const pid = s.me.personId;
    try {
      // Lo guardado, al instante (sin red en el local, esto es lo que vale).
      const cached = await readCachedEventAccess(pid, familiesRef.current);
      setRemote((prev) => {
        const same = prev.personId === pid;
        const byId: Record<string, RemoteEventAccess> = {};
        for (const id of ids) {
          if (cached[id]) byId[id] = { kind: 'answer', answer: cached[id] };
          else if (same && prev.byId[id]?.kind === 'answer')
            byId[id] = prev.byId[id];
          else byId[id] = { kind: 'loading' };
        }
        return { personId: pid, byId };
      });
      const res = await fetchEventAccess(familiesRef.current);
      if (res.kind === 'signedOut') return;
      setRemote((prev) => {
        if (prev.personId !== pid) return prev;
        const byId: Record<string, RemoteEventAccess> = { ...prev.byId };
        for (const id of ids) {
          const a = res.answers[id];
          byId[id] = a ? { kind: 'answer', answer: a } : { kind: 'error' };
        }
        return { personId: pid, byId };
      });
    } finally {
      inflight.current = false;
      if (again.current) void check(true);
    }
  }, []);

  // Al arrancar, al cambiar de persona o de reglas.
  useEffect(() => {
    if (!hasRules || sessionStatus !== 'signedIn' || !personId) return;
    void runCheck(true);
  }, [hasRules, sessionStatus, personId, rulesKey, runCheck]);

  // Al volver a primer plano (como mucho cada 5 min).
  useEffect(() => {
    if (!hasRules) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void runCheck(false);
    });
    return () => sub.remove();
  }, [hasRules, runCheck]);

  // ── Entrada automática en Comunica ────────────────────────────────────────
  const [choose, setChoose] = useState<ChooseOffer | null>(null);
  const autoTrying = useRef(false);
  const email = user?.email ?? null;
  useEffect(() => {
    if (sessionStatus === 'signedIn') setChoose(null);
    if (!hasRules || sessionStatus !== 'signedOut' || !email) return;
    if (!isComunicaApiAvailable() || autoTrying.current) return;
    autoTrying.current = true;
    void autoEnterForRestrictedEvent({ hasRestrictedEvent: true, email })
      .then((r) => {
        if (r.kind === 'entered') {
          toast.show({
            label: `Hemos entrado en Comunica con tu cuenta (${email})`,
          });
        } else if (r.kind === 'choose') {
          setChoose({ idToken: r.idToken, choices: r.choices });
        }
      })
      .finally(() => {
        autoTrying.current = false;
      });
  }, [hasRules, sessionStatus, email, toast]);

  // ── Decisiones ────────────────────────────────────────────────────────────
  const decisions = useMemo(() => {
    const out: Record<string, EventAccessView> = {};
    for (const e of ruled) {
      const r =
        remote.personId === personId && personId
          ? (remote.byId[e.id] ?? { kind: 'none' as const })
          : { kind: 'none' as const };
      out[e.id] = {
        ...decideEventAccess({
          rule: e.access,
          isAdmin,
          session: sessionStatus,
          remote: r,
        }),
        rule: e.access ?? null,
      };
    }
    return out;
  }, [ruled, remote, personId, isAdmin, sessionStatus]);

  // ── Suscripción automática al tema del evento ─────────────────────────────
  const [autoSubscribed, setAutoSubscribed] = useState<string[] | null>(null);
  useEffect(() => {
    if (!hasRules || autoSubscribed) return;
    AsyncStorage.getItem(AUTO_SUBSCRIBED_KEY)
      .then((raw) => {
        const v = raw ? (JSON.parse(raw) as unknown) : [];
        setAutoSubscribed(
          Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [],
        );
      })
      .catch(() => setAutoSubscribed([]));
  }, [hasRules, autoSubscribed]);

  const { loading: subsLoading, wasPrompted, markPrompted } = subs;
  const { subscribe, unsubscribe, isSubscribed } = subs;
  useEffect(() => {
    if (!hasRules || subsLoading || !autoSubscribed) return;
    let next = autoSubscribed;
    for (const [id, d] of Object.entries(decisions)) {
      if (d.state === 'granted' && !wasPrompted(id)) {
        if (!isSubscribed(id)) subscribe(id);
        markPrompted(id);
        if (!next.includes(id)) next = [...next, id];
      } else if (
        d.rule?.mode === 'strict' &&
        (d.state === 'not-enrolled' || d.state === 'needs-comunica') &&
        next.includes(id)
      ) {
        unsubscribe(id);
        next = next.filter((x) => x !== id);
      }
    }
    if (next !== autoSubscribed) {
      setAutoSubscribed(next);
      AsyncStorage.setItem(AUTO_SUBSCRIBED_KEY, JSON.stringify(next)).catch(
        () => {},
      );
    }
  }, [
    hasRules,
    subsLoading,
    autoSubscribed,
    decisions,
    wasPrompted,
    markPrompted,
    subscribe,
    unsubscribe,
    isSubscribed,
  ]);

  const get = useCallback(
    (eventId: string) => decisions[eventId] ?? OPEN,
    [decisions],
  );
  const recheck = useCallback(() => void runCheck(true), [runCheck]);

  const value = useMemo(
    () => ({
      get,
      recheck,
      choose,
      hiddenEmail: isApplePrivateRelay(email),
      personName:
        session.status === 'signedIn' ? (session.me?.name ?? null) : null,
    }),
    [get, recheck, choose, email, session],
  );

  return (
    <EventAccessContext.Provider value={value}>
      {children}
    </EventAccessContext.Provider>
  );
}

/** Todo el contexto (la puerta necesita las acciones). */
export function useEventAccessContext(): EventAccessContextValue {
  return useContext(EventAccessContext);
}

/** Estado de acceso de un evento. Sin regla: `open`. */
export function useEventAccess(eventId: string | null | undefined) {
  const { get } = useContext(EventAccessContext);
  return eventId ? get(eventId) : OPEN;
}

/** ¿Se ve el evento? (modo `strict` sin acceso = no). */
export function useIsEventVisible(): (eventId: string) => boolean {
  const { get } = useContext(EventAccessContext);
  return useCallback((eventId: string) => get(eventId).visible, [get]);
}
