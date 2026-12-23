import { rollGap, rollPeek, type PeekSide } from '@/utils/carismochitoPeek';

/** Generador determinista para recorrer muchos sorteos. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('rollPeek', () => {
  it('nunca repite el borde de la asomada anterior', () => {
    const r = seeded(7);
    let last: PeekSide | null = null;
    for (let i = 0; i < 500; i++) {
      const roll = rollPeek(true, last, r);
      expect(roll.side).not.toBe(last);
      last = roll.side;
    }
  });

  it('usa los cuatro bordes y valores dentro de rango', () => {
    const r = seeded(42);
    const sides = new Set<PeekSide>();
    for (let i = 0; i < 400; i++) {
      const roll = rollPeek(false, null, r);
      sides.add(roll.side);
      expect(roll.along).toBeGreaterThanOrEqual(0.15);
      expect(roll.along).toBeLessThanOrEqual(0.85);
      expect(Math.abs(roll.tilt)).toBeLessThanOrEqual(22);
      expect(roll.scale).toBeGreaterThanOrEqual(0.8);
      expect(roll.scale).toBeLessThanOrEqual(1.25);
      expect(roll.holdMs).toBeGreaterThan(1000);
    }
    expect(sides).toEqual(new Set(['left', 'right', 'top', 'bottom']));
  });

  it('no se rompe con un azar fuera de rango', () => {
    expect(() => rollPeek(true, 'left', () => 1)).not.toThrow();
    expect(rollPeek(true, 'left', () => 1).side).not.toBe('left');
  });
});

describe('rollGap', () => {
  it('a veces vuelve enseguida y a veces tarda', () => {
    expect(rollGap(false, () => 0.05)).toBeLessThan(5001);
    expect(rollGap(false, () => 0.99)).toBeGreaterThan(40000);
  });

  it('con la caza encendida tarda menos', () => {
    expect(rollGap(true, () => 0.99)).toBeLessThan(rollGap(false, () => 0.99));
  });
});
