// hooks/comunica/useAreaQuery.ts
//
// Toda lectura del área pasa por aquí (plan 01 §2): TanStack Query sobre el
// cliente de `services/comunica/`, con la clave siempre bajo `['comunica', …]`,
// lo guardado pintado al instante y el refresco por detrás.
//
// Qué se guarda en el móvil lo dice el CONTRATO: con `route`, el `persist` de
// `ROUTES` (la salud y los datos personales, `false`). `ComunicaAreaProvider`
// solo guarda las consultas con `meta.persist === true` y, además, nunca las
// de salud ni datos personales. Sin `route`, se guarda salvo `persist: false`.

import { useSyncExternalStore } from 'react';
import { useQuery, type Query, type QueryKey } from '@tanstack/react-query';
import { isComunicaApiError } from '@/services/comunica/client';
import { ROUTES, type RouteName } from '@/services/comunica/contract';
import {
  getWorkingDelegation,
  subscribeWorkingDelegation,
  TEAM_BLOCKS,
} from '@/services/comunica/delegation';

export const STALE = {
  /** Estructura: grupos, personas. */
  structure: 12 * 60 * 60_000,
  /**
   * Quién eres y qué grupos llevas: al abrir la app se aprovecha lo guardado
   * si es de hace menos de una hora (un papel o un grupo nuevos no pueden
   * tardar medio día en verse).
   */
  identity: 60 * 60_000,
  /** Estado: listas, hoy. */
  state: 5 * 60_000,
  /**
   * Lo que cambia por fuera y se vuelve a pedir al entrar (fichas con salud,
   * datos personales, documentos…): 30 s. Con 0, cada montaje y cada vuelta
   * a la app era otra petición al servidor.
   */
  fresh: 30_000,
} as const;

/**
 * ¿Reintentar? Solo lo que tiene sentido (red, CRM caído); un 403 o una
 * forma rota no se arreglan insistiendo. El servidor caído o saturado (5xx,
 * `crm_unavailable`) se reintenta UNA vez y con calma (`areaRetryDelay`): dos
 * reintentos inmediatos por consulta eran una docena de llamadas en la
 * portada con un 503. Apagado a propósito (`switched_off`), ninguna.
 */
export function areaRetry(count: number, error: unknown): boolean {
  if (!isComunicaApiError(error) || !error.retryable) return false;
  if (error.reason === 'switched_off') return false;
  return error.code === 'network' ? count < 2 : count < 1;
}

/** La espera antes de reintentar: lo que diga el servidor o, si no, 5 s, 10 s… (tope 30 s). La red, como siempre. */
export function areaRetryDelay(count: number, error: unknown): number {
  if (isComunicaApiError(error) && error.code !== 'network') {
    const asked = (error.retryAfter ?? 0) * 1000;
    return Math.min(Math.max(asked, 5_000 * 2 ** count), 30_000);
  }
  return Math.min(1_000 * 2 ** count, 30_000);
}

/** Tras un 403, cuánto se deja de volver a pedir por la cuenta de la app. */
export const FORBIDDEN_REST_MS = STALE.state;

/**
 * ¿Lo acaba de denegar el servidor? Una consulta que falla nunca tiene datos y
 * para TanStack siempre está caducada: volvía a salir con cada pantalla que se
 * montaba y cada vuelta a la app, decenas de 403 iguales de una misma persona.
 * Pasado un rato se vuelve a pedir, por si le cambian el papel; deslizar
 * para refrescar y «Reintentar» preguntan siempre.
 */
export function restsAfterForbidden(
  q: Pick<Query<never, Error>, 'state'>,
  now = Date.now(),
): boolean {
  const { status, error, errorUpdatedAt } = q.state;
  return (
    status === 'error' &&
    isComunicaApiError(error) &&
    error.code === 'forbidden' &&
    now - errorUpdatedAt < FORBIDDEN_REST_MS
  );
}

interface Options<T> {
  /** Sin el prefijo: `['pasar-lista', 'groups']`. */
  key: QueryKey;
  fetch: () => Promise<T>;
  /** La ruta del contrato que se lee: de ahí sale si se guarda. */
  route?: RouteName;
  /** Solo para apagar el guardado (nunca enciende lo que `route` no deja). */
  persist?: boolean;
  staleTime?: number;
  enabled?: boolean;
  /** Cuánto se queda en memoria sin nadie mirando (la salud: 1 min). */
  gcTime?: number;
  /** Lo que se enseña mientras llega (los chavales de `people` en un grupo). */
  placeholderData?: () => T | undefined;
  /** Reintentar o no (lo que solo vale con conexión, no). */
  retry?: boolean;
}

/**
 * La clave de una consulta del área. Las de equipo llevan la delegación de
 * trabajo si no es la de la ficha (`['comunica', 'd:<id>', …]`, plan 17):
 * cambiar de delegación no mezcla cachés ni enseña un instante lo de la otra.
 */
export const areaKeyIn = (key: QueryKey, d: string | null): QueryKey =>
  d && typeof key[0] === 'string' && TEAM_BLOCKS.includes(key[0])
    ? ['comunica', `d:${d}`, ...key]
    : ['comunica', ...key];

/**
 * La de ahora. ⚠️ En el cuerpo de un componente, NO: el compilador de React
 * la cree pura y guarda el resultado aunque cambie la delegación (pasó: la
 * portada se quedaba en la de antes). Ahí, `areaKeyIn(key, useWorkingDelegation())`.
 * En callbacks y efectos (`setQueryData`, `invalidateQueries`), sí.
 */
export const areaKey = (key: QueryKey): QueryKey =>
  areaKeyIn(key, getWorkingDelegation());

/** La delegación de trabajo, para repintar al cambiarla. */
export function useWorkingDelegation(): string | null {
  return useSyncExternalStore(
    subscribeWorkingDelegation,
    getWorkingDelegation,
    getWorkingDelegation,
  );
}

export function useAreaQuery<T extends { generatedAt: string }>({
  key,
  fetch,
  route,
  persist = true,
  staleTime = STALE.state,
  enabled = true,
  gcTime,
  placeholderData,
  retry = true,
}: Options<T>) {
  // Al cambiar de delegación, la clave cambia y se repinta con la otra caché.
  const delegation = useWorkingDelegation();
  const query = useQuery<T, Error, T>({
    queryKey: areaKeyIn(key, delegation),
    queryFn: fetch,
    staleTime,
    enabled,
    meta: { persist: persist && (route ? ROUTES[route].persist : true) },
    gcTime,
    // `T` es siempre un objeto (una respuesta), nunca una función: el guarda
    // de tipos de TanStack no lo puede saber con un genérico.
    placeholderData: placeholderData as never,
    retry: (count, error) => retry && areaRetry(count, error),
    retryDelay: areaRetryDelay,
    retryOnMount: (q) => !restsAfterForbidden(q as never),
    refetchOnMount: (q) => !restsAfterForbidden(q as never),
    refetchOnWindowFocus: (q) => !restsAfterForbidden(q as never),
    refetchOnReconnect: (q) => !restsAfterForbidden(q as never),
  });
  return { ...query, generatedAt: query.data?.generatedAt ?? null };
}
