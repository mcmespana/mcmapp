// utils/eventReturnTo.ts
//
// «Volver al evento» tras entrar en Comunica desde la puerta de un evento
// restringido. La puerta (o el acceso, con `?returnTo=`) lo apunta aquí, EN
// MEMORIA, y `EventAccessProvider` lleva allí en cuanto hay sesión, entre por
// donde entre la persona (cuenta de la app, código, DNI o «¿Quién eres?»).
// Solo rutas de evento (`/visitapapa…` o `/mas/…`): `isSafeEventReturnTo`.

import { isSafeEventReturnTo } from '@/utils/eventAccess';

/** Lo apuntado caduca: quien vuelve a Comunica días después no salta solo. */
export const RETURN_TO_TTL_MS = 15 * 60 * 1000;

let pending: { path: string; at: number } | null = null;

/** Apunta a dónde volver. Una ruta que no sea de evento se ignora. */
export function setPendingEventReturnTo(path: unknown, now = Date.now()) {
  if (isSafeEventReturnTo(path)) pending = { path: path.trim(), at: now };
}

/** Devuelve (y olvida) a dónde volver, si sigue valiendo. */
export function takePendingEventReturnTo(now = Date.now()): string | null {
  const p = pending;
  pending = null;
  if (!p || now - p.at > RETURN_TO_TTL_MS || now < p.at) return null;
  return p.path;
}
