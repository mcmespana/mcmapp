/**
 * Los datos de la lista de canciones (`SongListScreen`): construir, ordenar y
 * agrupar las filas, sin React. Pruebas: `__tests__/songListData.test.ts`.
 */
import type { MediaLink } from '@/types/songMedia';
import { logger } from '@/utils/logger';
import {
  groupBySubcategory,
  readSubcategories,
  songsForCategory,
  type Subcategory,
} from '@/utils/songCategories';
import {
  foldForSearch,
  resolveTag,
  songHasAllTags,
  songTagSlugs,
  type SongTagIndex,
} from '@/utils/songTags';
import { extractTrailingEmoji, stripCategoryPrefix } from '@/utils/songUtils';

export interface Song {
  title: string;
  filename: string;
  author?: string;
  key?: string;
  capo?: number;
  info?: string;
  content?: string;
  // Campos multimedia (viajan desde Firebase para el cajón + indicador de lista).
  album?: string;
  liturgicalTime?: string;
  source?: string;
  rhythm?: string;
  videoEmbed?: string;
  youtubeLinks?: MediaLink[];
  audioLinks?: MediaLink[];
  originalCategoryKey?: string;
  numericFilenamePart?: string;
  sortTitle?: string;
  searchableText?: string;
  tags?: string[];
  /** Solo en modo etiqueta: título de la categoría a la que pertenece. */
  groupTitle?: string;
  subcategory?: string;
  duration?: string;
  /** Categoría de casa (la de los datos): manda para editar y favoritos. */
  homeCategory?: string;
  /** Subcategoría EN ESTA lista (la propia o la del préstamo). */
  subcategorySlug?: string | null;
  /** Prestada por `alsoIn`: «↗ Himnos». */
  borrowedFrom?: string;
  /** Siglas (o emoji) de la subcategoría, fuera de su categoría. */
  subBadge?: string;
}

export interface SongCategory {
  categoryTitle: string;
  songs: Song[];
}

/** Fila de la lista: una canción o la cabecera de una categoría. */
export type ListRow =
  | {
      kind: 'section';
      key: string;
      title: string;
      emoji: string;
      count: number;
    }
  | {
      kind: 'song';
      key: string;
      song: Song;
      /** Posición dentro de su grupo (esquinas y último separador). */
      first?: boolean;
      last?: boolean;
    };

// Sin try/catch: son comprobaciones de tipo, no hay nada que pueda lanzar.
export const getSongsData = (data: any): Record<string, SongCategory> => {
  if (data === null) return {};
  if (Array.isArray(data))
    return { All: { categoryTitle: 'All', songs: data } };
  if (typeof data === 'object') return data as Record<string, SongCategory>;
  logger.error('Unexpected songs data format:', data);
  return {};
};

/**
 * Texto sobre el que busca el buscador. Además del título y el autor incluye
 * los LABELS de las etiquetas de la canción, así buscar "ramos" saca también
 * las canciones etiquetadas aunque no lleven la palabra en el título.
 */
export function makeSearchableText(
  song: Song,
  tagIndex?: SongTagIndex,
): string {
  const base = `${song.title || ''} ${song.author || ''}`;
  if (!tagIndex) return foldForSearch(base);
  const slugs = songTagSlugs(song, tagIndex.aliases);
  if (slugs.length === 0) return foldForSearch(base);
  const labels = slugs
    .map((slug) => `${slug} ${resolveTag(slug, tagIndex).label}`)
    .join(' ');
  return foldForSearch(`${base} ${labels}`);
}

/**
 * Siglas (o emoji) de la subcategoría de una canción, para enseñarla fuera de
 * su categoría (búsqueda general, etiquetas). Nada si no tiene.
 */
export function subBadgeFor(
  category: SongCategory | undefined,
  song: Song,
): { subBadge?: string } {
  if (!song.subcategory) return {};
  const sub = readSubcategories(category).find(
    (x) => x.slug === song.subcategory,
  );
  const badge = sub?.short ?? sub?.emoji;
  return badge ? { subBadge: badge } : {};
}

