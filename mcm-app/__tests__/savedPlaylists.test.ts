/** Varias playlists guardadas en el móvil (`services/savedPlaylists.ts`). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  __resetSavedPlaylistsForTests as reset,
  deleteSavedPlaylist,
  getSavedPlaylists,
  loadSavedPlaylists,
  retuneSavedPlaylists,
  saveCurrentPlaylist,
  SAVED_PLAYLISTS_KEY,
  setOpenSavedPlaylist,
} from '@/services/savedPlaylists';

const song = (filename: string, transpose = 0) => ({
  filename,
  transpose,
  order: 0,
  addedAt: 1,
});
const names = () => getSavedPlaylists().list.map((p) => p.name);

beforeEach(async () => {
  reset();
  await AsyncStorage.clear();
});

it('guarda varias, la última primero, y siguen al volver a abrir la app', async () => {
  await saveCurrentPlaylist('Boda de Ana', [song('a.cho')], null);
  await saveCurrentPlaylist('Campamento', [song('b.cho')], null);
  reset();
  await loadSavedPlaylists();
  expect(names()).toEqual(['Campamento', 'Boda de Ana']);
  expect(getSavedPlaylists().list[1].songs).toEqual([song('a.cho')]);
});

it('con el mismo nombre (tildes y mayúsculas aparte), la actualiza', async () => {
  await saveCurrentPlaylist('Adviento', [song('a.cho')], null);
  const r = await saveCurrentPlaylist(' adviénto ', [song('b.cho')], null);
  expect(r.updated).toBe(true);
  expect(getSavedPlaylists().list).toHaveLength(1);
  expect(getSavedPlaylists().list[0].songs[0].filename).toBe('b.cho');
});

it('borrar se puede deshacer, en su sitio', async () => {
  await saveCurrentPlaylist('Uno', [song('a.cho')], null);
  await saveCurrentPlaylist('Dos', [song('b.cho')], null);
  const undo = await deleteSavedPlaylist(getSavedPlaylists().list[1].id);
  expect(names()).toEqual(['Dos']);
  await undo();
  expect(names()).toEqual(['Dos', 'Uno']);
});

it('recuerda cuál está puesta, y deja de hacerlo al traer otra lista', async () => {
  await saveCurrentPlaylist('Uno', [song('a.cho')], null);
  expect(getSavedPlaylists().openId).toBe(getSavedPlaylists().list[0].id);
  await setOpenSavedPlaylist(null);
  reset();
  await loadSavedPlaylists();
  expect(getSavedPlaylists().openId).toBeNull();
});

it('si el cantoral cambia el tono, lo que iba en uno concreto suena igual', async () => {
  await saveCurrentPlaylist('Uno', [song('a.cho', 2)], null);
  await saveCurrentPlaylist('Dos', [song('a.cho')], null);
  await retuneSavedPlaylists('a.cho', 2);
  expect(getSavedPlaylists().list.map((p) => p.songs[0].transpose)).toEqual([
    0, 0,
  ]);
});

it('si no se pueden leer, no se pisa lo que haya', async () => {
  await AsyncStorage.setItem(SAVED_PLAYLISTS_KEY, '{roto');
  await expect(
    saveCurrentPlaylist('Uno', [song('a.cho')], null),
  ).rejects.toThrow();
  expect(await AsyncStorage.getItem(SAVED_PLAYLISTS_KEY)).toBe('{roto');
});

it('traer una lista nada más abrir la app también suelta la que estaba puesta', async () => {
  await saveCurrentPlaylist('Uno', [song('a.cho')], null);
  reset(); // abrir la app: aún no se han leído
  await setOpenSavedPlaylist(null);
  await loadSavedPlaylists();
  expect(getSavedPlaylists().openId).toBeNull();
});
