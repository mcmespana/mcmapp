/**
 * Lo puro de `cacheCalendarIcs`, sin Firebase, para poder probarlo desde la
 * suite de la app (`__tests__/functionsCalendarFeed.test.ts`).
 */

/**
 * ¿Es de verdad un calendario? Un 200 con una página HTML (login, error,
 * «demasiadas peticiones») se leía como un ICS sin eventos y vaciaba el
 * calendario para todo el mundo. Lanza, y así cuenta como feed caído: se
 * conserva lo que ya hubiera cacheado.
 */
export function assertIcs(text: string): void {
  if (!/BEGIN:VCALENDAR/i.test(text)) {
    throw new Error('La respuesta no es un calendario ICS');
  }
}

/**
 * El contenido como texto estable para el hash: Realtime Database devuelve las
 * claves en orden alfabético, así que lo reutilizado de un feed caído no salía
 * igual que recién parseado y `updatedAt` cambiaba sin que cambiara nada.
 */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : v,
  );
}
