/**
 * «Mis acompañados» (10/12/2026): la línea de cada monitor, el contrato y el
 * servidor falso. Lo que puede fallar sin dar error: que coordinación vea o
 * guarde la lista de otro, que se cuele un monitor de fuera de su alcance, o
 * que la línea avise de una lista «sin pasar» que todavía no se ha celebrado.
 */
import { createFakeServer } from '@/services/comunica/fake';
import { ComunicaApiError, createHttpClient } from '@/services/comunica/client';
import {
  AccompaniedResponse,
  AccompaniedWrite,
  AccompaniedWriteResult,
} from '@/services/comunica/contract';
import { accompaniedLine } from '@/utils/comunica/trimester';

const CLIENT = (n: number) =>
  `6a1f3c20-7d4e-4b8a-9c2d-${String(n).padStart(12, '0')}`;
const SATURDAY = '2026-10-24T15:00:00Z';

const expectError = async (p: Promise<unknown>, code: string) => {
  const err = await p.catch((e) => e);
  expect(err).toBeInstanceOf(ComunicaApiError);
  expect((err as ComunicaApiError).code).toBe(code);
};

const sq = (date: string, mark: any) => ({ sessionId: date, date, mark });
const empty = { weekly: null, meetings: null, rollCalls: [] } as any;

describe('accompaniedLine', () => {
  it('sin avisos, el resumen del trimestre con sábados, reuniones y listas', () => {
    const r = accompaniedLine(
      {
        weekly: {
          registered: true,
          squares: [
            sq('2026-10-03', 'yes'),
            sq('2026-10-10', 'yes'),
            sq('2026-10-17', 'yes'),
            sq('2026-10-24', 'no_justified'),
          ],
        },
        meetings: {
          registered: true,
          squares: [sq('2026-10-06', 'yes'), sq('2026-10-13', 'no_justified')],
        },
        rollCalls: [
          {
            group: { id: 'g', code: 'C1' },
            squares: [
              { sessionId: 'a', date: '2026-10-17', state: 'mine' },
              { sessionId: 'b', date: '2026-10-24', state: 'other' },
            ],
          },
        ],
      } as any,
      '2026-10-25',
    );
    expect(r).toEqual({
      text: 'Sábados 75 % · reuniones 1 de 2 · listas 2 de 2',
      alert: false,
    });
  });

  it('un porcentaje bajo también va en ámbar', () => {
    // 2 de 5 = 40 %, por debajo del 60 % y sin racha de 3 al final.
    const marks = [
      'no_unjustified',
      'yes',
      'no_unjustified',
      'yes',
      'no_unjustified',
    ];
    const r = accompaniedLine(
      {
        ...empty,
        weekly: {
          registered: true,
          squares: marks.map((m, i) => sq(`2026-10-0${i + 1}`, m)),
        },
      },
      '2026-10-20',
    );
    expect(r.alert).toBe(true);
    expect(r.text).toMatch(/%/);
  });

  it('una lista futura «sin pasar» no cuenta: solo la última celebrada', () => {
    const r = accompaniedLine(
      {
        ...empty,
        rollCalls: [
          {
            group: { id: 'g', code: 'C1' },
            squares: [
              { sessionId: 'a', date: '2026-10-17', state: 'mine' },
              { sessionId: 'b', date: '2026-10-31', state: 'missing' },
            ],
          },
        ],
      },
      '2026-10-20',
    );
    expect(r.alert).toBe(false);
  });

  it('una lista sin pasar de hace semanas no avisa si la última sí se pasó', () => {
    const r = accompaniedLine(
      {
        ...empty,
        rollCalls: [
          {
            group: { id: 'g', code: 'C1' },
            squares: [
              { sessionId: 'a', date: '2026-10-03', state: 'missing' },
              { sessionId: 'b', date: '2026-10-17', state: 'other' },
            ],
          },
        ],
      },
      '2026-10-20',
    );
    expect(r.alert).toBe(false);
  });

  it('sin inscripción en las sesiones no se inventa una racha', () => {
    const r = accompaniedLine(
      {
        ...empty,
        weekly: {
          registered: false,
          squares: [
            sq('2026-10-03', 'no_unjustified'),
            sq('2026-10-10', 'no_unjustified'),
            sq('2026-10-17', 'no_unjustified'),
          ],
        },
      },
      '2026-10-20',
    );
    expect(r).toEqual({ text: 'Sin sesiones este trimestre', alert: false });
  });
});

