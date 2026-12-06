/**
 * La sesión del sábado en la pantalla de bloqueo (monitores). Puro: de un
 * envío y la hora, lo que pinta la Live Activity (`widgets/SesionHoyActivity`)
 * y la notificación fija de Android.
 *
 * Dos modos, los de `planPhase` (`utils/comunica/sessionPlans.ts`):
 *
 *   · `pending`: «SIN LEER», el título y cuándo empieza. Al marcarla leída
 *     se quita.
 *   · `live`: desde las 15:45 (`liveFrom`), en qué fase está la tarde y
 *     cuánto queda para la siguiente, en grande, con la barra por tramos que
 *     se llena sola (cada tramo es un `ProgressView` con su intervalo).
 *
 * NUNCA el horario entero: los monitores se lo saben (decisión del
 * propietario, 6/12). Solo «estamos aquí, quedan tantos minutos para esto».
 *
 * Sin la app abierta nadie la repinta, así que lleva DOS fotos: la de ahora
 * y la de la fase siguiente (`then*`). A la hora de lo siguiente (`staleAt`)
 * iOS la da por caducada y el widget pasa solo a la segunda, igual de
 * aspecto: la tarde avanza sin saltos ni avisos.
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
  /** Cuándo se calculó (ms): inicio de la cuenta atrás. */
  updatedAt: number;
  /**
   * La fase SIGUIENTE, la que se ve sola en cuanto caduca (`staleAt`) sin
   * que la app la repinte. Mismo aspecto que la de ahora:
   *
   *   · `thenNowLabel`: lo que empieza a esa hora (vacío: «Ya casi»).
   *   · `thenNextClock` / `thenNextLabel` / `thenNextAt`: lo que viene
   *     después; vacío (y 0) si es el último momento.
   *   · `thenFrom`: cuándo empieza (= `staleAt`), inicio de su cuenta atrás.
   *   · `thenOver`: la tarde ha terminado.
   */
  thenNowLabel: string;
  thenNextClock: string;
  thenNextLabel: string;
  thenNextAt: number;
  thenFrom: number;
  thenOver: boolean;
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
  const today = plan.date === madridDay(new Date(now));
  const kicker = sesionKicker(plan.date, now);
  const base = {
    kicker,
    title: plan.title,
    ...liveColors(colors.tint),
    marks: [...moments.map((m) => m.at), end],
    today,
    updatedAt: now,
  };

  /** La foto de la fase que empieza en `moments[i]` (-1: antes del primero). */
  const phaseFrom = (i: number, from: number) => {
    const following = moments[i + 1] ?? null;
    return {
      thenNowLabel: i >= 0 ? moments[i]!.label : '',
      thenNextClock: following?.clock ?? '',
      thenNextLabel: following?.label ?? '',
      thenNextAt: following?.at ?? 0,
      thenFrom: from,
      thenOver: false,
    };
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
      // Caduca a la hora del «en directo» (las 15:45): ya casi empieza.
      ...phaseFrom(-1, phase.until),
    };
    return {
      props,
      // Al llegar las 15:45 la app pasa a «en directo»; si no se abre, la
      // actividad caduca y pasa sola a la cuenta atrás del primer momento.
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
    // Caduca justo cuando empieza lo siguiente y pasa sola a esa fase. Sin
    // nada detrás, caduca al acabar la tarde: «Sesión terminada».
    ...(next
      ? phaseFrom(phase.nowIdx + 1, next.at)
      : {
          thenNowLabel: '',
          thenNextClock: '',
          thenNextLabel: '',
          thenNextAt: 0,
          thenFrom: end,
          thenOver: true,
        }),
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
 * «en directo»: no se puede actualizar sin la app, así que dice lo único que
 * no caduca (a qué hora empieza). Al abrir la app la sustituye la de verdad,
 * con la fase y lo que queda.
 */
export function sesionScheduledText(
  plan: Pick<MySessionPlan, 'title' | 'schedule'>,
): { title: string; body: string } {
  const first = plan.schedule.items[0];
  return {
    title: `Sesión de hoy · ${plan.title}`,
    body: first
      ? `Empieza a las ${first.at}: ${first.label}. Ábrela para ver cuánto queda.`
      : 'Ábrela para ver cuánto queda.',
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
  /** Android: la notificación fija de la sesión (en vez del aviso). */
  sticky: boolean;
}

/** Cuántos días por delante se programan. */
const NOTICE_PLANS_MAX = 3;

/**
 * Lo que se deja programado en el móvil a la hora del «en directo» de cada
 * sesión que viene (la app puede estar cerrada a esa hora):
 *   · iOS: un aviso «La sesión empieza a las 16:00» que, al tocarlo, abre la
 *     app y pone la sesión en la pantalla de bloqueo (sin push-to-start no
 *     hay otra forma de arrancar la Live Activity).
 *   · Android: la notificación fija de la sesión más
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
      body: `«${p.title}». Tócala y verás en la pantalla de bloqueo cuánto queda.`,
      planId: p.id,
      sticky: false,
    };
  });
}
