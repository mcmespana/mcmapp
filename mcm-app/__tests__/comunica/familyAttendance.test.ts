/**
 * La asistencia que ve una familia (1/1/2027). La regla que no se rompe: de una sesión futura, en curso o sin lista no se dice ni se cuenta nada.
 */
import fs from 'fs';
import path from 'path';
import type { CalendarSession, Mark } from '@/services/comunica/contract';
import { itemLine, legend, sessionState } from '@/utils/comunica/calendar';
import {
  attendanceSentence,
  courseStart,
  eventLabel,
  familyAttendance,
  ringText,
  stampSentence,
} from '@/utils/comunica/familyAttendance';
import { sectionVisible, switchDestination } from '@/utils/comunica/profiles';

const NOW = new Date('2027-01-02T10:00:00Z');
const ses = (
  day: string,
  attendance: Mark,
  over: Partial<CalendarSession> = {},
): CalendarSession => ({
  id: `${over.eventId ?? 'curso'}-${day}`,
  name: 'MIC | Curso 2026-2027 · CS',
  eventId: 'curso',
  eventName: 'MIC | Curso 2026-2027 · CS',
  startsAt: `${day}T16:30:00Z`,
  endsAt: `${day}T18:00:00Z`,
  attendance,
  ...over,
});

describe('familyAttendance', () => {
  it('las futuras y las que no tienen lista no salen ni cuentan, aunque una futura traiga marca', () => {
    const [a] = familyAttendance(
      [
        ses('2026-12-05', 'yes'),
        ses('2026-12-12', null),
        ses('2026-12-19', 'yes'),
        ses('2026-12-26', 'no_unjustified'),
        ses('2027-01-09', 'no_unjustified'),
        ses('2027-01-16', null),
      ],
      NOW,
    );
    expect(a).toMatchObject({ came: 2, counted: 3, percent: 67 });
    expect(a.months.flatMap((m) => m.stamps.map((s) => s.day))).toEqual([
      '2026-12-05',
      '2026-12-19',
      '2026-12-26',
    ]);
  });
  it('sin ninguna marcada no hay nada que enseñar (ni 0 %)', () => {
    expect(
      familyAttendance([ses('2026-12-12', null), ses('2027-01-09', null)], NOW),
    ).toEqual([]);
  });
  it('mientras la sesión dura no se dice nada; al acabar, sí', () => {
    const s = ses('2026-12-19', 'no_unjustified');
    expect(familyAttendance([s], new Date('2026-12-19T17:00:00Z'))).toEqual([]);
    expect(
      familyAttendance([s], new Date('2026-12-19T18:00:00Z')),
    ).toHaveLength(1);
    expect(sessionState(s, Date.parse('2026-12-19T17:00:00Z'))).toBe(
      'unmarked',
    );
  });
  it('parcial es que vino; justificada, que no', () => {
    const [a] = familyAttendance(
      [ses('2026-12-05', 'partial'), ses('2026-12-12', 'no_justified')],
      NOW,
    );
    expect(a.months[0].stamps.map((s) => s.came)).toEqual([true, false]);
  });
  it('solo el curso en marcha: del anterior faltarían sesiones', () => {
    expect(courseStart('2027-01-02')).toBe('2026-09-01');
    expect(courseStart('2026-09-01')).toBe('2026-09-01');
    expect(courseStart('2026-08-31')).toBe('2025-09-01');
    expect(familyAttendance([ses('2026-05-09', 'yes')], NOW)).toEqual([]);
  });
  it('cada actividad por su lado, la más reciente primero, y los meses del último al primero', () => {
    const list = familyAttendance(
      [
        ses('2026-11-07', 'yes'),
        ses('2026-12-12', 'yes'),
        ses('2026-12-28', 'no_unjustified', {
          eventId: 'camp',
          eventName: 'Campamento',
        }),
      ],
      NOW,
    );
    expect(list.map((e) => e.label)).toEqual(['Campamento', 'Curso 2026-2027']);
    expect(list[1].months.map((m) => m.month)).toEqual(['2026-12', '2026-11']);
  });
  it('la racha: una falta o un hueco en los datos la cortan', () => {
    const streak = (...marks: Mark[]) =>
      familyAttendance(
        marks.map((m, i) => ses(`2026-12-0${i + 1}`, m)),
        NOW,
      )[0].streak;
    expect(streak('no_unjustified', 'yes', 'partial', 'yes')).toBe(3);
    expect(streak('yes', 'yes', null, 'yes')).toBe(1);
    expect(streak('yes', 'yes', 'no_justified')).toBe(0);
  });
  it('con menos de tres sesiones no hay porcentaje', () => {
    const [a] = familyAttendance([ses('2026-12-05', 'no_unjustified')], NOW);
    expect(a.percent).toBeNull();
    expect(ringText(a)).toBe('0 de 1');
  });
  it('las frases', () => {
    expect(attendanceSentence({ came: 8, counted: 10 }, 'Lucía')).toBe(
      'Lucía ha venido a 8 de 10 sesiones',
    );
    expect(attendanceSentence({ came: 10, counted: 10 })).toBe(
      'Ha venido a las 10 sesiones',
    );
    expect(attendanceSentence({ came: 1, counted: 1 })).toBe(
      'Ha venido a 1 de 1 sesión',
    );
    expect(stampSentence({ day: '2026-12-19', came: false })).toBe(
      'No vino el sábado 19 de diciembre',
    );
    expect(eventLabel('MIC y COM | Curso 2026-2027 · VIL')).toBe(
      'Curso 2026-2027',
    );
    expect(eventLabel(' Pascua Joven ')).toBe('Pascua Joven');
  });
});

describe('de una sesión sin lista no se dice nada', () => {
  it('en la fila y en la leyenda del calendario', () => {
    const item = {
      kind: 'session',
      id: '1',
      name: 'S1',
      eventId: 'e',
      eventName: 'S1',
      time: '17:30',
      state: 'unmarked',
      sortKey: '',
    } as const;
    expect(itemLine(item)).toBe('17:30');
    expect(itemLine({ ...item, state: 'missed' }, true)).toBe(
      '17:30 · No vino',
    );
    for (const child of [true, false])
      expect(legend(child).map((l) => l.key)).not.toContain('unmarked');
  });
  it('ningún texto de las pantallas de familia lo nombra', () => {
    const root = path.join(__dirname, '..', '..');
    const files = ['asistencia', 'calendario', 'inicio'].flatMap((d) => {
      const dir = path.join(root, 'components', 'comunica', d);
      return fs.readdirSync(dir).map((f) => path.join(dir, f));
    });
    files.push(path.join(root, 'utils', 'comunica', 'calendar.ts'));
    files.push(path.join(root, 'utils', 'comunica', 'familyAttendance.ts'));
    for (const f of files) {
      const code = fs
        .readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      expect(code).not.toMatch(
        /sin registrar|sin lista|no se ha pasado|sin datos/i,
      );
    }
  });
});

it('la asistencia es de un hijo: entre hermanos se queda; a uno mismo, a la portada', () => {
  expect(sectionVisible('child', 'attendance')).toBe(true);
  expect(sectionVisible('member', 'attendance')).toBe(false);
  expect(sectionVisible('guardian', 'attendance')).toBe(false);
  expect(switchDestination('shared', 'attendance', 'child')).toBe('stay');
  expect(switchDestination('shared', 'attendance', 'member')).toBe('home');
});
