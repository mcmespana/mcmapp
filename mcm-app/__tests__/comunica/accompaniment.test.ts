/**
 * El acompañamiento de la delegación (23/12/2026). Lo que puede fallar sin dar
 * error: que coordinación entre (también es acompañada), que alguien vea sus
 * propios momentos, que nombrar se haga dos veces, que dos personas repartiendo
 * se pisen, o que se diga «con retraso» a quien todavía está a tiempo.
 */
import fs from 'fs';
import path from 'path';
import { QueryClient } from '@tanstack/react-query';
import { createFakeServer } from '@/services/comunica/fake';
import { ComunicaApiError, createHttpClient } from '@/services/comunica/client';
import { ROUTES, type TeamMember } from '@/services/comunica/contract';
import { dehydrateArea } from '@/services/comunica/persist';
import {
  assignmentDiff,
  canBeAccompanied,
  companionProgress,
  companionsText,
  matchesQuery,
  membersOf,
  momentsMap,
  momentsOf,
  momentsState,
  momentsText,
  progressLine,
  withoutCompanion,
} from '@/utils/comunica/accompaniment';

const CLIENT = (n: number) =>
  `6a1f3c20-7d4e-4b8a-9c2d-${String(n).padStart(12, '0')}`;
const NOW = '2026-10-24T15:00:00Z';
const ROOT = path.join(__dirname, '..', '..');
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const server = (persona: 'companion' | 'both' | 'accompaniment') =>
  createFakeServer({ latencyMs: 0, clock: NOW, persona });

const expectError = async (p: Promise<unknown>, code: string) => {
  const err = await p.catch((e) => e);
  expect(err).toBeInstanceOf(ComunicaApiError);
  expect((err as ComunicaApiError).code).toBe(code);
};

describe('momentos', () => {
  it('en el primer trimestre nadie va con retraso', () => {
    const s = momentsState([], '2026-12-23', 3);
    expect(s).toEqual({
      count: 0,
      last: null,
      thisTrimester: false,
      done: false,
      behind: false,
    });
    expect(momentsText(s, 3)).toBe('Ningún momento todavía este curso');
  });

  it('va con retraso quien ha cerrado un trimestre sin el suyo', () => {
    expect(momentsState([], '2027-01-10', 3).behind).toBe(true);
    expect(momentsState(['2026-11-14'], '2027-01-10', 3).behind).toBe(false);
    expect(momentsState(['2026-11-14'], '2027-04-10', 3).behind).toBe(true);
    expect(momentsText(momentsState([], '2027-01-10', 3), 3)).toBe(
      'Ningún momento este curso · va con retraso',
    );
  });

  it('dice el último y si falta el de este trimestre', () => {
    expect(momentsText(momentsState(['2026-11-14'], '2027-02-01', 3), 3)).toBe(
      '1 de 3 momentos · último, sáb 14 nov · falta el de este trimestre',
    );
    const done = momentsState(
      ['2026-10-01', '2026-11-14', '2026-12-01'],
      '2027-05-01',
      3,
    );
    expect(done.done).toBe(true);
    expect(momentsText(done, 3)).toBe('3 de 3 momentos · último, mar 1 dic');
  });

  it('dos notas del mismo día son un momento y una futura no cuenta', () => {
    expect(
      momentsState(['2026-11-14', '2026-11-14', '2026-12-30'], '2026-12-01', 3)
        .count,
    ).toBe(1);
  });

  it('los de quien mira no se saben, ni como cero', () => {
    const map = momentsMap({
      generatedAt: NOW,
      season: '2026-2027',
      moments: [{ monitorId: 'a', dates: ['2026-10-01'] }],
    });
    expect(momentsOf(map, 'a', 'yo')).toEqual(['2026-10-01']);
    expect(momentsOf(map, 'b', 'yo')).toEqual([]);
    expect(momentsOf(map, 'yo', 'yo')).toBeNull();
    expect(momentsOf(null, 'a', 'yo')).toBeNull();
    const p = companionProgress(['a', 'b', 'yo'], map, 'yo', '2026-10-20', 3);
    expect(p).toMatchObject({ total: 3, counted: 2, thisTrimester: 1 });
    expect(progressLine(p)).toBe('Este trimestre, con 1 de 2');
    expect(progressLine(null)).toBeNull();
  });
});

