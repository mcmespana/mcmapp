/**
 * Fallos de Live Activities que son el sistema haciendo lo que debe, no un
 * fallo de la app (Sentry MCMAPP-3R, -38, -31, diciembre 2026):
 *
 * - «Target is not foreground»: iOS solo deja EMPEZAR una con la app delante;
 *   se intentará otra vez al volver.
 * - «Live Activities are not supported on this device»: iPad, iOS viejo o
 *   apagadas en Ajustes.
 * - «Can't find live activity with id»: la persona la quitó de la pantalla de
 *   bloqueo; se empieza otra.
 *
 * Mira el mensaje y la causa (expo-modules la envuelve: «Calling the 'start'
 * function has failed → Caused by: …»). Puro:
 * `__tests__/liveActivityExpectedErrors.test.ts`.
 */
const EXPECTED = [
  'target is not foreground',
  'not supported on this device',
  "can't find live activity",
  'activities are disabled',
];

export function isExpectedLiveActivityError(err: unknown, depth = 0): boolean {
  if (!err || typeof err !== 'object' || depth > 3) return false;
  const { message, cause } = err as { message?: unknown; cause?: unknown };
  const lower = typeof message === 'string' ? message.toLowerCase() : '';
  if (EXPECTED.some((p) => lower.includes(p))) return true;
  return isExpectedLiveActivityError(cause, depth + 1);
}
