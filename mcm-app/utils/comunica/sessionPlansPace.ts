// utils/comunica/sessionPlansPace.ts
//
// Cada cuánto pide `ComunicaBackground` «mis sesiones del sábado»
// (`GET /v1/me/session-plans`). Antes iba en cada vuelta a primer plano de
// cualquier persona de equipo, abriera o no Comunica: muchas llamadas al
// servidor para algo que cambia poco. Ahora, como mucho cada 15 min; un aviso
// de sesión (`session_plan`) la pide ya, y al arrancar la app también.

export const SESSION_PLANS_EVERY_MS = 15 * 60_000;

export interface PlansPace {
  personId: string;
  at: number;
}

/** ¿Toca pedirlas? Otra persona, un aviso o pasado el rato: sí. */
export function plansDue(
  last: PlansPace | null,
  personId: string,
  now: number,
  forced: boolean,
): boolean {
  if (forced || !last || last.personId !== personId) return true;
  return now < last.at || now - last.at >= SESSION_PLANS_EVERY_MS;
}