describe('repartir', () => {
  const m = (id: string, unassigned?: TeamMember['unassigned']) =>
    ({ id, ...(unassigned ? { unassigned } : {}) }) as TeamMember;
  const team = [
    m('a'),
    m('b'),
    m('apoyo', { membershipId: 'x', kind: 'support' }),
    m('fuera', { membershipId: 'y', kind: 'outside' }),
  ];

  it('sin acompañante: los de los grupos y Apoyo que no lleva nadie', () => {
    const companions = [
      {
        person: { id: 'c', firstName: 'Nuria', lastName: 'Gil' },
        monitorIds: ['b'],
      },
    ];
    expect(withoutCompanion(team, { companions }).map((x) => x.id)).toEqual([
      'a',
      'apoyo',
    ]);
    expect(canBeAccompanied(team[3])).toBe(false);
    expect(companionsText(companions)).toBe('Acompaña Nuria');
    expect(companionsText([])).toBe('Todavía no tiene acompañante');
  });

  it('manda solo lo que cambia y pinta en el orden del equipo', () => {
    expect(assignmentDiff(['a', 'b'], ['b', 'c'])).toEqual({
      add: ['c'],
      remove: ['a'],
    });
    expect(membersOf(team, ['b', 'zz', 'a']).map((x) => x.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('busca por palabras sueltas y sin acentos', () => {
    expect(matchesQuery('María Gil Pérez', 'perez maria')).toBe(true);
    expect(matchesQuery('María Gil Pérez', 'lopez')).toBe(false);
  });
});

describe('servidor falso', () => {
  it('quien mira sale primero y ve lo de todos', async () => {
    const s = server('both');
    const o = await s.getAccompaniment();
    expect(o.companions[0].person.id).toBe(s.data.personas.both.personId);
    expect(o.companions).toHaveLength(3);
    expect(o.canAppoint).toBe(true);
    const solo = o.companions.find(
      (c) => c.person.id === s.data.personas.companion.personId,
    )!;
    expect(solo.monitorIds.length).toBeGreaterThan(2);
  });

  it('coordinación y monitores, fuera de todo', async () => {
    for (const persona of ['coordination', 'monitor'] as const) {
      const s = createFakeServer({ latencyMs: 0, clock: NOW, persona });
      await expectError(s.getAccompaniment(), 'forbidden');
      await expectError(s.getAccompanimentMoments(), 'forbidden');
      await expectError(s.getCompanionCandidates(), 'forbidden');
      await expectError(
        s.appointCompanion({ clientId: CLIENT(1), personId: 'x' }),
        'forbidden',
      );
      await expectError(
        s.assignMonitors('x', { clientId: CLIENT(2), add: [], remove: [] }),
        'forbidden',
      );
    }
  });

  it('una nota de acompañamiento suma un momento; los propios no salen', async () => {
    const s = server('companion');
    const own = (await s.getAccompaniment()).companions[0];
    const before = await s.getAccompanimentMoments();
    const id = own.monitorIds.find(
      (x) => !before.moments.some((mm) => mm.monitorId === x),
    )!;
    await s.createFollowUp(id, {
      clientId: CLIENT(3),
      type: 'accompaniment',
      date: '2026-10-23',
      text: 'Hablamos un rato.',
    });
    const after = await s.getAccompanimentMoments();
    expect(after.moments.find((x) => x.monitorId === id)?.dates).toEqual([
      '2026-10-23',
    ]);
    expect(JSON.stringify(after)).not.toContain('Hablamos');
    // A quien se le ha apuntado algo no se le cuenta.
    const me = s.data.personas.both.personId;
    await s.createFollowUp(me, {
      clientId: CLIENT(4),
      type: 'accompaniment',
      date: '2026-10-22',
      text: 'Otra charla.',
    });
    s.setControls({ persona: 'both' });
    expect(
      (await s.getAccompanimentMoments()).moments.some(
        (x) => x.monitorId === me,
      ),
    ).toBe(false);
  });

  it('nombra una vez aunque se repita y se le asignan monitores', async () => {
    const s = server('companion');
    const { candidates } = await s.getCompanionCandidates();
    const who = candidates.find((c) => c.kind === 'monitor')!.person.id;
    const writes = s.writeCount;
    await s.appointCompanion({ clientId: CLIENT(5), personId: who });
    await s.appointCompanion({ clientId: CLIENT(5), personId: who });
    expect(s.writeCount).toBe(writes + 1);
    expect(
      (await s.getCompanionCandidates()).candidates.some(
        (c) => c.person.id === who,
      ),
    ).toBe(false);
    const team = (await s.getCoordination()).team.filter((x) => x.id !== who);
    // Dos altas seguidas suman: van las diferencias, no la lista entera.
    await s.assignMonitors(who, {
      clientId: CLIENT(6),
      add: [team[0].id],
      remove: [],
    });
    const res = await s.assignMonitors(who, {
      clientId: CLIENT(7),
      add: [team[1].id],
      remove: [],
    });
    expect(res.monitorIds).toEqual([team[0].id, team[1].id]);
    await expectError(
      s.assignMonitors(who, { clientId: CLIENT(8), add: [who], remove: [] }),
      'validation',
    );
    await expectError(
      s.assignMonitors('nadie', { clientId: CLIENT(9), add: [], remove: [] }),
      'forbidden',
    );
  });

  it('quien acompaña a una etapa no nombra', async () => {
    const s = server('accompaniment');
    expect((await s.getAccompaniment()).canAppoint).toBe(false);
    await expectError(s.getCompanionCandidates(), 'forbidden');
  });
});

describe('guardarraíles', () => {
  it('ni los momentos ni las candidaturas se guardan en el móvil', async () => {
    expect(ROUTES.accompanimentMoments.persist).toBe(false);
    expect(ROUTES.companionCandidates.persist).toBe(false);
    const qc = new QueryClient();
    for (const name of ['accompanimentMoments', 'companionCandidates']) {
      await qc.fetchQuery({
        queryKey: ['comunica', 'coordination', name],
        queryFn: async () => ({ secret: `PRIVADO-${name}` }),
        meta: { persist: true },
      });
    }
    expect(JSON.stringify(dehydrateArea(qc))).not.toContain('PRIVADO');
    qc.clear();
  });

  it('el cliente pide las rutas nuevas y escapa el id', async () => {
    const f = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        clientId: CLIENT(1),
        status: 'applied',
        monitorIds: [],
      }),
    } as Response);
    const c = createHttpClient({
      baseUrl: 'https://api.test/',
      getToken: () => 'tok',
      fetchImpl: f as never,
    });
    await c.assignMonitors('a/b', {
      clientId: CLIENT(1),
      add: ['m'],
      remove: [],
    });
    expect(f.mock.calls[0][0]).toBe(
      'https://api.test/v1/accompaniment/companions/a%2Fb/monitors',
    );
    expect(f.mock.calls[0][1].method).toBe('PUT');
  });

  it('para quien acompaña, el papeleo es lo último y no avisa arriba', () => {
    const src = read('components/comunica/coordinacion/MonitorScreen.tsx');
    expect(src).toMatch(/missing && !companion/);
    const body = src.slice(src.indexOf('{identity}'));
    const at = (s: string) => body.indexOf(s);
    expect(at('<Contact')).toBeLessThan(at('<AccompanimentSection'));
    expect(at('<AccompanimentSection')).toBeLessThan(at('<TrimesterCard'));
    expect(at('<TrimesterCard')).toBeLessThan(at('Incidencias y valoraciones'));
    expect(at('{history}')).toBeLessThan(at('<Paperwork'));
  });
});
