/**
 * Lógica pura del examen del día (`app/(tabs)/contigo/revision.tsx`).
 *
 * Vive aparte para poder probarla sin montar la pantalla: qué cuenta como
 * «algo escrito», qué se guarda del segundo paso (revisar, pedir perdón o las
 * dos cosas), cómo se arrastra el texto al cambiar de Lista a Texto libre y
 * cuánto mide cada punto del indicador de pasos.
 */

export type RevisionMode = 'list' | 'free';

/**
 * Qué se hace después de agradecer (se pidió el 13/12/2026): revisar lo que no
 * ha ido bien, pedir perdón, o las dos cosas (en ese orden: primero se mira y
 * después se pide perdón). De serie, revisar: lo que había antes.
 */
export type RevisionFocus = 'revisar' | 'perdon' | 'ambos';

export const REVISION_FOCUS_IDS: readonly RevisionFocus[] = [
  'revisar',
  'perdon',
  'ambos',
];

/** Lo que se queda en AsyncStorage para la próxima vez (`@contigo_revision_focus`). */
export const REVISION_FOCUS_KEY = '@contigo_revision_focus';

export function normalizeFocus(raw: unknown): RevisionFocus {
  return (REVISION_FOCUS_IDS as readonly unknown[]).includes(raw)
    ? (raw as RevisionFocus)
    : 'revisar';
}

export const focusRevisa = (f: RevisionFocus) => f !== 'perdon';
export const focusPerdon = (f: RevisionFocus) => f !== 'revisar';

/** El nombre del segundo paso según lo elegido. */
export function focusStepName(f: RevisionFocus): string {
  if (f === 'perdon') return 'Pedir perdón';
  if (f === 'ambos') return 'Revisar y pedir perdón';
  return 'Revisar';
}

/**
 * Los textos del segundo paso que se guardan: solo los de lo elegido (como con
 * Lista / Texto libre, lo que no se ve no se guarda).
 */
export function secondStepToSave(
  focus: RevisionFocus,
  revText: string,
  perdonText: string,
): { revision: string; perdon: string } {
  return {
    revision: focusRevisa(focus) ? revText : '',
    perdon: focusPerdon(focus) ? perdonText : '',
  };
}

/** Mínimo de casillas que enseña el modo lista. */
export const MIN_LIST_ITEMS = 3;

export interface RevisionForm {
  mode: RevisionMode;
  items: string[];
  singleGrat: string;
  revText: string;
  /** Sin él, como antes: solo cuenta la revisión. */
  focus?: RevisionFocus;
  perdonText?: string;
}

/**
 * El agradecimiento que se guarda: solo el del modo activo, sin espacios y sin
 * huecos. En modo libre es UN texto (o ninguno, nunca `['']`).
 */
export function gratefulItemsToSave(
  mode: RevisionMode,
  items: string[],
  singleGrat: string,
): string[] {
  if (mode === 'list') return items.map((g) => g.trim()).filter(Boolean);
  const single = singleGrat.trim();
  return single ? [single] : [];
}

/**
 * ¿Hay algo que guardar? Un día en blanco no cuenta como examen hecho: sumaba a
 * la racha y al calendario y lanzaba la celebración sin haber escrito nada.
 * Basta con una cosa escrita en cualquiera de los dos pasos (del segundo,
 * solo lo que se ve según lo elegido).
 */
export function revisionHasContent({
  mode,
  items,
  singleGrat,
  revText,
  focus = 'revisar',
  perdonText = '',
}: RevisionForm): boolean {
  const second = secondStepToSave(focus, revText, perdonText);
  return (
    gratefulItemsToSave(mode, items, singleGrat).length > 0 ||
    second.revision.trim().length > 0 ||
    second.perdon.trim().length > 0
  );
}

/** Rellena con casillas vacías hasta el mínimo del modo lista. */
export function padListItems(items: string[]): string[] {
  return items.length >= MIN_LIST_ITEMS
    ? items
    : [...items, ...Array(MIN_LIST_ITEMS - items.length).fill('')];
}

/**
 * Al cambiar de modo el texto viaja con la persona. Al guardar solo se
 * persiste el modo activo, así que sin esto lo escrito en Lista se perdía en
 * silencio al pasar a Texto libre (y al revés).
 *
 * Nunca pisa lo que ya hubiera en el modo de destino: solo rellena si estaba
 * vacío. De lista a libre, una casilla por línea; de libre a lista, una línea
 * por casilla.
 */
export function carryGratefulText(
  to: RevisionMode,
  items: string[],
  singleGrat: string,
): { items: string[]; singleGrat: string } {
  if (to === 'free') {
    if (singleGrat.trim()) return { items, singleGrat };
    const joined = items
      .map((g) => g.trim())
      .filter(Boolean)
      .join('\n');
    return { items, singleGrat: joined };
  }
  if (items.some((g) => g.trim())) return { items, singleGrat };
  const lines = singleGrat
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return { items: padListItems(lines), singleGrat };
}

/**
 * Ancho de cada punto del indicador de pasos: el actual se alarga, los
 * pasados quedan medianos y los que faltan, pequeños.
 */
export function stepDotWidth(index: number, current: number): number {
  if (index === current) return 26;
  return index < current ? 12 : 7;
}
