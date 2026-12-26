/**
 * Una canción que cambia de número o de categoría en el cantoral cambia de
 * fichero, y «Tu selección» guarda el fichero: sin esto desaparecía de la
 * lista. Una pieza invisible, montada en el stack del cantoral, que la pone al
 * día cuando cambia el cantoral o entra una lista de antes (del coro, de un
 * archivo, de las guardadas).
 */
import { useEffect } from 'react';
import {
  useSelectedSongs,
  type SelectedSong,
} from '@/contexts/SelectedSongsContext';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { usePlaylistLink } from '@/hooks/usePlaylistLink';
import type { SongsData } from '@/utils/filterSongsData';
import { playlistSignature } from '@/utils/playlistSync';
import { resolveSong } from '@/utils/songRef';

/** La canción con su fichero de hoy; el mismo objeto si no ha cambiado. */
function currentSong(songs: SongsData, song: SelectedSong): SelectedSong {
  const at = resolveSong(songs, song.filename, song.categoryHint);
  return !at || at.filename === song.filename
    ? song
    : { ...song, filename: at.filename, categoryHint: at.category };
}

export default function SelectionKeeper() {
  const { data: songs } = useFirebaseData<SongsData>('songs', 'songs');
  const { selectedSongs, relocate } = useSelectedSongs();
  const { link, setLink, isHydrated } = usePlaylistLink();

  useEffect(() => {
    if (!songs || !isHydrated) return;
    const next = selectedSongs.map((s) => currentSong(songs, s));
    if (next.every((s, i) => s === selectedSongs[i])) return;
    // La que estaba al día con la nube lo sigue estando.
    if (link && link.signature === playlistSignature(selectedSongs)) {
      setLink({ ...link, signature: playlistSignature(next) });
    }
    relocate((s) => currentSong(songs, s));
  }, [songs, selectedSongs, link, isHydrated, relocate, setLink]);

  return null;
}
