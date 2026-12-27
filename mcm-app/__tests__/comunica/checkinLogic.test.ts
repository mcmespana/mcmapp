/**
 * El check-in de un evento que se gestiona (plan 18), sin React: mezclar lo
 * que llega del sondeo, lo pendiente en la cola encima, las cifras, el
 * buscador por trozos, los filtros y los grupos, y cómo se reparten las tandas
 * en la cola al volver a marcar a alguien.
 */
import type {
  CheckinState,
  ManagedEventDetail,
  ManagedRegistration,
} from '@/services/comunica/contract';
import { ManagedEventDetail as DetailSchema } from '@/services/comunica/contract';
import type { OutboxEntry } from '@/services/comunica/outbox';
import {
  arrivedHeadline,
  asksPayment,
  arrivedOf,
  CHECKIN_KIND,
  CHECKIN_NOTE_KIND,
  checkinRows,
  checkinSections,
  checkinStats,
  classifyManaged,
  managedEntryLate,
  cleanNote,
  DEFAULT_GROUP_BY,
  doorLine,
  doorTotals,
  effectiveCheckins,
  filterChips,
  groupBysFor,
  matchesQuery,
  mergeCheckins,
  owedOf,
  payLook,
  pendingByRegistration,
  pendingIn,
  planCheckin,
  refineCount,
  refineOptions,
  rejectedEntries,
  restLine,
  roomHeading,
  withCheckins,
} from '@/utils/comunica/checkin';

const T0 = '2026-11-26T09:00:00Z';
const T1 = '2026-11-26T09:05:00Z';
const T2 = '2026-11-26T09:10:00Z';
const badges = { healthNote: false, noPhotos: false, notHomeAlone: false };
const VC = { id: 'd-vc', name: 'Villaclara' };
const PA = { id: 'd-pa', name: 'Puerto Alto' };
const ECE = { id: 'd-ece', name: 'ECE' };

const reg = (
  n: number,
  first: string,
  last: string,
  extra: Partial<ManagedRegistration> = {},
): ManagedRegistration => ({
  registrationId: `r${n}`,
  personId: `p${n}`,
  firstName: first,
  lastName: last,
  schoolLevel: { key: 'eso1', label: '1 ESO' },
  role: 'participant',
  delegation: VC,
  badges,
  ...extra,
});

const detail: ManagedEventDetail = DetailSchema.parse({
  generatedAt: T0,
  event: {
    id: 'ev',
    name: 'Encuentro',
    startDate: '2026-11-25',
    endDate: '2026-11-27',
    delegation: ECE,
    registered: 5,
    arrived: 1,
  },
  registrations: [
    reg(1, 'Lucía', 'García Pérez'),
    reg(2, 'Hugo', 'Ábalos Ruiz', {
      delegation: PA,
      schoolLevel: { key: 'eso2', label: '2 ESO' },
    }),
    reg(3, 'Marta', 'Ibáñez Soler', { role: 'monitor', schoolLevel: null }),
    reg(4, 'Nora', 'Zapata Gil', { role: 'team', delegation: ECE }),
    reg(5, 'Bruno', 'Cano Vidal', { delegation: null }),
    reg(6, 'Iris', 'Moreno Sanz', { registrationStatus: 'cancelled' }),
  ],
  checkins: [
    {
      registrationId: 'r1',
      arrivedAt: T0,
      arrivedBy: 'secretaria@ejemplo.org',
      roomId: 'h1',
      updatedAt: T0,
    },
    { registrationId: 'r2', absent: true, roomId: 'h2', updatedAt: T0 },
    {
      registrationId: 'r3',
      note: 'Llega tarde.',
      noteBy: 'Ana',
      updatedAt: T0,
    },
  ],
  since: T0,
  rooms: [
    { id: 'h1', code: '101', capacity: 4, floor: '1', venue: 'Albergue' },
    { id: 'h2', code: 'A', capacity: 2, floor: null, venue: 'Casa' },
  ],
});

