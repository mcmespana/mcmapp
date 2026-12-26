// Lo que comparan los buscadores del área: sin acentos y en minúsculas
// («lucia» encuentra «Lucía»). Uno solo para todas las listas.

export const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Por palabras sueltas, en cualquier orden y a trozos: «lu gar» encuentra a
 * «Lucía García», y nombre + segundo apellido, a quien lo lleve. `haystack`
 * llega ya con `fold`.
 */
export function matchesQuery(haystack: string, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return words.every((w) => haystack.includes(w));
}
