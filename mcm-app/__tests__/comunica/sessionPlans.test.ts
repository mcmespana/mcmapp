// La sesión del sábado para monitores: horario, fases de la Live Activity,
// el borrador de «Preparar la sesión» y los avisos programados.

import {
  PLAN_EXTRA_MAX,
  SessionPlanWrite,
  type MySessionPlan,
} from '@/services/comunica/contract';
import {
  DEFAULT_SCHEDULE,
  coordinationPlanLine,
  dayLabel,
  normalizeSchedule,
  NOTICE_TEXTS,
  parseClock,
  planPhase,
  scheduleProblem,
} from '@/utils/comunica/sessionPlans';
import {
  draftFromDetail,
  draftProblems,
  messageInput,
  messageText,
  newDraft,
  noticeDay,
  sendsNow,
  toggleExtra,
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

  it('caducada: lleva la fase siguiente para pasar sola a ella', () => {
    const now = at('16:10');
    const p = plan();
    const u = sesionLiveUpdate(p, planPhase(p, now), tint, now)!;
    // Caduca a las 16:25, justo cuando empieza la fase que trae.
    expect(u.staleAt).toBe(at('16:25'));
    expect(u.props).toMatchObject({
      thenNowLabel: 'Apertura de puertas',
      thenNextClock: '16:30',
      thenNextLabel: 'Llegan los participantes',
      thenNextAt: at('16:30'),
      thenFrom: at('16:25'),
      thenOver: false,
    });
    // Ni rastro del horario entero.
    expect(JSON.stringify(u.props)).not.toContain('Eucaristía');
  });

  it('caducada en el último momento: la sesión ha terminado', () => {
    const now = at('18:10');
    const p = plan();
    const u = sesionLiveUpdate(p, planPhase(p, now), tint, now)!;
    expect(u.props).toMatchObject({ nextLabel: '', thenOver: true });
    expect(u.staleAt).toBe(at('18:45'));
  });

  it('caducada sin leer: a las 15:45, «ya casi» y la cuenta atrás al primero', () => {
    const now = at('10:00');
    const p = plan();
    const u = sesionLiveUpdate(p, planPhase(p, now), tint, now)!;
    expect(u.props).toMatchObject({
      thenNowLabel: '',
      thenNextClock: '16:00',
      thenNextLabel: 'Llegada de monitores',
      thenFrom: at('15:45'),
      thenNextAt: at('16:00'),
    });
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
    expect(n[0]!.body).toContain('Empieza a las 16:00: Llegada de monitores');
    // Solo cuándo empieza: el horario entero, nunca.
    expect(n[0]!.body).not.toContain('Eucaristía');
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

describe('el texto del aviso', () => {
  const mic = { key: 'mic', label: 'Todo el MIC', groupIds: ['g1'] };
  const draft = () => ({
    ...newDraft({
      date: SAT,
      schedule: DEFAULT_SCHEDULE,
      firstPreset: mic,
      pick: () => 0,
    }),
    title: 'Gymkana',
  });

  it('dice el día como se lee cuando sale, no cuando se prepara', () => {
    const friday = '2026-12-11';
    // Preparada el viernes y sale el sábado: «mañana» sería el domingo.
    expect(messageText({ ...draft(), when: 'day' }, friday)).toContain(
      'sesión de hoy',
    );
    expect(
      messageText({ ...draft(), when: 'dayBefore' }, '2026-12-08'),
    ).toContain('sesión de mañana');
    expect(messageText({ ...draft(), when: 'now' }, friday)).toContain(
      'sesión de mañana',
    );
  });

  it('al escribirlo, el campo no se come el espacio del final', () => {
    const d = { ...draft(), message: 'Hola ' };
    expect(messageInput(d, '2026-12-10')).toBe('Hola ');
    expect(messageInput(draft(), '2026-12-10')).toContain('el sábado 12');
    // Lo que se manda sí va limpio.
    expect(messageText(d, '2026-12-10')).toBe('Hola');
  });

  it('al corregir el título o el día, el texto de siempre también cambia', () => {
    const sent = (message: string) =>
      draftFromDetail(
        {
          date: SAT,
          title: 'Gymkna',
          schedule: DEFAULT_SCHEDULE,
          parts: [],
          notice: { when: 'now', style: 'live', message },
          morningReminder: true,
        },
        [],
      );
    const old = messageText(
      { ...draft(), title: 'Gymkna', message: NOTICE_TEXTS.live[1]! },
      '2026-12-08',
    );
    expect(old).toContain('Gymkna');
    const fixed = { ...sent(old), title: 'Gymkana' };
    expect(messageText(fixed, '2026-12-08')).toContain('«Gymkana»');
    const moved = {
      ...sent(
        'La sesión de el sábado 12 te espera en la pantalla de bloqueo hasta que la leas.',
      ),
      date: '2026-12-19',
    };
    expect(messageText(moved, '2026-12-08')).toContain('el sábado 19');
    // Lo escrito a mano se respeta.
    expect(sent('Traed linterna para Gymkna').message).toBe(
      'Traed linterna para Gymkna',
    );
  });
});

describe('lo que no se ve no se manda', () => {
  const p = (id: string, title: string) => ({
    id,
    presetKey: null,
    groupIds: ['g1'],
    title,
    note: '',
    docs: [],
  });
  const body = (parts: ReturnType<typeof p>[]) =>
    toPlanBody(
      {
        ...newDraft({
          date: SAT,
          schedule: DEFAULT_SCHEDULE,
          firstPreset: null,
          pick: () => 0,
        }),
        title: 'Gymkana',
        parts,
      },
      '2026-12-10',
      [],
      (id) => id,
    );

  it('con una sola parte, su actividad (sin campo a la vista) no se manda', () => {
    expect(body([p('a', 'Cine'), p('b', 'Taller')]).parts[0]!.title).toBe(
      'Cine',
    );
    expect(body([p('a', 'Cine')]).parts[0]!.title).toBeUndefined();
  });

  it('una hora sin arreglar se entiende y una imposible se dice', () => {
    const schedule = {
      name: 'Sábado',
      liveFrom: '1545',
      items: [
        { at: '16:00', label: 'Llegada' },
        // Escrita y a «Enviar», sin salir del campo.
        { at: '1730', label: 'Merienda' },
      ],
    };
    expect(normalizeSchedule(schedule)).toMatchObject({
      liveFrom: '15:45',
      items: [
        { at: '16:00', label: 'Llegada' },
        { at: '17:30', label: 'Merienda' },
      ],
    });
    expect(scheduleProblem(schedule)).toBeNull();
    expect(
      scheduleProblem({
        ...schedule,
        items: [...schedule.items, { at: '18:7', label: 'Misa' }],
      }),
    ).toBe('No se entiende la hora de «Misa».');
    expect(scheduleProblem({ ...schedule, liveFrom: '' })).toMatch(
      /pantalla de bloqueo/,
    );
  });
});

describe('«Y también a»: personas sueltas', () => {
  const lucia = {
    id: 'p-lucia',
    firstName: 'Lucía',
    lastName: 'Gil',
    detail: 'Apoyo',
  };
  const yo = { id: 'p-yo', firstName: 'Ana', lastName: 'Coord', detail: 'Tú' };
  const base = () => {
    const d = newDraft({
      date: SAT,
      schedule: DEFAULT_SCHEDULE,
      firstPreset: { key: 'mic', label: 'Todo el MIC', groupIds: ['g1'] },
      pick: () => 0,
    });
    d.title = 'Gymkana';
    return d;
  };

  it('añadir y quitar, sin repetir y con tope', () => {
    let x = toggleExtra([], lucia);
    x = toggleExtra(x, yo);
    expect(x.map((p) => p.id)).toEqual(['p-lucia', 'p-yo']);
    expect(toggleExtra(x, lucia).map((p) => p.id)).toEqual(['p-yo']);
    const full = Array.from({ length: PLAN_EXTRA_MAX }, (_, i) => ({
      ...lucia,
      id: `p${i}`,
    }));
    expect(toggleExtra(full, yo)).toHaveLength(PLAN_EXTRA_MAX);
  });

  it('el cuerpo lleva sus ids (y nada si no hay nadie)', () => {
    const d = base();
    const presets = [{ key: 'mic', label: 'Todo el MIC', groupIds: ['g1'] }];
    const none = toPlanBody(d, '2026-12-10', presets, (id) => id);
    expect('extraPersonIds' in none).toBe(false);
    d.extras = [lucia, yo];
    const b = toPlanBody(d, '2026-12-10', presets, (id) => id);
    expect(b.extraPersonIds).toEqual(['p-lucia', 'p-yo']);
    expect(
      SessionPlanWrite.safeParse({
        ...b,
        clientId: '00000000-0000-4000-8000-000000000001',
      }).success,
    ).toBe(true);
  });

  it('al corregir, vuelven los que iban sueltos (y solo ellos)', () => {
    const d = draftFromDetail(
      {
        date: SAT,
        title: 'Gymkana',
        schedule: DEFAULT_SCHEDULE,
        parts: [{ id: 'a', label: 'Todo el MIC', groupIds: ['g1'], docs: [] }],
        notice: { when: 'now', style: 'live', message: 'Hola' },
        morningReminder: true,
        readers: [
          {
            personId: 'p-mon',
            firstName: 'Mon',
            lastName: 'A',
            groups: ['M1'],
            reachable: true,
            seenAt: null,
            readAt: null,
          },
          {
            personId: 'p-lucia',
            firstName: 'Lucía',
            lastName: 'Gil',
            groups: [],
            extra: true,
            reachable: true,
            seenAt: null,
            readAt: null,
          },
        ],
      },
      [],
    );
    expect(d.extras).toEqual([
      { id: 'p-lucia', firstName: 'Lucía', lastName: 'Gil', detail: '' },
    ]);
  });
});

describe('«Sesión del sábado» en la portada de coordinación', () => {
  const TODAY = '2026-12-10'; // jueves
  const p = (
    over: Partial<Parameters<typeof coordinationPlanLine>[0][number]> = {},
  ) => ({
    date: SAT,
    status: 'sent' as const,
    notice: { when: 'now' as const, style: 'live' as const, message: 'x' },
    monitors: 12,
    read: 5,
    ...over,
  });

  it('sin ninguna por delante, invita a prepararla', () => {
    expect(coordinationPlanLine([], TODAY)).toBe(
      'Prepárala y mándasela a los monitores',
    );
    expect(
      coordinationPlanLine(
        [p({ date: '2026-12-05' }), p({ status: 'withdrawn' })],
        TODAY,
      ),
    ).toBe('Prepárala y mándasela a los monitores');
  });
  it('la próxima: quién la ha leído o cuándo sale', () => {
    expect(coordinationPlanLine([p()], TODAY)).toBe(
      'El sábado 12 · 5 de 12 la han leído',
    );
    expect(coordinationPlanLine([p({ read: 12 })], TODAY)).toBe(
      'El sábado 12 · leída por todos',
    );
    expect(
      coordinationPlanLine(
        [
          p({
            status: 'scheduled',
            notice: {
              when: 'day',
              day: '2026-12-11',
              style: 'push',
              message: 'x',
            },
          }),
        ],
        TODAY,
      ),
    ).toBe('El sábado 12 · sale mañana a las 9:00');
    expect(
      coordinationPlanLine([p({ date: TODAY, monitors: 0, read: 0 })], TODAY),
    ).toBe('Hoy · enviada');
  });
});
