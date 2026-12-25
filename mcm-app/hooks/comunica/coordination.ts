// Lecturas y escrituras de Coordinación (plan 06 «Datos»).
//
//   · La portada de Coordinación, el resumen, la lista de monitores, las
//     reuniones y la ficha del monitor se guardan en el móvil (por persona).
//   · Los SEGUIMIENTOS no: son lo que una persona escribió sobre otra, como la
//     salud (`persist: false`, en memoria un minuto y solo con conexión).
//   · Las escrituras (lista de monitores, reunión nueva, seguimiento, sesión
//     de hoy y vincular) van por la cola: la pantalla las enseña al momento
//     con su `UploadStatus`, y al subir se relee del servidor.

import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getComunicaApi } from '@/services/comunica';
import type { MonitorsRollParams } from '@/services/comunica/client';
import type {
  AccompanimentOverview,
  AccompanimentPlans,
  AccompanimentPlanWrite,
  FollowUpWrite,
  MeetingWrite,
  MonitorsRollKind,
  MonitorsRollWrite,
  Stage,
} from '@/services/comunica/contract';
import { useArea } from '@/components/comunica/comun/ComunicaAreaProvider';
import { openPlans } from '@/utils/comunica/accompanimentPlans';
import { uuidV4 } from '@/utils/comunica/uuid';
import { areaKey, STALE, useAreaQuery } from './useAreaQuery';
import { useOutbox } from './useOutbox';

export const COORDINATION_KEYS = {
  all: ['coordination'],
  home: ['coordination', 'home'],
  summary: ['coordination', 'summary'],
  meetings: ['coordination', 'meetings'],
  monitorsRoll: (kind: MonitorsRollKind, stage?: string, session?: string) => [
    'coordination',
    'monitors-roll',
    kind,
    stage ?? '',
    session ?? '',
  ],
  accompaniment: ['coordination', 'accompaniment'],
  // Con el nombre de la ruta: `persist.ts` las descarta por él.
  moments: ['coordination', 'accompanimentMoments'],
  plans: ['coordination', 'accompanimentPlans'],
  candidates: ['coordination', 'companionCandidates'],
  monitor: (id: string) => ['coordination', 'monitor', id],
  // El último trozo es el nombre de la ruta: `persist.ts` lo descarta por él.
  followUps: (id: string) => ['coordination', 'monitor', id, 'followUps'],
} as const;

/** Lo que nunca se guarda vive en memoria un minuto. */
const SECRET_GC_MS = 60_000;

export function useCoordination(enabled = true) {
  return useAreaQuery({
    key: COORDINATION_KEYS.home,
    route: 'coordination',
    fetch: () => getComunicaApi().getCoordination(),
    staleTime: STALE.state,
    enabled,
  });
}

export function useCoordinationSummary() {
  return useAreaQuery({
    key: COORDINATION_KEYS.summary,
    route: 'summary',
    fetch: () => getComunicaApi().getCoordinationSummary(),
    staleTime: STALE.state,
  });
}

export function useMonitorsRoll(params: MonitorsRollParams) {
  return useAreaQuery({
    key: COORDINATION_KEYS.monitorsRoll(
      params.kind,
      params.stage,
      params.session,
    ),
    route: 'monitorsRoll',
    fetch: () => getComunicaApi().getMonitorsRoll(params),
    // Al abrirla, lo último: puede haberla pasado otra persona.
    staleTime: STALE.fresh,
  });
}

export function useMeetings() {
  return useAreaQuery({
    key: COORDINATION_KEYS.meetings,
    route: 'meetings',
    fetch: () => getComunicaApi().getMeetings(),
    staleTime: STALE.state,
  });
}

/** Quién acompaña a quién en la delegación (solo acompañamiento). */
export function useAccompaniment(enabled = true) {
  return useAreaQuery({
    key: COORDINATION_KEYS.accompaniment,
    route: 'accompaniment',
    fetch: () => getComunicaApi().getAccompaniment(),
    staleTime: STALE.state,
    enabled,
  });
}

