import { sliderTicks } from '@/utils/sliderTicks';

describe('sliderTicks', () => {
  it('edad 12–60: extremos y decenas sin pisarse', () => {
    expect(sliderTicks(12, 60)).toEqual([12, 20, 30, 40, 50, 60]);
  });
  it('rango corto: de uno en uno', () => {
    expect(sliderTicks(1, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it('siempre empieza en min y acaba en max', () => {
    const t = sliderTicks(0, 100);
    expect(t[0]).toBe(0);
    expect(t[t.length - 1]).toBe(100);
  });
});
