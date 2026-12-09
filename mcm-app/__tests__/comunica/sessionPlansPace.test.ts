import {
  plansDue,
  SESSION_PLANS_EVERY_MS,
} from '@/utils/comunica/sessionPlansPace';

describe('sesiones del sábado: cada cuánto se piden', () => {
  const last = { personId: 'p1', at: 1_000_000 };

  it('la primera vez, con otra persona o con un aviso, sí', () => {
    expect(plansDue(null, 'p1', 1, false)).toBe(true);
    expect(plansDue(last, 'p2', last.at + 1, false)).toBe(true);
    expect(plansDue(last, 'p1', last.at + 1, true)).toBe(true);
  });

  it('al volver a la app antes de 15 min, no; pasado el rato, sí', () => {
    expect(plansDue(last, 'p1', last.at + 60_000, false)).toBe(false);
    expect(
      plansDue(last, 'p1', last.at + SESSION_PLANS_EVERY_MS - 1, false),
    ).toBe(false);
    expect(plansDue(last, 'p1', last.at + SESSION_PLANS_EVERY_MS, false)).toBe(
      true,
    );
  });

  it('si el reloj va hacia atrás, se piden', () => {
    expect(plansDue(last, 'p1', last.at - 1, false)).toBe(true);
  });
});
