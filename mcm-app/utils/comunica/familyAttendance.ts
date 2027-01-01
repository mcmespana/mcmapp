// utils/comunica/familyAttendance.ts
//
// La asistencia que ve una FAMILIA (1/1/2027), sin React. Sale del calendario (`CalendarData.sessions`), no de un endpoint propio.
//
//   · Solo existe lo que YA HA ACABADO y tiene marca. Una sesión futura, una en curso o una en la que no se pasó lista no sale, no cuenta y NO SE DICE
//     («jamás debe poner ni que no se ha pasado», usuario, 1/1/2027). Por eso aquí no hay ni un contador de «sin lista».
//   · Dos estados, como el calendario (`calendario-marcas`): «Parcial» es que vino y «Justificada», que no.
//   · Por actividad, no todo junto: un campamento no se mezcla con los sábados.
//   · Solo el curso en marcha (desde el 1 de septiembre): el calendario trae 14 meses, así que del curso anterior faltaría un trozo y su % sería mentira.
//   · El porcentaje sale a partir de `MIN_FOR_PERCENT` sesiones: con una sola, «0 %» o «100 %» no dicen nada.

import type { CalendarSession } from '@/services/comunica/contract';
import { isOver } from './calendar';
import { longDay } from './dates';
import { madridDay } from './madrid';
import { isAttendance } from './marks';

export const MIN_FOR_PERCENT = 3;
/** Desde cuántas seguidas se celebra. */
export const MIN_STREAK = 3;

export interface AttendanceStamp {
  sessionId: string;
  day: string;
  came: boolean;
}

export interface AttendanceMonth {
  /** `YYYY-MM`. */
  month: string;
  came: number;
  stamps: AttendanceStamp[];
}

export interface EventAttendance {
  eventId: string;
  label: string;
  came: number;
  counted: number;
  /** 0-100, o `null` con menos de `MIN_FOR_PERCENT`. */
  percent: number | null;
  /** Las últimas seguidas a las que ha venido. Un hueco en los datos la corta (no se afirma lo que no se sabe). */
  streak: number;
  last: AttendanceStamp;
  /** El más reciente, primero; dentro, por fecha. */
  months: AttendanceMonth[];
}

/** «COM | Curso 2026-2027 · BU» → «Curso 2026-2027»; lo demás, tal cual. */
export const eventLabel = (name: string): string =>
  name.match(/curso\s+\d{4}\s*[-/]\s*\d{2,4}/i)?.[0] ?? name.trim();

/** El 1 de septiembre del curso en marcha. */
export function courseStart(today: string): string {
  const [y, m] = today.split('-').map(Number);
  return `${m >= 9 ? y : y - 1}-09-01`;
}

/** Cada actividad del curso con alguna sesión marcada; la de la última sesión, primero. */
export function familyAttendance(
  sessions: readonly CalendarSession[],
  now: Date,
): EventAttendance[] {
  const since = courseStart(madridDay(now));
  const byEvent = new Map<string, CalendarSession[]>();
  for (const s of [...sessions].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
  )) {
    if (!isOver(s, now.getTime()) || madridDay(new Date(s.startsAt)) < since)
      continue;
    const list = byEvent.get(s.eventId);
    if (list) list.push(s);
    else byEvent.set(s.eventId, [s]);
  }
  const out: EventAttendance[] = [];
  for (const [eventId, list] of byEvent) {
    const stamps: AttendanceStamp[] = [];
    let streak = 0;
    for (const s of list) {
      if (s.attendance === null) {
        streak = 0;
        continue;
      }
      const came = isAttendance(s.attendance);
      streak = came ? streak + 1 : 0;
      stamps.push({
        sessionId: s.id,
        day: madridDay(new Date(s.startsAt)),
        came,
      });
    }
    const last = stamps[stamps.length - 1];
    if (!last) continue;
    const came = stamps.filter((s) => s.came).length;
    const months: AttendanceMonth[] = [];
    for (const s of stamps) {
      const month = s.day.slice(0, 7);
      if (months[0]?.month !== month)
        months.unshift({ month, came: 0, stamps: [] });
      months[0].stamps.push(s);
      if (s.came) months[0].came += 1;
    }
    out.push({
      eventId,
      label: eventLabel(list[0].eventName),
      came,
      counted: stamps.length,
      percent:
        stamps.length >= MIN_FOR_PERCENT
          ? Math.round((came / stamps.length) * 100)
          : null,
      streak,
      last,
      months,
    });
  }
  return out.sort((a, b) =>
    a.last.day === b.last.day ? 0 : a.last.day < b.last.day ? 1 : -1,
  );
}

const sessionsWord = (n: number) => (n === 1 ? 'sesión' : 'sesiones');

/** «Lucía ha venido a 8 de 10 sesiones»; a todas, «…a las 10 sesiones»; sin nombre, «Ha venido a…». */
export function attendanceSentence(
  a: Pick<EventAttendance, 'came' | 'counted'>,
  name = '',
): string {
  const start = name ? `${name} ha venido` : 'Ha venido';
  if (a.came === a.counted && a.counted > 1)
    return `${start} a las ${a.counted} sesiones`;
  return `${start} a ${a.came} de ${a.counted} ${sessionsWord(a.counted)}`;
}

/** «Vino el sábado 19 de diciembre» / «No vino el sábado 19 de diciembre». */
export const stampSentence = (
  s: Pick<AttendanceStamp, 'day' | 'came'>,
): string => `${s.came ? 'Vino' : 'No vino'} el ${longDay(s.day)}`;

/** Lo que va dentro del anillo: «80 %», o «1 de 2» mientras hay pocas. */
export const ringText = (
  a: Pick<EventAttendance, 'came' | 'counted' | 'percent'>,
): string =>
  a.percent === null ? `${a.came} de ${a.counted}` : `${a.percent} %`;
