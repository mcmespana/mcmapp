// La sesión del sábado para monitores: horario, fases de la Live Activity,
// el borrador de «Preparar la sesión» y los avisos programados.

import type { MySessionPlan } from '@/services/comunica/contract';
import {
  DEFAULT_SCHEDULE,
  dayLabel,
  normalizeSchedule,
  parseClock,
  planPhase,
} from '@/utils/comunica/sessionPlans';
import {
  draftProblems,
  newDraft,
  noticeDay,
  sendsNow,
  toPlanBody,
} from '@/utils/comunica/sessionPlanDraft';
import {
  sesionKicker,
  sesionLiveUpdate,
  sesionNoticesFor,
} from '@/utils/liveActivity/sesionLive';

const SAT = '2026-12-12'; // sábado; Madrid en invierno = UTC+1
const at = (hhmm: string, day = SAT) =>
  new Date(`${day}T${hhmm}:00+01:00`).getTime();

const plan = (over: Partial<MySessionPlan> = {}): MySessionPlan => ({
  id: 'p1',
  date: SAT,
  title: 'Gymkana de Adviento',
  schedule: {
    name: DEFAULT_SCHEDULE.name,
    liveFrom: DEFAULT_SCHEDULE.liveFrom,
    items: DEFAULT_SCHEDULE.items,
  },
  parts: [],
  style: 'live',
  sentAt: '2026-12-10T10:00:00Z',
  seenAt: null,
  readAt: null,
  ...over,
});

describe('horario', () => {
  it('entiende las horas como se escriban', () => {
    expect(parseClock('16')).toBe('16:00');
    expect(parseClock('1625')).toBe('16:25');
    expect(parseClock('9.30')).toBe('09:30');
    expect(parseClock('25:00')).toBeNull();
    expect(parseClock('abc')).toBeNull();
  });

  it('ordena, quita lo vacío y no deja el directo después del primero', () => {
    const n = normalizeSchedule({
      name: '  Especial ',
      liveFrom: '17:00',
      items: [
        { at: '17:30', label: 'Grupos' },
        { at: '16:30', label: ' Llegada ' },
        { at: '18:00', label: '' },
      ],
    });
    expect(n.name).toBe('Especial');
    expect(n.items.map((i) => i.at)).toEqual(['16:30', '17:30']);
    expect(n.liveFrom).toBe('16:30');
  });

  it('dice el día en cristiano', () => {
    expect(dayLabel(SAT, SAT)).toBe('hoy');
    expect(dayLabel(SAT, '2026-12-11')).toBe('mañana');
    expect(dayLabel(SAT, '2026-12-08')).toBe('el sábado 12');
  });
});

describe('fases de la sesión', () => {
  it('sin leer y de Live Activity: «léela» desde que llega', () => {
    expect(planPhase(plan(), at('08:00', '2026-12-11')).kind).toBe('pending');
  });

  it('solo aviso: «léela» solo la mañana de la sesión', () => {
    const p = plan({ style: 'push' });
    expect(planPhase(p, at('08:00')).kind).toBe('idle');
    expect(planPhase(p, at('09:30')).kind).toBe('pending');
  });

  it('leída: nada hasta el directo', () => {
    expect(planPhase(plan({ readAt: 'x' }), at('12:00')).kind).toBe('idle');
  });

  it('en directo desde las 15:45 y sabe en qué punto está', () => {
    const before = planPhase(plan(), at('15:50'));
    expect(before).toMatchObject({ kind: 'live', nowIdx: -1 });
    const mid = planPhase(plan({ readAt: 'x' }), at('17:30'));
    expect(mid.kind === 'live' && mid.moments[mid.nowIdx]!.label).toBe(
      'Momento de grupos',
    );
  });

  it('se acaba 45 minutos después del último momento', () => {
    expect(planPhase(plan(), at('18:44')).kind).toBe('live');
    expect(planPhase(plan(), at('18:46')).kind).toBe('over');
  });
});