let seq = 0;
const entry = (
  kind: string,
  payload: unknown,
  patch: Partial<OutboxEntry> = {},
): OutboxEntry => ({
  key: `${kind}:ev:${++seq}`,
  kind,
  payload,
  clientId: `c${seq}`,
  meta: { eventId: 'ev' },
  status: 'pending',
  attempts: 0,
  createdAt: 0,
  updatedAt: 0,
  nextAttemptAt: 0,
  ...patch,
});
const batch = (ids: string[], to: 'in' | 'absent' | 'pending', at = T1) =>
  entry(CHECKIN_KIND, { registrationIds: ids, to, at });

describe('lo del servidor', () => {
  it('el sondeo gana si es más nuevo y no pisa lo más nuevo que ya había', () => {
    const base: CheckinState[] = [
      { registrationId: 'a', arrivedAt: T1, updatedAt: T1 },
      { registrationId: 'b', updatedAt: T0 },
    ];
    const merged = mergeCheckins(base, [
      { registrationId: 'a', updatedAt: T0 }, // viejo: repetido del margen
      { registrationId: 'b', absent: true, updatedAt: T2 },
      { registrationId: 'c', arrivedAt: T2, updatedAt: T2 },
    ]);
    const by = new Map(merged.map((c) => [c.registrationId, c]));
    expect(by.get('a')!.arrivedAt).toBe(T1);
    expect(by.get('b')!.absent).toBe(true);
    expect(by.get('c')!.arrivedAt).toBe(T2);
  });

  it('el `since` solo avanza', () => {
    expect(withCheckins(detail, [], T2).since).toBe(T2);
    expect(withCheckins({ ...detail, since: T2 }, [], T1).since).toBe(T2);
    expect(withCheckins(detail, []).since).toBe(T0);
  });
});

describe('lo de la cola, encima', () => {
  it('lo último de cada inscripción gana; lo rechazado y lo subido no cuentan', () => {
    const entries = [
      batch(['r1', 'r5'], 'in'),
      batch(['r1'], 'pending', T2),
      entry(CHECKIN_NOTE_KIND, { registrationId: 'r5', note: 'Trae saco' }),
      batch(['r2'], 'in', T1),
      batch(['r4'], 'in', T1),
    ];
    entries[3].status = 'applied';
    entries[4].status = 'failed';
    entries[4].error = { code: 'forbidden', message: 'No', auto: false };
    const p = pendingByRegistration(entries, 'ev');
    expect(p.get('r1')).toEqual({ to: 'pending', at: T2 });
    expect(p.get('r5')).toEqual({ to: 'in', at: T1, note: 'Trae saco' });
    expect(p.has('r2')).toBe(false);
    expect(p.has('r4')).toBe(false);
    expect(rejectedEntries(entries, 'ev')).toHaveLength(1);
    // Otro evento no se mezcla.
    expect(pendingByRegistration(entries, 'otro').size).toBe(0);
  });

  it('el estado que se pinta: servidor + cola, con quien marca en el móvil', () => {
    const p = pendingByRegistration(
      [
        batch(['r5'], 'in', T2),
        batch(['r1'], 'pending'),
        entry(CHECKIN_NOTE_KIND, { registrationId: 'r3', note: '' }),
      ],
      'ev',
    );
    const eff = effectiveCheckins(detail, p, 'Pepe Gestor');
    expect(eff.get('r5')).toMatchObject({
      status: 'in',
      arrivedAt: T2,
      arrivedBy: 'Pepe Gestor',
      queued: true,
    });
    // Deshacer la llegada conserva la habitación.
    expect(eff.get('r1')).toMatchObject({
      status: 'pending',
      roomId: 'h1',
      queued: true,
    });
    expect(eff.get('r1')!.arrivedAt).toBeUndefined();
    // Una nota vacía en la cola borra la del servidor.
    expect(eff.get('r3')!.note).toBeUndefined();
    expect(eff.get('r2')).toMatchObject({ status: 'absent', queued: false });
  });

  it('volver a marcar saca a la persona de las tandas sin subir', () => {
    const a = batch(['r1', 'r2', 'r3'], 'in');
    const b = batch(['r4'], 'absent');
    const done = batch(['r1'], 'in');
    done.status = 'applied';
    const plan = planCheckin([a, b, done], 'ev', ['r1', 'r4']);
    expect(plan.remove).toEqual([b.key]);
    expect(plan.update).toEqual([
      {
        key: a.key,
        payload: { registrationIds: ['r2', 'r3'], to: 'in', at: T1 },
      },
    ]);
  });
});

