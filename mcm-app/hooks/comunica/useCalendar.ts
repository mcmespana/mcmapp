// El calendario (plan 16): `['calendar', pid]`, guardado en el móvil (actividades, fechas y marcas; ni documento, ni dirección, ni correo) para abrir rápido.
// Apuntarse (plan 14) lo invalida. La sesión se lee del calendario guardado y, si no está, del servidor (que exige inscripción activa a su evento).

import { getComunicaApi } from '@/services/comunica';
import { STALE, useAreaQuery } from './useAreaQuery';

export const calendarKey = (pid: string) => ['calendar', pid] as const;

export function useCalendar(pid: string | null | undefined, enabled = true) {
  return useAreaQuery({
    key: [...calendarKey(pid ?? '')],
    route: 'profileCalendar',
    fetch: () => getComunicaApi().getProfileCalendar(pid!),
    staleTime: STALE.state,
    enabled: enabled && !!pid,
    retry: false,
  });
}

export function useSessionDetail(pid: string | null | undefined, id: string) {
  // Lo guardado, sin pedirlo.
  const calendar = useCalendar(pid, false).data;
  const q = useAreaQuery({
    key: [...calendarKey(pid ?? ''), 'session', id],
    route: 'profileSession',
    fetch: () => getComunicaApi().getProfileSession(pid!, id),
    staleTime: STALE.state,
    enabled: !!pid && !!id,
    retry: false,
  });
  // Mientras llega y si falla, la sesión del calendario guardado. No con `placeholderData`: TanStack lo quita en cuanto la lectura falla.
  const s = calendar?.sessions.find((x) => x.id === id);
  const session = q.data?.session ?? (s ? { ...s, description: null } : null);
  return { session, error: q.error, refetch: q.refetch };
}
