/**
 * Abrir una hoja nativa con un reintento. iOS a veces no tiene aún quién la
 * presente (al arrancar, al volver a la app o con otra hoja yéndose):
 * «No presenting view controller found» (Sentry MCMAPP-48, 19/12/2026). Se
 * reintenta una vez un poco después; si tampoco, `onGiveUp` (el padre la da
 * por cerrada y se puede volver a tocar, en vez de quedarse «abierta» sin
 * verse).
 *
 * Es la misma pieza que `components/sheet/presentWithRetry.ts` de MCM
 * Cantoral. Puro (sin React) para probarlo: `__tests__/presentWithRetry.test.ts`.
 * Devuelve con qué cancelar el reintento.
 */
export const PRESENT_RETRY_MS = 350;

export function presentWithRetry(o: {
  present: () => Promise<unknown>;
  /** ¿Sigue queriéndose abierta? (si no, no se reintenta). */
  wanted: () => boolean;
  onGiveUp: (e: unknown) => void;
  /**
   * Falló la primera vez y ya no se reintenta porque no se quiere (se
   * canceló o se cerró antes): no llegó a abrirse.
   */
  onDropped?: () => void;
  delayMs?: number;
}): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;
  o.present().catch(() => {
    if (cancelled) return;
    timer = setTimeout(() => {
      timer = null;
      if (cancelled) return;
      if (!o.wanted()) return o.onDropped?.();
      o.present().catch((e: unknown) => {
        if (!cancelled) o.onGiveUp(e);
      });
    }, o.delayMs ?? PRESENT_RETRY_MS);
  });
  return () => {
    cancelled = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
      o.onDropped?.();
    }
  };
}
