/**
 * Lo que manda la gente sobre las canciones: un fallo, una que falta, y el
 * aviso que da la app sola si una no se puede leer. ZONA ESPEJO: el mismo
 * fichero en MCM App y en MCM Cantoral.
 *
 * Va al Buzón del editor (`POST /api/avisos`, `mcmapp-cantoral/scripts/admin/
 * server.py`), que lo deja también en `songs/fallitos` y `songs/solicitudes`.
 * Si la web no contesta se escribe allí, y el editor lo recoge al abrirlo. La
 * clave es la misma por los dos caminos: aunque llegue por los dos, es uno.
 */
import { newPushKey, pushWithRetry } from '@/services/firebaseWrites';
import { webChoirs, webFirst } from '@/utils/webChoirs';

export type ReportPath =
  | 'solicitudes'
  | 'fallitos'
  | `fallitos/${string}/${string}`;

/** `sinPrisa`: nadie está esperando, y sin conexión puede llegar más tarde. */
export async function sendSongReport(
  path: ReportPath,
  data: Record<string, unknown>,
  { sinPrisa = false }: { sinPrisa?: boolean } = {},
): Promise<void> {
  const key = newPushKey(`songs/${path}`);
  await webFirst<unknown>(
    () => webChoirs('POST', '/avisos', { ruta: `${path}/${key}`, datos: data }),
    () => pushWithRetry(`songs/${path}`, data, { key, sinPrisa }),
    { write: !sinPrisa },
  );
}
