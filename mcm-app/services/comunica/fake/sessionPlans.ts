// services/comunica/fake/sessionPlans.ts
//
// La sesión del sábado para monitores en el servidor falso: las mismas reglas
// que `comunicaMiddleware:src/app/session-plans.ts` (alcance, partes por
// grupos, personas sueltas con la sesión entera, avisos ahora o programados,
// lecturas, recordar cada 10 minutos).
// Arranca con un envío de ejemplo para el próximo sábado, para ver la
// pantalla del monitor sin tener que montar uno.

import {
  MySessionPlansResponse,
  SessionPlanDetail,
  SessionPlanNudge,
  SessionPlanNudgeResult,
  SessionPlanReadResult,
  SessionPlanReadWrite,
  SessionPlansResponse,
  SessionPlanSummary,
  SessionPlanUpdate,
  SessionPlanWrite,
  SessionPlanWriteResult,
  SessionSchedulesResponse,
  SessionSchedulesResult,
  SessionSchedulesWrite,
  type PlanPart,
  type SessionSchedule,
} from '../contract';
import { ComunicaApiError, type ComunicaApi } from '../client';
import type { CoordinationCtx } from './coordination';
import type { FakeGroup } from './fixtures';
import { addDays, weekday } from '@/utils/comunica/madrid';
import {
  DEFAULT_SCHEDULE,
  normalizeSchedule,
  oneLine,
} from '@/utils/comunica/sessionPlans';

export type SessionPlanKeys =
  | 'getSessionSchedules'
  | 'putSessionSchedules'
  | 'getSessionPlans'
  | 'getSessionPlan'
  | 'createSessionPlan'
  | 'updateSessionPlan'
  | 'withdrawSessionPlan'
  | 'nudgeSessionPlan'
  | 'getMySessionPlans'
  | 'readSessionPlan';

interface FakePlan {
  id: string;
  delegationId: string;
  date: string;
  title: string;
  schedule: SessionPlanWrite['schedule'];
  parts: PlanPart[];
  notice: SessionPlanWrite['notice'];
  morningReminder: boolean;
  /** «Y también a…»: reciben la sesión entera. */
  extraPersonIds: string[];
  status: 'scheduled' | 'sent' | 'withdrawn';
  sentAt: string | null;
  createdBy: string;
  createdAt: number;
  reads: Map<string, { seenAt: string | null; readAt: string | null }>;
}

const forbidden = () =>
  new ComunicaApiError('forbidden', 'No tienes acceso a esto', 403);
const validation = (reason: string, message: string) =>
  new ComunicaApiError('validation', message, 422, reason);

