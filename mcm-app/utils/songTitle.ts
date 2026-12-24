/**
 * El título de una canción, siempre legible. La app identifica las canciones
 * por su archivo (`17.noche_de_paz.cho`), y ese nombre no se le enseña a
 * nadie: el 22/12/2026 quien seguía el directo vio «.cho» en todo el
 * repertorio. Lo usa todo lo que pinta o publica un título; la regla la vigila
 * `__tests__/songTitle.test.ts` (nada de `?? filename` en las pantallas).
 */

/** `17.noche_de_paz.cho` → «Noche de paz». */
export function titleFromFilename(filename: string): string {
  const clean = filename
    .replace(/^.*\//, '')
    .replace(/\.(cho|chopro|pro|crd|txt)$/i, '')
    .replace(/^\d+\s*[.)_-]\s*/, '')
    .replace(/[_\s]+/g, ' ')
    .trim();
  return clean ? clean[0].toUpperCase() + clean.slice(1) : 'Canción';
}

/** ¿Esto es el nombre de un archivo y no un título? */
export const isFilename = (s: string): boolean =>
  /\.(cho|chopro|crd)$/i.test(s.trim());

/**
 * El primer título de verdad de los que se dan (el guardado, el del
 * cantoral…); si no hay ninguno, el nombre del archivo puesto en limpio.
 */
export function songTitle(
  filename: string,
  ...candidates: (string | null | undefined)[]
): string {
  for (const c of candidates) {
    const t = c?.trim();
    if (t && !isFilename(t)) return t;
  }
  return titleFromFilename(filename);
}