/**
 * Lista de una ETIQUETA (o del cruce de varias, en AND): las canciones que la
 * llevan, agrupadas por categoría y en el orden normal del cantoral.
 *
 * Precisamente porque una etiqueta es transversal, la categoría es el contexto
 * que falta: sin ella la lista es un batiburrillo sin jerarquía.
 */
export function buildTagSongList(
  songsData: Record<string, SongCategory>,
  slugs: string[],
  tagIndex: SongTagIndex,
): {
  songs: Song[];
  error: SongListError | null;
  subcategories?: Subcategory[];
} {
  const categoryKeys = Object.keys(songsData).sort((a, b) =>
    (songsData[a]?.categoryTitle ?? a).localeCompare(
      songsData[b]?.categoryTitle ?? b,
    ),
  );

  const out: Song[] = [];
  for (const categoryKey of categoryKeys) {
    const category = songsData[categoryKey];
    const categorySongs = Array.isArray(category?.songs) ? category.songs : [];
    const matching = categorySongs
      .filter((song) => songHasAllTags(song, slugs, tagIndex.aliases))
      .map((song) => {
        const titleMatch = song.title.match(/^(\d{1,3})\.\s*/);
        let numericPart = '';
        if (titleMatch && titleMatch[1]) {
          numericPart = titleMatch[1].padStart(2, '0');
        } else {
          const filenameMatch = song.filename?.match(/_(\d+)\.html$/);
          if (filenameMatch && filenameMatch[1]) {
            numericPart = filenameMatch[1].padStart(2, '0');
          }
        }
        return {
          ...song,
          // La categoría REAL (no la letra): la usa el detalle para saber de
          // dónde viene la canción.
          originalCategoryKey: categoryKey,
          groupTitle: category.categoryTitle ?? categoryKey,
          numericFilenamePart: numericPart,
          searchableText: makeSearchableText(song, tagIndex),
          homeCategory: categoryKey,
          ...subBadgeFor(category, song),
        };
      });

    matching.sort((a, b) => {
      const numA = parseInt(a.numericFilenamePart, 10) || Infinity;
      const numB = parseInt(b.numericFilenamePart, 10) || Infinity;
      if (numA !== numB) return numA - numB;
      return a.title.localeCompare(b.title);
    });
    out.push(...matching);
  }

  return { songs: out, error: null };
}

/**
 * Corta una lista YA ordenada por categoría en filas de sección + canción.
 *
 * La cabecera lleva el nombre de la categoría tal como se ve en el cantoral
 * («Ofertorio», con su emoji delante), no el título crudo de Firebase
 * («E. OFERTORIO 🤲»): la letra es un truco de ordenación, no un nombre. Y
 * cada canción sabe si abre o cierra su grupo, para que la lista pinte cada
 * categoría como una tarjeta con las esquinas redondeadas.
 */
export function toGroupedRows(songs: Song[]): ListRow[] {
  const rows: ListRow[] = [];
  let currentTitle: string | null = null;
  let headerIndex = -1;
  let lastSongIndex = -1;

  songs.forEach((song) => {
    const rawTitle = song.groupTitle ?? '';
    const startsGroup = rawTitle !== currentTitle;
    if (startsGroup) {
      currentTitle = rawTitle;
      const lastRow = rows[lastSongIndex];
      if (lastRow?.kind === 'song') lastRow.last = true;
      const { emoji, cleanText } = extractTrailingEmoji(rawTitle);
      headerIndex = rows.length;
      rows.push({
        kind: 'section',
        key: `section-${song.originalCategoryKey ?? rawTitle}`,
        title: stripCategoryPrefix(cleanText),
        emoji,
        count: 0,
      });
    }
    const header = rows[headerIndex];
    if (header.kind === 'section') header.count += 1;
    lastSongIndex = rows.length;
    rows.push({
      kind: 'song',
      key: song.filename,
      song,
      first: startsGroup,
      last: false,
    });
  });
  const lastRow = rows[lastSongIndex];
  if (lastRow?.kind === 'song') lastRow.last = true;

  return rows;
}

