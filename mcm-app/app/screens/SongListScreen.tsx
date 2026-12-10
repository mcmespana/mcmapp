import { logger } from '@/utils/logger';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useTabListScroll } from '@/components/tabs/useTabScroll';
import EmptyState from '@/components/ui/EmptyState';
import { useState, useMemo, useLayoutEffect, useCallback, useRef } from 'react';
import { useGestureHint } from '@/hooks/useGestureHint';
import {
  FlatList,
  Text,
  View,
  StyleSheet,
  Platform,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import ListSkeleton from '@/components/ListSkeleton';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { filterSongsData } from '@/utils/filterSongsData';
import { useLocalSearchParams } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import { openCantoral } from '@/utils/cantoralNavigation';
import { songRouteParams } from '@/utils/songNavList';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import SongListItem from '../../components/SongListItem';
import BottomSheet from '@/components/BottomSheet';
import { MaterialIcons } from '@/components/ui/icons';
import {
  extractSongMedia,
  mediaKinds,
  type MediaLink,
} from '@/types/songMedia';
import { useSongTagIndex } from '@/hooks/useSongTags';
import { useHiddenTags } from '@/hooks/useHiddenTags';
import TagContextBar from '@/components/song-tags/TagContextBar';
import TagCloudSheet from '@/components/song-tags/TagCloudSheet';
import {
  coOccurringTags,
  foldForSearch,
  parseTagCategoryId,
  resolveTag,
  songHasAllTags,
  songTagSlugs,
  tagsTitle,
  type ResolvedTag,
  type SongTagIndex,
} from '@/utils/songTags';
import { useSongListTags } from '@/hooks/useSongListTags';
import HiddenSongsNote from '@/components/song-tags/HiddenSongsNote';
import { h } from '@/utils/haptics';
import { shareText } from '@/utils/shareText';
import { useToast } from '@/contexts/AppToastContext';
import { extractTrailingEmoji, stripCategoryPrefix } from '@/utils/songUtils';
import {
  groupBySubcategory,
  readSubcategories,
  songsForCategory,
  subcategoryChipLabels,
  type Subcategory,
} from '@/utils/songCategories';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import { SystemGray, themeColors } from '@/constants/colors';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import typography from '@/constants/typography';

interface Song {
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

interface SongCategory {
  categoryTitle: string;
  songs: Song[];
}

/** Fila de la lista: una canción o la cabecera de una categoría. */
type ListRow =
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
const getSongsData = (data: any): Record<string, SongCategory> => {
  if (data === null) return {};
  if (Array.isArray(data))
    return { All: { categoryTitle: 'All', songs: data } };
  if (typeof data === 'object') return data as Record<string, SongCategory>;
  logger.error('Unexpected songs data format:', data);
  return {};
};

/** Alto aproximado de una fila de canción (título + autor), para el esqueleto. */
const SONG_ROW_HEIGHT = 64;

/** Margen lateral de la lista en modo etiqueta (tarjetas por categoría). */
const TAG_LIST_INSET = spacing.md;

/**
 * Texto sobre el que busca el buscador. Además del título y el autor incluye
 * los LABELS de las etiquetas de la canción, así buscar "ramos" saca también
 * las canciones etiquetadas aunque no lleven la palabra en el título.
 */
function makeSearchableText(song: Song, tagIndex?: SongTagIndex): string {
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
function subBadgeFor(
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
function buildTagSongList(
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
function toGroupedRows(songs: Song[]): ListRow[] {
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

/** Subcategoría elegida por categoría mientras dura la sesión. */
const SUB_FILTER_MEMORY = new Map<string, string | null>();

/**
 * Filas de una categoría con subcategorías: una cabecera por grupo (emoji +
 * título + nº) y sus canciones, en el orden de la categoría. Lo que no tiene
 * subcategoría (o apunta a una no declarada) cierra la lista en «Sin
 * clasificar».
 */
function toSubcategoryRows(songs: Song[], subs: Subcategory[]): ListRow[] {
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
type SongListError = 'not-found' | 'failed';
const ERROR_COPY: Record<SongListError | 'offline', [string, string]> = {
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
function buildSongList(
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

export default function SongsListScreen() {
  const navigation = useNavigation();
  const params = useLocalSearchParams<{
    categoryId?: string;
    categoryName?: string;
  }>();
  const categoryId = params.categoryId ?? '__ALL__';
  const categoryName = params.categoryName ?? '';
  const {
    data: firebaseSongs,
    loading: loadingSongs,
    offline,
  } = useFirebaseData<Record<string, SongCategory>>(
    'songs',
    'songs',
    filterSongsData as (data: any) => Record<string, SongCategory>,
  );
  const songsData = useMemo(() => getSongsData(firebaseSongs), [firebaseSongs]);
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  // Se registra con la clave del tab igual que CategoriesScreen: gana el
  // último montado, así el re-tap sube ESTA lista mientras se está viendo.
  const { listRef, onScroll, contentPaddingBottom } =
    useTabListScroll<FlatList>('cancionero');
  const styles = useMemo(
    () =>
      createStyles(
        scheme || 'light',
        insets.bottom,
        layout.isWide,
        layout.readableMaxWidth,
      ),
    [scheme, insets.bottom, layout.isWide, layout.readableMaxWidth],
  );
  const isDark = scheme === 'dark';
  const { addSong, removeSong, isSongSelected, getSelectedSong } =
    useSelectedSongs();
  const [search, setSearch] = useState('');
  const { toast } = useToast();

  // ── Modo etiqueta ────────────────────────────────────────────────────────
  // La categoría virtual `__TAG__:<slug>` (hermana de `__ALL__`) hereda gratis
  // la lista, el buscador, el swipe para añadir a la playlist y el estado
  // vacío. El cruce de etiquetas vive en estado LOCAL: cada refinamiento es un
  // cambio dentro de la misma pantalla, no una pantalla nueva, así que "atrás"
  // siempre devuelve al cantoral y no a un cruce intermedio.
  const isTagMode = useMemo(
    () => parseTagCategoryId(categoryId) !== null,
    [categoryId],
  );
  const [activeSlugs, setActiveSlugs] = useState<string[]>(
    () => parseTagCategoryId(categoryId) ?? [],
  );
  // Ajuste de estado al cambiar de prop, no `useEffect`: si algún día se llega
  // a esta misma pantalla con otra etiqueta sin remontarla, el cruce se
  // reinicia en el MISMO render, sin un fotograma con la lista anterior.
  const [prevCategoryId, setPrevCategoryId] = useState(categoryId);
  if (prevCategoryId !== categoryId) {
    setPrevCategoryId(categoryId);
    setActiveSlugs(parseTagCategoryId(categoryId) ?? []);
  }
  const tagIndex = useSongTagIndex(songsData);
  const [showTagSheet, setShowTagSheet] = useState(false);
  const pendingTagRef = useRef<ResolvedTag | null>(null);

  const { songs, error, subcategories } = useMemo(
    () =>
      isTagMode
        ? buildTagSongList(songsData, activeSlugs, tagIndex)
        : buildSongList(songsData, categoryId, tagIndex),
    [songsData, categoryId, isTagMode, activeSlugs, tagIndex],
  );

  const activeTags = useMemo(
    () => activeSlugs.map((slug) => resolveTag(slug, tagIndex)),
    [activeSlugs, tagIndex],
  );
  // Candidatas de refinamiento sobre el resultado SIN filtrar por el buscador:
  // así la barra no baila mientras se escribe.
  // Las etiquetas que la persona ha ocultado no se ofrecen para combinar.
  const { hiddenSlugs } = useHiddenTags();
  const candidateTags = useMemo(
    () =>
      isTagMode
        ? coOccurringTags(songs, activeSlugs, tagIndex).filter(
            (t) => !hiddenSlugs.has(t.slug),
          )
        : [],
    [isTagMode, songs, activeSlugs, tagIndex, hiddenSlugs],
  );

  const { visibleSongs, hiddenCount, revealHidden, featuredFor } =
    useSongListTags(songs, {
      tagIndex,
      hiddenSlugs,
      inCategory: !isTagMode && categoryId !== '__ALL__',
    });

  const handleAddTag = useCallback((tag: ResolvedTag) => {
    setActiveSlugs((prev) =>
      prev.includes(tag.slug) ? prev : [...prev, tag.slug],
    );
  }, []);

  // Soltar la última etiqueta activa es salir de la pantalla: una lista de
  // etiqueta sin etiqueta no es nada.
  const handleRemoveTag = useCallback(
    (tag: ResolvedTag) => {
      if (activeSlugs.length <= 1) {
        navigation.goBack();
        return;
      }
      setActiveSlugs((prev) => prev.filter((slug) => slug !== tag.slug));
    },
    [activeSlugs.length, navigation],
  );

  const handleTagSheetCloseComplete = useCallback(() => {
    const tag = pendingTagRef.current;
    if (!tag) return;
    pendingTagRef.current = null;
    setActiveSlugs([tag.slug]);
    setSearch('');
  }, []);
  const [menuSong, setMenuSong] = useState<Song | null>(null);
  // Message to share — stored in a ref so we can fire it after the sheet
  // Modal is fully dismissed (iOS can't present two Modals simultaneously).
  const pendingShareRef = useRef<string | null>(null);
  const isSearchAll = categoryId === '__ALL__';
  // Búsqueda NATIVA de iOS/Android (headerSearchBarOptions) en TODAS las
  // categorías —no solo en "Buscar general"— para que sea el mismo buscador en
  // todas partes. En web native-stack no la soporta, así que ahí va un input
  // propio, también SIEMPRE visible: antes se escondía tras una lupa sin
  // etiqueta en cada categoría, un paso de más para quien prepara canciones
  // con teclado y ratón (y distinto de iOS/Android).
  const nativeSearch = Platform.OS !== 'web';

  // Header: title + optional search toggle button
  useLayoutEffect(() => {
    // El nombre llega crudo de Firebase («A. Canciones Entrada 🎉»): la letra
    // es un truco de ordenación y el emoji ya se ve en la portada. Se limpia
    // igual que allí, para que la cabecera diga lo mismo que la fila que se
    // ha tocado.
    const cleanCategoryName = stripCategoryPrefix(
      extractTrailingEmoji(categoryName.replace(/^🔎\s*/, '')).cleanText,
    );
    // En modo etiqueta el título lo manda el estado, no el parámetro: al
    // cruzar o soltar etiquetas cambia sin salir de la pantalla.
    const tagTitle = isTagMode
      ? [
          activeTags.length === 1 ? activeTags[0]?.emoji : undefined,
          tagsTitle(activeSlugs, tagIndex),
        ]
          .filter(Boolean)
          .join(' ')
      : '';
    navigation.setOptions({
      title: isTagMode ? tagTitle : isSearchAll ? 'Buscar' : cleanCategoryName,
      headerSearchBarOptions: nativeSearch
        ? {
            placeholder: 'Busca por título, autor...',
            // En "Buscar general" la barra está siempre visible y con foco; en
            // una categoría se oculta al hacer scroll (estándar iOS) y no roba
            // el foco al entrar.
            hideWhenScrolling: !isSearchAll,
            autoFocus: isSearchAll,
            // Android: la cabecera es amarilla sólida en los dos modos, así que
            // texto e icono van oscuros siempre (blancos daban ~1,6:1).
            textColor:
              Platform.OS === 'android'
                ? '#000000'
                : isDark
                  ? '#FFFFFF'
                  : '#000000',
            ...(Platform.OS === 'android'
              ? { headerIconColor: '#000000' }
              : null),
            onChangeText: (e: { nativeEvent: { text: string } }) =>
              setSearch(e.nativeEvent.text),
          }
        : undefined,
      // En modo etiqueta el header lleva además el botón de etiquetas, para
      // saltar a otra sin volver al cantoral.
      headerRight: isTagMode
        ? () => (
            <TouchableOpacity
              onPress={() => {
                h.tap();
                setShowTagSheet(true);
              }}
              style={styles.headerButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Cambiar de etiqueta"
            >
              <MaterialIcons
                name="sell"
                size={22}
                color={cantoralHeaderTint(isDark)}
              />
            </TouchableOpacity>
          )
        : undefined,
    });
  }, [
    navigation,
    categoryName,
    isSearchAll,
    styles.headerButton,
    nativeSearch,
    isDark,
    isTagMode,
    activeSlugs,
    activeTags,
    tagIndex,
  ]);

  // Subcategorías (Navidad): chip de filtro recordado por categoría mientras
  // dura la sesión. `null` = «Todas».
  const subs = useMemo(
    () => (isTagMode || categoryId === '__ALL__' ? [] : (subcategories ?? [])),
    [isTagMode, categoryId, subcategories],
  );
  const chipLabels = useMemo(() => subcategoryChipLabels(subs), [subs]);
  const [subFilterState, setSubFilterState] = useState<string | null>(
    () => SUB_FILTER_MEMORY.get(categoryId) ?? null,
  );
  const subFilter = subs.some((x) => x.slug === subFilterState)
    ? subFilterState
    : null;
  const pickSubFilter = useCallback(
    (slug: string | null) => {
      SUB_FILTER_MEMORY.set(categoryId, slug);
      setSubFilterState(slug);
    },
    [categoryId],
  );

  const filteredSongs = useMemo(() => {
    const searchTerm = foldForSearch(search.trim());
    const bySub = subFilter
      ? visibleSongs.filter((x) => x.subcategorySlug === subFilter)
      : visibleSongs;
    if (!searchTerm) return bySub;

    return bySub.filter((song) => {
      if (!song) return false;
      return song.searchableText?.includes(searchTerm);
    });
  }, [visibleSongs, search, subFilter]);

  // En modo etiqueta la lista lleva cabeceras de categoría intercaladas; en el
  // resto es UN solo grupo. Las dos se pintan igual —tarjeta con las esquinas
  // redondeadas sobre el fondo—, que es también como se ve la portada del
  // cantoral: antes la lista normal era un bloque de esquinas rectas.
  const listRows = useMemo<ListRow[]>(
    () =>
      isTagMode
        ? toGroupedRows(filteredSongs)
        : subs.length > 0
          ? toSubcategoryRows(filteredSongs, subs)
          : filteredSongs.map((song, i) => ({
              kind: 'song' as const,
              key: song.filename,
              song,
              first: i === 0,
              last: i === filteredSongs.length - 1,
            })),
    [isTagMode, filteredSongs, subs],
  );

  // ── Pista de gesto: «desliza para añadir» ────────────────────────────────
  // Mucha gente no sabe que una fila se desliza para añadirla a «Tu
  // selección». Las primeras veces (`useGestureHint`), la PRIMERA canción sin
  // seleccionar se entreabre sola y enseña su «Añadir». En cuanto el usuario
  // añade deslizando, no vuelve a salir. Ni en web (allí hay botón) ni con
  // «reducir movimiento».
  const swipeAddHint = useGestureHint('cantoral.swipeAdd');
  const reducedMotion = useReducedMotion();
  // La fila que hizo la demo queda fijada (si no, al añadir la primera la
  // pista saltaría a la siguiente y se repetiría).
  const [hintRow, setHintRow] = useState<string | null>(null);
  const { due: hintDue, consume: consumeHint } = swipeAddHint;
  const hintCandidate = useMemo(() => {
    if (!hintDue || Platform.OS === 'web' || reducedMotion) return null;
    const first = listRows.find(
      (row) => row.kind === 'song' && !isSongSelected(row.song.filename),
    );
    return first && first.kind === 'song' ? first.song.filename : null;
  }, [hintDue, reducedMotion, listRows, isSongSelected]);
  const hintFilename = hintRow ?? hintCandidate;
  const onHintShown = useCallback(
    (filename: string) => {
      setHintRow(filename);
      consumeHint();
    },
    [consumeHint],
  );
  const onSwipeAdd = swipeAddHint.markLearned;

  // ¿Alguna canción de la lista tiene vídeo o audio? La leyenda explica esos
  // dos puntitos, así que se mira eso y no la ficha entera (que ahora también
  // incluye las etiquetas).
  const hasAnyMedia = useMemo(
    () =>
      songs.some((s) => {
        const kinds = mediaKinds(extractSongMedia(s));
        return kinds.video || kinds.audio || kinds.links;
      }),
    [songs],
  );

  const handleSongLongPress = useCallback((song: Song) => {
    setMenuSong(song);
  }, []);

  const handleMenuSelect = useCallback(() => {
    if (!menuSong) return;
    if (isSongSelected(menuSong.filename)) {
      h.remove();
      removeSong(menuSong.filename);
    } else {
      h.add();
      addSong(menuSong.filename);
      // Desde el menú no se ve el puntito verde de la fila (la hoja lo
      // tapa): se confirma dónde ha ido y cómo llegar.
      toast.show({
        label: 'Añadida a tu selección',
        actionLabel: 'Ver',
        onActionPress: ({ hide }) => {
          hide();
          openCantoral('SelectedSongs');
        },
      });
    }
    setMenuSong(null);
  }, [menuSong, isSongSelected, addSong, removeSong, toast]);

  // Captures the share message and closes the sheet. The actual Share.share()
  // call happens in handleSheetCloseComplete, fired after the Modal is gone.
  const handleMenuShare = useCallback(() => {
    if (!menuSong) return;
    const cleanTitle = menuSong.title.replace(/^\d+\.\s*/, '');
    pendingShareRef.current = menuSong.author
      ? `${cleanTitle}, ${menuSong.author}`
      : cleanTitle;
    setMenuSong(null);
  }, [menuSong]);

  const handleSheetCloseComplete = useCallback(() => {
    const msg = pendingShareRef.current;
    if (msg) {
      pendingShareRef.current = null;
      // En un navegador sin Web Share copia y avisa, en vez de fallar mudo.
      shareText(msg, { notify: (label) => toast.show({ label }) });
    }
  }, [toast]);

  const handleSongPress = useCallback(
    (song: Song) => {
      const index = songs.findIndex((s) => s.filename === song.filename);

      openCantoral(
        'SongDetail',
        songRouteParams({
          filename: song.filename,
          // En modo etiqueta la lista de navegación es la de la etiqueta: el
          // swipe entre canciones se mueve dentro de la etiqueta, no de la
          // categoría de la que salga cada canción.
          list:
            categoryId === '__ALL__'
              ? undefined
              : songs.map((s) => ({
                  title: s.title,
                  filename: s.filename,
                  author: s.author,
                  key: s.key,
                  capo: s.capo,
                  duration: s.duration,
                  content: s.content,
                  media: extractSongMedia(s) ?? undefined,
                })),
          currentIndex: categoryId === '__ALL__' ? undefined : index,
          source: categoryId === '__ALL__' ? undefined : 'category',
          firebaseCategory:
            categoryId === '__ALL__' || isTagMode
              ? (song.homeCategory ?? song.originalCategoryKey)
              : (song.homeCategory ?? categoryId),
        }),
      );
    },
    [songs, categoryId, isTagMode],
  );

  // ListHeaderComponent: search bar + song count
  // Goes inside the FlatList so it scrolls with content on iOS
  // (avoids getting hidden behind transparent header)
  const listHeaderComponent = useMemo(
    () => (
      <View>
        {!nativeSearch && (
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <MaterialIcons
                name="search"
                size={18}
                color={themeColors(isDark).textMuted}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Busca por título, autor..."
                placeholderTextColor={themeColors(isDark).textMuted}
                value={search}
                onChangeText={setSearch}
                autoFocus={isSearchAll}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
              {Platform.OS !== 'ios' && search.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Borrar la búsqueda"
                >
                  <MaterialIcons
                    name="cancel"
                    size={16}
                    color={themeColors(isDark).textMuted}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
        {isTagMode && (
          <TagContextBar
            activeTags={activeTags}
            candidates={candidateTags}
            isDark={isDark}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            edgeInset={layout.isWide ? 0 : TAG_LIST_INSET}
          />
        )}
        {subs.length > 0 && (
          <View style={styles.subChips} accessibilityRole="tablist">
            {[{ slug: null as string | null, label: 'Todas' }]
              .concat(
                subs.map((x) => ({
                  slug: x.slug as string | null,
                  label: `${x.emoji ? `${x.emoji} ` : ''}${chipLabels[x.slug]}`,
                })),
              )
              .map((chip) => {
                const on = subFilter === chip.slug;
                return (
                  <TouchableOpacity
                    key={chip.slug ?? 'all'}
                    onPress={() => pickSubFilter(chip.slug)}
                    style={[styles.subChip, on && styles.subChipOn]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                  >
                    <Text
                      style={[styles.subChipText, on && styles.subChipTextOn]}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </View>
        )}
        {/* Conteo de canciones — siempre visible, muy sutil */}
        <View style={[styles.countRow, styles.countRowTag]}>
          <Text style={styles.songCount}>
            {filteredSongs.length}{' '}
            {filteredSongs.length === 1 ? 'canción' : 'canciones'}
            {search.length > 0 ? ' encontradas' : ''}
          </Text>
          <HiddenSongsNote count={hiddenCount} onReveal={revealHidden} />
          {hasAnyMedia && (
            <View style={styles.legend}>
              <MaterialIcons
                name="play-arrow"
                size={13}
                color={themeColors(isDark).textMuted}
              />
              <Text style={styles.legendText}>vídeo</Text>
              <Text style={styles.legendDot}>·</Text>
              <MaterialIcons
                name="headphones"
                size={12}
                color={themeColors(isDark).textMuted}
              />
              <Text style={styles.legendText}>audio</Text>
            </View>
          )}
        </View>
      </View>
    ),
    [
      search,
      isSearchAll,
      nativeSearch,
      filteredSongs.length,
      hiddenCount,
      revealHidden,
      hasAnyMedia,
      styles,
      setSearch,
      isDark,
      isTagMode,
      activeTags,
      candidateTags,
      handleAddTag,
      handleRemoveTag,
      layout.isWide,
      subs,
      subFilter,
      chipLabels,
      pickSubFilter,
    ],
  );

  const renderItem = useCallback(
    ({ item: row }: { item: ListRow }) => {
      if (row.kind === 'section') {
        return (
          <View
            style={styles.sectionHeader}
            accessibilityRole="header"
            accessibilityLabel={`${row.title}, ${row.count} ${
              row.count === 1 ? 'canción' : 'canciones'
            }`}
          >
            {row.emoji ? (
              <Text style={styles.sectionHeaderEmoji}>{row.emoji}</Text>
            ) : null}
            <Text style={styles.sectionHeaderText} numberOfLines={1}>
              {row.title}
            </Text>
            <Text style={styles.sectionHeaderCount}>{row.count}</Text>
          </View>
        );
      }
      const item = row.song;
      // ⚡ Bolt: Short-circuit optimization. We check the O(1) boolean `isSongSelected` first.
      // If false, we skip the `getSelectedSong` lookup entirely, avoiding redundant object mapping
      // for the vast majority of unselected songs during list re-renders.
      const isSelected = isSongSelected(item.filename);
      const listItem = (
        <SongListItem
          song={item}
          onPress={handleSongPress}
          onLongPress={handleSongLongPress}
          isSearchAllMode={isSearchAll}
          isSelected={isSelected}
          selectedTranspose={
            isSelected ? (getSelectedSong(item.filename)?.transpose ?? 0) : 0
          }
          onAddSong={addSong}
          onRemoveSong={removeSong}
          hideSeparator={row.last}
          featuredTags={featuredFor(item)}
          subBadge={item.subBadge}
          borrowedFrom={item.borrowedFrom}
          hintSwipe={item.filename === hintFilename}
          onHintShown={onHintShown}
          onSwipeAdd={onSwipeAdd}
        />
      );
      // En una etiqueta cada categoría es una tarjeta: las filas de los
      // extremos redondean sus esquinas y la última no lleva separador.
      if (row.first === undefined) return listItem;
      return (
        <View
          style={[
            styles.groupRow,
            row.first && styles.groupRowFirst,
            row.last && styles.groupRowLast,
          ]}
        >
          {listItem}
        </View>
      );
    },
    [
      handleSongPress,
      handleSongLongPress,
      featuredFor,
      isSearchAll,
      isSongSelected,
      getSelectedSong,
      addSong,
      removeSong,
      hintFilename,
      onHintShown,
      onSwipeAdd,
      styles.sectionHeader,
      styles.sectionHeaderEmoji,
      styles.sectionHeaderText,
      styles.sectionHeaderCount,
      styles.groupRow,
      styles.groupRowFirst,
      styles.groupRowLast,
    ],
  );

  if (loadingSongs && songs.length === 0) {
    return (
      <ListSkeleton
        isDark={isDark}
        rowHeight={SONG_ROW_HEIGHT}
        label="Cargando canciones"
        maxWidth={layout.isWide ? layout.readableMaxWidth : undefined}
      />
    );
  }

  if (error) {
    const kind = firebaseSongs ? error : offline ? 'offline' : 'failed';
    return (
      <View style={[styles.container, styles.centered]}>
        <EmptyState
          icon={kind === 'offline' ? 'cloud-off' : 'error-outline'}
          title={ERROR_COPY[kind][0]}
          subtitle={ERROR_COPY[kind][1]}
          actionLabel="Volver al cantoral"
          onAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  const menuSongClean = menuSong ? menuSong.title.replace(/^\d+\.\s*/, '') : '';
  const menuSongSelected = menuSong ? isSongSelected(menuSong.filename) : false;

  return (
    <View style={styles.container}>
      <BottomSheet
        visible={!!menuSong}
        onClose={() => setMenuSong(null)}
        title={menuSongClean}
        onCloseComplete={handleSheetCloseComplete}
      >
        <View style={styles.menuActions}>
          <TouchableOpacity
            style={styles.menuAction}
            onPress={handleMenuSelect}
          >
            <MaterialIcons
              name={menuSongSelected ? 'playlist-remove' : 'playlist-add'}
              size={22}
              color={themeColors(isDark).link}
            />
            <Text
              style={[
                styles.menuActionText,
                { color: themeColors(isDark).text },
              ]}
            >
              {menuSongSelected
                ? 'Quitar de tu selección'
                : 'Añadir a tu selección'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuAction} onPress={handleMenuShare}>
            <MaterialIcons
              name="share"
              size={22}
              color={themeColors(isDark).link}
            />
            <Text
              style={[
                styles.menuActionText,
                { color: themeColors(isDark).text },
              ]}
            >
              Compartir
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>
      {isTagMode && (
        <TagCloudSheet
          visible={showTagSheet}
          onClose={() => setShowTagSheet(false)}
          tags={tagIndex.tags}
          activeSlugs={activeSlugs}
          onSelectTag={(tag) => {
            pendingTagRef.current = tag;
            setShowTagSheet(false);
          }}
          onCloseComplete={handleTagSheetCloseComplete}
        />
      )}

      <Animated.FlatList
        ref={listRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={listRows}
        keyExtractor={(item: ListRow) => item.key}
        initialNumToRender={15}
        maxToRenderPerBatch={20}
        windowSize={5}
        renderItem={renderItem}
        ListHeaderComponent={listHeaderComponent}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: contentPaddingBottom },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          // El mismo molde que Grupos y Contactos: icono, «Sin resultados»
          // y una pista concreta. Nada de emoji como icono (design.md §8).
          isTagMode && search.length === 0 ? (
            <EmptyState
              icon="label-off"
              title="Ninguna canción con estas etiquetas"
              subtitle="Suelta alguna de las etiquetas de arriba para ver más."
            />
          ) : search.length === 0 ? (
            // Categoría recién creada en el panel, sin canciones todavía:
            // «Sin resultados» con una lupa hacía creer que se había buscado.
            <EmptyState
              icon="library-music"
              title="Aún no hay canciones aquí"
              subtitle="Cuando se añadan aparecerán en esta lista."
            />
          ) : (
            <EmptyState
              icon="search-off"
              title="Sin resultados"
              subtitle={
                search.length > 0
                  ? 'Prueba con otro título o autor.'
                  : undefined
              }
            />
          )
        }
      />
    </View>
  );
}

const createStyles = (
  scheme: 'light' | 'dark' | null,
  bottomInset: number = 0,
  isWide: boolean = false,
  maxWidth: number = 9999,
) => {
  const isDark = scheme === 'dark';
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    // Vacío/error a pantalla completa: centrado, para que en iOS no quede
    // debajo de la cabecera transparente.
    centered: {
      justifyContent: 'center',
    },
    headerButton: {
      padding: 8,
      marginRight: Platform.OS === 'web' ? 8 : 0,
    },
    searchContainer: {
      paddingHorizontal: isWide ? 0 : 16,
      paddingTop: 10,
      paddingBottom: 4,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? SystemGray.dark.gray5 : SystemGray.light.gray5,
      borderRadius: radii.md,
      paddingHorizontal: isWide ? 14 : 10,
      paddingVertical: isWide ? 12 : Platform.OS === 'ios' ? 9 : 7,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: isWide ? 17 : 16,
      color: themeColors(isDark).text,
      padding: 0,
      margin: 0,
    },
    countRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: isWide ? 4 : 20,
      paddingTop: 10,
      paddingBottom: 2,
    },
    songCount: {
      ...typography.footnote,
      // Era un gris a mano que se quedaba en 2:1 (claro) y 2,8:1 (oscuro).
      color: themeColors(isDark).textMuted,
      letterSpacing: 0.2,
    },
    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    legendText: {
      ...typography.micro,
      color: themeColors(isDark).textMuted,
    },
    legendDot: {
      ...typography.micro,
      color: isDark ? '#48484A' : '#D1D1D6',
      marginHorizontal: 1,
    },
    // Modo etiqueta: lista agrupada al estilo de Ajustes de iOS. Cada
    // categoría es una tarjeta con su cabecera ENCIMA, sobre el fondo, no una
    // franja blanca más entre filas blancas (que es lo que había y por lo que
    // no se distinguía dónde acababa un grupo). Es el mismo molde que
    // «Por categoría» en la playlist.
    countRowTag: {
      paddingHorizontal: spacing.xs,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.xs,
      paddingTop: spacing.lg,
      paddingBottom: spacing.sm,
    },
    subChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      paddingBottom: spacing.sm,
      paddingTop: spacing.xs,
    },
    subChip: {
      paddingHorizontal: spacing.md,
      minHeight: 36,
      justifyContent: 'center',
      borderRadius: radii.pillFull,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    subChipOn: {
      backgroundColor: themeColors(isDark).link,
    },
    subChipText: {
      ...typography.subhead,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
    },
    subChipTextOn: {
      color: '#FFFFFF',
    },
    sectionHeaderEmoji: {
      ...typography.subhead,
    },
    sectionHeaderText: {
      flex: 1,
      ...typography.subhead,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
    },
    sectionHeaderCount: {
      ...typography.footnote,
      fontWeight: '600',
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
    groupRow: {
      overflow: 'hidden',
      backgroundColor: themeColors(isDark).background,
    },
    groupRowFirst: {
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
    },
    groupRowLast: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    listContent: {
      paddingHorizontal: isWide ? 20 : TAG_LIST_INSET,
      ...(isWide
        ? {
            maxWidth,
            width: '100%',
            alignSelf: 'center',
          }
        : null),
    },
    menuActions: {
      paddingBottom: 8,
    },
    menuAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
    },
    menuActionText: {
      ...typography.body,
      fontWeight: '500',
    },
  });
};
