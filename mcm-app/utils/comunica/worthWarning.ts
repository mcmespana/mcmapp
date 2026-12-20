/**
 * ¿Merece un `logger.warn` (una issue de Sentry) este fallo de Comunica en
 * una pantalla? NO cuando:
 *
 * - es la red o el plazo (`network`): es el entorno, y el plazo agotado ya va
 *   a los «Logs» desde el cliente (`[comunica] lento`);
 * - la sesión cambió o caducó (`unauthenticated`): se vuelve a entrar;
 * - es un 403 o un 5xx: el cliente ya abre su issue por ruta
 *   (`[comunica] 403 …`, `[comunica] el servidor falla …`).
 *
 * Antes cada pantalla repetía esos mismos avisos con su propio título
 * (Sentry MCMAPP-2W, -2Y, -46 «sesiones del sábado», -36 «mandar la
 * sesión»). Puro: `__tests__/comunicaWorthWarning.test.ts`.
 */
import { isComunicaApiError } from '@/services/comunica/client';

export function worthWarning(e: unknown): boolean {
  if (!isComunicaApiError(e)) return true;
  if (e.code === 'network' || e.code === 'unauthenticated') return false;
  if (e.code === 'forbidden' || e.status >= 500) return false;
  return true;
}