/** Los días con un momento de acompañamiento: ni en el móvil ni sin conexión. */
export function useAccompanimentMoments(enabled = true) {
  return useAreaQuery({
    key: COORDINATION_KEYS.moments,
    route: 'accompanimentMoments',
    fetch: () => getComunicaApi().getAccompanimentMoments(),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled,
  });
}

/**
 * Los acompañamientos programados: ni en el móvil ni sin conexión. `plans` ya
 * sin los que se acaban de escribir y están subiendo; `null`, no se saben.
 */
export function useAccompanimentPlans(enabled = true) {
  const query = useAreaQuery({
    key: COORDINATION_KEYS.plans,
    route: 'accompanimentPlans',
    fetch: () => getComunicaApi().getAccompanimentPlans(),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled,
  });
  const { pending } = useOutbox();
  const data = query.data;
  const plans = useMemo(
    () =>
      data
        ? openPlans(
            data.plans,
            pending.flatMap((e) => {
              if (e.kind !== 'follow-up') return [];
              const w = e.payload as Omit<FollowUpWrite, 'clientId'>;
              return w.type === 'accompaniment'
                ? [{ ...w, monitorId: e.meta.monitorId }]
                : [];
            }),
          )
        : null,
    [data, pending],
  );
  return { query, plans, email: data?.email ?? null };
}

/** Programar, cambiar y quitar: con conexión (salen correos), sin cola. */
export function useAccompanimentPlanWrites() {
  const qc = useQueryClient();

  /** `id` lo pone quien llama: reintentar no programa dos veces. */
  const save = useCallback(
    async (id: string, body: Omit<AccompanimentPlanWrite, 'clientId'>) => {
      const key = areaKey(COORDINATION_KEYS.plans);
      const res = await getComunicaApi().saveAccompanimentPlan(id, {
        clientId: uuidV4(),
        ...body,
      });
      qc.setQueryData<AccompanimentPlans>(key, (old) =>
        old
          ? {
              ...old,
              plans: [...old.plans.filter((p) => p.id !== id), res.plan],
            }
          : old,
      );
      void qc.invalidateQueries({ queryKey: key });
      return res;
    },
    [qc],
  );

  const remove = useCallback(
    async (id: string) => {
      const key = areaKey(COORDINATION_KEYS.plans);
      const res = await getComunicaApi().removeAccompanimentPlan(id);
      qc.setQueryData<AccompanimentPlans>(key, (old) =>
        old ? { ...old, plans: old.plans.filter((p) => p.id !== id) } : old,
      );
      void qc.invalidateQueries({ queryKey: key });
      return res;
    },
    [qc],
  );

  return { save, remove };
}

/** A quién se puede nombrar (se pide al abrir la hoja). */
export function useCompanionCandidates(enabled: boolean) {
  return useAreaQuery({
    key: COORDINATION_KEYS.candidates,
    route: 'companionCandidates',
    fetch: () => getComunicaApi().getCompanionCandidates(),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled,
  });
}

/**
 * Nombrar y repartir. Necesitan conexión (no van por la cola): son ajustes de
 * la delegación, no datos del sábado, y quien los hace espera la respuesta.
 */
export function useAccompanimentWrites() {
  const qc = useQueryClient();

  /** `clientId` lo pone quien llama: reintentar no puede nombrar dos veces. */
  const appoint = useCallback(
    async (personId: string, clientId: string) => {
      const res = await getComunicaApi().appointCompanion({
        clientId,
        personId,
      });
      await qc.invalidateQueries({
        queryKey: areaKey(COORDINATION_KEYS.accompaniment),
      });
      void qc.invalidateQueries({
        queryKey: areaKey(COORDINATION_KEYS.candidates),
      });
      return res.person;
    },
    [qc],
  );

  const assign = useCallback(
    async (companionId: string, add: string[], remove: string[]) => {
      if (add.length + remove.length === 0) return;
      const key = areaKey(COORDINATION_KEYS.accompaniment);
      const res = await getComunicaApi().assignMonitors(companionId, {
        clientId: uuidV4(),
        add,
        remove,
      });
      qc.setQueryData<AccompanimentOverview>(key, (old) =>
        old
          ? {
              ...old,
              companions: old.companions.map((c) =>
                c.person.id === companionId
                  ? { ...c, monitorIds: res.monitorIds }
                  : c,
              ),
            }
          : old,
      );
      void qc.invalidateQueries({ queryKey: key });
    },
    [qc],
  );

  return { appoint, assign };
}

