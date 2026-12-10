import { estimateSongSeconds } from '@/utils/songDuration';
import { formatDuration } from '@/utils/songCategories';

describe('estimateSongSeconds', () => {
  it('manda la duración escrita en la canción', () => {
    expect(
      estimateSongSeconds('{title: X}\n{duration: 3:30}\nHola mundo'),
    ).toBe(210);
    expect(estimateSongSeconds('{duracion: 2:05}\nHola')).toBe(125);
  });

  it('sin letra no hay estimación', () => {
    expect(estimateSongSeconds('')).toBeNull();
    expect(estimateSongSeconds(null)).toBeNull();
    expect(estimateSongSeconds('{title: X}\n[C] [G] [Am]')).toBeNull();
  });

  it('cuenta las líneas de letra sin acordes ni marcado', () => {
    // 10 s de entrada + 2 líneas × 6 s
    expect(
      estimateSongSeconds('[C]Hola [G]mundo\n<i>Adiós</i> [Am]amigo'),
    ).toBe(22);
  });

  it('canta el estribillo tras cada estrofa', () => {
    const cho = [
      'Estrofa uno',
      'otra línea',
      '',
      'Estrofa dos',
      'y otra más',
      '',
      '{soc}',
      'Estribillo uno',
      'Estribillo dos',
      '{eoc}',
    ].join('\n');
    // 4 líneas de estrofa + 2 estrofas × 2 líneas de estribillo = 8
    expect(estimateSongSeconds(cho)).toBe(10 + 8 * 6);
  });

  it('un {chorus} explícito cuenta las veces que se llama', () => {
    const cho = '{soc}\nEstribillo\n{eoc}\nEstrofa\n{chorus}\nOtra\n{chorus}';
    // 2 estrofas + estribillo 1 vez escrita + 2 llamadas = 3 pasadas
    expect(estimateSongSeconds(cho)).toBe(10 + (2 + 3) * 6);
  });

  it('{tempo} frena o acelera', () => {
    const base = estimateSongSeconds('Una línea\nOtra')!;
    expect(
      estimateSongSeconds('{tempo: 50}\nUna línea\nOtra')!,
    ).toBeGreaterThan(base);
    expect(estimateSongSeconds('{tempo: 200}\nUna línea\nOtra')!).toBeLessThan(
      base,
    );
  });

  it('no cuenta la partitura ABC', () => {
    const cho = 'Letra\n{start_of_abc: Violín}\nabc abc abc\n{end_of_abc}';
    expect(estimateSongSeconds(cho)).toBe(16);
  });

  it('nunca pasa de 8 minutos', () => {
    const largo = Array.from({ length: 200 }, (_, i) => `Línea ${i}`).join(
      '\n',
    );
    expect(estimateSongSeconds(largo)).toBe(480);
  });
});
