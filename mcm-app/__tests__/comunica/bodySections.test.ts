/** Las secciones con formato propio del cuerpo de un evento: las mismas que reconoce la web (`mcm_cuerpo_seccion`). */
import type { BodyBlock } from '@/services/comunica/contract';
import {
  groupBody,
  inlineText,
  sectionKind,
} from '@/utils/comunica/bodySections';

const t = (v: string) => [{ t: 'text' as const, v }];
const h1 = (v: string): BodyBlock => ({
  type: 'heading',
  level: 1,
  text: t(v),
});
const h2 = (v: string): BodyBlock => ({
  type: 'heading',
  level: 2,
  text: t(v),
});
const p = (v: string): BodyBlock => ({ type: 'paragraph', text: t(v) });

describe('qué título abre cada sección', () => {
  it.each([
    ['Preguntas frecuentes', 'faq'],
    ['¿DUDAS FRECUENTES?', 'faq'],
    ['FAQ', 'faq'],
    ['Qué llevar', 'bring'],
    ['¿Qué hay que llevar?', 'bring'],
    ['Qué tienes que traer', 'bring'],
    ['Qué incluye el precio', 'includes'],
    ['Plan de viaje', 'plan'],
    ['Plan de pagos', 'plan'],
    ['Plan del viaje', 'plan'],
    ['¿Te queda alguna duda?', null],
    ['Precio', null],
    ['Un plan para todos', null],
  ])('«%s» → %s', (title, kind) => {
    expect(sectionKind(t(title))).toBe(kind);
  });
  it('mira el texto aunque el título lleve negrita', () => {
    expect(sectionKind([{ t: 'bold', c: t('Plan de ') }, ...t('viaje')])).toBe(
      'plan',
    );
  });
});

describe('repartir los bloques', () => {
  it('cada sección con su entrada y sus partes; acaba en el siguiente Título 1 o en la línea', () => {
    const groups = groupBody([
      p('Hola'),
      h1('Qué incluye'),
      p('Casi todo'),
      h2('No incluye'),
      p('La comida'),
      h1('Preguntas frecuentes'),
      h2('¿Cuánto?'),
      p('Nada'),
      h2('¿Cuándo?'),
      { type: 'divider' },
      p('Adiós'),
      h1('Contacto'),
      h2('Correo'),
    ]);
    expect(groups.map((g) => g.kind)).toEqual([
      'plain',
      'includes',
      'faq',
      'plain',
    ]);
    const [, inc, faq, rest] = groups;
    if (inc.kind === 'plain' || faq.kind === 'plain' || rest.kind !== 'plain')
      throw new Error('mal repartido');
    expect(inc.intro).toEqual([p('Casi todo')]);
    expect(inc.parts.map((x) => x.negative)).toEqual([true]);
    expect(
      faq.parts.map((x) => [inlineText(x.title), x.blocks.length]),
    ).toEqual([
      ['¿Cuánto?', 1],
      ['¿Cuándo?', 0],
    ]);
    // Lo de después sigue en su orden, con su línea, y un Título 2 normal no se parte.
    expect(rest.blocks).toHaveLength(4);
  });
  it('sin secciones, todo va seguido como antes', () => {
    const blocks = [h1('De qué va'), p('Uno'), h2('Más'), p('Dos')];
    expect(groupBody(blocks)).toEqual([{ kind: 'plain', blocks }]);
    expect(groupBody([])).toEqual([]);
  });
});
