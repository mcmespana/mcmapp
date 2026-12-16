/**
 * Lógica pura de la rueda de emociones (Contigo, después de rezar).
 *
 * Lo que se guarda de cada día:
 *   · `prayerFeelings`: hasta tres ids de palabras de la rueda, la primera es
 *     la principal. Un id es la palabra sin tildes ni «/a», en minúsculas y
 *     con guiones (`agradecimiento`, `cercania-de-dios`, `sorprendido`); si se
 *     elige una familia entera, su id (`joy`, `calm`…).
 *   · `prayerEmotion`: la familia de la principal. Es el campo de siempre: con
 *     él siguen funcionando el color del calendario, el «Tu mes» de la portada
 *     y las versiones de la app que solo conocían las cinco emociones.
 *
 * Los ids salen de la palabra, así que **cambiar una palabra de la rueda
 * cambia su id**: lo ya guardado con la vieja deja de encontrarse y cae a su
 * familia (`prayerEmotion`). Si se renombra algo, añade el id viejo a
 * `RENAMED_IDS`.
 */
import {
  EMOTION_WHEEL,
  type EmotionFamilyId,
  type WheelFamily,
  type WheelNode,
} from '@/constants/emotionWheel';

/** Cuántas palabras se pueden quedar de un rato de oración. */
export const MAX_FEELINGS = 3;

export interface Feeling {
  id: string;
  word: string;
  def: string;
  family: EmotionFamilyId;
  /** 1 = familia, 2 = emoción, 3 = matiz. */
  level: 1 | 2 | 3;
  /** Id de la palabra de arriba (null en las familias). */
  parent: string | null;
  /** Ids de los matices (vacío en el tercer nivel). */
  children: string[];
  /** Texto normalizado en el que se busca: la palabra y sus claves. */
  haystack: string[];
}

/** Ids viejos → nuevos, para no perder lo guardado si se renombra algo. */
const RENAMED_IDS: Record<string, string> = {
  abstinencia: 'evitacion',
  locura: 'descontrol',
};

/** Minúsculas, sin tildes, diéresis ni eñes: «acompanado» encuentra «acompañado». */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/** `Enérgico/a` → `energico`; `Cercanía de Dios` → `cercania-de-dios`. */
export function feelingIdFor(word: string): string {
  return normalizeForSearch(word.replace(/\/a$/, ''))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildIndex(families: readonly WheelFamily[]) {
  const byId = new Map<string, Feeling>();
  const add = (
    node: WheelNode,
    id: string,
    family: EmotionFamilyId,
    level: 1 | 2 | 3,
    parent: string | null,
  ) => {
    const children = (node.children ?? []).map((c) => feelingIdFor(c.word));
    if (byId.has(id)) throw new Error(`emotionWheel: id repetido «${id}»`);
    byId.set(id, {
      id,
      word: node.word,
      def: node.def,
      family,
      level,
      parent,
      children,
      haystack: [
        normalizeForSearch(node.word),
        ...node.keys.split(/\s+/).filter(Boolean).map(normalizeForSearch),
      ],
    });
    (node.children ?? []).forEach((c, i) =>
      add(c, children[i], family, (level + 1) as 2 | 3, id),
    );
  };
  for (const fam of families) add(fam, fam.id, fam.id, 1, null);
  return byId;
}

const FEELINGS = buildIndex(EMOTION_WHEEL);

export const EMOTION_FAMILY_IDS: readonly EmotionFamilyId[] = EMOTION_WHEEL.map(
  (f) => f.id,
);

export function getFeeling(id: string): Feeling | null {
  return FEELINGS.get(RENAMED_IDS[id] ?? id) ?? null;
}

export function allFeelings(): Feeling[] {
  return [...FEELINGS.values()];
}

export function isEmotionFamily(id: string): id is EmotionFamilyId {
  return (EMOTION_FAMILY_IDS as readonly string[]).includes(id);
}

/** «Calma · Agradecimiento», para los resultados del buscador. */
export function feelingPath(id: string): string {
  const parts: string[] = [];
  let cur = getFeeling(id);
  while (cur) {
    parts.unshift(cur.word);
    cur = cur.parent ? getFeeling(cur.parent) : null;
  }
  return parts.join(' · ');
}

/**
 * Busca en las tres capas. Primero lo que EMPIEZA por lo escrito (en la
 * palabra y luego en las claves), después lo que lo contiene; dentro de cada
 * grupo, las palabras más generales antes. «agrade» → Agradecimiento.
 */
export function searchFeelings(query: string, limit = 8): Feeling[] {
  const q = normalizeForSearch(query);
  if (q.length < 2) return [];
  const scored: { f: Feeling; score: number }[] = [];
  for (const f of FEELINGS.values()) {
    const [word, ...keys] = f.haystack;
    let score = -1;
    if (word === q) score = 0;
    else if (word.startsWith(q)) score = 1;
    else if (keys.some((k) => k === q || k.startsWith(q))) score = 2;
    else if (word.includes(q)) score = 3;
    else if (keys.some((k) => k.includes(q))) score = 4;
    if (score >= 0) scored.push({ f, score: score * 10 + f.level });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.f.word.localeCompare(b.f.word))
    .slice(0, limit)
    .map((s) => s.f);
}

/** Añade una palabra al final (si cabe y no estaba). */
export function addFeeling(list: readonly string[], id: string): string[] {
  if (list.includes(id) || list.length >= MAX_FEELINGS) return [...list];
  return [...list, id];
}

export function removeFeeling(list: readonly string[], id: string): string[] {
  return list.filter((x) => x !== id);
}

/** Pasa una palabra a ser la principal (la primera). */
export function makePrincipal(list: readonly string[], id: string): string[] {
  if (!list.includes(id)) return [...list];
  return [id, ...list.filter((x) => x !== id)];
}

/** La familia de la principal: lo que se guarda en `prayerEmotion`. */
export function principalFamily(
  list: readonly string[],
): EmotionFamilyId | null {
  const first = list.length ? getFeeling(list[0]) : null;
  return first ? first.family : null;
}

/**
 * Lo elegido un día, a partir de lo guardado: las palabras que se reconocen
 * o, en un registro de antes de la rueda, su emoción de siempre.
 */
export function feelingsFromRecord(
  rec:
    | { prayerFeelings?: readonly string[]; prayerEmotion?: string }
    | null
    | undefined,
): string[] {
  // Firebase puede devolver una lista como objeto ({0: …, 1: …}).
  const raw = rec?.prayerFeelings as unknown;
  const stored: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw)
      : [];
  const known = stored
    .filter((id): id is string => typeof id === 'string')
    .map((id) => getFeeling(id)?.id)
    .filter((id): id is string => !!id);
  const unique = [...new Set(known)].slice(0, MAX_FEELINGS);
  if (unique.length) return unique;
  return rec?.prayerEmotion && isEmotionFamily(rec.prayerEmotion)
    ? [rec.prayerEmotion]
    : [];
}

/** Las emociones (segundo nivel) de una familia, en el orden de la rueda. */
export function familyChildren(family: EmotionFamilyId): Feeling[] {
  return (getFeeling(family)?.children ?? [])
    .map((id) => getFeeling(id))
    .filter((f): f is Feeling => !!f);
}
