/**
 * La canción que suena en el coro en vivo, como ruta del cantoral.
 *
 * La usan dos sitios que tienen que abrirla IGUAL:
 *  - el seguidor, cuando el líder cambia de canción
 *    (`useChoirFollower` en `app/(tabs)/cancionero/_layout.tsx`);
 *  - «Tu selección» al llegar con `?ahora=1` (tocar la Live Activity o la
 *    notificación fija del coro), cuando la canción no está en la lista.
 *
 * La canción va con sus propios datos (los que publica el líder): puede no
 * estar en el cantoral de quien la sigue.
 */
import type { ChoirCurrentSong } from '@/services/choirSessionService';
import { songTitle } from '@/utils/songTitle';
import { extractSongMedia } from '@/types/songMedia';
import { songRouteParams, type SongRouteParams } from '@/utils/songNavList';

export function choirCurrentSongParams(
  current: ChoirCurrentSong,
): SongRouteParams {
  return songRouteParams({
    filename: current.filename,
    list: [
      {
        filename: current.filename,
        title: songTitle(current.filename, current.title),
        author: current.author,
        key: current.songKey,
        capo: current.capo,
        content: current.content ?? '',
        media: extractSongMedia(current) ?? undefined,
      },
    ],
    currentIndex: 0,
    source: 'selection',
    firebaseCategory: current.firebaseCategory,
  });
}
