/**
 * Acompañamientos programados (23/12/2026): los colores, qué cierra un plan, el
 * servidor falso y a dónde lleva el aviso. Lo que puede fallar sin dar error:
 * que uno siga «por apuntar» ya escrito, que se vea la nota de otra persona o
 * que quien no acompaña los lea.
 */
import { createFakeServer } from '@/services/comunica/fake';
import { ComunicaApiError } from '@/services/comunica/client';
import {
  ACC_PLAN_WRITTEN_MIN,
  type AccompanimentPlan,
} from '@/services/comunica/contract';
import {
  closesPlan,
  dateForMode,
  isEnough,
  modeForDate,
  openPlans,
  planChip,
  planRemovedNotice,
  planSavedNotice,
  planStatus,
  plansWith,
} from '@/utils/comunica/accompanimentPlans';

const UUID = (n: number) =>
  `6a1f3c20-7d4e-4b8a-9c2d-${String(n).padStart(12, '0')}`;
// Sábado 24/10/2026, 17:00 en Madrid.
const NOW = '2026-10-24T15:00:00Z';
const now = new Date(NOW);
const LONG = 'Hablamos de los exámenes y de cómo repartir mejor el tiempo.';

const plan = (patch: Partial<AccompanimentPlan> = {}): AccompanimentPlan => ({
  id: UUID(1),
  companionId: 'yo',
  monitorId: 'm1',
  date: '2026-10-30',
  time: '18:00',
  calendar: true,
  invite: false,
  ...patch,
});

describe('el estado y su color', () => {
  it.each([
    ['2026-10-30', '18:00', 'upcoming', 'info', /^Programado · /],
    ['2026-10-24', '18:00', 'today', 'accent', /^Hoy a las 18:00$/],
    ['2026-10-24', '17:00', 'due', 'warning', /^Por apuntar · /],
    ['2026-10-23', '18:00', 'due', 'warning', /^Por apuntar · /],
  ])('%s %s → %s', (date, time, status, tone, label) => {
    const p = plan({ date, time });
    expect(planStatus(p, now)).toBe(status);
    expect(planChip(p, now).tone).toBe(tone);
    expect(planChip(p, now).label).toMatch(label);
  });
});

describe('qué lo da por escrito', () => {
  const w = { monitorId: 'm1', date: '2026-10-30', text: LONG };
  it('el mismo día, la misma persona y un texto suficiente', () => {
    expect(closesPlan(plan(), w)).toBe(true);
    expect(closesPlan(plan(), { ...w, date: '2026-10-29' })).toBe(false);
    expect(closesPlan(plan(), { ...w, monitorId: 'm2' })).toBe(false);
    expect(closesPlan(plan(), { ...w, text: 'Bien' })).toBe(false);
  });

  it('desde el propio programado, sea el día que sea; y sin decirlo, nunca encima de lo ya escrito', () => {
    const early = { ...w, date: '2026-10-24', planId: UUID(1) };
    expect(closesPlan(plan(), early)).toBe(true);
    expect(closesPlan(plan({ id: UUID(2) }), { ...w, planId: UUID(1) })).toBe(
      false,
    );
    expect(closesPlan(plan({ text: 'Bien' }), w)).toBe(false);
    expect(closesPlan(plan({ text: 'Bien' }), { ...w, planId: UUID(1) })).toBe(
      true,
    );
  });

  it('los espacios no cuentan', () => {
    expect(isEnough('a'.repeat(ACC_PLAN_WRITTEN_MIN))).toBe(true);
    expect(isEnough(`a${' '.repeat(ACC_PLAN_WRITTEN_MIN)}`)).toBe(false);
  });

  it('lo que está subiendo ya no sale, y van por día y hora', () => {
    const late = plan({ id: UUID(2), date: '2026-11-02', monitorId: 'm2' });
    const early = plan({ id: UUID(3), time: '09:00', monitorId: 'm3' });
    expect(openPlans([late, plan(), early], []).map((p) => p.id)).toEqual([
      UUID(3),
      UUID(1),
      UUID(2),
    ]);
    expect(openPlans([late, plan()], [w]).map((p) => p.id)).toEqual([UUID(2)]);
  });

  it('`plansWith`: los de una persona, o los de una con otra', () => {
    const all = [plan(), plan({ id: UUID(2), companionId: 'otra' })];
    expect(plansWith(all, 'yo')).toHaveLength(1);
    expect(plansWith(all, 'yo', 'm2')).toHaveLength(0);
    expect(plansWith(null, 'yo')).toEqual([]);
  });
});

describe('el día y el modo van juntos', () => {
  const T = '2026-10-24';
  it('un día futuro programa, uno pasado apunta, hoy no cambia nada', () => {
    expect(modeForDate('write', '2026-10-25', T)).toBe('plan');
    expect(modeForDate('plan', '2026-10-23', T)).toBe('write');
    expect(modeForDate('plan', T, T)).toBe('plan');
    expect(modeForDate('write', T, T)).toBe('write');
    expect(modeForDate('write', '', T)).toBe('write');
  });
  it('al cambiar de modo, un día con sentido', () => {
    expect(dateForMode('plan', T, T)).toBe('2026-10-25');
    expect(dateForMode('plan', '2026-11-02', T)).toBe('2026-11-02');
    expect(dateForMode('write', '2026-11-02', T)).toBe(T);
    expect(dateForMode('write', '2026-10-20', T)).toBe('2026-10-20');
  });
});

