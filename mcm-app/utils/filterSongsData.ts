import type { MediaLink } from '@/types/songMedia';

export interface SongEntry {
  title: string;
  filename?: string;
  author?: string;
  key?: string;
  capo?: number;
  info?: string;
  content?: string;
  /**
   * El cuerpo CON el marcado del cantoral (`<i>` 2ª voz, `<u>`, `<b>`): solo
   * viene en las canciones que lo tienen. `filterSongsData` lo usa como
   * `content` (la hoja ya lo pinta: `utils/songSheet.ts`).
   */
  contentMarkup?: string;
  /** Subcategoría (slug) dentro de su categoría y «también en» (`utils/songCategories.ts`). */
  subcategory?: string;
  alsoIn?: unknown;
  /** Duración `m:ss`. */
  duration?: string;
  status?: string;
  /**
   * Etiquetas libres de la canción, en slug. Nacen como `{tags: ...}` en el
   * `.cho` del repo del cantoral; ver `utils/songTags.ts`.
   */
  tags?: string[];
  // Campos multimedia (rellenados por el admin, mostrados en el cajón multimedia).
  album?: string;
  liturgicalTime?: string;
  source?: string;
  rhythm?: string;
  videoEmbed?: string;
  youtubeLinks?: MediaLink[];
  audioLinks?: MediaLink[];
}

export interface SongCategory {
  categoryTitle: string;
  /** Mapa por slug de subcategorías (opcional). */
  subcategories?: Record<string, unknown>;
  order?: number;
  songs: SongEntry[];
}

export type SongsData = Record<string, SongCategory>;

/** `contentMarkup` (con `<i>`, `<u>`, `<b>`) pasa a ser el `content` que se pinta. */
export function withMarkup<
  T extends { content?: string; contentMarkup?: string },
>(s: T): T {
  return typeof s.contentMarkup === 'string' && s.contentMarkup
    ? { ...s, content: s.contentMarkup }
    : s;
}

export function filterSongsData(data: SongsData | null): SongsData | null {
  if (!data) return data;
  const result: SongsData = {};
  Object.keys(data).forEach((catKey) => {
    const category = data[catKey];
    if (!category) return;
    const songs = Array.isArray(category.songs)
      ? category.songs
          .filter(
            (s) =>
              !s.status ||
              (s.status !== 'pendiente' && s.status !== 'borrador'),
          )
          .map(withMarkup)
      : [];
    result[catKey] = { ...category, songs };
  });
  return result;
}
