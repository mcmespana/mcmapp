// utils/comunica/privacy.ts
//
// Lo que la delegación no deja ver (la matriz de privacidad de Comunica Tools),
// dicho con palabras. El servidor NO manda el dato: manda qué bloques están
// ocultos (`hidden`), para no confundir «no lo puedes ver» con «no está en el
// CRM». Una clave que esta app no conoce se ignora, y no rompe nada.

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

/** La frase sola, sin decir qué falta: la de la ficha de un monitor/a (acompañamiento). */
export const HIDDEN_TEXT = 'No se muestran algunos datos por privacidad';

/** Cuántas cosas se nombran como mucho; si hay más, puntos suspensivos. */
const MAX_NAMED = 3;

function say(words: readonly string[]): string {
  if (!words.length) return HIDDEN_TEXT;
  const more = words.length > MAX_NAMED ? '…' : '';
  return `${HIDDEN_TEXT} (${words.slice(0, MAX_NAMED).join(', ')}${more})`;
}

/** «No se muestran… (teléfonos, correos, salud…)»: van de más a menos relevante. */
export function hiddenParticipantText(hidden: HiddenList): string | null {
  const has = (b: string) => isHidden(hidden, b);
  const words: string[] = [];
  if (has('phones')) words.push('teléfonos');
  if (has('mail')) words.push('correos');
  if (HEALTH.every(has)) words.push('salud');
  else {
    if (has('allergies')) words.push('alergias');
    if (has('treatments')) words.push('tratamientos');
    if (has('conditions')) words.push('otras patologías');
  }
  if (has('notices')) words.push('avisos');
  if (has('consents')) words.push('autorizaciones');
  if (has('document')) words.push('documento');
  if (has('address')) words.push('dirección');
  return words.length ? say(words) : null;
}

/** Lo mismo en la tarjeta de un monitor/a. Las notas de acompañamiento no se nombran. */
export function hiddenMonitorText(hidden: HiddenList): string | null {
  const has = (b: string) => isHidden(hidden, b);
  const words: string[] = [];
  if (has('phones')) words.push('teléfono');
  if (has('mail')) words.push('correo');
  if (has('allergies')) words.push('alergias');
  if (has('paperwork')) words.push('papeleo');
  if (has('assessments')) words.push('valoraciones');
  return words.length || has('accompaniment') ? say(words) : null;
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
