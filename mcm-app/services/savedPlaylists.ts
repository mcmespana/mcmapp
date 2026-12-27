/**
 * Playlists guardadas en este móvil: varias, con nombre. «Tu selección» sigue
 * siendo la lista con la que se trabaja; aquí se guardan copias para volver a
 * ellas (la boda de Ana, el campamento…). No van a la nube: para eso está el
 * coro, y cada copia recuerda de cuál de la nube venía (`link`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import type { PlaylistLink } from '@/hooks/usePlaylistLink';
import { foldForSearch } from '@/utils/songTags';
import { logger } from '@/utils/logger';
import { shiftAfterRetune } from '@/utils/songRetune';

export const SAVED_PLAYLISTS_KEY = '@mcm_saved_playlists_v1';

export interface SavedPlaylist {
  id: string;
  name: string;
  songs: SelectedSong[];
  link: PlaylistLink | null;
  updatedAt: number;
}

export interface SavedPlaylistsState {
  loaded: boolean;
  /** La más reciente, primero. */
  list: SavedPlaylist[];
  /** La que está puesta en «Tu selección» (para proponer su nombre). */
  openId: string | null;
}

let state: SavedPlaylistsState = { loaded: false, list: [], openId: null };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export const getSavedPlaylists = () => state;

export function subscribeSavedPlaylists(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function set(patch: Partial<SavedPlaylistsState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

async function commit(
  patch: Partial<Pick<SavedPlaylistsState, 'list' | 'openId'>>,
) {
  set(patch);
  await AsyncStorage.setItem(
    SAVED_PLAYLISTS_KEY,
    JSON.stringify({ v: 1, list: state.list, openId: state.openId }),
  );
}

const isPlaylist = (p: any): p is SavedPlaylist =>
  typeof p?.id === 'string' &&
  typeof p?.name === 'string' &&
  Array.isArray(p?.songs);

/** Lee las guardadas. Idempotente: se puede llamar mil veces. */
export function loadSavedPlaylists(): Promise<void> {
  loading ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(SAVED_PLAYLISTS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      set({
        list: Array.isArray(parsed?.list) ? parsed.list.filter(isPlaylist) : [],
        openId: typeof parsed?.openId === 'string' ? parsed.openId : null,
        loaded: true,
      });
    } catch (e) {
      // Sin leerlas no se escribe nada encima: se vuelve a probar luego.
      loading = null;
      logger.error('[playlists] no se han podido leer las guardadas', e);
      throw e;
    }
  })();
  return loading;
}

const sameName = (a: string, b: string) =>
  foldForSearch(a.trim()) === foldForSearch(b.trim());

/** La guardada con ese nombre (sin mirar tildes ni mayúsculas), si la hay. */
export function savedPlaylistNamed(
  list: SavedPlaylist[],
  name: string,
): SavedPlaylist | undefined {
  return list.find((p) => sameName(p.name, name));
}

/** Guarda la lista con un nombre; si ya hay una que se llama así, la cambia. */
export async function saveCurrentPlaylist(
  name: string,
  songs: SelectedSong[],
  link: PlaylistLink | null,
): Promise<{ updated: boolean }> {
  await loadSavedPlaylists();
  const prev = savedPlaylistNamed(state.list, name);
  const now = Date.now();
  const saved: SavedPlaylist = {
    id: prev?.id ?? `${now.toString(36)}-${state.list.length}`,
    name: name.trim(),
    songs,
    link,
    updatedAt: now,
  };
  await commit({
    list: [saved, ...state.list.filter((p) => p.id !== saved.id)],
    openId: saved.id,
  });
  return { updated: !!prev };
}

/** Borra una y devuelve cómo recuperarla. */
export async function deleteSavedPlaylist(
  id: string,
): Promise<() => Promise<void>> {
  await loadSavedPlaylists();
  const index = state.list.findIndex((p) => p.id === id);
  const gone = state.list[index];
  if (!gone) return async () => {};
  const wasOpen = state.openId === id;
  await commit({
    list: state.list.filter((p) => p.id !== id),
    openId: wasOpen ? null : state.openId,
  });
  return async () => {
    if (state.list.some((p) => p.id === id)) return;
    const list = state.list.slice();
    list.splice(index, 0, gone);
    await commit({ list, openId: wasOpen ? id : state.openId });
  };
}

/**
 * Qué guardada está puesta en «Tu selección» (`null`: ninguna). Sin esto, tras
 * importar la del coro se propondría machacar la última que se abrió.
 */
export async function setOpenSavedPlaylist(id: string | null): Promise<void> {
  // Primero leer: sin haber leído, `openId` es null y «ninguna» no se apuntaba.
  await loadSavedPlaylists();
  if (state.openId === id) return;
  await commit({ openId: id });
}

/**
 * El cantoral ha cambiado el tono original de una canción `semitones` arriba:
 * lo que iba en un tono concreto sigue sonando igual y lo que iba en el
 * original pasa al original nuevo.
 */
export async function retuneSavedPlaylists(
  filename: string,
  semitones: number,
): Promise<void> {
  try {
    await loadSavedPlaylists();
    const hit = (s: SelectedSong) => s.filename === filename && !!s.transpose;
    if (!state.list.some((p) => p.songs.some(hit))) return;
    await commit({
      list: state.list.map((p) =>
        p.songs.some(hit)
          ? {
              ...p,
              songs: p.songs.map((s) =>
                hit(s)
                  ? {
                      ...s,
                      transpose: shiftAfterRetune(s.transpose, semitones),
                    }
                  : s,
              ),
            }
          : p,
      ),
    });
  } catch (e) {
    logger.warn('[playlists] ajustar el tono', e);
  }
}

/** Solo para tests. */
export function __resetSavedPlaylistsForTests() {
  state = { loaded: false, list: [], openId: null };
  loading = null;
  listeners.clear();
}
