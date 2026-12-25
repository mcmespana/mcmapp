// utils/comunica/sessionPlans.ts
//
// La sesión del sábado para monitores, sin React (`__tests__/comunica/sessionPlans.test.ts`).
// Ver docs/funcionalidades/SESION_MONITORES.md.
//
//   · Coordinación: el horario de siempre, los «para quién» rápidos (toda una
//     etapa, un segmento del COM, un curso), los días con sesión y los textos
//     del aviso.
//   · Monitor: en qué punto está la tarde (para la Live Activity y la
//     notificación fija de Android).

import type {
  GroupSummary,
  MySessionPlan,
  PlanNotice,
  PlanPart,
  ScheduleBody,
  SessionPlanSummary,
  SessionPlanWriteResult,
  SessionSchedule,
  GroupsResponse,
  Stage,
} from '@/services/comunica/contract';

import { addDays, madridDate, weekday } from './madrid';
import {
  SCHOOL_LEVEL_LABEL,
  SCHOOL_LEVEL_ORDER,
  groupHasLevel,
} from './schoolLevels';
import { STAGE_TEXT, segmentText } from './scope';

type StageEvent = GroupsResponse['stageEvents'][number];

/** El horario de siempre (el mismo que el servidor). */
export const DEFAULT_SCHEDULE: SessionSchedule = {
  id: 'default',
  name: 'Sábado',
  liveFrom: '15:45',
  isDefault: true,
  items: [
    { at: '16:00', label: 'Llegada de monitores' },
    { at: '16:25', label: 'Apertura de puertas' },
    { at: '16:30', label: 'Llegan los participantes' },
    { at: '16:35', label: 'Baile' },
    { at: '17:25', label: 'Momento de grupos' },
    { at: '17:45', label: 'Fin de la actividad' },
    { at: '18:00', label: 'Eucaristía' },
  ],
};

export const oneLine = (v: string) => v.replace(/\s+/g, ' ').trim();
const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isClock = (v: string) => CLOCK_RE.test(v);

