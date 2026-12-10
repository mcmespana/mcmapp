import { trimesterOf, trimesterSummary } from '@/utils/comunica/trimester';

const sq = (date: string, mark: any) => ({ sessionId: date, date, mark });

describe('trimesterOf', () => {
  it('reparte el curso en tres', () => {
    expect(trimesterOf('2026-10-03').n).toBe(1);
    expect(trimesterOf('2027-02-06').n).toBe(2);
    expect(trimesterOf('2027-05-08').n).toBe(3);
  });
});

describe('trimesterSummary', () => {
  it('solo cuenta lo del trimestre y deja fuera lo sin marcar', () => {
    const s = trimesterSummary(
      {
        weekly: {
          registered: true,
          squares: [
            sq('2026-06-27', 'no_unjustified'), // curso pasado, fuera
            sq('2026-10-03', 'yes'),
            sq('2026-10-10', 'no_justified'),
            sq('2026-10-17', null),
          ],
        },
        meetings: null,
        rollCalls: [
          {
            group: { id: 'g', code: 'C1' },
            squares: [
              { sessionId: 'a', date: '2026-10-03', state: 'mine' },
              { sessionId: 'b', date: '2026-10-10', state: 'other' },
              { sessionId: 'c', date: '2026-10-17', state: 'missing' },
            ],
          },
        ],
      } as any,
      '2026-10-20',
    );
    expect(s.weekly).toMatchObject({ attended: 1, missed: 1, unknown: 1 });
    expect(s.meetings).toBeNull();
    expect(s.lists).toEqual({ withList: 2, expected: 3, mine: 1, other: 1 });
    expect(s.hasData).toBe(true);
  });
});
