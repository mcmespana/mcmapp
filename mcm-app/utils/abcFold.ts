/** Partituras plegables y qué instrumentos salen abiertos. */
export interface AbcFold {
  open: readonly string[];
}

/**
 * Clave del instrumento de una partitura para recordar si se abre: su
 * etiqueta (ya escapada) en minúsculas, codificada para ir en un atributo
 * y volver igual desde el documento. Sin etiqueta, `''`.
 */
export function abcFoldKey(label: string | null): string {
  return label ? encodeURIComponent(label.trim().toLowerCase()) : '';
}