describe('cómo se ve', () => {
  const eff = effectiveCheckins(detail, new Map());
  const rows = checkinRows(detail, eff);

  it('cifras: sin las canceladas', () => {
    const s = checkinStats(detail.registrations, eff);
    expect(s).toEqual({
      total: 5,
      arrived: 1,
      absent: 1,
      pending: 3,
      withNote: 1,
    });
    expect(arrivedHeadline(s)).toEqual({
      figure: '1 / 5',
      text: 'han llegado',
      ratio: 0.2,
    });
    expect(restLine(s)).toBe('3 faltan · 1 no viene');
    expect(arrivedHeadline({ arrived: 0, total: 0 }).ratio).toBe(0);
  });

  it('busca sin tildes y por trozos', () => {
    const lucia = rows.find((r) => r.id === 'r1')!;
    expect(matchesQuery(lucia.haystack, 'lucia')).toBe(true);
    expect(matchesQuery(lucia.haystack, 'lu gar')).toBe(true);
    expect(matchesQuery(lucia.haystack, 'gar lu')).toBe(true);
    expect(matchesQuery(lucia.haystack, 'hab 101')).toBe(true);
    expect(matchesQuery(lucia.haystack, 'lu zap')).toBe(false);
    const hugo = rows.find((r) => r.id === 'r2')!;
    expect(matchesQuery(hugo.haystack, 'abalos puerto')).toBe(true);
    expect(
      matchesQuery(rows.find((r) => r.id === 'r3')!.haystack, 'tarde'),
    ).toBe(true);
  });

  it('los chips cuentan lo activo', () => {
    expect(filterChips(rows).map((c) => [c.key, c.count])).toEqual([
      ['all', 5],
      ['pending', 3],
      ['in', 1],
      ['absent', 1],
    ]);
    // Con la hoja «Filtros»: dentro de lo que deja.
    expect(
      filterChips(rows, { room: 'without' }).map((c) => [c.key, c.count]),
    ).toEqual([
      ['all', 3],
      ['pending', 3],
      ['in', 0],
      ['absent', 0],
    ]);
  });

  it('la hoja «Filtros»: con nota, habitación, papel y delegación', () => {
    const o = refineOptions(rows, detail.event);
    expect(o.note).toBe(1);
    expect([o.withRoom, o.withoutRoom]).toEqual([2, 3]);
    expect(o.roles.map((r) => [r.key, r.count])).toEqual([
      ['participant', 3],
      ['monitor', 1],
      ['team', 1],
    ]);
    // La dueña primero; sin delegación, al final.
    expect(o.delegations.map((d) => d.label)).toEqual([
      'ECE',
      'Puerto Alto',
      'Villaclara',
      'Sin delegación',
    ]);
    const ids = (f: Parameters<typeof checkinSections>[1]) =>
      checkinSections(rows, f)
        .flatMap((x) => x.rows)
        .map((r) => r.id)
        .sort();
    expect(ids({ refine: { note: true } })).toEqual(['r3']);
    expect(ids({ refine: { role: 'monitor' } })).toEqual(['r3']);
    expect(ids({ refine: { delegation: '' } })).toEqual(['r5']);
    expect(ids({ refine: { room: 'with' } })).toEqual(['r1', 'r2']);
    // Las canceladas pasan por la hoja como las demás.
    expect(ids({ refine: { delegation: VC.id } })).toEqual(['r1', 'r3', 'r6']);
    expect(refineCount({})).toBe(0);
    expect(refineCount({ note: true, delegation: '' })).toBe(2);
  });

  it('por nombre: una sección y «No van» aparte, al final', () => {
    const s = checkinSections(rows, {});
    expect(s.map((x) => [x.title, x.count])).toEqual([
      ['Inscritos', 5],
      ['No van', 1],
    ]);
    // Por apellidos, sin acentos: Ábalos primero.
    expect(s[0].rows[0].reg.lastName).toBe('Ábalos Ruiz');
    expect(s[1].rows[0].outLabel).toBe('Cancelada');
    // Con un filtro de llegada, las canceladas no salen.
    expect(
      checkinSections(rows, { filter: 'pending' }).map((x) => x.title),
    ).toEqual(['Inscritos']);
  });

  it('por delegación: la más grande primero (a igualdad, la dueña) y «Sin delegación» al final', () => {
    const s = checkinSections(rows, {
      groupBy: 'delegation',
      event: detail.event,
    });
    expect(s.map((x) => x.title)).toEqual([
      'Villaclara',
      'ECE',
      'Puerto Alto',
      'Sin delegación',
      'No van',
    ]);
  });

  it('por curso: los cursos en orden y monitores y equipo detrás', () => {
    const s = checkinSections(rows, { groupBy: 'course' });
    expect(s.map((x) => [x.title, x.count])).toEqual([
      ['1 ESO', 2],
      ['2 ESO', 1],
      ['Monitores y equipo', 2],
      ['No van', 1],
    ]);
  });

  it('por papel y por habitación (con el título que se entiende solo)', () => {
    expect(
      checkinSections(rows, { groupBy: 'role' }).map((x) => x.title),
    ).toEqual(['Participantes', 'Monitores', 'Equipo', 'No van']);
    const h = checkinSections(rows, {
      groupBy: 'room',
      rooms: detail.rooms,
    });
    expect(h.map((x) => [x.title, x.count])).toEqual([
      ['Habitación 101 · Planta 1 · Albergue', 1],
      ['Habitación A · Casa', 1],
      ['Sin habitación', 3],
      ['No van', 1],
    ]);
    expect(roomHeading(detail.rooms[0], false)).toBe(
      'Habitación 101 · Planta 1',
    );
    expect(groupBysFor([])).not.toContain('room');
    expect(groupBysFor(detail.rooms)).toContain('room');
  });

  it('«los que faltan aquí» son solo los que se ven y faltan', () => {
    expect(pendingIn(checkinSections(rows, { query: 'lu' }))).toEqual([]);
    expect(pendingIn(checkinSections(rows, {})).sort()).toEqual([
      'r3',
      'r4',
      'r5',
    ]);
  });
});

