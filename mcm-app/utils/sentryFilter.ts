/**
 * Qué llega a Sentry y cómo se agrupa. Puro (sin el SDK) para poder
 * testearlo: `__tests__/sentryFilter.test.ts`. Lo usa `utils/sentry.ts`.
 *
 * La idea: a Sentry solo llegan FALLOS DE LA APP. Lo que es el entorno (sin
 * red, exp.host o FCM con un mal momento) no se manda; lo que hay que ir
 * viendo sin que sea un fallo (el servidor tarda) va a sus «Logs» con
 * `logger.observe`. Criterio completo en `docs/desarrollo/SENTRY.md`.
 */

import { isTransientError } from '@/utils/networkErrors';

/** ¿Alguno de los argumentos de un `logger.warn/error` es ruido? */
export function isNoise(args: unknown[]): boolean {
  return args.some((a) => a instanceof Error && isTransientError(a));
}

/** ¿El texto de una excepción (p. ej. no capturada) es ruido? */
export function isNoiseText(text: string | undefined | null): boolean {
  return !!text && isTransientError(new Error(text));
}

const URL_QUERY = /(https?:\/\/[^\s?#'"]+)\?[^\s#'"]*/gi;
const PATH_QUERY = /(\s\/v\d+\/[^\s?]*)\?[^\s]*/g;

/**
 * Quita la parte `?…` de las URLs. Hay enlaces que llevan datos de personas
 * en la query: el formulario del CRM se abría con nombre, email, teléfono y
 * DNI y, al fallar `Linking.openURL`, todo eso acababa en Sentry (MCMAPP-G).
 */
export function scrubUrls(text: string): string {
  return text.replace(URL_QUERY, '$1?…').replace(PATH_QUERY, '$1?…');
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const LONG_NUMBER = /\b\d{4,}\b/g;

/**
 * La clave con la que se agrupa un mensaje: sin ids, sin números largos y sin
 * query. Así «403 GET /v1/sessions/<id>/groups/<id>/roll» de diez personas es
 * UNA issue, y no una por sesión.
 */
export function groupingKey(text: string): string {
  return scrubUrls(text)
    .replace(UUID, ':id')
    .replace(LONG_NUMBER, ':n')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

/** Aplana los argumentos de un `logger.warn/error` en un mensaje legible. */
export function formatArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ');
}

/** La forma mínima de un evento de Sentry que mira `filterEvent`. */
export interface FilterableEvent {
  message?: string;
  exception?: { values?: { value?: string; type?: string }[] };
  logentry?: { message?: string };
}

/**
 * `beforeSend`: descarta el ruido que llega SIN pasar por el logger (una
 * promesa rechazada sin capturar, por ejemplo) y limpia las URLs. Devuelve
 * `null` para descartar.
 */
export function filterEvent<E extends FilterableEvent>(event: E): E | null {
  const values = event.exception?.values ?? [];
  if (
    values.some(
      (v) =>
        isNoiseText(v.value) ||
        // «TimeoutError: timeout»: el mensaje no lo dice, el tipo sí.
        (!!v.type && isTransientError({ name: v.type, message: v.value })),
    )
  ) {
    return null;
  }
  for (const v of values) if (v.value) v.value = scrubUrls(v.value);
  if (event.message) event.message = scrubUrls(event.message);
  if (event.logentry?.message) {
    event.logentry.message = scrubUrls(event.logentry.message);
  }
  return event;
}
