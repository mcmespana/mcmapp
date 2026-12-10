// utils/comunica/trimester.ts
//
// El trimestre del curso para la fichita del acompañante (BACKLOG §Q). Sin
// React. Trimestres escolares: 1.º sep-dic, 2.º ene-mar, 3.º abr-ago. Se calcula
// con los cuadraditos que ya da `GET /v1/monitors/:id` (sin endpoint nuevo).

import type { MonitorDetail } from '@/services/comunica/contract';
import { monitorAlert, monitorTrack, type MonitorTrack } from './monitorAlert';
import { rollCallTrack } from './monitorDetail';

export type TrimesterNumber = 1 | 2 | 3;

export interface Trimester {
  n: TrimesterNumber;
  label: string;
  /** `YYYY-MM-DD`, ambos incluidos. */
  from: string;
  to: string;
}

/** El trimestre de un día (`YYYY-MM-DD`) y su rango dentro del curso. */
export function trimesterOf(day: string): Trimester {
  const month = Number(day.slice(5, 7));
  const year = Number(day.slice(0, 4));
  if (month >= 9) {
    return {
      n: 1,
      label: '1.er trimestre',
      from: `${year}-09-01`,
      to: `${year}-12-31`,
    };
  }
  if (month <= 3) {
    return {
      n: 2,
      label: '2.º trimestre',
      from: `${year}-01-01`,
      to: `${year}-03-31`,
    };
  }
  return {
    n: 3,
    label: '3.er trimestre',
    from: `${year}-04-01`,
    to: `${year}-08-31`,
  };
}

const within = (t: Trimester, day: string) => day >= t.from && day <= t.to;

export interface TrimesterSummary {
  trimester: Trimester;
  /** `null` = sin evento de sesiones que mirar. */
  weekly: MonitorTrack | null;
  meetings: MonitorTrack | null;
  /** Listas de sus grupos: con lista / las que tocaban, y cuántas son suyas. */
  lists: { withList: number; expected: number; mine: number; other: number };
  /** Hay datos del trimestre (alguna sesión celebrada). */
  hasData: boolean;
}

export function trimesterSummary(
  detail: Pick<MonitorDetail, 'weekly' | 'meetings' | 'rollCalls'>,
  today: string,
): TrimesterSummary {
  const trimester = trimesterOf(today);
  const track = (g: MonitorDetail['weekly']) =>
    g && g.registered
      ? monitorTrack(
          g.squares.filter((s) => within(trimester, s.date)).map((s) => s.mark),
        )
      : null;
  const weekly = track(detail.weekly);
  const meetings = track(detail.meetings);
  let withList = 0;
  let expected = 0;
  let mine = 0;
  let other = 0;
  for (const rc of detail.rollCalls) {
    const sq = rc.squares.filter((s) => within(trimester, s.date));
    const r = rollCallTrack(sq);
    const [a, b] = r.score.split(' de ').map(Number);
    withList += a;
    expected += b;
    mine += sq.filter((s) => s.state === 'mine').length;
    other += sq.filter((s) => s.state === 'other').length;
  }
  const hasData =
    (weekly?.counted ?? 0) + (meetings?.counted ?? 0) + expected > 0;
  return {
    trimester,
    weekly,
    meetings,
    lists: { withList, expected, mine, other },
    hasData,
  };
}

/**
 * La línea de «Mis acompañados» (BACKLOG §Q): lo primero que haya que mirar
 * (racha de faltas o % bajo, una lista sin pasar en sus grupos) o, si no, el
 * resumen del trimestre. `alert` = va en ámbar.
 */
export function accompaniedLine(
  detail: Pick<MonitorDetail, 'weekly' | 'meetings' | 'rollCalls'>,
  today: string,
): { text: string; alert: boolean } {
  const weekly =
    detail.weekly?.registered === true
      ? monitorAlert(detail.weekly.squares.map((s) => s.mark))
      : null;
  if (weekly) return { text: weekly, alert: true };
  const lastMissing = detail.rollCalls.some((rc) => {
    const done = rc.squares.filter((s) => s.date <= today);
    return done.length > 0 && done[done.length - 1]!.state === 'missing';
  });
  if (lastMissing)
    return { text: 'Lista del último sábado sin pasar', alert: true };
  const s = trimesterSummary(detail, today);
  if (!s.hasData) return { text: 'Sin sesiones este trimestre', alert: false };
  const bits: string[] = [];
  if (s.weekly && s.weekly.counted > 0) bits.push(`Sábados ${s.weekly.pct} %`);
  if (s.meetings && s.meetings.counted > 0)
    bits.push(`reuniones ${s.meetings.attended} de ${s.meetings.counted}`);
  if (s.lists.expected > 0)
    bits.push(`listas ${s.lists.withList} de ${s.lists.expected}`);
  return { text: bits.join(' · ') || 'Sin datos este trimestre', alert: false };
}
