import { useCallback, useEffect, useState } from 'react';
import { claimContigoStorage } from '@/utils/contigoOwner';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchContigoBookmarks,
  syncContigoBookmark,
} from '@/utils/authHelpers';
import {
  loadLocalBookmarks,
  upsertLocalBookmark,
  removeLocalBookmark,
  mergeRemoteBookmarks,
  bookmarkStamp,
  type StoredBookmark,
  type BookmarkHighlights,
  type HighlightSource,
} from '@/utils/contigoBookmarks';
import type { HighlightRange } from '@/utils/highlightRanges';
import type { DailyReadings } from '@/hooks/useDailyReadings';

/**
 * Gestión centralizada de los bookmarks de evangelio de CONTIGO.
 *
 * - Guarda el TEXTO COMPLETO de las lecturas (local + RTDB por usuario) para que
 *   los guardados sobrevivan al borrado a 30 días del nodo global de lecturas.
 * - Hidrata desde RTDB al iniciar sesión (multi-dispositivo / reinstalación).
 * - Soporta subrayados por fuente (evangelio / salmo), que auto-crean bookmark.
 */
export function useReaderBookmarks() {
  const { user: authUser } = useAuth();
  const [bookmarks, setBookmarks] = useState<StoredBookmark[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    const local = await loadLocalBookmarks();
    setBookmarks(local);
    setIsLoading(false);
    return local;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      // Lo de otra cuenta de este móvil se aparta antes de leer.
      if (authUser && !(await claimContigoStorage(authUser.uid))) {
        if (mounted) {
          setBookmarks([]);
          setIsLoading(false);
        }
        return;
      }
      const local = await loadLocalBookmarks();
      if (mounted) {
        setBookmarks(local);
        setIsLoading(false);
      }
      // Hidratar desde RTDB si hay sesión — funde texto completo remoto.
      if (authUser) {
        const remote = await fetchContigoBookmarks(authUser.uid);
        // Con otra cuenta ya dentro, lo de esta no se mezcla con lo suyo.
        if (mounted && remote.length > 0) {
          const merged = await mergeRemoteBookmarks(remote);
          if (mounted) setBookmarks(merged);
          // Lo subrayado sin red no llegó a subir: se sube ahora. Solo de lo
          // que la nube ya tiene; lo que le falta puede haberse quitado en
          // otro móvil.
          const inCloud = new Map(remote.map((r) => [r.date, r]));
          for (const b of merged) {
            const r = inCloud.get(b.date);
            if (r && bookmarkStamp(b) > bookmarkStamp(r)) {
              syncContigoBookmark(authUser.uid, b.date, b);
            }
          }
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [authUser]);

  const getBookmark = useCallback(
    (date: string): StoredBookmark | undefined =>
      bookmarks.find((b) => b.date === date),
    [bookmarks],
  );

  const isBookmarked = useCallback(
    (date: string): boolean => bookmarks.some((b) => b.date === date),
    [bookmarks],
  );

  /** Persiste local + RTDB. */
  const persist = useCallback(
    async (bookmark: StoredBookmark) => {
      const next = await upsertLocalBookmark(bookmark);
      setBookmarks(next);
      if (authUser) syncContigoBookmark(authUser.uid, bookmark.date, bookmark);
    },
    [authUser],
  );

  /** Marca/desmarca un día. Al marcar guarda el texto completo. Devuelve el
   *  nuevo estado (true = ahora guardado). */
  const toggleBookmark = useCallback(
    async (date: string, readings: DailyReadings | null): Promise<boolean> => {
      const existing = getBookmark(date);
      if (existing) {
        const next = await removeLocalBookmark(date);
        setBookmarks(next);
        if (authUser) syncContigoBookmark(authUser.uid, date, null);
        return false;
      }
      await persist({
        date,
        bookmarkedAt: Date.now(),
        readings: readings ?? null,
      });
      return true;
    },
    [getBookmark, persist, authUser],
  );

  const removeBookmark = useCallback(
    async (date: string) => {
      const next = await removeLocalBookmark(date);
      setBookmarks(next);
      if (authUser) syncContigoBookmark(authUser.uid, date, null);
    },
    [authUser],
  );

  /** Fija los subrayados (rangos con color) de una fuente. Auto-crea el
   *  bookmark si no existe (para no perder ni el subrayado ni el texto). */
  const setHighlights = useCallback(
    async (
      date: string,
      source: HighlightSource,
      ranges: HighlightRange[],
      readings: DailyReadings | null,
    ) => {
      const existing = getBookmark(date);
      const prevHighlights: BookmarkHighlights = existing?.highlights ?? {};
      const highlights: BookmarkHighlights = { ...prevHighlights };
      if (ranges.length > 0) highlights[source] = ranges;
      else delete highlights[source];

      await persist({
        date,
        bookmarkedAt: existing?.bookmarkedAt ?? Date.now(),
        updatedAt: Date.now(),
        readings: existing?.readings ?? readings ?? null,
        highlights: Object.keys(highlights).length ? highlights : undefined,
      });
    },
    [getBookmark, persist],
  );

  return {
    bookmarks,
    isLoading,
    getBookmark,
    isBookmarked,
    toggleBookmark,
    removeBookmark,
    setHighlights,
    reload,
  };
}
