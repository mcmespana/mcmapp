// eslint-disable-next-line @typescript-eslint/no-require-imports
const { cleanPanuelo } = require('../scripts/panuelo-limpiar-demo.js');

const demo = (n: number) =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [
      `p${i}`,
      { at: 1, via: 'demo' as const },
    ]),
  );

describe('panuelo-limpiar-demo', () => {
  it('deja a quien tenía todas con la Chapa OG y el troncho', () => {
    const node = {
      color: 'blue',
      items: { ...demo(8), 'chapa-og': { at: 1, via: 'demo' } },
      layout: { p1: { u: 0, v: 0.5, rot: 0 } },
      tallas: { p2: 'gigante' },
      layoutAt: 5,
    };
    const next = cleanPanuelo(node, 100);
    expect(Object.keys(next.items).sort()).toEqual(['chapa-og', 'troncho']);
    expect(next.items.troncho).toEqual({ at: 100, via: 'manual' });
    expect(next.color).toBe('blue');
    expect(next.tallas).toBeUndefined();
    expect(next.layout).toEqual({});
    expect(next.layoutAt).toBe(100);
  });

  it('no toca lo conseguido de verdad', () => {
    const node = {
      items: { ...demo(6), 'despierta-llavero': { at: 2, via: 'code' } },
      tallas: { 'despierta-llavero': 'gigante' },
    };
    const next = cleanPanuelo(node, 100);
    expect(next.items['despierta-llavero']).toEqual({ at: 2, via: 'code' });
    expect(next.tallas).toEqual({ 'despierta-llavero': 'gigante' });
  });

  it('ignora a quien tiene pocas piezas de muestra o ninguna', () => {
    expect(cleanPanuelo({ items: demo(2) }, 1)).toBeNull();
    expect(
      cleanPanuelo({ items: { a: { at: 1, via: 'code' } } }, 1),
    ).toBeNull();
    expect(cleanPanuelo(null, 1)).toBeNull();
  });
});