describe('notas y lista de eventos', () => {
  it('la nota se limpia como en Comunica Tools', () => {
    expect(cleanNote('  hola   que\ntal  ')).toBe('hola que tal');
    expect(cleanNote('x'.repeat(400))).toHaveLength(300);
  });

  it('hoy, próximos y pasados', () => {
    const ev = (id: string, startDate: string, endDate: string) => ({
      id,
      name: id,
      startDate,
      endDate,
      delegation: ECE,
      registered: 3,
      arrived: 1,
    });
    const b = classifyManaged(
      [
        ev('lejos', '2026-12-20', '2026-12-22'),
        ev('hoy', '2026-11-25', '2026-11-27'),
        ev('cerca', '2026-12-01', '2026-12-01'),
        ev('ayer', '2026-11-20', '2026-11-25'),
        ev('antes', '2026-11-01', '2026-11-02'),
      ],
      '2026-11-26',
    );
    expect(b.today.map((e) => e.id)).toEqual(['hoy']);
    expect(b.upcoming.map((e) => e.id)).toEqual(['cerca', 'lejos']);
    expect(b.past.map((e) => e.id)).toEqual(['ayer', 'antes']);
    expect(arrivedOf({ arrived: 1, registered: 3 })).toBe('1/3 han llegado');
    expect(arrivedOf({ arrived: 0, registered: 0 })).toBe('Sin inscritos');
  });
});

