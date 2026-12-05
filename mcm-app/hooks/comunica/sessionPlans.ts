// hooks/comunica/sessionPlans.ts
//
// La sesión del sábado (docs/funcionalidades/SESION_MONITORES.md):
//
//   · Coordinación: los horarios, los envíos y el detalle de uno (quién la ha
//     leído). Mandar, corregir, retirar y recordar NO van por la cola: hace
//     falta conexión y la respuesta dice a cuántos ha llegado (como
//     «Recordar que pasen lista»). El `clientId` lo guarda quien llama entre
//     reintentos.
//   · Monitor: «mis sesiones» (guardadas en el móvil: se leen sin cobertura)
//     y marcarla abierta o leída, por la cola (`plan-read`). Lo leído se pinta
//     al momento y quita la Live Activity «sin leer».

import { useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { comunicaNow, getComunicaApi } from '@/services/comunica';
import type {
  MySessionPlansResponse,
  SessionPlanNudge,
  SessionPlanUpdate,
  SessionPlanWrite,
  SessionSchedulesWrite,
} from '@/services/comunica/contract';
import {
  markSesionLocallyRead,
  setSesionPlans,
} from '@/services/liveActivity/sesionLive';
import { useArea } from '@/components/comunica/comun/ComunicaAreaProvider';
import { uuidV4 } from '@/utils/comunica/uuid';
import { areaKey, STALE, useAreaQuery } from './useAreaQuery';

export const SESSION_PLAN_KEYS = {
  schedules: ['coordination', 'session-schedules'],
  plans: ['coordination', 'session-plans'],
  plan: (id: string) => ['coordination', 'session-plan', id],
  mine: ['pasar-lista', 'session-plans'],
} as const;

export function useSessionSchedules(enabled = true) {
  return useAreaQuery({
    key: SESSION_PLAN_KEYS.schedules,
    route: 'sessionSchedules',
    fetch: () => getComunicaApi().getSessionSchedules(),
    staleTime: STALE.structure,
    enabled,
  });
}

/** `enabled`: la portada solo la pide a quien coordina. */
export function useSessionPlans(enabled = true) {
  return useAreaQuery({
    key: SESSION_PLAN_KEYS.plans,
    route: 'sessionPlans',
    fetch: () => getComunicaApi().getSessionPlans(),
    staleTime: STALE.state,
    enabled,
  });
}

/** El detalle (quién la ha leído): se refresca a menudo. */
export function useSessionPlan(id: string) {
  return useAreaQuery({
    key: SESSION_PLAN_KEYS.plan(id),
    route: 'sessionPlan',
    fetch: () => getComunicaApi().getSessionPlan(id),
    staleTime: 60_000,
    enabled: !!id,
  });
}

/** Mis sesiones (monitor). Lo que llega alimenta la pantalla de bloqueo. */
export function useMySessionPlans(enabled = true) {
  const q = useAreaQuery({
    key: SESSION_PLAN_KEYS.mine,
    route: 'mySessionPlans',
    fetch: () => getComunicaApi().getMySessionPlans(),
    staleTime: STALE.state,
    enabled,
  });
  const data = q.data;
  useEffect(() => {
    if (data) setSesionPlans(data.plans);
  }, [data]);
  return q;
}

/** Coordinación: mandar, corregir, retirar, recordar y los horarios. */
export function useSessionPlanActions() {
  const qc = useQueryClient();
  const refresh = useCallback(
    (planId?: string) => {
      void qc.invalidateQueries({ queryKey: areaKey(SESSION_PLAN_KEYS.plans) });
      if (planId) {
        void qc.invalidateQueries({
          queryKey: areaKey(SESSION_PLAN_KEYS.plan(planId)),
        });
      }
    },
    [qc],
  );

  const create = useCallback(
    async (body: SessionPlanWrite) => {
      const r = await getComunicaApi().createSessionPlan(body);
      refresh(r.plan.id);
      return r;
    },
    [refresh],
  );

  const update = useCallback(
    async (id: string, body: SessionPlanUpdate) => {
      const r = await getComunicaApi().updateSessionPlan(id, body);
      refresh(id);
      return r;
    },
    [refresh],
  );

  const withdraw = useCallback(
    async (id: string) => {
      const r = await getComunicaApi().withdrawSessionPlan(id);
      refresh(id);
      return r;
    },
    [refresh],
  );

  const nudge = useCallback(
    async (id: string, body: SessionPlanNudge) => {
      const r = await getComunicaApi().nudgeSessionPlan(id, body);
      refresh(id);
      return r;
    },
    [refresh],
  );

  const saveSchedules = useCallback(
    async (body: SessionSchedulesWrite) => {
      const r = await getComunicaApi().putSessionSchedules(body);
      void qc.invalidateQueries({
        queryKey: areaKey(SESSION_PLAN_KEYS.schedules),
      });
      return r;
    },
    [qc],
  );

  return { create, update, withdraw, nudge, saveSchedules };
}

/** Monitor: «la he abierto» y «ya la he leído», por la cola. */
export function useMarkSessionPlan() {
  const qc = useQueryClient();
  const { outbox } = useArea();
  return useCallback(
    async (planId: string, state: 'seen' | 'read'): Promise<boolean> => {
      // Sin la cola (aún no está montada) no se apunta nada: se reintenta.
      if (!outbox && state === 'seen') return false;
      const at = comunicaNow().toISOString();
      // Al momento en la pantalla y en la de bloqueo.
      qc.setQueryData<MySessionPlansResponse>(
        areaKey(SESSION_PLAN_KEYS.mine),
        (old) =>
          old
            ? {
                ...old,
                plans: old.plans.map((p) =>
                  p.id !== planId
                    ? p
                    : state === 'read'
                      ? { ...p, seenAt: p.seenAt ?? at, readAt: p.readAt ?? at }
                      : { ...p, seenAt: p.seenAt ?? at },
                ),
              }
            : old,
      );
      if (state === 'read') markSesionLocallyRead(planId, at);
      await outbox?.enqueue({
        key: `plan-read:${planId}:${state}`,
        kind: 'plan-read',
        clientId: uuidV4(),
        payload: { state },
        meta: { planId },
      });
      return !!outbox;
    },
    [qc, outbox],
  );
}
