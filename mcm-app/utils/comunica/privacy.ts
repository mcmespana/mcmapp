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

/** La misma frase para todo: no detalla qué falta (decisión del propietario). */
export const HIDDEN_TEXT = 'No se muestran algunos datos por privacidad';

const PARTICIPANT_BLOCKS = [
  'phones',
  'mail',
  ...HEALTH,
  'address',
  'document',
  'consents',
  'notices',
];
const MONITOR_BLOCKS = [
  'phones',
  'mail',
  'allergies',
  'paperwork',
  'assessments',
  'accompaniment',
];

/** La frase si a la ficha de un participante le falta algo; si no, null. */
export const hiddenParticipantText = (hidden: HiddenList): string | null =>
  anyOf(hidden, PARTICIPANT_BLOCKS) ? HIDDEN_TEXT : null;

/** Lo mismo sobre un monitor/a (su ficha o su tarjeta). */
export const hiddenMonitorText = (hidden: HiddenList): string | null =>
  anyOf(hidden, MONITOR_BLOCKS) ? HIDDEN_TEXT : null;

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
