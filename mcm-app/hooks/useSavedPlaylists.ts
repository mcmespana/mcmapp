/** Las playlists guardadas en este móvil (`services/savedPlaylists.ts`). */
import { useEffect, useSyncExternalStore } from 'react';
import {
  getSavedPlaylists,
  loadSavedPlaylists,
  subscribeSavedPlaylists,
  type SavedPlaylistsState,
} from '@/services/savedPlaylists';

export function useSavedPlaylists(): SavedPlaylistsState {
  const state = useSyncExternalStore(
    subscribeSavedPlaylists,
    getSavedPlaylists,
    getSavedPlaylists,
  );
  useEffect(() => {
    // El fallo ya lo registra el servicio.
    loadSavedPlaylists().catch(() => {});
  }, []);
  return state;
}