describe('cobro en la puerta y grupos de COM-LC', () => {
  const owing = reg(10, 'Pablo', 'Ruiz', { pay: { due: 35, paid: 15 } });
  const paid = reg(11, 'Sara', 'Gil', { pay: { due: 35, paid: 35 } });
  const free = reg(12, 'Leo', 'Sanz');

  it('lo que debe: primero lo del CRM, si no el precio en la puerta', () => {
    expect(owedOf(owing, 12)).toBe(20);
    expect(owedOf(paid, 12)).toBe(0);
    expect(owedOf(free, 12)).toBe(12);
    expect(owedOf(free, null)).toBe(0);
  });

  it('debe antes de llegar, rojo si ha entrado sin pagar, verde en la puerta', () => {
    expect(payLook(owing, undefined, null)).toEqual({
      kind: 'owes',
      amount: 20,
    });
    expect(
      payLook(owing, { status: 'in', door: undefined } as never, null),
    ).toEqual({ kind: 'unpaid', amount: 20 });
    expect(
      payLook(
        free,
        { status: 'pending', door: { pay: 'unpaid' } } as never,
        12,
      ),
    ).toEqual({ kind: 'unpaid', amount: 12 });
    expect(
      payLook(
        owing,
        { status: 'in', door: { pay: 'bizum', amount: 20 } } as never,
        null,
      ),
    ).toEqual({ kind: 'door', pay: 'bizum', amount: 20 });
    expect(payLook(paid, undefined, null)).toEqual({ kind: 'none' });
    expect(asksPayment(payLook(free, undefined, 12))).toBe(true);
    expect(asksPayment(payLook(free, undefined, null))).toBe(false);
  });

  it('suma la caja de la puerta y cuenta a quien entra sin pagar', () => {
    const d = {
      registrations: [owing, paid, free, reg(13, 'Ana', 'Mir')],
      rooms: [],
      doorPrice: 12,
    };
    const eff = new Map([
      ['r10', { status: 'in', queued: false } as never],
      [
        'r12',
        {
          status: 'in',
          queued: false,
          door: { pay: 'cash', amount: 12 },
        } as never,
      ],
      [
        'r13',
        {
          status: 'in',
          queued: false,
          door: { pay: 'bizum', amount: 10 },
        } as never,
      ],
    ]);
    const t = doorTotals(checkinRows(d, eff));
    expect(t).toMatchObject({
      cash: 12,
      bizum: 10,
      paidCount: 2,
      unpaidCount: 1,
    });
  });

  it('la caja no dice que ha entrado sin pagar quien no ha llegado, ni espera a quien no viene', () => {
    const d = {
      registrations: [owing, free, reg(13, 'Ana', 'Mir')],
      rooms: [],
      doorPrice: 12,
    };
    const unpaid = { pay: 'unpaid' };
    const eff = new Map([
      // «Entra sin pagar» y luego «Deshacer la llegada».
      ['r10', { status: 'pending', queued: false, door: unpaid } as never],
      ['r12', { status: 'absent', queued: false } as never],
      ['r13', { status: 'absent', queued: false, door: unpaid } as never],
    ]);
    const t = doorTotals(checkinRows(d, eff));
    expect(t).toMatchObject({ unpaidCount: 0, owesCount: 1 });
    expect(doorLine(t)).toBe('1 debe y no ha llegado');
  });

  it('agrupa por grupo, los más jóvenes primero y «Sin grupo» al final', () => {
    const g = (id: string, name: string) => ({ id, name, code: null });
    const d = {
      registrations: [
        reg(20, 'A', 'Mayor', { age: 17, group: g('g2', 'Nefeli') }),
        reg(21, 'B', 'Peque', { age: 12, group: g('g1', 'Betania') }),
        reg(22, 'C', 'Peque', { age: 13, group: g('g1', 'Betania') }),
        reg(23, 'D', 'Suelto', { age: 15 }),
      ],
      rooms: [],
    };
    const rows = checkinRows(d, new Map());
    expect(
      checkinSections(rows, { groupBy: 'group' }).map((s) => s.title),
    ).toEqual(['Betania', 'Nefeli', 'Sin grupo']);
    expect(
      checkinSections(rows, { groupBy: 'age' }).map((s) => s.title),
    ).toEqual(['12 años', '13 años', '15 años', '17 años']);
    expect(groupBysFor([], d.registrations)).toContain('group');
    expect(groupBysFor([], [free])).not.toContain('group');
  });

  it('de base, cada delegación aparte (la más grande arriba) y por curso', () => {
    expect(DEFAULT_GROUP_BY).toBe('delegationCourse');
    const e1 = { key: 'eso1' as const, label: '1 ESO' };
    const e2 = { key: 'eso2' as const, label: '2 ESO' };
    const g = { id: 'g1', name: 'Betania', code: null };
    const d = {
      registrations: [
        reg(40, 'Ana', 'Zurita', { schoolLevel: e2 }),
        reg(41, 'Bea', 'Abad', { schoolLevel: e2, group: g }),
        reg(42, 'Ciro', 'Mas', { delegation: PA, schoolLevel: e1 }),
        reg(43, 'Dani', 'Gil', { delegation: PA, schoolLevel: e1 }),
        reg(44, 'Eva', 'Sol', { delegation: PA, role: 'monitor' }),
      ],
      rooms: [],
    };
    const rows = checkinRows(d, new Map());
    const s = checkinSections(rows, { groupBy: 'delegationCourse' });
    expect(s.map((x) => x.title)).toEqual([
      'Puerto Alto · 1 ESO',
      'Puerto Alto · Monitores y equipo',
      'Villaclara · 2 ESO',
    ]);
    // Por apellido dentro del curso.
    expect(s[2].rows.map((r) => r.reg.lastName)).toEqual(['Abad', 'Zurita']);
    expect(
      checkinSections(rows, { groupBy: 'delegationGroup' }).map((x) => x.title),
    ).toEqual([
      'Puerto Alto · Sin grupo',
      'Villaclara · Betania',
      'Villaclara · Sin grupo',
    ]);
    // Con una sola delegación no se repite su nombre.
    const one = checkinRows(
      { registrations: d.registrations.slice(0, 2), rooms: [] },
      new Map(),
    );
    expect(
      checkinSections(one, { groupBy: 'delegationCourse' }).map((x) => x.title),
    ).toEqual(['2 ESO']);
  });
});

