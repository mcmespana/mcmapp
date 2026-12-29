/**
 * ¿Este error es solo «el móvil no tiene red»?
 *
 * Sirve para no mandar a Sentry, como si fueran fallos, cosas que pasan cada
 * vez que alguien abre la app en el metro o en modo avión. Ejemplo real
 * (2026-11-08): `getExpoPushTokenAsync` lanzaba `fetch failed:
 * java.net.UnknownHostException: Unable to resolve host "exp.host"`.
 *
 * Mira el mensaje y el `code`, también de la causa (`error.cause`), porque
 * los módulos nativos envuelven el error original. Es puro: se testea en
 * `__tests__/networkErrors.test.ts`.
 */

const OFFLINE_PATTERNS = [
  'unknownhostexception', // Android: no resuelve el DNS
  'unable to resolve host',
  'no address associated with hostname',
  'network request failed', // fetch de React Native
  'networkerror',
  'connectexception', // Android: no conecta
  'sockettimeoutexception',
  'failed to connect to',
  'the internet connection appears to be offline', // iOS (NSURLError -1009)
  'a server with the specified hostname could not be found', // iOS -1003
  'the network connection was lost', // iOS -1005
  'the request timed out', // iOS -1001
  'auth/network-request-failed',
  // iOS los da TRADUCIDOS al idioma del móvil (Sentry MCMAPP-B, -2A, -2C,
  // -2F, -2K: decenas de eventos que no eran fallos).
  'la conexión de red se ha perdido', // es, -1005
  'la conexión a internet parece estar desactivada', // es, -1009
  'se ha agotado el tiempo de espera', // es, -1001
  'no se ha podido encontrar un servidor', // es, -1003
  'la connexió de xarxa s', // ca, -1005 («s’ha perdut», con apóstrofo curvo)
  'la connexió a internet sembla desactivada', // ca, -1009
  'ha esgotat el temps', // ca, -1001 («S’ha esgotat el temps de la sol·licitud»)
  'a tls error caused the secure connection to fail', // iOS -1200 (wifi con portal)
  'error de tls', // es y ca, -1200 (Sentry MCMAPP-4D)
  'software caused connection abort', // Android: se corta el socket
];

const OFFLINE_CODES = new Set([
  'auth/network-request-failed',
  'NSURLErrorDomain-1009',
  'ERR_NETWORK',
]);

function describe(err: unknown): { message: string; code: string } {
  if (!err || typeof err !== 'object') {
    return { message: typeof err === 'string' ? err : '', code: '' };
  }
  const { message, code } = err as { message?: unknown; code?: unknown };
  return {
    message: typeof message === 'string' ? message : '',
    code: typeof code === 'string' ? code : '',
  };
}

/**
 * Un `fetch` con plazo (`AbortSignal.timeout`) o cortado a mano lanza un
 * error con este `name` («TimeoutError: timeout»): para quien lo ve, es lo
 * mismo que no tener red. Igual en MCM Cantoral, que copia este fichero.
 */
const OFFLINE_NAMES = new Set(['TimeoutError', 'AbortError']);

export function isOfflineError(err: unknown, depth = 0): boolean {
  if (!err || depth > 3) return false;
  const name =
    typeof err === 'object' ? (err as { name?: unknown }).name : undefined;
  if (typeof name === 'string' && OFFLINE_NAMES.has(name)) return true;
  const { message, code } = describe(err);
  if (OFFLINE_CODES.has(code)) return true;
  const lower = message.toLowerCase();
  if (OFFLINE_PATTERNS.some((p) => lower.includes(p))) return true;
  const cause =
    typeof err === 'object' ? (err as { cause?: unknown }).cause : undefined;
  return isOfflineError(cause, depth + 1);
}

/**
 * Fallos de servicios de terceros que se arreglan solos y que la app ya
 * reintenta: exp.host caído (5xx), FCM rechazando el registro
 * (`TOO_MANY_REGISTRATIONS`: el móvil tiene demasiadas apps registradas en
 * Google; `SERVICE_NOT_AVAILABLE`), HTTP/2 a medias. Más «sin red».
 */
const TRANSIENT_PATTERNS =
  /TOO_MANY_REGISTRATIONS|SERVICE_NOT_AVAILABLE|AUTHENTICATION_FAILED|PHONE_REGISTRATION_ERROR|received: 5\d\d|SETTINGS preface/i;

export function isTransientError(err: unknown, depth = 0): boolean {
  if (!err || depth > 3) return false;
  if (isOfflineError(err)) return true;
  if (TRANSIENT_PATTERNS.test(describe(err).message)) return true;
  const cause =
    typeof err === 'object' ? (err as { cause?: unknown }).cause : undefined;
  return isTransientError(cause, depth + 1);
}
