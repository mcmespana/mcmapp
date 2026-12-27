/**
 * Avisar de un fallo desde una línea de la hoja (toque largo en una línea): qué falla y cómo
 * llega al Panel, que solo enseña `description` de `songs/fallitos`.
 */

/** Qué falla en una línea. */
export type LineFaultKind = 'acorde' | 'letra' | 'otro';

export const FAULT_LABEL: Record<LineFaultKind, string> = {
  acorde: 'Acorde',
  letra: 'Letra',
  otro: 'Otra cosa',
};

/**
 * La descripción que llega al Panel cuando el fallo viene de una línea: el
 * Panel solo enseña `description`, así que ahí va también qué y dónde
 * («Acorde · en «Alzad las puertas»: es un Sol, no un Do»).
 */
export function lineFaultDescription(
  kind: LineFaultKind,
  lineText: string,
  text: string,
): string {
  const where = lineText.trim() ? ` · en «${lineText.trim()}»` : '';
  const what = text.trim();
  return `${FAULT_LABEL[kind]}${where}${what ? `: ${what}` : ''}`;
}

/** La letra de una línea del ChordPro, sin acordes (para enseñarla). */
export function linePreview(content: string, line: number): string {
  const raw = content.split(/\r?\n/)[line] ?? '';
  return raw.replace(/\[[^\]]*\]/g, '').trim() || raw.trim();
}