/** «9:5», «930», «9.30» → «09:30»; lo que no se entiende, null. */
export function parseClock(raw: string): string | null {
  const v = raw.trim().replace(/[.,h ]/g, ':');
  const m = /^(\d{1,2}):?(\d{2})$/.exec(v) ?? /^(\d{1,2})$/.exec(v);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = m[2] === undefined ? 0 : Number(m[2]);
  if (hh > 23 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Los momentos en orden; el «en directo» nunca después del primero (como el servidor). */
export function normalizeSchedule(x: ScheduleBody): ScheduleBody {
  // Se puede guardar sin salir del campo de la hora («1730»): se arregla aquí.
  const items = x.items
    .map((i) => ({ at: parseClock(i.at) ?? i.at, label: oneLine(i.label) }))
    .filter((i) => i.label && isClock(i.at))
    .sort((a, b) => a.at.localeCompare(b.at));
  const from = parseClock(x.liveFrom) ?? x.liveFrom;
  const first = items[0]?.at ?? from;
  return {
    name: oneLine(x.name),
    liveFrom: from > first ? first : from,
    items,
  };
}

/** Una hora que no se entiende, en palabras: si no, ese momento se perdía sin avisar. */
export function scheduleProblem(
  x: Pick<ScheduleBody, 'liveFrom' | 'items'>,
): string | null {
  const bad = x.items.find((i) => oneLine(i.label) && !parseClock(i.at));
  if (bad) return `No se entiende la hora de «${oneLine(bad.label)}».`;
  return parseClock(x.liveFrom)
    ? null
    : 'No se entiende desde qué hora sale en la pantalla de bloqueo.';
}

/** Quince minutos antes de una hora («16:00» → «15:45»). */
export function minutesBefore(clock: string, minutes: number): string {
  const [h, m] = clock.split(':').map(Number);
  const t = Math.max(0, h * 60 + m - minutes);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

// ── Días ────────────────────────────────────────────────────────────────────

const WEEKDAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** «hoy», «mañana», «el sábado 13». */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'hoy';
  if (day === addDays(today, 1)) return 'mañana';
  if (day === addDays(today, -1)) return 'ayer';
  return `el ${WEEKDAYS[weekday(day)]} ${Number(day.slice(8, 10))}`;
}

/** «Sábado 13 de diciembre». */
export function longDay(day: string): string {
  const w = WEEKDAYS[weekday(day)];
  return `${w.charAt(0).toUpperCase()}${w.slice(1)} ${Number(day.slice(8, 10))} de ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
}

export interface SessionDay {
  date: string;
  /** Las etapas que tienen sesión ese día. */
  stages: Stage[];
}

/**
 * Los próximos días con sesión semanal (de hoy en adelante) de las etapas que
 * se piden: lo que propone el selector de día. Así el envío va ligado a que
 * ESE sábado haya sesión (las de pasar lista).
 */
export function upcomingSessionDays(
  stageEvents: readonly StageEvent[],
  today: string,
  stages?: readonly Stage[],
  max = 8,
): SessionDay[] {
  const by = new Map<string, Set<Stage>>();
  for (const e of stageEvents) {
    if (stages && !stages.includes(e.stage)) continue;
    for (const s of e.sessions) {
      if (s.kind !== 'weekly' || s.date < today) continue;
      const set = by.get(s.date) ?? new Set<Stage>();
      set.add(e.stage);
      by.set(s.date, set);
    }
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, max)
    .map(([date, set]) => ({ date, stages: [...set] }));
}

// ── Para quién ──────────────────────────────────────────────────────────────

export interface AudiencePreset {
  key: string;
  /** Lo que leerá el monitor: «Todo el MIC», «4 ESO». */
  label: string;
  groupIds: string[];
}

type G = Pick<GroupSummary, 'id' | 'stage' | 'segment' | 'schoolLevels'>;

/**
 * Atajos para elegir grupos (de los que puede ver quien manda): cada etapa
 * entera, cada segmento del COM y cada curso. Solo los que tienen algún
 * grupo; un curso que coincide con una etapa entera no se repite.
 */
export function audiencePresets(groups: readonly G[]): AudiencePreset[] {
  const out: AudiencePreset[] = [];
  const seen = new Set<string>();
  const add = (key: string, label: string, ids: string[]) => {
    const sig = [...ids].sort().join('|');
    if (!ids.length || seen.has(sig)) return;
    seen.add(sig);
    out.push({ key, label, groupIds: ids });
  };
  if (groups.length)
    add(
      'all',
      'Todos tus grupos',
      groups.map((g) => g.id),
    );
  for (const stage of ['mic', 'com', 'lc'] as const) {
    add(
      `stage:${stage}`,
      `Todo el ${STAGE_TEXT[stage]}`,
      groups.filter((g) => g.stage === stage).map((g) => g.id),
    );
  }
  for (const seg of ['com_1', 'com_2', 'com_3'] as const) {
    add(
      `segment:${seg}`,
      segmentText(seg),
      groups.filter((g) => g.segment === seg).map((g) => g.id),
    );
  }
  for (const key of SCHOOL_LEVEL_ORDER) {
    if (key === 'other') continue;
    add(
      `level:${key}`,
      SCHOOL_LEVEL_LABEL[key],
      groups.filter((g) => groupHasLevel(g.schoolLevels, key)).map((g) => g.id),
    );
  }
  return out;
}

/** El «para quién» de una parte: el atajo si coincide, si no, los códigos. */
export function partLabelFor(
  groupIds: readonly string[],
  presets: readonly AudiencePreset[],
  codeOf: (id: string) => string,
): string {
  const sig = [...groupIds].sort().join('|');
  const hit = presets.find((p) => [...p.groupIds].sort().join('|') === sig);
  if (hit) return hit.label;
  const codes = groupIds.map(codeOf).filter(Boolean);
  const text = codes.join(', ');
  return text.length <= 40 ? text || 'Sus grupos' : `${codes.length} grupos`;
}

// ── Textos del aviso ────────────────────────────────────────────────────────

/** `{t}` = título de la sesión; `{d}` = «el sábado 13», «mañana», «hoy». */
export const NOTICE_TEXTS: Record<PlanNotice['style'], readonly string[]> = {
  push: [
    'Ya tienes la sesión de {d}: «{t}». Échale un ojo con calma.',
    'Sesión de {d} lista: «{t}». Tócala para verla.',
    'Ha llegado la sesión de {d}. Prepárala con tiempo y sale sola.',
    '«{t}» ya está en tu móvil. Cinco minutos y vas preparado.',
    'Coordinación te manda la sesión de {d}. ¡A por ella!',
  ],
  live: [
    'La sesión de {d} te espera en la pantalla de bloqueo hasta que la leas.',
    '«{t}»: léela y márcala como leída para que se quite del bloqueo.',
    'Te dejamos la sesión de {d} a mano. Cuando la leas, desaparece.',
    'Sesión de {d} en tu pantalla de bloqueo. Un toque y la tienes.',
  ],
};

export const NUDGE_TEXTS: readonly string[] = [
  'Aún no has marcado la sesión como leída. ¿Le echas un ojo?',
  'Te falta leer la sesión. Dos minutos y listo.',
  'La sesión te espera: léela y márcala como leída.',
  'Último aviso cariñoso: la sesión sigue sin leer.',
];

export function fillText(text: string, title: string, day: string): string {
  const t = title.length > 50 ? `${title.slice(0, 49)}…` : title;
  return oneLine(text.replace('{t}', t).replace('{d}', day)).slice(0, 120);
}

/** Un texto distinto del anterior (para el botón «Otro»). */
export function nextText(
  list: readonly string[],
  current: string,
  pick: () => number = Math.random,
): string {
  const others = list.filter((x) => x !== current);
  const pool = others.length ? others : list;
  return pool[Math.floor(pick() * pool.length) % pool.length]!;
}

export function planResultText(
  r: Pick<SessionPlanWriteResult, 'monitors' | 'reached' | 'plan'>,
): string {
  if (r.plan.status === 'scheduled') return 'Programada. Saldrá esa mañana.';
  if (r.monitors === 0) return 'Guardada. Nadie a quien avisar ahora.';
  if (r.reached === r.monitors)
    return `Enviada a ${r.monitors} ${r.monitors === 1 ? 'monitor' : 'monitores'}.`;
  return `Enviada: le ha llegado a ${r.reached} de ${r.monitors} (el resto no tiene la app).`;
}

/**
 * La línea de «Sesión del sábado» en la portada de coordinación: la próxima
 * (hoy en adelante, sin las retiradas) y en qué punto está; sin ninguna, la
 * invitación a prepararla.
 */
export function coordinationPlanLine(
  plans: readonly Pick<
    SessionPlanSummary,
    'date' | 'status' | 'notice' | 'monitors' | 'read'
  >[],
  today: string,
): string {
  const next = plans
    .filter((p) => p.status !== 'withdrawn' && p.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return 'Prepárala y mándasela a los monitores';
  const day = dayLabel(next.date, today);
  const head = `${day.charAt(0).toUpperCase()}${day.slice(1)}`;
  if (next.status === 'scheduled') {
    const out = next.notice.day ?? next.date;
    return `${head} · sale ${dayLabel(out, today)} a las 9:00`;
  }
  if (next.monitors === 0) return `${head} · enviada`;
  if (next.read === next.monitors) return `${head} · leída por todos`;
  return `${head} · ${next.read} de ${next.monitors} la han leído`;
}

// ── El monitor: en qué punto está la tarde ─────────────────────────────────

/** Desde qué hora del día de la sesión molesta lo de «sin leer». */
export const PENDING_FROM = '09:00';
/** Cuánto dura lo último del horario (no tiene hora de fin). */
export const LAST_ITEM_MS = 45 * 60_000;

export interface PlanMoment {
  at: number;
  clock: string;
  label: string;
}

export type PlanPhase =
  /** Aún no toca nada (o ya está leída y falta para «en directo»). */
  | { kind: 'idle'; nextAt: number | null }
  /** Sin leer: la Live Activity «léela». */
  | { kind: 'pending'; until: number }
  /** La tarde en marcha: ahora, después y la barra. */
  | {
      kind: 'live';
      moments: PlanMoment[];
      nowIdx: number;
      liveFrom: number;
      end: number;
    }
  | { kind: 'over' };

export const planMoments = (plan: Pick<MySessionPlan, 'date' | 'schedule'>) =>
  plan.schedule.items.map((i) => ({
    at: madridDate(plan.date, i.at).getTime(),
    clock: i.at,
    label: i.label,
  }));

/**
 * Qué toca enseñar de un envío en este momento:
 *   · «en directo» desde `liveFrom` hasta 45 min después del último momento;
 *   · antes, «sin leer» si no se ha leído y, o es el día de la sesión desde
 *     las 9:00, o el envío es de los de Live Activity (desde que llega);
 *   · si no, nada (y cuándo volver a mirar).
 */
export function planPhase(
  plan: Pick<MySessionPlan, 'date' | 'schedule' | 'readAt' | 'style'>,
  now: number,
): PlanPhase {
  const moments = planMoments(plan);
  const liveFrom = madridDate(plan.date, plan.schedule.liveFrom).getTime();
  const end = (moments.at(-1)?.at ?? liveFrom) + LAST_ITEM_MS;
  if (now >= end) return { kind: 'over' };
  if (now >= liveFrom) {
    let nowIdx = -1;
    moments.forEach((m, i) => {
      if (m.at <= now) nowIdx = i;
    });
    return { kind: 'live', moments, nowIdx, liveFrom, end };
  }
  const morning = madridDate(plan.date, PENDING_FROM).getTime();
  if (!plan.readAt && (plan.style === 'live' || now >= morning))
    return { kind: 'pending', until: liveFrom };
  return {
    kind: 'idle',
    nextAt: !plan.readAt && now < morning ? morning : liveFrom,
  };
}

/**
 * El envío que manda en la pantalla de bloqueo: el «en directo» de hoy gana;
 * si no, el primero sin leer que toque; si no, nada.
 */
export function activePlan(
  plans: readonly MySessionPlan[],
  now: number,
): {
  plan: MySessionPlan;
  phase: Exclude<PlanPhase, { kind: 'idle' | 'over' }>;
} | null {
  const withPhase = plans.map((plan) => ({
    plan,
    phase: planPhase(plan, now),
  }));
  const live = withPhase.find((x) => x.phase.kind === 'live');
  if (live) return live as never;
  const pending = withPhase
    .filter((x) => x.phase.kind === 'pending')
    .sort((a, b) => a.plan.date.localeCompare(b.plan.date))[0];
  return (pending as never) ?? null;
}

/** El envío a enseñar en «Sesión de hoy» (la portada del monitor): hoy, o el próximo. */
export function featuredPlan(
  plans: readonly MySessionPlan[],
  today: string,
): MySessionPlan | null {
  const next = plans
    .filter((p) => p.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  return next[0] ?? null;
}

/** Lo que verá el monitor: las partes de sus grupos, cuántos documentos en total. */
export const docsCount = (parts: readonly Pick<PlanPart, 'docs'>[]) =>
  parts.reduce((n, p) => n + p.docs.length, 0);

/** «2 documentos», «1 documento», «Sin documentos». */
export const docsText = (n: number) =>
  n === 0 ? 'Sin documentos' : n === 1 ? '1 documento' : `${n} documentos`;
