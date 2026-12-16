/**
 * Rueda de emociones de Contigo: el vocabulario (tres niveles, ids únicos y
 * estables), el buscador, el máximo de tres con la primera como principal, la
 * compatibilidad con lo guardado antes de la rueda (`prayerEmotion`) y que la
 * paleta de las familias se lea.
 */
import { EMOTION_WHEEL } from '@/constants/emotionWheel';
import { PRAYER_EMOTIONS } from '@/components/contigo/theme';
import { contrastRatio } from '@/utils/colorUtils';
import {
  EMOTION_FAMILY_IDS,
  MAX_FEELINGS,
  addFeeling,
  allFeelings,
  familyChildren,
  feelingIdFor,
  feelingPath,
  feelingsFromRecord,
  getFeeling,
  makePrincipal,
  principalFamily,
  removeFeeling,
  searchFeelings,
} from '@/utils/emotionWheel';

describe('vocabulario', () => {
  it('siete familias, en el orden de la rueda', () => {
    expect(EMOTION_FAMILY_IDS).toEqual([
      'fear',
      'surprise',
      'joy',
      'calm',
      'sadness',
      'disgust',
      'anger',
    ]);
    expect(EMOTION_WHEEL.map((f) => f.word)).toEqual([
      'Miedo',
      'Sorpresa',
      'Alegría',
      'Calma',
      'Tristeza',
      'Asco',
      'Ira',
    ]);
  });

  it('tres niveles y cada palabra con su frase', () => {
    const all = allFeelings();
    expect(all.filter((f) => f.level === 1)).toHaveLength(7);
    expect(all.filter((f) => f.level === 2).length).toBeGreaterThanOrEqual(45);
    expect(all.filter((f) => f.level === 3).length).toBeGreaterThanOrEqual(90);
    for (const f of all) {
      expect(f.def.trim().length).toBeGreaterThan(5);
      expect(f.id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('las palabras de oración y los retoques decididos están', () => {
    expect(getFeeling('consuelo')?.family).toBe('calm');
    expect(getFeeling('cercania-de-dios')?.parent).toBe('consuelo');
    expect(getFeeling('desolacion')?.family).toBe('sadness');
    expect(getFeeling('agradecimiento')?.children).toEqual([
      'bendecido',
      'reconocimiento',
    ]);
    expect(getFeeling('compasion')?.parent).toBe('pacifico');
    // «Provocación» ya solo está en Ira.
    expect(getFeeling('provocacion')?.family).toBe('anger');
    expect(getFeeling('desafio')?.parent).toBe('poder');
  });

  it('los ids renombrados siguen encontrando su palabra', () => {
    expect(getFeeling('abstinencia')?.word).toBe('Evitación');
    expect(getFeeling('locura')?.word).toBe('Descontrol');
  });

  it('el id sale de la palabra, sin tildes ni «/a»', () => {
    expect(feelingIdFor('Enérgico/a')).toBe('energico');
    expect(feelingIdFor('Cercanía de Dios')).toBe('cercania-de-dios');
    expect(feelingIdFor('Pacífico/a')).toBe('pacifico');
  });

  it('el camino de una palabra', () => {
    expect(feelingPath('bendecido')).toBe(
      'Calma · Agradecimiento · Bendecido/a',
    );
    expect(familyChildren('surprise').map((f) => f.word)).toContain('Asombro');
  });
});

describe('buscador', () => {
  it('«agrade» encuentra Agradecimiento el primero', () => {
    expect(searchFeelings('agrade')[0].id).toBe('agradecimiento');
  });

  it('busca en las claves, sin tildes ni mayúsculas', () => {
    expect(searchFeelings('AGRADECIDO')[0].id).toBe('agradecimiento');
    expect(searchFeelings('cabreado').map((f) => f.id)).toContain('rabia');
    expect(searchFeelings('acompanado').map((f) => f.id)).toContain(
      'cercania-de-dios',
    );
    expect(searchFeelings('tranquilidad')[0].id).toBe('tranquilidad');
  });

  it('con menos de dos letras no busca, y respeta el límite', () => {
    expect(searchFeelings('a')).toEqual([]);
    expect(searchFeelings('es', 3)).toHaveLength(3);
  });
});

describe('hasta tres, la primera la principal', () => {
  it('añade sin repetir ni pasar de tres', () => {
    let list: string[] = [];
    list = addFeeling(list, 'paz-interior');
    list = addFeeling(list, 'paz-interior');
    list = addFeeling(list, 'pena');
    list = addFeeling(list, 'joy');
    list = addFeeling(list, 'rabia');
    expect(list).toEqual(['paz-interior', 'pena', 'joy']);
    expect(list).toHaveLength(MAX_FEELINGS);
  });

  it('la familia de la principal es la que se guarda en prayerEmotion', () => {
    expect(principalFamily(['pena', 'joy'])).toBe('sadness');
    expect(principalFamily(makePrincipal(['pena', 'joy'], 'joy'))).toBe('joy');
    expect(principalFamily(removeFeeling(['pena'], 'pena'))).toBeNull();
  });
});

describe('compatibilidad con lo guardado', () => {
  it('un día de antes de la rueda arranca con su emoción', () => {
    expect(feelingsFromRecord({ prayerEmotion: 'joy' })).toEqual(['joy']);
    expect(feelingsFromRecord({ prayerEmotion: 'disgust' })).toEqual([
      'disgust',
    ]);
    expect(feelingsFromRecord(null)).toEqual([]);
  });

  it('las palabras guardadas mandan; lo desconocido se ignora', () => {
    expect(
      feelingsFromRecord({
        prayerEmotion: 'calm',
        prayerFeelings: ['serenidad', 'no-existe', 'locura'],
      }),
    ).toEqual(['serenidad', 'descontrol']);
  });

  it('acepta la lista como objeto (así la devuelve a veces Firebase)', () => {
    const fromFirebase = { 0: 'pena', 1: 'consuelo' } as unknown as string[];
    expect(feelingsFromRecord({ prayerFeelings: fromFirebase })).toEqual([
      'pena',
      'consuelo',
    ]);
  });
});

describe('paleta de las familias', () => {
  it('una por familia, en el mismo orden que la rueda', () => {
    expect(PRAYER_EMOTIONS.map((e) => e.id)).toEqual([...EMOTION_FAMILY_IDS]);
  });

  it.each(PRAYER_EMOTIONS.map((e) => [e.label, e] as const))(
    '%s: la tinta se lee sobre el relleno (4,5:1) y sobre el gajo (3:1)',
    (_label, e) => {
      expect(contrastRatio(e.iconColor, e.color)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(e.iconColor, e.tone)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('geometría de la rueda', () => {
  // Importado aquí: el módulo trae React Native y la rueda pintada.
  const {
    SEG,
    familyIndexAt,
    focusWeight,
    rotationFor,
  } = require('@/components/contigo/emotion-wheel/WheelDial');

  it('la familia arriba sale del giro, en los dos sentidos y con vueltas', () => {
    expect(familyIndexAt(0)).toBe(0);
    expect(familyIndexAt(-SEG)).toBe(1);
    expect(familyIndexAt(SEG)).toBe(6);
    expect(familyIndexAt(-SEG * 3 - 360 * 2)).toBe(3);
    // A menos de medio gajo, sigue la misma.
    expect(familyIndexAt(-SEG * 0.49)).toBe(0);
  });

  it('para ir a una familia gira lo mínimo, sin dar la vuelta entera', () => {
    const from = -360 * 3 - SEG * 0.2;
    const to = rotationFor(1, from);
    expect(familyIndexAt(to)).toBe(1);
    expect(Math.abs(to - from)).toBeLessThan(180);
  });

  it('el resaltado es 1 bajo la marca y 0 a un gajo de distancia', () => {
    expect(focusWeight(2, -2 * SEG)).toBeCloseTo(1);
    expect(focusWeight(2, -2 * SEG + SEG / 2)).toBeCloseTo(0.5);
    expect(focusWeight(2, -3 * SEG)).toBeCloseTo(0);
    expect(focusWeight(0, -360)).toBeCloseTo(1);
  });
});
