// utils/comunica/accompaniment.ts
//
// El acompañamiento de los monitores (23/12/2026), sin React: a quién lleva
// cada acompañante y cómo va el objetivo de tres MOMENTOS por curso. Un momento
// es un día con un seguimiento de tipo «acompañamiento». Se quiere uno por
// trimestre: va con retraso quien ha cerrado un trimestre sin el suyo.

import type {
  AccompanimentMoments,
  AccompanimentOverview,
  Companion,
  TeamMember,
} from '@/services/comunica/contract';
import { shortDayMonth } from './dates';
import { fold } from './search';
import { trimesterOf } from './trimester';

/** Los días de cada monitor, o `null` si no han llegado (sin conexión). */
export type MomentsMap = ReadonlyMap<string, readonly string[]> | null;

export const momentsMap = (data?: AccompanimentMoments): MomentsMap =>
  data ? new Map(data.moments.map((m) => [m.monitorId, m.dates])) : null;

/** Los de una persona. `null` = no se sabe: sin conexión, o es quien mira. */
export function momentsOf(
  map: MomentsMap,
  monitorId: string,
  viewerId: string,
): readonly string[] | null {
  if (!map || monitorId === viewerId) return null;
  return map.get(monitorId) ?? [];
}

export interface MomentsState {
  count: number;
  /** El último día, `YYYY-MM-DD`. */
  last: string | null;
  /** Ya hay uno este trimestre. */
  thisTrimester: boolean;
  /** Objetivo del curso cumplido. */
  done: boolean;
  /** Ha cerrado un trimestre sin el suyo: va en ámbar. */
  behind: boolean;
}

export function momentsState(
  dates: readonly string[],
  today: string,
  goal: number,
): MomentsState {
  const days = [...new Set(dates)].filter((d) => d <= today).sort();
  const t = trimesterOf(today);
  const count = days.length;
  return {
    count,
    last: days[count - 1] ?? null,
    thisTrimester: days.some((d) => d >= t.from),
    done: count >= goal,
    behind: count < Math.min(goal, t.n - 1),
  };
}

/** «1 de 3 momentos · último, sáb 14 nov · falta el de este trimestre». */
export function momentsText(s: MomentsState, goal: number): string {
  if (s.count === 0) {
    return s.behind
      ? 'Ningún momento este curso · va con retraso'
      : 'Ningún momento todavía este curso';
  }
  return [
    `${s.count} de ${goal} momentos`,
    s.last ? `último, ${shortDayMonth(s.last)}` : null,
    s.behind
      ? 'va con retraso'
      : !s.done && !s.thisTrimester
        ? 'falta el de este trimestre'
        : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export interface CompanionProgress {
  /** A cuántas personas lleva (también quien mira, si lo lleva). */
  total: number;
  /** De cuántas se saben los momentos: sin quien mira. */
  counted: number;
  thisTrimester: number;
  done: number;
  behind: number;
}

/** Cómo va lo de una persona que acompaña. `null` si no hay momentos. */
export function companionProgress(
  monitorIds: readonly string[],
  map: MomentsMap,
  viewerId: string,
  today: string,
  goal: number,
): CompanionProgress | null {
  if (!map) return null;
  const states = monitorIds
    .map((id) => momentsOf(map, id, viewerId))
    .filter((d): d is readonly string[] => d !== null)
    .map((d) => momentsState(d, today, goal));
  return {
    total: monitorIds.length,
    counted: states.length,
    thisTrimester: states.filter((s) => s.thisTrimester).length,
    done: states.filter((s) => s.done).length,
    behind: states.filter((s) => s.behind).length,
  };
}

export const accompaniedCount = (n: number, isViewer = false) =>
  n === 0
    ? isViewer
      ? 'Todavía no acompañas a nadie'
      : 'Todavía no acompaña a nadie'
    : n === 1
      ? '1 acompañado'
      : `${n} acompañados`;

/** «Este trimestre, con 3 de 5 · 1 con retraso». */
export function progressLine(p: CompanionProgress | null): string | null {
  if (!p || p.counted === 0) return null;
  return [
    `Este trimestre, con ${p.thisTrimester} de ${p.counted}`,
    p.behind > 0 ? `${p.behind} con retraso` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Los del equipo con esos ids, en el orden de «Tu equipo». */
export const membersOf = (
  team: readonly TeamMember[],
  ids: readonly string[],
): TeamMember[] => {
  const wanted = new Set(ids);
  return team.filter((m) => wanted.has(m.id));
};

/**
 * A quién se puede acompañar: los monitores de los grupos y los de Apoyo. Sin
 * grupo o de grupos que no pasan lista, no se ofrecen (pero no se quitan).
 */
export const canBeAccompanied = (m: Pick<TeamMember, 'unassigned'>) =>
  !m.unassigned || m.unassigned.kind === 'support';

/** Quién acompaña a esa persona. */
export const companionsOf = (
  overview: Pick<AccompanimentOverview, 'companions'> | undefined,
  monitorId: string,
): Companion[] =>
  (overview?.companions ?? []).filter((c) => c.monitorIds.includes(monitorId));

/** Los que no tienen a nadie que les acompañe. */
export function withoutCompanion(
  team: readonly TeamMember[],
  overview: Pick<AccompanimentOverview, 'companions'>,
): TeamMember[] {
  const taken = new Set(overview.companions.flatMap((c) => c.monitorIds));
  return team.filter((m) => canBeAccompanied(m) && !taken.has(m.id));
}

/** Lo que cambia de una lista a otra (se mandan solo las diferencias). */
export function assignmentDiff(
  before: readonly string[],
  after: readonly string[],
): { add: string[]; remove: string[] } {
  return {
    add: after.filter((id) => !before.includes(id)),
    remove: before.filter((id) => !after.includes(id)),
  };
}

export const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`.trim();

/** «Acompaña Nuria», «Acompañan Nuria y Pol». */
export function companionsText(companions: readonly Companion[]): string {
  const names = companions.map((c) => c.person.firstName);
  if (names.length === 0) return 'Todavía no tiene acompañante';
  if (names.length === 1) return `Acompaña ${names[0]}`;
  return `Acompañan ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Todas las palabras escritas, en cualquier orden y sin acentos. */
export function matchesQuery(text: string, query: string): boolean {
  const hay = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

const KIND_LABEL = {
  coordination: 'Coordinación',
  monitor: 'Monitor/a',
  group: 'En un grupo',
} as const;

/** «Monitor/a · Ruah». */
export const candidateLine = (c: {
  kind: keyof typeof KIND_LABEL;
  detail?: string;
}) => [KIND_LABEL[c.kind], c.detail].filter(Boolean).join(' · ');