/**
 * Filas de una categoría con subcategorías: una cabecera por grupo (emoji +
 * título + nº) y sus canciones, en el orden de la categoría. Lo que no tiene
 * subcategoría (o apunta a una no declarada) cierra la lista en «Sin
 * clasificar».
 */
export function toSubcategoryRows(
  songs: Song[],
  subs: Subcategory[],
): ListRow[] {
  const rows: ListRow[] = [];
  const groups = groupBySubcategory(
    songs.map((x) => ({ ...x, subcategorySlug: x.subcategorySlug ?? null })),
    subs,
  );
  for (const g of groups) {
    rows.push({
      kind: 'section',
      key: `sub-${g.subcategory?.slug ?? 'none'}`,
      title: g.subcategory?.title ?? 'Sin clasificar',
      emoji: g.subcategory?.emoji ?? '',
      count: g.songs.length,
    });
    g.songs.forEach((song, i) =>
      rows.push({
        kind: 'song',
        key: song.filename,
        song,
        first: i === 0,
        last: i === g.songs.length - 1,
      }),
    );
  }
  return rows;
}

/**
 * Por qué no hay lista. Antes era un texto crudo («Categoría 'X' no
 * encontrada») que se pintaba en rojo junto a la lista de claves de Firebase:
 * depuración en producción. Ahora cada caso tiene su copy: [título, pista].
 * `offline` es cuando aún no se ha descargado nada (primer arranque sin red
 * entrando por enlace): no es que la categoría no exista.
 */
export type SongListError = 'not-found' | 'failed';
export const ERROR_COPY: Record<SongListError | 'offline', [string, string]> = {
  'not-found': [
    'No encontramos esta categoría',
    'Puede que haya cambiado de nombre. Vuelve al cantoral y ábrela de nuevo.',
  ],
  failed: [
    'No se pudieron cargar las canciones',
    'Vuelve al cantoral e inténtalo de nuevo.',
  ],
  offline: [
    'Sin conexión',
    'El cantoral se descarga la primera vez que hay internet y luego funciona sin conexión.',
  ],
};

/**
 * Construye la lista de canciones de una categoría —o de TODAS, con
 * `__ALL__`— ya ordenada y con los campos derivados que usan el buscador y el
 * índice alfabético.
 *
 * Es una función PURA. Antes esto vivía dentro de un `useEffect` declarado
 * `async` que en realidad no esperaba a nada: la lista se copiaba a estado y
 * se recalculaba con un render de más por cada cambio de categoría.
 */
