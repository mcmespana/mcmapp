// utils/comunica/accompanimentPlans.ts
//
// Los acompañamientos PROGRAMADOS (23/12/2026), sin React: «he quedado este día
// con esta persona». No son momentos hasta que se escribe lo hablado. Tres
// estados, cada uno con su color:
//
//   · `upcoming` (azul): hay día puesto.
//   · `today`    (violeta): es hoy y aún no ha llegado la hora.
//   · `due`      (ámbar): ya ha pasado y falta apuntar lo que hablasteis.

import {
  ACC_PLAN_WRITTEN_MIN,
  type AccompanimentPlan,
  type AccompanimentPlanRemoved,
  type AccompanimentPlanResult,
} from '@/services/comunica/contract';
import type { ChipTone } from '@/components/comunica/comun/theme';
import { shortDayMonth } from './dates';
import { addDays, madridDay, madridTime } from './madrid';

export type PlanStatus = 'upcoming' | 'today' | 'due';

export function planStatus(
  p: Pick<AccompanimentPlan, 'date' | 'time'>,
  now: Date,
): PlanStatus {
  const today = madridDay(now);
  if (p.date > today) return 'upcoming';
  if (p.date < today) return 'due';
  return p.time > madridTime(now.toISOString()) ? 'today' : 'due';
}

/** La pastilla sin el día, para una fila que ya lo enseña. */
export const PLAN_STATUS_CHIP: Record<
  PlanStatus,
  { label: string; tone: ChipTone }
> = {
  upcoming: { label: 'Programado', tone: 'info' },
  today: { label: 'Hoy', tone: 'accent' },
  due: { label: 'Por apuntar', tone: 'warning' },
};

/** El color y la palabra de la pastilla: «Programado · jue 28 dic». */
export function planChip(
  p: Pick<AccompanimentPlan, 'date' | 'time'>,
  now: Date,
): { label: string; tone: ChipTone } {
  const status = planStatus(p, now);
  const { label, tone } = PLAN_STATUS_CHIP[status];
  return {
    label:
      status === 'today'
        ? `Hoy a las ${p.time}`
        : `${label} · ${shortDayMonth(p.date)}`,
    tone,
  };
}

/** Lo escrito, ¿deja registrado ese día? (la misma cuenta que el servidor). */
export const isEnough = (text: string) =>
  text.trim().length >= ACC_PLAN_WRITTEN_MIN;

export interface WrittenMoment {
  monitorId: string;
  date: string;
  text: string;
  /** Escrito desde ese programado. */
  planId?: string;
}

/**
 * ¿Lo cierra eso que se ha escrito? El programado desde el que se escribe; si no
 * se dice ninguno, el de ese día sin nada escrito (la regla del servidor).
 */
export const closesPlan = (
  p: Pick<AccompanimentPlan, 'id' | 'monitorId' | 'date' | 'text'>,
  w: WrittenMoment,
) =>
  isEnough(w.text) &&
  w.monitorId === p.monitorId &&
  (w.planId ? w.planId === p.id : w.date === p.date && !p.text);

/**
 * Los que siguen pendientes, por día y hora: sin los que se acaban de escribir
 * y aún están subiendo (el servidor todavía no lo sabe).
 */
export function openPlans(
  plans: readonly AccompanimentPlan[],
  uploading: readonly WrittenMoment[],
): AccompanimentPlan[] {
  return plans
    .filter((p) => !uploading.some((w) => closesPlan(p, w)))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

/** Los de una persona con otra; el primero es el más antiguo sin apuntar. */
export const plansWith = (
  plans: readonly AccompanimentPlan[] | null,
  companionId: string,
  monitorId?: string,
): AccompanimentPlan[] =>
  (plans ?? []).filter(
    (p) =>
      p.companionId === companionId &&
      (!monitorId || p.monitorId === monitorId),
  );

export type MomentMode = 'write' | 'plan';

/**
 * El día manda: uno futuro es para programar y uno pasado, para apuntar. Hoy
 * vale para las dos cosas y no cambia nada.
 */
export function modeForDate(
  mode: MomentMode,
  date: string,
  today: string,
): MomentMode {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return mode;
  if (date > today) return 'plan';
  return date < today ? 'write' : mode;
}

/** Y al revés: al cambiar de modo, un día que tenga sentido. */
export function dateForMode(
  mode: MomentMode,
  date: string,
  today: string,
): string {
  if (mode === 'plan') return date > today ? date : addDays(today, 1);
  return date > today ? today : date;
}

/**
 * Lo que se dice al programar: el plan siempre queda; el correo, a veces no.
 * Con el interruptor apagado, el correo que sale es la ANULACIÓN de la
 * invitación de antes: no se llama «invitación enviada».
 */
export function planSavedNotice(
  r: Pick<AccompanimentPlanResult, 'mail' | 'plan'>,
  name: string,
): { text: string; ok: boolean } {
  const done = `Programado con ${name}, ${shortDayMonth(r.plan.date)} a las ${r.plan.time}.`;
  const bad = [r.mail.me, r.mail.monitor];
  const mails = [
    { state: r.mail.me, on: r.plan.calendar, to: 'a tu correo' },
    { state: r.mail.monitor, on: r.plan.invite, to: `al de ${name}` },
  ];
  if (bad.includes('failed')) {
    const invitation = mails.some((m) => m.state === 'failed' && m.on);
    return {
      text: `${done} La ${invitation ? 'invitación' : 'anulación'} no ha salido: guárdalo otra vez para reintentarlo.`,
      ok: false,
    };
  }
  if (bad.includes('no_email')) {
    return {
      text: `${done} Sin invitación: falta el correo en la ficha.`,
      ok: false,
    };
  }
  const sent = (on: boolean) =>
    mails
      .filter((m) => m.state === 'sent' && m.on === on)
      .map((m) => m.to)
      .join(' y ');
  return {
    text: [
      done,
      sent(true) ? `Invitación enviada ${sent(true)}.` : null,
      sent(false) ? `Anulación enviada ${sent(false)}.` : null,
    ]
      .filter(Boolean)
      .join(' '),
    ok: true,
  };
}

export function planRemovedNotice(
  r: Pick<AccompanimentPlanRemoved, 'mail'>,
  name: string,
): { text: string; ok: boolean } {
  return r.mail.monitor === 'failed'
    ? {
        text: `Quitado, pero la anulación no le ha llegado a ${name}. Avísale tú.`,
        ok: false,
      }
    : { text: 'Acompañamiento quitado', ok: true };
}
