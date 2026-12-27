// services/comunica/fake/accompaniment.ts
//
// El acompañamiento en el servidor falso (23/12/2026): quién acompaña a quién,
// los momentos del curso, nombrar y repartir. Aparte de `coordination.ts` por
// tamaño. Se porta como el middleware en lo que importa: coordinación recibe
// 403, nadie ve sus propios momentos y nombrar dos veces es nombrar una.
//
// Los datos de partida son de `FakeData`: `reset()` lo deja como al principio.

import {
  ACCOMPANIMENT_GOAL,
  AccompanimentMoments,
  AccompanimentOverview,
  type AccompanimentPlan,
  AccompanimentPlanRemoved,
  AccompanimentPlanResult,
  AccompanimentPlans,
  AccompanimentPlanWrite,
  AssignMonitorsResult,
  AssignMonitorsWrite,
  CompanionCandidates,
  type CompanionPerson,
  CompanionWrite,
  CompanionWriteResult,
} from '../contract';
import { ComunicaApiError, type ComunicaApi } from '../client';
import type { CoordinationCtx } from './coordination';
import type { FakeData, FakePerson } from './fixtures';
import { isEnough } from '@/utils/comunica/accompanimentPlans';
import { addDays } from '@/utils/comunica/madrid';
import { seasonOf } from '@/utils/comunica/followUps';
import { isScoped } from '@/utils/comunica/scope';

/** Quién acompaña en cada delegación y a quién lleva cada cual. */
export interface FakeAccompaniment {
  companions: Record<string, string[]>;
  assigned: Record<string, string[]>;
  /** Los programados. `null` hasta que se piden: van contados desde «hoy». */
  plans: AccompanimentPlan[] | null;
}

export type AccompanimentKeys =
  | 'getAccompaniment'
  | 'getAccompanimentMoments'
  | 'getCompanionCandidates'
  | 'appointCompanion'
  | 'assignMonitors'
  | 'getAccompanimentPlans'
  | 'saveAccompanimentPlan'
  | 'removeAccompanimentPlan';

/** Quien solo acompaña, a toda la delegación (persona de prueba `companion`). */
export const soloCompanion = (delegationId: string): FakePerson => ({
  id: 'f-per-acompanante',
  firstName: 'Irene',
  lastName: 'Campos Rueda',
  badges: { healthNote: false, noPhotos: false, notHomeAlone: false },
  delegationId,
});

/** El reparto de partida: `soloCompanion` lleva a varios y `both`, a uno. */
export function seedAccompaniment(
  delegationId: string,
  ids: { scoped: string; solo: string; both: string },
  monitorsOf: (code: string) => string[],
): FakeAccompaniment {
  return {
    companions: { [delegationId]: [ids.scoped, ids.solo, ids.both] },
    assigned: {
      [ids.solo]: [
        ...new Set([
          ...monitorsOf('C2'),
          ...monitorsOf('C3'),
          monitorsOf('M2')[0],
        ]),
      ],
      [ids.both]: [monitorsOf('M1')[0]],
    },
    plans: null,
  };
}

const PLAN_ID = (n: number) =>
  `7c1d5e90-3a2b-4c4d-8e6f-${String(n).padStart(12, '0')}`;
const SOLO_ID = 'f-per-acompanante';

/** Lo de partida: uno de ayer sin apuntar y dos que están por venir. */
export function fakePlans(data: FakeData, today: string): AccompanimentPlan[] {
  const a = data.accompaniment;
  if (!a.plans) {
    const mine = a.assigned[SOLO_ID] ?? [];
    const seed = [
      {
        days: -1,
        time: '18:00',
        note: 'Cómo lleva los exámenes',
        invite: true,
      },
      {
        days: 3,
        time: '19:30',
        place: 'Cafetería de la esquina',
        invite: true,
      },
      { days: 9, time: '17:00', invite: false },
    ];
    a.plans = seed.flatMap(({ days, ...s }, i) =>
      mine[i]
        ? [
            {
              id: PLAN_ID(i + 1),
              companionId: SOLO_ID,
              monitorId: mine[i],
              date: addDays(today, days),
              calendar: true,
              ...s,
            },
          ]
        : [],
    );
  }
  return a.plans;
}

/**
 * Escribir lo hablado: si cierra uno propio, el id de ESE registro (el mismo si
 * se completa después), y con lo suficiente deja de estar pendiente.
 */
export function writeFakePlan(
  data: FakeData,
  today: string,
  companionId: string,
  w: { monitorId: string; date: string; text: string; planId?: string },
): string | null {
  const plan = fakePlans(data, today).find(
    (p) =>
      p.companionId === companionId &&
      p.monitorId === w.monitorId &&
      (w.planId ? p.id === w.planId : p.date === w.date && !p.text),
  );
  if (!plan) return null;
  data.accompaniment.plans = fakePlans(data, today).flatMap((p) =>
    p !== plan
      ? [p]
      : isEnough(w.text)
        ? []
        : [{ ...p, date: w.date, text: w.text }],
  );
  return `f-seg-plan-${plan.id}`;
}

