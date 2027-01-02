// utils/comunica/bodySections.ts
//
// Las SECCIONES CON FORMATO PROPIO del cuerpo de un evento: PURO. Las mismas que la web pública y el área privada
// (`mcm_cuerpo_seccion()` de `comunicaAreaPrivada:inc/eventos-cuerpo.php`; cómo se escriben, en `comunicaFormularios:inicio/PLANTILLA-EVENTO.md`):
// si allí cambia qué título abre cada una, aquí también.
//
//   · Las abre un Título 1 reconocido y acaban en el siguiente Título 1 o en una línea horizontal.
//   · `faq`      «Preguntas frecuentes»: cada Título 2, una pregunta que se despliega.
//   · `bring`    «Qué llevar»: la lista, con casillas de dibujo.
//   · `includes` «Qué incluye»: la lista con marcas de sí, y de no bajo un Título 2 que empiece por «No».
//   · `plan`     «Plan de viaje» o «Plan de pagos»: cada Título 2, una parada o un plazo.

import type { BodyBlock, BodyInline } from '@/services/comunica/contract';
import { fold } from './search';

export type SectionKind = 'faq' | 'bring' | 'includes' | 'plan';

/** Lo que cuelga de un Título 2 dentro de una sección. */
export interface SectionPart {
  title: readonly BodyInline[];
  blocks: BodyBlock[];
  /** El título empieza por «No»: lo que NO incluye. */
  negative: boolean;
}

export type BodyGroup =
  | { kind: 'plain'; blocks: BodyBlock[] }
  | {
      kind: SectionKind;
      title: readonly BodyInline[];
      /** Lo que va antes del primer Título 2. */
      intro: BodyBlock[];
      parts: SectionPart[];
    };

const raw = (nodes: readonly BodyInline[]): string =>
  nodes
    .map((n) => (n.t === 'text' ? n.v : n.t === 'break' ? ' ' : raw(n.c)))
    .join('');

/** El texto de una línea, sin formato ni enlaces. */
export const inlineText = (nodes: readonly BodyInline[]): string =>
  raw(nodes).replace(/\s+/g, ' ').trim();

/** Para comparar un título: sin tildes, mayúsculas ni signos. */
const flat = (nodes: readonly BodyInline[]) =>
  fold(inlineText(nodes))
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** La sección que abre un Título 1, o `null` si es un título normal. */
export function sectionKind(title: readonly BodyInline[]): SectionKind | null {
  const s = flat(title);
  if (/\b(preguntas|dudas) frecuentes\b|^faqs?$/.test(s)) return 'faq';
  if (/\bque (hay que |tienes que |tengo que )?(llevar|traer)\b/.test(s))
    return 'bring';
  if (/\bque (te )?incluye\b/.test(s)) return 'includes';
  return /\bplan (del? viaje|de pagos?)\b/.test(s) ? 'plan' : null;
}

/** Los bloques del servidor, repartidos en secciones. No se pierde ni se reordena nada. */
export function groupBody(blocks: readonly BodyBlock[]): BodyGroup[] {
  const groups: BodyGroup[] = [];
  const plain = (b: BodyBlock) => {
    const last = groups.at(-1);
    if (last?.kind === 'plain') last.blocks.push(b);
    else groups.push({ kind: 'plain', blocks: [b] });
  };
  let open: Exclude<BodyGroup, { kind: 'plain' }> | null = null;
  for (const b of blocks) {
    if (b.type === 'heading' && b.level === 1) {
      const kind = sectionKind(b.text);
      open = kind ? { kind, title: b.text, intro: [], parts: [] } : null;
      if (open) groups.push(open);
      else plain(b);
    } else if (b.type === 'divider') {
      open = null;
      plain(b);
    } else if (!open) plain(b);
    else if (b.type === 'heading')
      open.parts.push({
        title: b.text,
        blocks: [],
        negative: /^no /.test(flat(b.text)),
      });
    else (open.parts.at(-1)?.blocks ?? open.intro).push(b);
  }
  return groups;
}
