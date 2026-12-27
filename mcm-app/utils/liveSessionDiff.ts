/**
 * Los latidos de quien sigue un directo. Cada móvil que sigue apunta
 * `presence/<id>/at` cada 30 s en el nodo de la sesión, que escuchan todos:
 * con 40 personas llega una sesión «nueva» más de una vez por segundo, igual
 * que la anterior salvo esa hora, y se repintaba el directo entero.
 *
 * Aquí se decide si lo que llega es solo un latido: entonces se deja la sesión
 * que ya había (el mismo objeto, no se repinta nada) y las horas se ponen al
 * día como mucho cada `BEAT_APPLY_MS`. Cualquier otro cambio —la canción, un
 * aviso, alguien que entra o sale— pasa al momento.
 *
 * Zona espejo: igual en MCM App y en MCM Cantoral.
 */

/**
 * Cada cuánto se aplican, como mucho, los cambios que solo son latidos. A
 * quien no late en 60 s se le deja de contar (`presenceSummary`) y se late
 * cada 30: sumado esto, queda margen.
 */
export const BEAT_APPLY_MS = 15_000;

/** La sesión como texto, sin las horas de los latidos. */
function withoutBeats(session: object): string {
  const { presence, ...rest } = session as {
    presence?: Record<string, { at?: number } | null>;
  };
  const who = Object.entries(presence ?? {}).map(([id, p]) => [
    id,
    { ...p, at: 0 },
  ]);
  return JSON.stringify([rest, who]);
}

/** ¿Es `next` la misma sesión que `prev`, salvo la hora de los latidos? */
export function onlyBeats(prev: object | null, next: object | null): boolean {
  if (!prev || !next) return false;
  return withoutBeats(prev) === withoutBeats(next);
}
