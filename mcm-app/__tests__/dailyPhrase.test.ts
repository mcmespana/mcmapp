import {
  MARIA_ROSA,
  PHRASE_MAX,
  PHRASE_MIN,
  catalogIndex,
  choosePhrase,
  dayNumber,
  normalizeCatalog,
  pickGospelPhrase,
} from '@/utils/dailyPhrase';

// Mt 5, 1-12 (traducción litúrgica española), como lo trae el scraper:
// párrafos separados por una línea en blanco.
const BIENAVENTURANZAS = `En aquel tiempo, al ver Jesús el gentío, subió al monte, se sentó y se acercaron sus discípulos; y él se puso a hablar, enseñándoles:

«Bienaventurados los pobres en el espíritu, porque de ellos es el reino de los cielos.
Bienaventurados los que lloran, porque ellos serán consolados.
Bienaventurados los mansos, porque ellos heredarán la tierra.
Bienaventurados los que tienen hambre y sed de la justicia, porque ellos quedarán saciados.
Bienaventurados los misericordiosos, porque ellos alcanzarán misericordia.
Alegraos y regocijaos, porque vuestra recompensa será grande en el cielo».`;

const SIN_COMILLAS = `En aquel tiempo, Jesús subió a la barca. Se levantó una gran tempestad en el lago, tanto que la barca desaparecía entre las olas. Los discípulos se acercaron y lo despertaron gritándole que se hundían.`;

describe('pickGospelPhrase', () => {
  it('escoge una frase de lo que dice Jesús, de tamaño de un vistazo', () => {
    const p = pickGospelPhrase(BIENAVENTURANZAS, 'Mt 5, 1-12a');
    expect(p).not.toBeNull();
    expect(p!.kind).toBe('evangelio');
    expect(p!.source).toBe('Mt 5, 1-12a');
    expect(p!.text.startsWith('Bienaventurados')).toBe(true);
    expect(p!.text.length).toBeGreaterThanOrEqual(PHRASE_MIN);
    expect(p!.text.length).toBeLessThanOrEqual(PHRASE_MAX);
    expect(p!.text).not.toMatch(/[«»]/);
  });

  it('sin comillas, se salta el «En aquel tiempo»', () => {
    const p = pickGospelPhrase(SIN_COMILLAS, 'Mt 8, 23-27');
    expect(p).not.toBeNull();
    expect(p!.text.startsWith('En aquel tiempo')).toBe(false);
  });

  it('es estable y no inventa nada si no hay texto', () => {
    expect(pickGospelPhrase(BIENAVENTURANZAS)).toEqual(
      pickGospelPhrase(BIENAVENTURANZAS),
    );
    expect(pickGospelPhrase('')).toBeNull();
    expect(pickGospelPhrase(undefined)).toBeNull();
    expect(pickGospelPhrase('Hola.')).toBeNull();
  });

  it('comillas dentro de comillas no cortan la frase', () => {
    const p = pickGospelPhrase(
      'En aquel tiempo, Jesús dijo a Nicodemo: «No te admires porque te he dicho: "Tenéis que nacer de lo alto."» Nicodemo replicó: «¿Cómo es posible eso?»',
    );
    expect(p!.text).toBe(
      'No te admires porque te he dicho: Tenéis que nacer de lo alto.',
    );
  });

  it('prefiere lo que dice Jesús a lo que dicen otros', () => {
    const p = pickGospelPhrase(
      'Los guardias respondieron: «Jamás ha hablado nadie como ese hombre, de verdad». Jesús les dijo: «Yo soy la luz del mundo; el que me sigue no camina en tinieblas».',
    );
    expect(p!.text.startsWith('Yo soy la luz del mundo')).toBe(true);
  });

  it('sin cita, dice que es el evangelio del día', () => {
    expect(pickGospelPhrase(BIENAVENTURANZAS)!.source).toBe(
      'Evangelio del día',
    );
  });
});

describe('normalizeCatalog', () => {
  it('nada → alterna sin frases', () => {
    expect(normalizeCatalog(null)).toEqual({
      modo: 'alterna',
      frases: [],
      fechas: {},
    });
  });

  it('limpia frases vacías, acepta texto suelto y arrays con huecos', () => {
    const c = normalizeCatalog({
      modo: 'frases',
      frases: { 0: { texto: ' Uno ' }, 2: 'Dos', 3: { texto: '' } },
      fechas: { '12-25': 1, '2026-12-08': { texto: 'Fija' }, malo: 0 },
    });
    expect(c.modo).toBe('frases');
    expect(c.frases).toEqual([{ texto: 'Uno' }, { texto: 'Dos' }]);
    expect(c.fechas).toEqual({ '12-25': 1, '2026-12-08': { texto: 'Fija' } });
  });
});

describe('choosePhrase', () => {
  const gospel = { texto: BIENAVENTURANZAS, cita: 'Mt 5, 1-12a' };
  const catalog = normalizeCatalog({
    frases: [
      { texto: 'Primera frase de prueba' },
      { texto: 'Segunda frase de prueba', fuente: 'Carta 12' },
    ],
  });

  it('sin catálogo (o vacío), siempre evangelio', () => {
    expect(choosePhrase('2026-11-30', gospel, null)!.kind).toBe('evangelio');
    expect(choosePhrase('2026-11-30', gospel, normalizeCatalog({}))!.kind).toBe(
      'evangelio',
    );
  });

  it('alterna un día cada cosa', () => {
    const even = '2026-01-01'; // día 0
    const odd = '2026-01-02';
    expect(dayNumber(even)).toBe(0);
    expect(choosePhrase(even, gospel, catalog)!.kind).toBe('maria-rosa');
    expect(choosePhrase(odd, gospel, catalog)!.kind).toBe('evangelio');
  });

  it('si falta el evangelio de ese día, tira del catálogo', () => {
    expect(choosePhrase('2026-01-02', null, catalog)!.kind).toBe('maria-rosa');
  });

  it('la frase de María Rosa lleva su nombre si no trae otra fuente', () => {
    const p = choosePhrase('2026-01-01', gospel, {
      ...catalog,
      modo: 'frases',
    })!;
    expect([MARIA_ROSA, 'Carta 12']).toContain(p.source);
  });

  it('una fecha fija manda', () => {
    const c = { ...catalog, fechas: { '01-02': 1 } };
    expect(choosePhrase('2026-01-02', gospel, c)!.text).toBe(
      'Segunda frase de prueba',
    );
  });

  it('modo evangelio ignora la lista mientras haya evangelio', () => {
    const c = { ...catalog, modo: 'evangelio' as const };
    expect(choosePhrase('2026-01-01', gospel, c)!.kind).toBe('evangelio');
  });
});

describe('catalogIndex', () => {
  it('recorre toda la lista sin repetir en una vuelta', () => {
    const seen = new Set<number>();
    for (let d = 1; d <= 30; d++) {
      seen.add(catalogIndex(`2026-01-${String(d).padStart(2, '0')}`, 30));
    }
    expect(seen.size).toBe(30);
    expect(catalogIndex('2026-01-01', 0)).toBe(-1);
  });
});