describe('Live Activity de la sesión', () => {
  const tint = { tint: '#E15C62' };

  it('pendiente: caduca al empezar el directo y apunta al primer momento', () => {
    const now = at('10:00');
    const p = plan();
    const u = sesionLiveUpdate(p, planPhase(p, now), tint, now)!;
    expect(u.props).toMatchObject({
      mode: 'pending',
      kicker: 'SESIÓN DE HOY',
      nextClock: '16:00',
    });
    expect(u.staleAt).toBe(at('15:45'));
  });

  it('en directo: ahora, después y caduca en el siguiente momento', () => {
    const now = at('16:10');
    const p = plan();
    const u = sesionLiveUpdate(p, planPhase(p, now), tint, now)!;
    expect(u.props).toMatchObject({
      mode: 'live',
      nowLabel: 'Llegada de monitores',
      nextClock: '16:25',
    });
    expect(u.staleAt).toBe(at('16:25'));
    expect(u.android?.body).toBe('Después: 16:25 Apertura de puertas');
  });

  it('nada que pintar si no toca', () => {
    const now = at('19:00');
    const p = plan();
    expect(sesionLiveUpdate(p, planPhase(p, now), tint, now)).toBeNull();
  });

  it('el titulillo dice de qué día es', () => {
    expect(sesionKicker(SAT, at('10:00', '2026-12-11'))).toBe(
      'SESIÓN DE MAÑANA',
    );
    expect(sesionKicker(SAT, at('10:00', '2026-12-08'))).toBe(
      'SESIÓN DEL SÁBADO 12',
    );
  });
});

describe('avisos programados (app cerrada)', () => {
  const plans = [
    plan(),
    plan({ id: 'p2', date: '2026-12-19' }),
    plan({ id: 'p0', date: '2026-12-05' }),
  ];
  const now = at('10:00', '2026-12-06');

  it('iOS: un aviso por sesión que viene, a la hora del directo', () => {
    const n = sesionNoticesFor(plans, now, 'ios');
    expect(n.map((x) => x.id)).toEqual([
      'comunica-sesion-p1',
      'comunica-sesion-p2',
    ]);
    expect(n[0]!.at.getTime()).toBe(at('15:45'));
    expect(n[0]!.title).toBe('La sesión empieza a las 16:00');
  });

  it('Android: una sola fija con el horario entero', () => {
    const n = sesionNoticesFor(plans, now, 'android');
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ id: 'comunica-sesion-live', sticky: true });
    expect(n[0]!.body).toContain('16:00 Llegada de monitores');
  });
});

describe('«Preparar la sesión»', () => {
  const draft = () =>
    newDraft({
      date: SAT,
      schedule: DEFAULT_SCHEDULE,
      firstPreset: { key: 'mic', label: 'Todo el MIC', groupIds: ['g1'] },
      pick: () => 0,
    });

  it('el aviso: ahora, ese día o el día antes', () => {
    expect(noticeDay({ when: 'now', date: SAT })).toBeNull();
    expect(noticeDay({ when: 'day', date: SAT })).toBe(SAT);
    expect(noticeDay({ when: 'dayBefore', date: SAT })).toBe('2026-12-11');
    expect(sendsNow({ when: 'dayBefore', date: SAT }, '2026-12-11')).toBe(true);
    expect(sendsNow({ when: 'day', date: SAT }, '2026-12-11')).toBe(false);
  });

  it('dice lo que falta', () => {
    const d = draft();
    expect(draftProblems(d, '2026-12-10')).toContain(
      'Ponle un título a la sesión.',
    );
    d.title = 'Gymkana';
    d.parts[0]!.docs = [{ label: 'Guion', url: 'http://inseguro' }];
    expect(draftProblems(d, '2026-12-10')).toEqual([
      '«Guion» necesita un enlace https.',
    ]);
    d.parts[0]!.docs[0]!.url = 'https://drive.google.com/x';
    expect(draftProblems(d, '2026-12-10')).toEqual([]);
    expect(draftProblems(d, '2026-12-13')).toContain('Ese día ya ha pasado.');
  });

  it('el cuerpo: una parte por grupos, documentos limpios y texto relleno', () => {
    const d = draft();
    d.title = '  Gymkana   de Adviento ';
    d.when = 'dayBefore';
    d.parts[0]!.docs = [
      { label: 'Guion', url: ' https://a.es/g ' },
      { label: '', url: '' },
    ];
    const b = toPlanBody(
      d,
      '2026-12-10',
      [{ key: 'mic', label: 'Todo el MIC', groupIds: ['g1'] }],
      (id) => id,
    );
    expect(b.title).toBe('Gymkana de Adviento');
    expect(b.parts[0]).toMatchObject({
      label: 'Todo el MIC',
      groupIds: ['g1'],
      docs: [{ label: 'Guion', url: 'https://a.es/g' }],
    });
    expect(b.notice).toMatchObject({ when: 'day', day: '2026-12-11' });
    expect(b.notice.message).not.toMatch(/\{[td]\}/);
  });
});
