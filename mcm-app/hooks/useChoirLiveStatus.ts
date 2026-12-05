/**
 * ¿Está mi coro en directo ahora mismo? (y quién dirige).
 *
 * Para marcarlo «En directo» en la cabecera del cantoral y en la hoja del
 * coro: entrar es darle a tu coro y, si alguien dirige, seguirle. Escucha en
 * tiempo real (`subscribeChoirLiveStatus`) y se apaga sola al caducar la
 * sesión aunque nadie la cierre.
 */
import { useEffect, useState } from 'react';
import {
  subscribeChoirLiveStatus,
  type ChoirLiveStatus,
} from '@/services/choirSessionService';
import { logger } from '@/utils/logger';

export function useChoirLiveStatus(
  choirId: string | null | undefined,
): ChoirLiveStatus | null {
  const [status, setStatus] = useState<{
    id: string;
    value: ChoirLiveStatus | null;
  } | null>(null);

  useEffect(() => {
    if (!choirId) return;
    let off = () => {};
    try {
      off = subscribeChoirLiveStatus(choirId, (value) =>
        setStatus({ id: choirId, value }),
      );
    } catch (e) {
      logger.warn('[coro] no se ha podido vigilar el directo', e);
    }
    return () => off();
  }, [choirId]);

  const value = status && status.id === choirId ? status.value : null;

  // Caduca sola: a la hora de `expiresAt` deja de contar como en directo.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!value) return;
    const ms = value.expiresAt - Date.now();
    if (ms <= 0) return;
    const t = setTimeout(() => setTick((n) => n + 1), ms + 1000);
    return () => clearTimeout(t);
  }, [value]);

  return value && value.expiresAt > Date.now() ? value : null;
}
