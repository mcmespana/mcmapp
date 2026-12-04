/**
 * La sesión del sábado en la pantalla de bloqueo (monitores). Puro: de un
 * envío y la hora, lo que pinta la Live Activity (`widgets/SesionHoyActivity`)
 * y la notificación fija de Android.
 *
 * Dos modos, los de `planPhase` (`utils/comunica/sessionPlans.ts`):
 *
 *   · `pending`: «SIN LEER», el título y cuándo empieza. Al marcarla leída
 *     se quita.
 *   · `live`: desde las 15:45 (`liveFrom`), en qué punto está la tarde: lo de
 *     ahora, lo siguiente con su cuenta atrás y la barra por tramos, que se
 *     llena sola (cada tramo es un `ProgressView` con su intervalo).
 *
 * Nunca miente aunque la app no se abra: horas en absoluto, la cuenta atrás y
 * la barra las lleva iOS, y pasada la hora de lo siguiente (`staleAt`) la
 * actividad deja de decir «ahora» y enseña el horario con sus horas.
 */
import type { MySessionPlan } from '@/services/comunica/contract';
import {
  LAST_ITEM_MS,
  planMoments,
  type PlanPhase,
} from '@/utils/comunica/sessionPlans';
import { addDays, madridDate, madridDay } from '@/utils/comunica/madrid';
import { liveColors } from './liveColors';
import type { LiveSurfaceUpdate } from '@/services/liveActivity/surfaces';

export interface SesionActivityProps {
  mode: 'pending' | 'live';
  /** «SESIÓN DE HOY», «SESIÓN DE MAÑANA», «SESIÓN DEL SÁBADO 13». */
  kicker: string;
  title: string;
  bg: string;
  ink: string;
  accentOnDark: string;
  /** Lo que está pasando («Momento de grupos») o vacío. */
  nowClock: string;
  nowLabel: string;
  /** Lo siguiente (en `pending`, el primer momento). `nextAt` en ms. */
  nextAt: number;
  nextClock: string;
  nextLabel: string;
  /** ¿Lo siguiente es hoy? (si no, sin cuenta atrás). */
  today: boolean;
  /** Límites de los tramos de la barra, en ms: `[m0, m1, …, fin]`. */
  marks: number[];
  /** El horario entero, «16:00 Llegada de monitores» (lo que se ve caducada). */
  lines: string[];
  /** Cuándo se calculó (ms): inicio de la cuenta atrás. */
  updatedAt: number;
}

const WEEKDAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

/** «SESIÓN DE HOY», «SESIÓN DE MAÑANA», «SESIÓN DEL SÁBADO 13». */
export function sesionKicker(date: string, now: number): string {
  const today = madridDay(new Date(now));
  if (date === today) return 'SESIÓN DE HOY';
  if (date === addDays(today, 1)) return 'SESIÓN DE MAÑANA';
  const d = new Date(`${date}T12:00:00Z`);
  return `SESIÓN DEL ${WEEKDAYS[d.getUTCDay()]!.toUpperCase()} ${d.getUTCDate()}`;
}

