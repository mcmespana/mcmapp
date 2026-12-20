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

describe('estimateSongSeconds: bordes', () => {
  it('también lee «duración» con tilde y la forma de horas', () => {
    expect(estimateSongSeconds('{duración: 4:00}\nHola')).toBe(240);
    expect(estimateSongSeconds('{duration: 1:00:05}\nHola')).toBe(3605);
  });

  it('una duración escrita mal no manda: se estima por la letra', () => {
    expect(estimateSongSeconds('{duration: tres minutos}\nHola\nAdiós')).toBe(
      10 + 2 * 6,
    );
    expect(estimateSongSeconds('{duration: 3:75}\nHola')).toBe(16);
  });

  it('entiende la forma larga del estribillo', () => {
    const cho = [
      'Estrofa',
      '',
      '{start_of_chorus}',
      'Estribillo',
      '{end_of_chorus}',
    ].join('\n');
    // 1 estrofa + 1 pasada de estribillo
    expect(estimateSongSeconds(cho)).toBe(10 + 2 * 6);
  });

  it('el estribillo no se canta más de 4 veces aunque lo llamen más', () => {
    const calls = Array.from({ length: 9 }, () => '{chorus}').join('\n');
    const cho = `{soc}\nEstribillo\n{eoc}\nEstrofa\n${calls}`;
    // 1 línea de estrofa + 1 de estribillo × 4 pasadas
    expect(estimateSongSeconds(cho)).toBe(10 + (1 + 4) * 6);
  });

  it('un estribillo sin estrofas se canta una vez', () => {
    expect(estimateSongSeconds('{soc}\nUno\nDos\n{eoc}')).toBe(10 + 2 * 6);
  });

  it('las líneas en blanco dentro del estribillo no parten estrofas', () => {
    const cho = '{soc}\nUno\n\nDos\n{eoc}\nEstrofa';
    expect(estimateSongSeconds(cho)).toBe(10 + (1 + 2) * 6);
  });

  it('tablaturas y rejillas tampoco cuentan como letra', () => {
    const cho = [
      'Letra',
      '{sot}',
      'e|---0---|',
      'Esto no se canta',
      '{eot}',
      '{start_of_grid}',
      '| C . G . |',
      'tampoco esto',
      '{end_of_grid}',
    ].join('\n');
    expect(estimateSongSeconds(cho)).toBe(16);
  });

  it('{tempo} no frena ni acelera sin límite', () => {
    const lines = Array.from({ length: 10 }, (_, i) => `Línea ${i}`).join('\n');
    const base = 10 + 10 * 6;
    expect(estimateSongSeconds(`{tempo: 10}\n${lines}`)).toBe(
      estimateSongSeconds(`{tempo: 66}\n${lines}`),
    );
    expect(estimateSongSeconds(`{tempo: 20}\n${lines}`)).toBe(
      Math.round(base * 1.5),
    );
    expect(estimateSongSeconds(`{tempo: 999}\n${lines}`)).toBe(
      Math.round(base * 0.7),
    );
  });

  it('las líneas de solo acordes o solo marcado no suman', () => {
    expect(estimateSongSeconds('Hola\n[C] [G]\n<b></b>\n  ')).toBe(16);
  });

  it('formatDuration enseña la estimación como m:ss', () => {
    expect(formatDuration(estimateSongSeconds('Hola\nAdiós')!)).toBe('0:22');
  });
});
