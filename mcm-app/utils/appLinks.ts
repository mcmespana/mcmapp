/**
 * Enlaces a la PROPIA app escritos como URL: `https://mcm.expo.app/playlist?p=3751`
 * o `mcmapp://playlist?p=3751`.
 *
 * Aparecen donde solo cabe una URL web: el botón «externo» de una notificación
 * del panel (que no deja poner `/playlist?…` como ruta interna) o un
 * `[url=…]`/`[btn-primary=…]` de los materiales (el BBCode solo acepta
 * `https://`). Si se abren con `Linking.openURL`, el sistema decide: en iOS un
 * universal link del propio dominio abierto desde la propia app puede acabar
 * en Safari, en la versión web. Con esto se navega dentro de la app, por la
 * misma ruta que el deep link (`app/playlist.tsx`, `app/coro.tsx`…).
 */

const APP_HOSTS = ['mcm.expo.app', 'www.mcm.expo.app'];

/**
 * Devuelve la ruta interna (`/playlist?p=3751`) si `url` es un enlace a la
 * app, o `null` si es de cualquier otro sitio.
 */
export function internalPathFromAppUrl(url: string): string | null {
  const raw = (url ?? '').trim();
  if (!raw) return null;

  // Esquema propio: `mcmapp://playlist?p=1` → host «playlist», ruta vacía.
  const scheme = /^mcmapp:\/\/(.*)$/i.exec(raw);
  if (scheme) {
    const rest = scheme[1].replace(/^\/+/, '');
    return '/' + rest;
  }

  const web = /^https?:\/\/([^/?#]+)([^#]*)/i.exec(raw);
  if (!web) return null;
  const host = web[1].toLowerCase();
  if (!APP_HOSTS.includes(host)) return null;
  const pathAndQuery = web[2] || '/';
  return pathAndQuery.startsWith('/') ? pathAndQuery : '/' + pathAndQuery;
}