export function createSessionPlanRoutes(
  ctx: CoordinationCtx,
  helpers: {
    /** Los grupos de la delegación de trabajo. */
    myGroups: () => FakeGroup[];
    /** Los del alcance de quien coordina. */
    scopedGroups: () => FakeGroup[];
    requireCoord: () => void;
    /** Los monitores de la delegación, con o sin grupo (quién puede ir suelto). */
    teamPersonIds: () => string[];
    personName: (id: string) => { firstName: string; lastName: string };
  },
): Pick<ComunicaApi, SessionPlanKeys> {
  const schedules = new Map<string, SessionSchedule[]>();
  const plans = new Map<string, FakePlan>();
  const nudged = new Map<string, number>();
  let seq = 0;
  let seeded = false;

  const me = () => ctx.data().personas[ctx.persona()].personId;
  const groupsOf = (p: Pick<FakePlan, 'parts'>) => [
    ...new Set(p.parts.flatMap((x) => x.groupIds)),
  ];
  const codeOf = (id: string) => {
    const g = helpers.myGroups().find((x) => x.id === id);
    return g?.code ?? g?.name ?? '';
  };
  /** Persona → sus grupos del envío y si va suelta. */
  const recipients = (p: Pick<FakePlan, 'parts' | 'extraPersonIds'>) => {
    const out = new Map<string, { groups: string[]; extra: boolean }>();
    for (const gid of groupsOf(p)) {
      const g = helpers.myGroups().find((x) => x.id === gid);
      for (const pid of g?.monitorIds ?? []) {
        const r = out.get(pid) ?? { groups: [], extra: false };
        r.groups.push(g?.code ?? g?.name ?? '');
        out.set(pid, r);
      }
    }
    for (const pid of p.extraPersonIds) {
      const r = out.get(pid) ?? { groups: [], extra: false };
      r.extra = true;
      out.set(pid, r);
    }
    return out;
  };
  const remember = <T>(clientId: string, result: T) => {
    ctx.seen.set(clientId, result);
    return result;
  };

  /** Un envío de ejemplo, mandado ya, para el próximo sábado. */
  const seed = () => {
    if (seeded) return;
    seeded = true;
    const groups = helpers.myGroups();
    const mic = groups.filter((g) => g.stage === 'mic').map((g) => g.id);
    const all = groups.map((g) => g.id);
    if (!all.length) return;
    const today = ctx.today();
    const sat = addDays(today, (6 - weekday(today) + 7) % 7);
    const id = `f-plan-${++seq}`;
    plans.set(id, {
      id,
      delegationId: ctx.delegationId(),
      date: sat,
      title: 'Sesión 12 · La confianza',
      schedule: {
        name: DEFAULT_SCHEDULE.name,
        liveFrom: DEFAULT_SCHEDULE.liveFrom,
        items: DEFAULT_SCHEDULE.items,
      },
      parts: [
        {
          id: 'todos',
          label: 'Todos tus grupos',
          groupIds: all,
          note: 'Empezamos todos juntos en el patio con la canción de la confianza. Luego cada grupo a su sala.',
          docs: [
            {
              label: 'Guion de la sesión',
              url: 'https://docs.google.com/document/d/ejemplo/edit',
            },
          ],
        },
        ...(mic.length
          ? [
              {
                id: 'mic',
                label: 'Todo el MIC',
                groupIds: mic,
                title: 'Juego de las cuerdas',
                note: 'Traed una cuerda por grupo.',
                docs: [
                  {
                    label: 'Explicación del juego',
                    url: 'https://example.com/juego.pdf',
                  },
                ],
              },
            ]
          : []),
      ],
      notice: { when: 'now', style: 'live', message: 'Ya tienes la sesión.' },
      morningReminder: true,
      extraPersonIds: [],
      status: 'sent',
      sentAt: ctx.nowIso(),
      createdBy: 'f-coord',
      createdAt: ctx.now().getTime(),
      reads: new Map(),
    });
  };

  const summary = (p: FakePlan) =>
    SessionPlanSummary.parse({
      id: p.id,
      date: p.date,
      title: p.title,
      status: p.status,
      notice: p.notice,
      morningReminder: p.morningReminder,
      sentAt: p.sentAt,
      parts: p.parts.map((x) => ({
        id: x.id,
        label: x.label,
        groups: x.groupIds.length,
        docs: x.docs.length,
      })),
      monitors: recipients(p).size,
      read: [...recipients(p).keys()].filter((pid) => p.reads.get(pid)?.readAt)
        .length,
      byMe: p.createdBy === me(),
    });

  const inScope = (id: string, write: boolean) => {
    seed();
    const p = plans.get(id);
    if (!p || p.delegationId !== ctx.delegationId()) throw forbidden();
    const scoped = new Set(helpers.scopedGroups().map((g) => g.id));
    const gs = groupsOf(p);
    if (write ? gs.some((g) => !scoped.has(g)) : !gs.some((g) => scoped.has(g)))
      throw forbidden();
    return p;
  };

  /** `before`: quien ya iba suelto se puede quedar aunque haya dejado el equipo. */
  const checkBody = (
    w: SessionPlanWrite | SessionPlanUpdate,
    before?: readonly string[],
  ) => {
    const today = ctx.today();
    if (w.date < today) throw validation('bad_date', 'Ese día ya ha pasado');
    if (w.notice.when === 'day' && (!w.notice.day || w.notice.day > w.date))
      throw validation(
        'bad_notice_day',
        'El aviso tiene que llegar antes de la sesión',
      );
    const scoped = new Set(helpers.scopedGroups().map((g) => g.id));
    if (groupsOf(w).some((g) => !scoped.has(g))) throw forbidden();
    const extra = [...new Set(w.extraPersonIds ?? [])];
    const team = new Set(helpers.teamPersonIds());
    if (
      extra.some((id) => id !== me() && !team.has(id) && !before?.includes(id))
    )
      throw forbidden();
    return {
      date: w.date,
      title: oneLine(w.title),
      schedule: normalizeSchedule(w.schedule),
      parts: w.parts.map((x) => ({
        ...x,
        label: oneLine(x.label),
        groupIds: [...new Set(x.groupIds)],
      })),
      notice: { ...w.notice, message: oneLine(w.notice.message) },
      morningReminder: w.morningReminder,
      extraPersonIds: extra,
    };
  };
  const dueNow = (n: SessionPlanWrite['notice']) =>
    n.when === 'now' || (n.day ?? '') <= ctx.today();
  /** El servidor falso no tiene móviles: hace como que uno no tiene la app. */
  const reach = (n: number) => ({ monitors: n, reached: Math.max(0, n - 1) });

  const myGroupIds = () =>
    helpers
      .myGroups()
      .filter((g) => g.monitorIds.includes(me()))
      .map((g) => g.id);

  return {
    async getSessionSchedules() {
      await ctx.gate('sessionSchedules');
      helpers.requireCoord();
      const list = schedules.get(ctx.delegationId());
      return SessionSchedulesResponse.parse({
        generatedAt: ctx.nowIso(),
        schedules: list?.length ? list : [DEFAULT_SCHEDULE],
      });
    },

    async putSessionSchedules(body) {
      await ctx.gate('putSessionSchedules', true);
      helpers.requireCoord();
      const parsed = SessionSchedulesWrite.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Revisa los horarios');
      const w = parsed.data;
      const repeated = ctx.seen.get(w.clientId);
      if (repeated) return SessionSchedulesResult.parse(repeated);
      const first = Math.max(
        0,
        w.schedules.findIndex((x) => x.isDefault),
      );
      const list = w.schedules.map((x, i) => ({
        id: x.id && x.id !== 'default' ? x.id : `f-sch-${++seq}`,
        ...normalizeSchedule(x),
        isDefault: i === first,
      }));
      schedules.set(ctx.delegationId(), list);
      return remember(
        w.clientId,
        SessionSchedulesResult.parse({
          clientId: w.clientId,
          status: 'applied',
          schedules: list,
        }),
      );
    },

    async getSessionPlans() {
      await ctx.gate('sessionPlans');
      helpers.requireCoord();
      seed();
      const scoped = new Set(helpers.scopedGroups().map((g) => g.id));
      const from = addDays(ctx.today(), -14);
      return SessionPlansResponse.parse({
        generatedAt: ctx.nowIso(),
        plans: [...plans.values()]
          .filter(
            (p) =>
              p.delegationId === ctx.delegationId() &&
              p.date >= from &&
              groupsOf(p).some((g) => scoped.has(g)),
          )
          .sort((a, b) => a.date.localeCompare(b.date))
          .map(summary),
      });
    },

    async getSessionPlan(id) {
      await ctx.gate('sessionPlan');
      helpers.requireCoord();
      const p = inScope(id, false);
      const readers = [...recipients(p).entries()]
        .map(([pid, { groups, extra }]) => ({
          personId: pid,
          ...helpers.personName(pid),
          groups,
          ...(extra ? { extra: true } : {}),
          reachable: !pid.endsWith('3'),
          seenAt: p.reads.get(pid)?.seenAt ?? null,
          readAt: p.reads.get(pid)?.readAt ?? null,
        }))
        .sort(
          (a, b) =>
            Number(a.readAt != null) - Number(b.readAt != null) ||
            a.firstName.localeCompare(b.firstName, 'es'),
        );
      return SessionPlanDetail.parse({
        generatedAt: ctx.nowIso(),
        ...summary(p),
        schedule: p.schedule,
        parts: p.parts,
        readers,
      });
    },

    async createSessionPlan(body) {
      await ctx.gate('createSessionPlan', true);
      helpers.requireCoord();
      const parsed = SessionPlanWrite.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Revisa el envío');
      const w = parsed.data;
      const repeated = ctx.seen.get(w.clientId);
      if (repeated) return SessionPlanWriteResult.parse(repeated);
      const b = checkBody(w);
      seed();
      const p: FakePlan = {
        id: `f-plan-${++seq}`,
        delegationId: ctx.delegationId(),
        ...b,
        status: 'scheduled',
        sentAt: null,
        createdBy: me(),
        createdAt: ctx.now().getTime(),
        reads: new Map(),
      };
      plans.set(p.id, p);
      let sent = { monitors: 0, reached: 0 };
      if (dueNow(p.notice)) {
        p.status = 'sent';
        p.sentAt = ctx.nowIso();
        sent = reach(recipients(p).size);
      }
      ctx.bumpWrites();
      return remember(
        w.clientId,
        SessionPlanWriteResult.parse({
          clientId: w.clientId,
          status: 'applied',
          plan: summary(p),
          ...sent,
        }),
      );
    },

    async updateSessionPlan(id, body) {
      await ctx.gate('updateSessionPlan', true);
      helpers.requireCoord();
      const parsed = SessionPlanUpdate.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Revisa el envío');
      const w = parsed.data;
      const repeated = ctx.seen.get(w.clientId);
      if (repeated) return SessionPlanWriteResult.parse(repeated);
      const p = inScope(id, true);
      if (p.status === 'withdrawn')
        throw new ComunicaApiError(
          'conflict',
          'Este envío está retirado',
          409,
          'plan_withdrawn',
        );
      const wasSent = p.status === 'sent';
      Object.assign(p, checkBody(w, p.extraPersonIds));
      let sent = { monitors: 0, reached: 0 };
      if (!wasSent && dueNow(p.notice)) {
        p.status = 'sent';
        p.sentAt = ctx.nowIso();
        sent = reach(recipients(p).size);
      } else if (wasSent && w.notify) sent = reach(recipients(p).size);
      ctx.bumpWrites();
      return remember(
        w.clientId,
        SessionPlanWriteResult.parse({
          clientId: w.clientId,
          status: 'applied',
          plan: summary(p),
          ...sent,
        }),
      );
    },

    async withdrawSessionPlan(id) {
      await ctx.gate('withdrawSessionPlan', true);
      helpers.requireCoord();
      const p = inScope(id, true);
      p.status = 'withdrawn';
      ctx.bumpWrites();
      return summary(p);
    },

    async nudgeSessionPlan(id, body) {
      await ctx.gate('nudgeSessionPlan', true);
      helpers.requireCoord();
      const parsed = SessionPlanNudge.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Escribe el mensaje');
      const w = parsed.data;
      const repeated = ctx.seen.get(w.clientId);
      if (repeated) return SessionPlanNudgeResult.parse(repeated);
      const p = inScope(id, false);
      if (p.status !== 'sent')
        throw new ComunicaApiError(
          'conflict',
          'Este envío no se ha mandado todavía',
          409,
          'plan_not_sent',
        );
      const at = ctx.now().getTime();
      if (at - (nudged.get(p.id) ?? -Infinity) < 600_000)
        return remember(
          w.clientId,
          SessionPlanNudgeResult.parse({
            clientId: w.clientId,
            status: 'applied',
            monitors: 0,
            reached: 0,
            recent: true,
          }),
        );
      nudged.set(p.id, at);
      const pending = [...recipients(p).keys()].filter(
        (pid) => !p.reads.get(pid)?.readAt,
      );
      return remember(
        w.clientId,
        SessionPlanNudgeResult.parse({
          clientId: w.clientId,
          status: 'applied',
          ...reach(pending.length),
          recent: false,
        }),
      );
    },

    async getMySessionPlans() {
      await ctx.gate('mySessionPlans');
      seed();
      const mine = myGroupIds();
      const from = addDays(ctx.today(), -1);
      return MySessionPlansResponse.parse({
        generatedAt: ctx.nowIso(),
        plans: [...plans.values()]
          .filter(
            (p) =>
              p.delegationId === ctx.delegationId() &&
              p.status === 'sent' &&
              p.date >= from &&
              (p.extraPersonIds.includes(me()) ||
                groupsOf(p).some((g) => mine.includes(g))),
          )
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((p) => ({
            id: p.id,
            date: p.date,
            title: p.title,
            schedule: p.schedule,
            // Quien va suelto, la sesión entera.
            parts: p.parts.flatMap(({ groupIds, ...x }) => {
              const all = p.extraPersonIds.includes(me());
              const groups = groupIds
                .filter((g) => all || mine.includes(g))
                .map(codeOf);
              return groups.length ? [{ ...x, groups }] : [];
            }),
            style: p.notice.style,
            sentAt: p.sentAt ?? ctx.nowIso(),
            seenAt: p.reads.get(me())?.seenAt ?? null,
            readAt: p.reads.get(me())?.readAt ?? null,
          })),
      });
    },

    async readSessionPlan(id, body) {
      await ctx.gate('readSessionPlan', true);
      const parsed = SessionPlanReadWrite.safeParse(body);
      if (!parsed.success) throw validation('bad_body', 'Falta el estado');
      const w = parsed.data;
      seed();
      const p = plans.get(id);
      if (
        !p ||
        p.delegationId !== ctx.delegationId() ||
        p.status !== 'sent' ||
        !(
          p.extraPersonIds.includes(me()) ||
          groupsOf(p).some((g) => myGroupIds().includes(g))
        )
      )
        throw forbidden();
      const r = p.reads.get(me()) ?? { seenAt: null, readAt: null };
      r.seenAt ??= ctx.nowIso();
      if (w.state === 'read') r.readAt ??= ctx.nowIso();
      p.reads.set(me(), r);
      return SessionPlanReadResult.parse({
        clientId: w.clientId,
        status: 'applied',
        ...r,
      });
    },
  };
}