describe('lo que se dice al guardar', () => {
  const say = (
    me: string,
    monitor: string,
    want: Partial<AccompanimentPlan> = { invite: true },
  ) =>
    planSavedNotice(
      { plan: plan(want), mail: { me, monitor } as never },
      'Nuria',
    );
  it('nunca dice que ha salido un correo que no ha salido', () => {
    expect(say('sent', 'sent')).toEqual({
      text: expect.stringMatching(
        /Invitación enviada a tu correo y al de Nuria\.$/,
      ),
      ok: true,
    });
    expect(say('none', 'none').text).not.toMatch(/nvitación/);
    for (const bad of [say('sent', 'failed'), say('no_email', 'none')]) {
      expect(bad.ok).toBe(false);
      expect(bad.text).toMatch(/^Programado con Nuria/);
      expect(bad.text).not.toMatch(/enviada/);
    }
  });
  it('al dejar de invitar, el correo que sale es la anulación: no dice «invitación enviada»', () => {
    const off = say('none', 'sent', { invite: false });
    expect(off.ok).toBe(true);
    expect(off.text).toMatch(/Anulación enviada al de Nuria\.$/);
    expect(off.text).not.toMatch(/nvitación enviada/);
    // Las dos cosas en el mismo guardado: cada una con lo suyo.
    const both = say('sent', 'sent', { calendar: true, invite: false }).text;
    expect(both).toMatch(
      /Invitación enviada a tu correo\. Anulación enviada al de Nuria\.$/,
    );
    const failed = say('none', 'failed', { invite: false });
    expect(failed.ok).toBe(false);
    expect(failed.text).toMatch(/La anulación no ha salido/);
  });
  it('si la anulación no llega, hay que avisar a mano', () => {
    expect(
      planRemovedNotice({ mail: { me: 'none', monitor: 'failed' } }, 'Nuria')
        .ok,
    ).toBe(false);
  });
});

describe('servidor falso', () => {
  const server = () =>
    createFakeServer({
      latencyMs: 0,
      persona: 'companion',
      clock: NOW,
    });
  const expectError = async (p: Promise<unknown>, code: string) => {
    const err = await p.catch((e) => e);
    expect(err).toBeInstanceOf(ComunicaApiError);
    expect((err as ComunicaApiError).code).toBe(code);
  };

  it('programar, repetir sin duplicar, cambiar y quitar', async () => {
    const s = server();
    const before = (await s.getAccompanimentPlans()).plans;
    const { monitorId } = before[0];
    const body = {
      clientId: UUID(9),
      monitorId,
      date: '2026-11-05',
      time: '18:30',
      note: 'Los estudios',
      calendar: true,
      invite: false,
    };
    const first = await s.saveAccompanimentPlan(UUID(50), body);
    expect(first.mail.me).toBe('sent');
    // La misma otra vez: ni otro plan ni otro correo.
    const again = await s.saveAccompanimentPlan(UUID(50), body);
    expect(again.mail).toEqual({ me: 'none', monitor: 'none' });
    expect((await s.getAccompanimentPlans()).plans).toHaveLength(
      before.length + 1,
    );
    const removed = await s.removeAccompanimentPlan(UUID(50));
    expect(removed.mail.me).toBe('sent');
    expect((await s.getAccompanimentPlans()).plans).toHaveLength(before.length);
  });

  it('escribir completa ese mismo registro; con cuatro palabras sigue pendiente y se pueden retomar', async () => {
    const s = server();
    const due = (await s.getAccompanimentPlans()).plans.find(
      (p) => p.date < '2026-10-24',
    )!;
    const ids = async () =>
      (await s.getAccompanimentPlans()).plans.map((p) => p.id);
    const write = (n: number, text: string) =>
      s.createFollowUp(due.monitorId, {
        clientId: UUID(n),
        type: 'accompaniment',
        date: due.date,
        text,
        planId: due.id,
      });
    const short = await write(60, 'Todo bien');
    expect(
      (await s.getAccompanimentPlans()).plans.find((p) => p.id === due.id)
        ?.text,
    ).toBe('Todo bien');
    const long = await write(61, LONG);
    expect(await ids()).not.toContain(due.id);
    expect(long.crmIds).toEqual(short.crmIds);
    const { items } = await s.getFollowUps(due.monitorId);
    expect(items.filter((i) => i.id === long.item.id)).toHaveLength(1);
  });

  it('un día pasado no se programa', async () => {
    const s = server();
    const { monitorId } = (await s.getAccompanimentPlans()).plans[0];
    await expectError(
      s.saveAccompanimentPlan(UUID(51), {
        clientId: UUID(10),
        monitorId,
        date: '2026-10-23',
        time: '18:00',
        calendar: false,
        invite: false,
      }),
      'validation',
    );
  });

  it('coordinación no los ve; la nota, solo quien la puso', async () => {
    const s = server();
    expect((await s.getAccompanimentPlans()).plans.some((p) => p.note)).toBe(
      true,
    );
    s.setControls({ persona: 'accompaniment' });
    const other = await s.getAccompanimentPlans();
    expect(other.plans.every((p) => !p.note)).toBe(true);
    s.setControls({ persona: 'coordination' });
    await expectError(s.getAccompanimentPlans(), 'forbidden');
  });
});