const forbidden = () =>
  new ComunicaApiError('forbidden', 'No tienes acceso a esto', 403);
const validation = (reason: string, message: string) =>
  new ComunicaApiError('validation', message, 422, reason);

export function createAccompanimentRoutes(
  ctx: CoordinationCtx,
  {
    teamIds,
    photoOf,
    groupNameOf,
  }: {
    teamIds: () => string[];
    photoOf: (id: string) => string | undefined;
    groupNameOf: (id: string) => string | null;
  },
): Pick<ComunicaApi, AccompanimentKeys> {
  const d = () => ctx.data();
  const person = (id: string) => d().people.find((p) => p.id === id);
  const isAcomp = () => ctx.roles().includes('accompaniment');
  const accompaniment = () => d().accompaniment;
  const viewerId = () => d().personas[ctx.persona()].personId;
  const plans = () => fakePlans(d(), ctx.today());
  /** El correo de la ficha; quien solo acompaña no tiene ficha de monitor. */
  const emailOf = (id: string) =>
    d().monitorProfiles[id]?.email ??
    (id === SOLO_ID ? 'acompanante@ejemplo.org' : undefined);
  const companionIds = () => accompaniment().companions[ctx.delegationId()];
  const assignedTo = (companionId: string) =>
    (accompaniment().assigned[companionId] ??= []);
  /** Nombra quien acompaña a toda la delegación, no a una etapa. */
  const canAppoint = () => {
    const scope = ctx.teamScope();
    return !!scope && !isScoped(scope);
  };
  const companionPerson = (id: string): CompanionPerson => {
    const p = person(id)!;
    const photoUrl = photoOf(id);
    return {
      id,
      firstName: p.firstName,
      lastName: p.lastName,
      ...(photoUrl ? { photoUrl } : {}),
    };
  };
  const candidates = () => {
    const taken = new Set(companionIds() ?? []);
    const out = new Map<string, 'monitor' | 'coordination' | 'group'>();
    const add = (id: string, kind: 'monitor' | 'coordination' | 'group') => {
      if (!taken.has(id) && !out.has(id)) out.set(id, kind);
    };
    if (ctx.delegationId() === d().delegations[0].id) {
      add(d().personas.coordination.personId, 'coordination');
      add(d().personas.coordinationCom2.personId, 'coordination');
    }
    teamIds().forEach((id) => add(id, 'monitor'));
    return [...out]
      .map(([id, kind]) => ({
        person: companionPerson(id),
        kind,
        ...(groupNameOf(id) ? { detail: groupNameOf(id)! } : {}),
      }))
      .sort((a, b) => a.person.lastName.localeCompare(b.person.lastName, 'es'));
  };

  return {
    async getAccompaniment() {
      await ctx.gate('accompaniment');
      if (!isAcomp()) throw forbidden();
      const me = viewerId();
      const inScope = new Set(teamIds());
      const ids = companionIds() ?? [];
      return AccompanimentOverview.parse({
        generatedAt: ctx.nowIso(),
        season: d().season,
        goal: ACCOMPANIMENT_GOAL,
        canAppoint: canAppoint(),
        companions: [
          ...ids.filter((id) => id === me),
          ...ids.filter((id) => id !== me),
        ].map((id) => ({
          person: companionPerson(id),
          monitorIds: assignedTo(id).filter((m) => m !== id && inScope.has(m)),
        })),
      });
    },

    async getAccompanimentMoments() {
      await ctx.gate('accompanimentMoments');
      if (!isAcomp()) throw forbidden();
      const me = viewerId();
      const season = seasonOf(ctx.today());
      return AccompanimentMoments.parse({
        generatedAt: ctx.nowIso(),
        season: d().season,
        // Los de quien pide, nunca; dos notas del mismo día son un momento.
        moments: teamIds()
          .filter((id) => id !== me)
          .map((id) => ({
            monitorId: id,
            dates: [
              ...new Set(
                (d().followUps[id] ?? []).flatMap((f) =>
                  f.type === 'accompaniment' &&
                  f.date &&
                  seasonOf(f.date) === season
                    ? [f.date]
                    : [],
                ),
              ),
            ].sort(),
          }))
          .filter((m) => m.dates.length > 0),
      });
    },

    async getCompanionCandidates() {
      await ctx.gate('companionCandidates');
      if (!isAcomp() || !canAppoint()) throw forbidden();
      return CompanionCandidates.parse({
        generatedAt: ctx.nowIso(),
        candidates: candidates(),
      });
    },

    async appointCompanion(body) {
      await ctx.gate('appointCompanion', true);
      if (!isAcomp() || !canAppoint()) throw forbidden();
      const parsed = CompanionWrite.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Falta la persona');
      const { clientId, personId } = parsed.data;
      const ids = (accompaniment().companions[ctx.delegationId()] ??= []);
      if (!ids.includes(personId)) {
        if (!candidates().some((c) => c.person.id === personId)) {
          throw forbidden();
        }
        ids.push(personId);
        ctx.bumpWrites();
      }
      return CompanionWriteResult.parse({
        clientId,
        status: 'applied',
        crmIds: [`f-rel-acomp-${personId}`],
        person: companionPerson(personId),
      });
    },

    async assignMonitors(companionId, body) {
      await ctx.gate('assignMonitors', true);
      if (!isAcomp()) throw forbidden();
      const parsed = AssignMonitorsWrite.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Falta a quién');
      const { clientId, add, remove } = parsed.data;
      if (!(companionIds() ?? []).includes(companionId)) throw forbidden();
      const inScope = new Set(teamIds());
      if ([...add, ...remove].some((id) => !inScope.has(id))) throw forbidden();
      if (add.includes(companionId)) {
        throw validation('self', 'Nadie se acompaña a sí mismo');
      }
      const next = [
        ...new Set([
          ...assignedTo(companionId).filter((id) => !remove.includes(id)),
          ...add,
        ]),
      ];
      accompaniment().assigned[companionId] = next;
      ctx.bumpWrites();
      return AssignMonitorsResult.parse({
        clientId,
        status: 'applied',
        monitorIds: next.filter((id) => inScope.has(id)),
      });
    },

    async getAccompanimentPlans() {
      await ctx.gate('accompanimentPlans');
      if (!isAcomp()) throw forbidden();
      const me = viewerId();
      const inScope = new Set(teamIds());
      return AccompanimentPlans.parse({
        generatedAt: ctx.nowIso(),
        plans: plans()
          .filter((p) => p.monitorId !== me && inScope.has(p.monitorId))
          .map(({ note, text, ...p }) =>
            p.companionId === me
              ? { ...p, ...(note ? { note } : {}), ...(text ? { text } : {}) }
              : p,
          ),
        email: emailOf(me) ?? null,
      });
    },

    async saveAccompanimentPlan(id, body) {
      await ctx.gate('saveAccompanimentPlan', true);
      if (!isAcomp()) throw forbidden();
      const parsed = AccompanimentPlanWrite.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Falta con quién');
      const { clientId, place, note, ...w } = parsed.data;
      const me = viewerId();
      if (w.monitorId === me || !teamIds().includes(w.monitorId)) {
        throw forbidden();
      }
      const before = plans().find((p) => p.id === id);
      if (
        before &&
        (before.companionId !== me || before.monitorId !== w.monitorId)
      ) {
        throw forbidden();
      }
      if (w.date < ctx.today()) {
        throw validation('past_day', 'Ese día ya ha pasado');
      }
      const plan: AccompanimentPlan = {
        id,
        companionId: me,
        ...w,
        ...(place ? { place } : {}),
        ...(note ? { note } : {}),
      };
      const moved =
        !before ||
        before.date !== plan.date ||
        before.time !== plan.time ||
        before.place !== plan.place;
      /** Como el servidor: solo sale un correo si cambia algo. */
      const mail = (want: boolean, had: boolean, to?: string) =>
        !want
          ? had
            ? 'sent'
            : 'none'
          : !to
            ? 'no_email'
            : had && !moved
              ? 'none'
              : 'sent';
      accompaniment().plans = [...plans().filter((p) => p.id !== id), plan];
      ctx.bumpWrites();
      return AccompanimentPlanResult.parse({
        clientId,
        status: 'applied',
        plan,
        mail: {
          me: mail(w.calendar, !!before?.calendar, emailOf(me)),
          monitor: mail(w.invite, !!before?.invite, emailOf(w.monitorId)),
        },
      });
    },

    async removeAccompanimentPlan(id) {
      await ctx.gate('removeAccompanimentPlan', true);
      if (!isAcomp()) throw forbidden();
      const plan = plans().find(
        (p) => p.id === id && p.companionId === viewerId(),
      );
      const ahead = !!plan && plan.date >= ctx.today();
      if (plan) {
        accompaniment().plans = plans().filter((p) => p !== plan);
        ctx.bumpWrites();
      }
      return AccompanimentPlanRemoved.parse({
        status: 'applied',
        mail: {
          me: ahead && plan.calendar ? 'sent' : 'none',
          monitor: ahead && plan.invite ? 'sent' : 'none',
        },
      });
    },
  };
}
