// utils/comunica/privacy.ts
//
// Lo que la delegación no deja ver (la matriz de privacidad de Comunica Tools),
// dicho con palabras. El servidor NO manda el dato: manda qué bloques están
// ocultos (`hidden`), para no confundir «no lo puedes ver» con «no está en el
// CRM». Una clave que esta app no conoce no se nombra, y no rompe nada.

import type { GroupDetail } from '@/services/comunica/contract';
import { madridDay } from './madrid';

type HiddenList = readonly string[] | undefined;

export const isHidden = (hidden: HiddenList, block: string) =>
  !!hidden?.includes(block);

/** Los bloques de salud de un participante. */
const HEALTH = ['allergies', 'treatments', 'conditions'];

const anyOf = (hidden: HiddenList, blocks: readonly string[]) =>
  blocks.some((b) => isHidden(hidden, b));

/** ¿Le falta algo de lo que abre «Hoy le estoy cubriendo»? */
export const missesCover = (hidden: HiddenList) =>
  anyOf(hidden, ['phones', ...HEALTH]);

function joined(words: readonly string[]): string {
  if (words.length < 2) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} y ${words[words.length - 1]}`;
}

const say = (words: readonly string[]) =>
  words.length ? `Tu delegación no te enseña ${joined(words)}.` : null;

/** «Tu delegación no te enseña los teléfonos, la salud y los avisos.» */
export function hiddenParticipantText(hidden: HiddenList): string | null {
  const has = (b: string) => isHidden(hidden, b);
  const words: string[] = [];
  if (has('phones')) words.push('los teléfonos');
  if (has('mail')) words.push('los correos');
  if (HEALTH.every(has)) words.push('la salud');
  else {
    if (has('allergies')) words.push('las alergias');
    if (has('treatments')) words.push('los tratamientos');
    if (has('conditions')) words.push('otras patologías');
  }
  if (has('address')) words.push('la dirección');
  if (has('document')) words.push('el documento');
  if (has('consents')) words.push('las autorizaciones');
  if (has('notices')) words.push('los avisos');
  return say(words);
}

/** La misma frase sobre un monitor/a (su ficha o su tarjeta). */
export function hiddenMonitorText(hidden: HiddenList): string | null {
  const has = (b: string) => isHidden(hidden, b);
  const words: string[] = [];
  if (has('phones')) words.push('su teléfono');
  if (has('mail')) words.push('su correo');
  if (has('allergies')) words.push('sus alergias');
  if (has('paperwork')) words.push('su papeleo');
  if (has('assessments')) words.push('sus valoraciones');
  if (has('accompaniment')) words.push('sus notas de acompañamiento');
  return say(words);
}

/**
 * Cómo está hoy «Hoy le estoy cubriendo». Un grupo guardado ayer con `today`
 * ya no vale: hoy hay que volver a decirlo.
 */
export function coverToday(
  detail: Pick<GroupDetail, 'cover' | 'generatedAt'> | undefined,
  now: Date,
): GroupDetail['cover'] {
  if (detail?.cover !== 'today') return detail?.cover;
  return madridDay(new Date(detail.generatedAt)) === madridDay(now)
    ? 'today'
    : 'available';
}