export function buildSongList(
  songsData: Record<string, SongCategory>,
  categoryId: string,
  tagIndex?: SongTagIndex,
): {
  songs: Song[];
  error: SongListError | null;
  subcategories?: Subcategory[];
} {
  try {
    if (categoryId === '__ALL__') {
      const allSongs: Song[] = [];
      for (const originalCategoryKey in songsData) {
        if (
          !Object.prototype.hasOwnProperty.call(songsData, originalCategoryKey)
        ) {
          continue;
        }
        const categorySongs = songsData[originalCategoryKey].songs;
        const categoryTitle = songsData[originalCategoryKey].categoryTitle;
        const categoryLetterMatch = categoryTitle.match(/^[A-Za-z]/);
        const categoryLetter = categoryLetterMatch
          ? categoryLetterMatch[0].toUpperCase()
          : originalCategoryKey.charAt(0).toUpperCase();

        const songsWithMetadata = categorySongs.map((song) => {
          const titleMatch = song.title.match(/^(\d{1,3})\.\s*/);
          let numericPart = '';
          if (titleMatch && titleMatch[1]) {
            numericPart = String(parseInt(titleMatch[1], 10));
          } else {
            // `filename` es OPCIONAL en `SongEntry`, y sin el `?.` una sola
            // canción sin él tumbaba la categoría completa con «Error al
            // cargar las canciones» (el mismo cálculo, 90 líneas más arriba,
            // sí lo protegía). Visto el 2026-09-09 renderizando el cantoral.
            const filenameMatch = song.filename?.match(/_(\d+)\.html$/);
            if (filenameMatch && filenameMatch[1]) {
              numericPart = String(parseInt(filenameMatch[1], 10));
            }
          }
          // Pre-calculate the clean title for sorting (Schwartzian transform)
          const sortTitle = song.title.replace(/^\d+\.\s*/, '').toLowerCase();
          const searchableText = makeSearchableText(song, tagIndex);
          return {
            ...song,
            originalCategoryKey: categoryLetter,
            numericFilenamePart: numericPart,
            sortTitle,
            searchableText,
            homeCategory: originalCategoryKey,
            ...subBadgeFor(songsData[originalCategoryKey], song),
          };
        });
        allSongs.push(...songsWithMetadata);
      }
      allSongs.sort((a, b) => {
        const titleA = a.sortTitle || a.title;
        const titleB = b.sortTitle || b.title;
        return titleA.localeCompare(titleB);
      });
      return { songs: allSongs, error: null };
    }

    const categoryKey = Object.keys(songsData).find(
      (key) => key.trim().toLowerCase() === categoryId.trim().toLowerCase(),
    );
    if (!categoryKey) {
      return { songs: [], error: 'not-found' };
    }

    const categorySongs = songsData[categoryKey].songs;
    if (!categorySongs || !Array.isArray(categorySongs)) {
      return { songs: [], error: 'failed' };
    }

    // Propias + prestadas por `alsoIn` (sin duplicarse: su casa es la de origen).
    const visible = songsForCategory<Song>(songsData, categoryKey);
    const subcategories = readSubcategories(songsData[categoryKey]);

    const songsWithNumericPart = visible.map((entry) => {
      const { homeCategory, subcategorySlug, borrowed, ...song } = entry;
      const home = songsData[homeCategory];
      const titleMatch = song.title.match(/^(\d{1,3})\.\s*/);
      let numericPart = '';
      if (titleMatch && titleMatch[1]) {
        numericPart = titleMatch[1].padStart(2, '0');
      } else {
        // Igual que arriba: `filename` es opcional y sin `?.` la lista entera
        // se cae por una canción sin él.
        const filenameMatch = song.filename?.match(/_(\d+)\.html$/);
        if (filenameMatch && filenameMatch[1]) {
          numericPart = filenameMatch[1].padStart(2, '0');
        }
      }
      const searchableText = makeSearchableText(song, tagIndex);
      return {
        ...song,
        // Su número es de otra categoría: aquí no significa nada.
        numericFilenamePart: borrowed ? '' : numericPart,
        searchableText,
        homeCategory,
        subcategorySlug,
        ...(borrowed
          ? {
              borrowedFrom: stripCategoryPrefix(
                extractTrailingEmoji(home?.categoryTitle ?? homeCategory)
                  .cleanText,
              ),
            }
          : {}),
      };
    });
    // Las propias por número; las prestadas detrás, por título.
    songsWithNumericPart.sort((a, b) => {
      if (!!a.borrowedFrom !== !!b.borrowedFrom) return a.borrowedFrom ? 1 : -1;
      const numA = parseInt(a.numericFilenamePart, 10) || Infinity;
      const numB = parseInt(b.numericFilenamePart, 10) || Infinity;
      if (numA !== numB) return numA - numB;
      return a.title.localeCompare(b.title);
    });
    // Con subcategorías, el orden de la lista es el de los grupos.
    const ordered =
      subcategories.length > 0
        ? groupBySubcategory(
            songsWithNumericPart.map((x) => ({
              ...x,
              subcategorySlug: x.subcategorySlug ?? null,
            })),
            subcategories,
          ).flatMap((g) => g.songs)
        : songsWithNumericPart;
    return { songs: ordered, error: null, subcategories };
  } catch (err) {
    logger.error('Error loading songs:', err);
    return { songs: [], error: 'failed' };
  }
}