describe('contrato', () => {
  it('como mucho 200 monitores por lista y con clientId', () => {
    const ids = Array.from({ length: 200 }, (_, i) => `p-${i}`);
    expect(
      AccompaniedWrite.safeParse({ clientId: CLIENT(1), monitorIds: ids })
        .success,
    ).toBe(true);
    expect(
      AccompaniedWrite.safeParse({
        clientId: CLIENT(1),
        monitorIds: [...ids, 'p-x'],
      }).success,
    ).toBe(false);
    expect(AccompaniedWrite.safeParse({ monitorIds: [] }).success).toBe(false);
  });

  it('la lectura y el resultado devuelven los ids', () => {
    expect(
      AccompaniedResponse.safeParse({
        generatedAt: '2026-10-24T10:00:00+02:00',
        monitorIds: ['a'],
      }).success,
    ).toBe(true);
    expect(
      AccompaniedWriteResult.safeParse({
        clientId: CLIENT(2),
        status: 'applied',
        monitorIds: ['a'],
      }).success,
    ).toBe(true);
  });
});

describe('servidor falso', () => {
  const acomp = () =>
    createFakeServer({
      latencyMs: 0,
      clock: SATURDAY,
      persona: 'accompaniment',
    });

  it('empieza vacía, guarda la lista y la devuelve sin repetidos', async () => {
    const s = acomp();
    expect((await s.getAccompanied()).monitorIds).toEqual([]);
    const team = (await s.getCoordination()).team.map((m) => m.id);
    expect(team.length).toBeGreaterThan(1);
    const pick = [team[0], team[1], team[0]];
    const res = await s.putAccompanied({
      clientId: CLIENT(3),
      monitorIds: pick,
    });
    expect(res.status).toBe('applied');
    expect(res.monitorIds).toEqual([team[0], team[1]]);
    expect((await s.getAccompanied()).monitorIds).toEqual([team[0], team[1]]);
    // Vaciarla también se guarda.
    await s.putAccompanied({ clientId: CLIENT(4), monitorIds: [] });
    expect((await s.getAccompanied()).monitorIds).toEqual([]);
  });

  it('un monitor de fuera de su alcance es 403 y no cambia nada', async () => {
    const s = acomp();
    const team = (await s.getCoordination()).team.map((m) => m.id);
    await s.putAccompanied({ clientId: CLIENT(5), monitorIds: [team[0]] });
    await expectError(
      s.putAccompanied({
        clientId: CLIENT(6),
        monitorIds: [team[1], 'de-otra-delegacion'],
      }),
      'forbidden',
    );
    expect((await s.getAccompanied()).monitorIds).toEqual([team[0]]);
  });

  it('coordinación sin acompañamiento no la ve ni la guarda', async () => {
    const s = acomp();
    s.setControls({ persona: 'coordination' });
    await expectError(s.getAccompanied(), 'forbidden');
    await expectError(
      s.putAccompanied({ clientId: CLIENT(7), monitorIds: [] }),
      'forbidden',
    );
  });

  it('un monitor tampoco', async () => {
    const s = acomp();
    s.setControls({ persona: 'monitor' });
    await expectError(s.getAccompanied(), 'forbidden');
  });
});

describe('cliente HTTP', () => {
  const respond = (body: unknown) =>
    ({ ok: true, status: 200, json: async () => body }) as Response;
  const client = (f: jest.Mock) =>
    createHttpClient({
      baseUrl: 'https://api.test/',
      getToken: () => 'tok',
      fetchImpl: f,
    });

  it('lee con GET /v1/me/accompanied', async () => {
    const f = jest.fn().mockResolvedValue(
      respond({
        generatedAt: '2026-10-24T10:00:00+02:00',
        monitorIds: ['a'],
      }),
    );
    await expect(client(f).getAccompanied()).resolves.toMatchObject({
      monitorIds: ['a'],
    });
    expect(f.mock.calls[0][0]).toBe('https://api.test/v1/me/accompanied');
    expect(f.mock.calls[0][1].method ?? 'GET').toBe('GET');
  });

  it('guarda la lista entera con PUT y una sola vez (sin reintentos)', async () => {
    const f = jest
      .fn()
      .mockResolvedValue(
        respond({ clientId: CLIENT(8), status: 'applied', monitorIds: ['a'] }),
      );
    const body = { clientId: CLIENT(8), monitorIds: ['a'] };
    await client(f).putAccompanied(body);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://api.test/v1/me/accompanied');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual(body);
  });
});