describe('personas de fuera', () => {
  const d = {
    rooms: [],
    registrations: [
      reg(20, 'Ana', 'Pons'),
      reg(21, 'Luis', 'Mira', { external: true, schoolLevel: null }),
    ],
  };
  const rows = checkinRows(d, new Map());

  it('van en su sección «De fuera», antes de «No van»', () => {
    const s = checkinSections(rows, {});
    expect(s.map((x) => [x.title, x.count])).toEqual([
      ['Inscritos', 1],
      ['De fuera', 1],
    ]);
    expect(s[1].rows[0].reg.firstName).toBe('Luis');
    expect(rows[1].line).toContain('De fuera');
    expect(matchesQuery(rows[1].haystack, 'externo')).toBe(true);
  });

  it('por habitación no se separan', () => {
    const s = checkinSections(rows, { groupBy: 'room' });
    expect(s.some((x) => x.title === 'De fuera')).toBe(false);
  });
});

describe('«Eventos que gestionas» al final', () => {
  const ev = (id: string, startDate: string, endDate: string) => ({
    id,
    name: id,
    startDate,
    endDate,
    delegation: ECE,
    registered: 3,
    arrived: 1,
  });

  it('baja cuando el último acabó hace 2 días o más', () => {
    const today = '2026-12-20';
    expect(managedEntryLate([], today)).toBe(false);
    expect(managedEntryLate([ev('a', '2026-12-17', '2026-12-18')], today)).toBe(
      true,
    );
    expect(managedEntryLate([ev('a', '2026-12-18', '2026-12-19')], today)).toBe(
      false,
    );
    expect(managedEntryLate([ev('a', '2026-12-20', '2026-12-20')], today)).toBe(
      false,
    );
    expect(
      managedEntryLate(
        [
          ev('a', '2026-11-01', '2026-11-02'),
          ev('b', '2026-12-21', '2026-12-21'),
        ],
        today,
      ),
    ).toBe(false);
  });
});