/** Lo que se pinta, o `null` si no toca nada. */
export function sesionLiveUpdate(
  plan: MySessionPlan,
  phase: PlanPhase,
  colors: { tint: string },
  now: number,
): LiveSurfaceUpdate | null {
  if (phase.kind === 'idle' || phase.kind === 'over') return null;
  const moments = planMoments(plan);
  if (!moments.length) return null;
  const end = moments.at(-1)!.at + LAST_ITEM_MS;
  const lines = moments.map((m) => `${m.clock} ${m.label}`);
  const today = plan.date === madridDay(new Date(now));
  const kicker = sesionKicker(plan.date, now);
  const base = {
    kicker,
    title: plan.title,
    ...liveColors(colors.tint),
    marks: [...moments.map((m) => m.at), end],
    lines,
    today,
    updatedAt: now,
  };

  if (phase.kind === 'pending') {
    const first = moments[0]!;
    const props: SesionActivityProps = {
      ...base,
      mode: 'pending',
      nowClock: '',
      nowLabel: '',
      nextAt: first.at,
      nextClock: first.clock,
      nextLabel: first.label,
    };
    return {
      props,
      // Al llegar las 15:45 la app pasa a «en directo»; si no se abre, la
      // actividad caduca y enseña el horario con sus horas.
      staleAt: phase.until,
      android: {
        title: `${cap(kicker)} · sin leer`,
        body: `«${plan.title}». Tócala para leerla.`,
      },
    };
  }

  const nowM = phase.nowIdx >= 0 ? moments[phase.nowIdx]! : null;
  const next = moments[phase.nowIdx + 1] ?? null;
  const props: SesionActivityProps = {
    ...base,
    mode: 'live',
    nowClock: nowM?.clock ?? '',
    nowLabel: nowM?.label ?? '',
    nextAt: next?.at ?? end,
    nextClock: next?.clock ?? '',
    nextLabel: next?.label ?? '',
  };
  return {
    props,
    staleAt: next?.at ?? end,
    android: {
      title: nowM
        ? `${cap(kicker)} · Ahora: ${nowM.label}`
        : `${cap(kicker)} · ${plan.title}`,
      body: next
        ? `Después: ${next.clock} ${next.label}`
        : 'Último momento de la tarde',
    },
  };
}

/**
 * El texto de la notificación fija de Android PROGRAMADA a la hora del
 * «en directo»: no se puede actualizar sin la app, así que lleva el horario
 * entero con sus horas (nunca miente).
 */
export function sesionScheduledText(
  plan: Pick<MySessionPlan, 'title' | 'schedule'>,
): { title: string; body: string } {
  return {
    title: `Sesión de hoy · ${plan.title}`,
    body: plan.schedule.items.map((i) => `${i.at} ${i.label}`).join(' · '),
  };
}

const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

// ── Avisos programados (con la app cerrada) ────────────────────────────────

export interface SesionNotice {
  /** `comunica-sesion-…`: se cancela con el resto del área al salir. */
  id: string;
  at: Date;
  title: string;
  body: string;
  planId: string;
  /** Android: la notificación fija con el horario entero (en vez del aviso). */
  sticky: boolean;
}

/** Cuántos días por delante se programan. */
const NOTICE_PLANS_MAX = 3;

/**
 * Lo que se deja programado en el móvil a la hora del «en directo» de cada
 * sesión que viene (la app puede estar cerrada a esa hora):
 *   · iOS: un aviso «La sesión empieza a las 16:00» que, al tocarlo, abre la
 *     app y pone el horario en la pantalla de bloqueo (sin push-to-start no
 *     hay otra forma de arrancar la Live Activity).
 *   · Android: la notificación fija con el horario entero, de la sesión más
 *     cercana (el id es uno: no caben dos).
 */
export function sesionNoticesFor(
  plans: readonly Pick<MySessionPlan, 'id' | 'date' | 'title' | 'schedule'>[],
  now: number,
  platform: 'ios' | 'android',
): SesionNotice[] {
  const upcoming = plans
    .map((p) => ({ p, at: madridDate(p.date, p.schedule.liveFrom) }))
    .filter((x) => x.at.getTime() > now && x.p.schedule.items.length > 0)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  if (platform === 'android') {
    const first = upcoming[0];
    if (!first) return [];
    return [
      {
        id: 'comunica-sesion-live',
        at: first.at,
        ...sesionScheduledText(first.p),
        planId: first.p.id,
        sticky: true,
      },
    ];
  }
  return upcoming.slice(0, NOTICE_PLANS_MAX).map(({ p, at }) => {
    const first = p.schedule.items[0]!;
    return {
      id: `comunica-sesion-${p.id}`,
      at,
      title: `La sesión empieza a las ${first.at}`,
      body: `«${p.title}». Tócala y tendrás el horario en la pantalla de bloqueo.`,
      planId: p.id,
      sticky: false,
    };
  });
}