export function useMonitorDetail(id: string) {
  return useAreaQuery({
    key: COORDINATION_KEYS.monitor(id),
    route: 'monitor',
    fetch: () => getComunicaApi().getMonitor(id),
    staleTime: STALE.state,
    enabled: !!id,
  });
}

/** Los seguimientos: nunca en el móvil, solo con conexión. */
export function useFollowUps(id: string, enabled = true) {
  return useAreaQuery({
    key: COORDINATION_KEYS.followUps(id),
    route: 'followUps',
    fetch: () => getComunicaApi().getFollowUps(id),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled: enabled && !!id,
    retry: false,
  });
}

// ── Escrituras (por la cola) ────────────────────────────────────────────────

export const coordinationOutboxKeys = {
  monitorsRoll: (sessionId: string) => `monitors-roll:${sessionId}`,
  meeting: (clientId: string) => `meeting:${clientId}`,
  followUp: (clientId: string) => `follow-up:${clientId}`,
  sessionToday: (eventId: string) => `session-today:${eventId}`,
  /** La misma que «Vincular» del plan 05: la relación es la relación. */
  assign: (membershipId: string) => `membership-group:${membershipId}`,
};

export function useCoordinationWrites() {
  const { outbox } = useArea();

  const saveMonitorsRoll = useCallback(
    async (input: {
      sessionId: string;
      body: Omit<MonitorsRollWrite, 'clientId'>;
      label: string;
      date: string;
      stage?: Stage | null;
    }) => {
      await outbox?.enqueue({
        key: coordinationOutboxKeys.monitorsRoll(input.sessionId),
        kind: 'monitors-roll',
        clientId: uuidV4(),
        payload: input.body,
        meta: {
          sessionId: input.sessionId,
          label: input.label,
          date: input.date,
          kind: input.body.kind,
          ...(input.stage ? { stage: input.stage } : {}),
        },
      });
    },
    [outbox],
  );

  /** Devuelve el `clientId`: la reunión no tiene id hasta que sube. */
  const createMeeting = useCallback(
    async (body: Omit<MeetingWrite, 'clientId'>) => {
      const clientId = uuidV4();
      await outbox?.enqueue({
        key: coordinationOutboxKeys.meeting(clientId),
        kind: 'meeting',
        clientId,
        payload: body,
        meta: { name: body.name, date: body.date, startTime: body.startTime },
      });
      return clientId;
    },
    [outbox],
  );

  const createFollowUp = useCallback(
    async (monitorId: string, body: Omit<FollowUpWrite, 'clientId'>) => {
      const clientId = uuidV4();
      await outbox?.enqueue({
        key: coordinationOutboxKeys.followUp(clientId),
        kind: 'follow-up',
        clientId,
        // El texto se queda en el móvil SOLO hasta que sube.
        payload: body,
        meta: { monitorId },
      });
      return clientId;
    },
    [outbox],
  );

  const createSessionToday = useCallback(
    async (eventId: string) => {
      await outbox?.enqueue({
        key: coordinationOutboxKeys.sessionToday(eventId),
        kind: 'session-today',
        clientId: uuidV4(),
        payload: {},
        meta: { eventId },
      });
    },
    [outbox],
  );

  /** Vincular a un monitor sin grupo: la misma escritura que el plan 05. */
  const assignMonitor = useCallback(
    async (input: {
      membershipId: string;
      personId: string;
      groupId: string;
    }) => {
      await outbox?.enqueue({
        key: coordinationOutboxKeys.assign(input.membershipId),
        kind: 'membership-group',
        clientId: uuidV4(),
        payload: { groupId: input.groupId },
        meta: { ...input, monitor: '1' },
      });
    },
    [outbox],
  );

  return {
    saveMonitorsRoll,
    createMeeting,
    createFollowUp,
    createSessionToday,
    assignMonitor,
  };
}
