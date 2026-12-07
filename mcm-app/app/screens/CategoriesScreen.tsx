import { useAdminStatus } from '@/hooks/useAdminStatus';
import {
  FlatList,
  Text,
  StyleSheet,
  View,
  Platform,
  RefreshControl,
} from 'react-native';
import { Stack } from 'expo-router';
import { useIsFocused, useNavigation } from 'expo-router/react-navigation';
import { openCantoral } from '@/utils/cantoralNavigation';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useEffect,
} from 'react';
import Animated from 'react-native-reanimated';
import { useTabListScroll } from '@/components/tabs/useTabScroll';
import ListSkeleton from '@/components/ListSkeleton';
import EmptyState from '@/components/ui/EmptyState';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { useColorScheme } from '@/hooks/useColorScheme';
import useLargeText, { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import colors, {
  Colors,
  KeyPillColors,
  SystemGray,
  liveDotColor,
  themeColors,
} from '@/constants/colors';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import { radii, shadows } from '@/constants/uiStyles';
import { MaterialIcons } from '@/components/ui/icons';
import { PressableFeedback } from 'heroui-native';
import { useToast } from '@/contexts/AppToastContext';
import SuggestSongModal from '@/components/SuggestSongModal';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { useMyChoir } from '@/hooks/useMyChoir';
import { useChoirLiveStatus } from '@/hooks/useChoirLiveStatus';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { filterSongsData } from '@/utils/filterSongsData';
import { extractTrailingEmoji, stripCategoryPrefix } from '@/utils/songUtils';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { useSongTagIndex } from '@/hooks/useSongTags';
import TagCloudSheet from '@/components/song-tags/TagCloudSheet';
import TagChip from '@/components/song-tags/TagChip';
import CantoralOnboarding from '@/components/song-onboarding/CantoralOnboarding';
import { useSettings } from '@/contexts/SettingsContext';
import {
  CANTORAL_ONBOARDING_VERSION,
  shouldAutoOpenOnboarding,
} from '@/utils/cantoralOnboarding';
import { tagCategoryId, type ResolvedTag } from '@/utils/songTags';
import { h } from '@/utils/haptics';
import {
  consumePendingCloudPlaylistCode,
  consumePendingChoirCode,
  consumePendingOfflinePlaylist,
  consumePendingChoirImport,
} from '@/utils/pendingCloudPlaylist';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';

const ALL_SONGS_CATEGORY_ID = '__ALL__';
const ALL_SONGS_CATEGORY_NAME = 'Buscar una canción';
const SELECTED_SONGS_CATEGORY_ID = '__SELECTED_SONGS__';

const isIOS = Platform.OS === 'ios';
/** Respiro tras elegir en el menú nativo, antes de abrir una hoja. */
const NATIVE_MENU_SETTLE_MS = 300;

export default function CategoriesScreen() {
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const layout = useResponsiveLayout();
  // Pantalla raíz del tab Cantoral: colapsa la barra flotante al scrollear y
  // reserva su hueco al final de la lista.
  const { listRef, onScroll, contentPaddingBottom } =
    useTabListScroll<FlatList>('cancionero');
  const styles = useMemo(
    () => createStyles(scheme, layout.isWide, layout.contentMaxWidth),
    [scheme, layout.isWide, layout.contentMaxWidth],
  );
  const isDark = scheme === 'dark';
  // Letra del sistema grande: nombres de categoría en más de una línea.
  const large = useLargeText();
  const glyphColor = themeColors(isDark).link;
  const {
    data: songsData,
    loading,
    offline,
    refresh,
  } = useFirebaseData<Record<
    string,
    { categoryTitle: string; songs: any[] }
  > | null>('songs', 'songs', filterSongsData);

  // Pull-to-refresh: la canción que se subió justo antes de misa, sin salir y
  // volver a entrar. Revalida por `updatedAt`: si nada cambió no se descarga
  // el cantoral entero.
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    h.tap();
    setRefreshing(false);
  }, [refresh]);
  const { selectedSongs } = useSelectedSongs();
  // ⚡ Bolt Optimization:
  // Split the useMemo to prevent re-sorting and re-mapping all categories
  // every time `selectedSongs.length` changes (O(N log N) -> O(1) on selection change).
  const { sortedCategories, baseCategoryItems } = useMemo(() => {
    const actualCategories = songsData ? Object.keys(songsData) : [];
    const sortedCats = actualCategories.sort((a, b) => {
      const titleA = songsData?.[a]?.categoryTitle ?? a;
      const titleB = songsData?.[b]?.categoryTitle ?? b;
      return titleA.localeCompare(titleB);
    });

    const mappedCats = sortedCats.map((cat) => ({
      id: cat,
      name: songsData?.[cat]?.categoryTitle ?? cat,
      songCount: songsData?.[cat]?.songs?.length || 0,
    }));

    return { sortedCategories: sortedCats, baseCategoryItems: mappedCats };
  }, [songsData]);

  const displayCategories = useMemo(() => {
    return [
      {
        id: SELECTED_SONGS_CATEGORY_ID,
        name: 'Tu selección',
        songCount: selectedSongs.length,
      },
      ...baseCategoryItems,
    ];
  }, [baseCategoryItems, selectedSongs.length]);

  const [showForm, setShowForm] = useState(false);
  const { toast } = useToast();

  // ── Etiquetas ────────────────────────────────────────────────────────────
  // El índice se construye sobre los datos ya descargados; el catálogo de
  // metadatos (`songs/tags`) es opcional. Si NO hay ninguna canción etiquetada
  // el botón del header ni siquiera se pinta: nada de un botón que abre una
  // hoja vacía.
  const tagIndex = useSongTagIndex(songsData);
  const hasTags = tagIndex.tags.length > 0;
  const [showTags, setShowTags] = useState(false);
  // La navegación espera a que la hoja esté DESMONTADA: en iOS es un Modal de
  // verdad y empujar una pantalla con él vivo deja la transición a medias.
  const pendingTagRef = useRef<ResolvedTag | null>(null);

  const handleTagsCloseComplete = useCallback(() => {
    const tag = pendingTagRef.current;
    if (!tag) return;
    pendingTagRef.current = null;
    openCantoral('SongsList', {
      categoryId: tagCategoryId([tag.slug]),
      categoryName: tag.label,
    });
  }, []);

  // ── Onboarding («?» del header) ──────────────────────────────────────────
  // Se abre solo la primera vez (por versión) y se vuelve a abrir con el «?».
  // Solo con esta pantalla delante: si un enlace a una playlist o un coro nos
  // ha llevado a otra, espera a la vuelta. Se da por visto al cerrarlo.
  const { settings, setSettings, isLoadingSettings } = useSettings();
  const isFocused = useIsFocused();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [autoDismissed, setAutoDismissed] = useState(false);
  const autoOpen =
    !autoDismissed &&
    isFocused &&
    !!songsData &&
    shouldAutoOpenOnboarding(settings.cantoralOnboarding, isLoadingSettings);
  const onboardingVisible = showOnboarding || autoOpen;
  const openOnboarding = useCallback(() => setShowOnboarding(true), []);
  const closeOnboarding = () => {
    setShowOnboarding(false);
    setAutoDismissed(true);
    if (settings.cantoralOnboarding < CANTORAL_ONBOARDING_VERSION) {
      setSettings({ cantoralOnboarding: CANTORAL_ONBOARDING_VERSION });
    }
  };

  // Etiquetas destacadas (★) en el onboarding o en Etiquetas → Editar:
  // atajos arriba de la lista.
  const featuredTags = useMemo(() => {
    const wanted = new Set(settings.featuredTags);
    return tagIndex.tags.filter((t) => wanted.has(t.slug));
  }, [settings.featuredTags, tagIndex.tags]);
  const openTag = useCallback(
    (tag: ResolvedTag) =>
      openCantoral('SongsList', {
        categoryId: tagCategoryId([tag.slug]),
        categoryName: tag.label,
      }),
    [],
  );

  const handleSuccessSubmit = () => {
    // Sugerir una canción es ocasional: se confirma también con la mano.
    h.formSuccess();
    toast.show({ variant: 'success', label: 'Sugerencia enviada' });
  };

  // Deep link: si llegamos con algo pendiente de la nube (de /playlist?p=1234,
  // /playlist?coro=<id> o /coro?coro=<id>), saltamos a la pantalla de
  // seleccionadas con ese parámetro para que dispare el autoimport o auto-join.
  useEffect(() => {
    const pendingPlaylist = consumePendingCloudPlaylistCode();
    const pendingChoir = consumePendingChoirCode();
    const pendingOffline = consumePendingOfflinePlaylist();
    const pendingChoirImport = consumePendingChoirImport();

    if (pendingOffline) {
      // setParams no funciona para una nueva pantalla; usamos navigate.
      openCantoral('SelectedSongs', { d: pendingOffline });
    } else if (pendingChoirImport) {
      openCantoral('SelectedSongs', { coro: pendingChoirImport });
    } else if (pendingPlaylist) {
      openCantoral('SelectedSongs', { p: pendingPlaylist });
    } else if (pendingChoir) {
      openCantoral('SelectedSongs', { c: pendingChoir });
    }
  }, []);

  // ── Cabecera ─────────────────────────────────────────────────────────────
  // Fuera, solo lo que se usa de verdad: el CORO a la izquierda (un toque y
  // te traes la última playlist de tu coro, sin pasar por «Tu selección») y
  // BUSCAR a la derecha del todo. Lo demás —afinador, etiquetas, sugerir una
  // canción, la ayuda— va al «⋯»: se usan menos y cuatro iconos sueltos
  // obligaban a adivinar qué era cada uno. Son bar items del header NATIVO
  // para que iOS 26 les ponga su cápsula liquid-glass (una por lado).
  const { choir: myChoir, isHydrated: choirHydrated } = useMyChoir();
  const [showMenu, setShowMenu] = useState(false);
  const { isAdmin } = useAdminStatus();
  const hasSongs = sortedCategories.length > 0;
  const headerIconColor = cantoralHeaderTint(isDark);

  // Coro en vivo: si alguien dirige tu coro, el icono lo marca «en directo»
  // y tocarlo te une (sin códigos ni QR). Si ya estás dentro, te lleva a la
  // canción que suena. Si no hay nadie, lo de siempre: la última playlist.
  const choirSession = useChoirSession();
  const choirLive = useChoirLiveStatus(myChoir?.id);
  const inChoirSession = choirSession.mode !== 'off' && !!choirSession.code;
  const choirIsLive = inChoirSession || !!choirLive;

  const onChoirPress = useCallback(() => {
    h.tap();
    if (inChoirSession) {
      openCantoral('SelectedSongs', { ahora: '1', t: String(Date.now()) });
    } else if (myChoir && choirLive) {
      // Mismo camino que el enlace `/coro?coro=<id>`: se une y reemplaza la
      // selección por la del líder (10 s de «Deshacer»).
      openCantoral('SelectedSongs', { c: myChoir.id, t: String(Date.now()) });
    } else if (myChoir) {
      // Mismo camino que el enlace `?coro=<id>`: reemplaza la selección con
      // la última del coro y deja 10 s de «Deshacer».
      openCantoral('SelectedSongs', { coro: myChoir.id });
    } else {
      openCantoral(
        'SelectedSongs',
        choirHydrated ? { hoja: 'elegir-coro' } : undefined,
      );
    }
  }, [myChoir, choirHydrated, choirLive, inChoirSession]);

  const choirButtonLabel = inChoirSession
    ? choirSession.mode === 'master'
      ? 'Estás dirigiendo el coro. Ir a la canción que suena'
      : 'Estás siguiendo al coro. Ir a la canción que suena'
    : myChoir && choirLive
      ? `${myChoir.name}, en directo${
          choirLive.leaderName ? `: dirige ${choirLive.leaderName}` : ''
        }. Toca para seguirle`
      : myChoir
        ? `Traer la última playlist de ${myChoir.name}`
        : 'Elegir tu coro';

  const menuActions = useMemo<(ContextMenuAction & { sfSymbol: string })[]>(
    () => [
      {
        key: 'tuner',
        label: 'Afinador',
        icon: 'graphic-eq',
        sfSymbol: 'waveform',
        onPress: () => openCantoral('Tuner'),
      },
      ...(hasTags
        ? [
            {
              key: 'tags',
              label: 'Etiquetas',
              icon: 'sell' as const,
              sfSymbol: 'tag',
              onPress: () => setShowTags(true),
            },
          ]
        : []),
      ...(myChoir
        ? [
            {
              key: 'choir',
              label: `Playlists de ${myChoir.name}`,
              icon: 'groups' as const,
              sfSymbol: 'person.3',
              onPress: () => openCantoral('SelectedSongs', { hoja: 'coro' }),
            },
          ]
        : []),
      // Sugerir y la ayuda necesitan el cantoral descargado (sus hojas solo
      // se montan con la lista). El afinador funciona siempre, también sin
      // conexión y sin canciones.
      ...(hasSongs
        ? [
            {
              key: 'suggest',
              label: 'Sugerir una canción',
              icon: 'add-circle-outline' as const,
              sfSymbol: 'plus.bubble',
              onPress: () => setShowForm(true),
            },
            {
              key: 'help',
              label: 'Cómo ver las canciones',
              icon: 'help-outline' as const,
              sfSymbol: 'questionmark.circle',
              onPress: openOnboarding,
            },
          ]
        : []),
      ...(isAdmin
        ? [
            {
              key: 'new-song',
              label: 'Nueva canción',
              icon: 'post-add' as const,
              sfSymbol: 'doc.badge.plus',
              onPress: () => openCantoral('SongEditor', { nueva: '1' }),
            },
            {
              key: 'reorder-songs',
              label: 'Ordenar canciones',
              icon: 'swap-vert' as const,
              sfSymbol: 'arrow.up.arrow.down',
              onPress: () => openCantoral('SongReorder'),
            },
          ]
        : []),
    ],
    [hasTags, hasSongs, myChoir, openOnboarding, isAdmin],
  );
  // iOS: el «⋯» es el menú NATIVO del sistema (UIMenu). Con la hoja propia,
  // cada opción que abre OTRA hoja (etiquetas, sugerir, la ayuda) tenía que
  // esperar a que la primera terminara de irse, y en iOS a veces no llegaba
  // a abrirse nunca: un Modal no se presenta mientras otro se está quitando.
  // El menú del sistema no es un Modal, así que no hay nada que esperar.
  const nativeMenu = isIOS ? (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu
        icon="ellipsis"
        tintColor={headerIconColor}
        accessibilityLabel="Más opciones del cantoral"
      >
        {menuActions.map((a) => (
          <Stack.Toolbar.MenuAction
            key={a.key}
            icon={a.sfSymbol as never}
            onPress={() => {
              h.tap();
              // Que el menú termine de cerrarse antes de presentar una hoja.
              setTimeout(a.onPress, NATIVE_MENU_SETTLE_MS);
            }}
          >
            {a.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
      <Stack.Toolbar.Button
        icon="magnifyingglass"
        tintColor={headerIconColor}
        accessibilityLabel="Buscar canción"
        onPress={() =>
          openCantoral('SongsList', {
            categoryId: ALL_SONGS_CATEGORY_ID,
            categoryName: ALL_SONGS_CATEGORY_NAME,
          })
        }
      />
    </Stack.Toolbar>
  ) : null;

  const menuSheet = (
    <ContextMenuSheet
      visible={showMenu}
      onClose={() => setShowMenu(false)}
      title="Cantoral"
      actions={menuActions}
    />
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <PressableFeedback
          onPress={onChoirPress}
          style={styles.headerNativeButton}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={choirButtonLabel}
        >
          <MaterialIcons name="groups" size={24} color={headerIconColor} />
          {choirIsLive ? (
            <View
              style={[
                styles.choirLiveDot,
                { backgroundColor: liveDotColor(isDark) },
              ]}
            />
          ) : null}
        </PressableFeedback>
      ),
      // En iOS la derecha la pone `Stack.Toolbar` (más abajo), con el menú del
      // sistema.
      headerRight: isIOS
        ? undefined
        : () => (
            <View style={styles.headerActions}>
              <PressableFeedback
                onPress={() => {
                  h.tap();
                  setShowMenu(true);
                }}
                style={styles.headerNativeButton}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Más opciones del cantoral"
              >
                <MaterialIcons
                  name="more-horiz"
                  size={24}
                  color={headerIconColor}
                />
              </PressableFeedback>
              <PressableFeedback
                onPress={() =>
                  openCantoral('SongsList', {
                    categoryId: ALL_SONGS_CATEGORY_ID,
                    categoryName: ALL_SONGS_CATEGORY_NAME,
                  })
                }
                style={styles.headerNativeButton}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Buscar canción"
              >
                <MaterialIcons
                  name="search"
                  size={24}
                  color={headerIconColor}
                />
              </PressableFeedback>
            </View>
          ),
    });
  }, [
    navigation,
    styles,
    headerIconColor,
    onChoirPress,
    choirButtonLabel,
    choirIsLive,
    isDark,
  ]);

  // En iPad/web amplio rendiriamos la "Tu selección" en una card destacada
  // de ancho completo arriba, y las categorías reales en un grid de 2-3 cols
  // según ancho (3 cols en iPad landscape / desktop, 2 cols en iPad portrait).
  const isWideLayout = layout.isWide;
  const numColumns = layout.gridColumns;
  const gridData = useMemo(() => {
    if (!isWideLayout) return displayCategories;
    // En grid, la primera card ("Tu selección") la rendirizamos a parte
    // como hero/banner, así que la sacamos de los items del grid.
    return displayCategories.slice(1);
  }, [displayCategories, isWideLayout]);

  const lastIndex = gridData.length - 1;
  const renderItem = useCallback(
    ({
      item,
      index,
    }: {
      item: (typeof displayCategories)[0];
      index: number;
    }) => {
      const isSpecial = item.id === SELECTED_SONGS_CATEGORY_ID;
      const { emoji, cleanText } = isSpecial
        ? { emoji: '', cleanText: item.name }
        : extractTrailingEmoji(item.name);
      const displayName = isSpecial
        ? cleanText
        : stripCategoryPrefix(cleanText);
      const onPress = () => {
        if (item.id === SELECTED_SONGS_CATEGORY_ID) {
          openCantoral('SelectedSongs');
        } else {
          openCantoral('SongsList', {
            categoryId: item.id,
            categoryName: item.name,
          });
        }
      };

      // ── Layout iPad: tarjeta cuadrada tipo dashboard ────────────────
      if (isWideLayout && !isSpecial) {
        return (
          <PressableFeedback onPress={onPress} style={styles.gridCard}>
            <PressableFeedback.Highlight />
            {emoji ? (
              <View style={styles.gridCardEmojiWrap}>
                <Text style={styles.gridCardEmoji}>{emoji}</Text>
              </View>
            ) : null}
            <Text style={styles.gridCardTitle} numberOfLines={2}>
              {displayName}
            </Text>
            <Text style={styles.gridCardCount}>
              {item.songCount} {item.songCount === 1 ? 'canción' : 'canciones'}
            </Text>
          </PressableFeedback>
        );
      }

      // ── Layout móvil ──────────────────────────────────────────────────
      // «Tu selección» va suelta y destacada; las categorías, en UNA lista
      // agrupada con separadores finos, como agrupa iOS sus ajustes. Antes
      // eran 16 tarjetas con su sombra cada una: más alto, más ruido y
      // ninguna jerarquía entre lo tuyo y el catálogo.
      if (isSpecial) {
        const count = item.songCount;
        return (
          <View>
            <PressableFeedback
              onPress={onPress}
              style={[styles.row, styles.selectionRow]}
              accessibilityRole="button"
              accessibilityLabel={`Tu selección, ${
                count === 0
                  ? 'vacía'
                  : `${count} ${count === 1 ? 'canción' : 'canciones'}`
              }`}
            >
              <PressableFeedback.Highlight />
              <View style={[styles.rowIcon, styles.selectionIcon]}>
                {emoji ? (
                  <Text style={styles.emojiText}>{emoji}</Text>
                ) : (
                  <MaterialIcons
                    name="queue-music"
                    size={22}
                    color={glyphColor}
                  />
                )}
              </View>
              <View style={styles.selectionContent}>
                <Text style={[styles.rowTitle, styles.selectionTitle]}>
                  {displayName}
                </Text>
                <Text style={styles.selectionSubtitle} numberOfLines={2}>
                  {count === 0
                    ? 'Añade canciones desde el cantoral'
                    : `${count} ${count === 1 ? 'canción' : 'canciones'}`}
                </Text>
              </View>
              <MaterialIcons
                name="chevron-right"
                size={20}
                color={themeColors(isDark).link}
              />
            </PressableFeedback>
          </View>
        );
      }

      // `index` cuenta «Tu selección» (posición 0): la primera categoría es 1.
      const isFirst = index === 1;
      const isLast = index === lastIndex;
      const row = (
        <PressableFeedback
          onPress={onPress}
          style={[
            styles.row,
            styles.groupRow,
            isFirst && styles.groupFirst,
            isLast && styles.groupLast,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${displayName}, ${item.songCount} ${
            item.songCount === 1 ? 'canción' : 'canciones'
          }`}
        >
          <PressableFeedback.Highlight />
          {emoji ? (
            <View style={styles.rowIcon}>
              {/* Emoji en un recuadro de 36 px: techo de cromo. */}
              <Text
                style={styles.emojiText}
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              >
                {emoji}
              </Text>
            </View>
          ) : null}
          <View style={[styles.rowContent, !isLast && styles.rowDivider]}>
            {/* Dos líneas: el nombre identifica la categoría y uno largo
                («Cantos a María y a los santos de…») no se podía leer. */}
            <Text style={styles.rowTitle} numberOfLines={large ? 3 : 2}>
              {displayName}
            </Text>
            <Text style={styles.rowCount}>{item.songCount}</Text>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={isDark ? SystemGray.dark.gray : SystemGray.light.gray3}
            />
          </View>
        </PressableFeedback>
      );
      if (!isFirst) return row;
      return (
        <View>
          <Text style={styles.groupLabel} accessibilityRole="header">
            Categorías
          </Text>
          {row}
        </View>
      );
    },
    [isDark, isWideLayout, styles, lastIndex, glyphColor, large],
  );

  // ── Hero "Tu selección" para iPad ────────────────────────────────────
  const renderSelectionHero = useCallback(() => {
    if (!isWideLayout) return null;
    const selectionItem = displayCategories[0];
    if (!selectionItem) return null;
    return (
      <View>
        <PressableFeedback
          onPress={() => openCantoral('SelectedSongs')}
          style={styles.heroCard}
        >
          <PressableFeedback.Highlight />
          <View style={styles.heroEmojiWrap}>
            <MaterialIcons name="queue-music" size={30} color={glyphColor} />
          </View>
          <View style={styles.heroContent}>
            <Text style={styles.heroTitle}>Tu selección</Text>
            <Text style={styles.heroSubtitle}>
              {selectionItem.songCount === 0
                ? 'Añade canciones para tenerlas a mano'
                : `${selectionItem.songCount} ${
                    selectionItem.songCount === 1 ? 'canción' : 'canciones'
                  }`}
            </Text>
          </View>
          <MaterialIcons
            name="chevron-right"
            size={24}
            color={themeColors(isDark).link}
          />
        </PressableFeedback>
      </View>
    );
  }, [isWideLayout, displayCategories, isDark, styles, glyphColor]);

  const sectionLabel = useCallback(() => {
    if (!isWideLayout) return null;
    return <Text style={styles.sectionLabel}>Categorías</Text>;
  }, [isWideLayout, styles]);

  const listHeader = useMemo(
    () => (
      <View>
        {featuredTags.length > 0 && (
          <View style={styles.featuredTags}>
            {featuredTags.map((tag) => (
              <TagChip
                key={tag.slug}
                tag={tag}
                isDark={isDark}
                onPress={openTag}
              />
            ))}
          </View>
        )}
        {renderSelectionHero()}
        {sectionLabel()}
      </View>
    ),
    [renderSelectionHero, sectionLabel, featuredTags, isDark, openTag, styles],
  );

  if (loading && sortedCategories.length === 0) {
    return (
      <>
        <ListSkeleton
          isDark={isDark}
          label="Cargando el cantoral"
          maxWidth={isWideLayout ? layout.contentMaxWidth : undefined}
        />
        {menuSheet}
      </>
    );
  }

  // Sin caché y sin haber podido descargar (primer arranque sin red): antes
  // quedaba una única fila, «Tu selección», sin ninguna explicación, y parecía
  // que el cantoral estaba roto. El reintento lo hace el hook solo al volver
  // la red; si hay red y aun así falló, se puede reintentar a mano.
  if (!loading && sortedCategories.length === 0) {
    return (
      <View style={[styles.container, styles.centered]}>
        <EmptyState
          icon={offline ? 'cloud-off' : 'library-music'}
          title={offline ? 'Sin conexión' : 'No hay canciones'}
          subtitle="El cantoral se descarga la primera vez que hay internet y luego funciona sin conexión."
          actionLabel={offline ? undefined : 'Reintentar'}
          onAction={offline ? undefined : onRefresh}
        />
        {menuSheet}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animated.FlatList
        ref={listRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={gridData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: contentPaddingBottom },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={10}
        maxToRenderPerBatch={15}
        windowSize={5}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={listHeader}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        // Cambiar numColumns en runtime requiere remontar la lista.
        key={`cats-${numColumns}`}
        refreshControl={
          Platform.OS === 'web' ? undefined : (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={headerIconColor}
            />
          )
        }
      />

      <TagCloudSheet
        visible={showTags}
        onClose={() => setShowTags(false)}
        tags={tagIndex.tags}
        onSelectTag={(tag) => {
          pendingTagRef.current = tag;
          setShowTags(false);
        }}
        onCloseComplete={handleTagsCloseComplete}
      />

      <CantoralOnboarding
        visible={onboardingVisible}
        onClose={closeOnboarding}
        songsData={songsData}
        tags={tagIndex.tags}
      />

      {nativeMenu}
      {menuSheet}

      <SuggestSongModal
        visible={showForm}
        onClose={() => setShowForm(false)}
        availableCategories={sortedCategories}
        songsData={songsData}
        onSuccess={handleSuccessSubmit}
      />
    </View>
  );
}

const createStyles = (
  scheme: 'light' | 'dark' | null,
  isWide: boolean,
  contentMaxWidth: number,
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
    // Botones del header NATIVO (sugerir/buscar). Minimal —solo padding, sin
    // fondo— para que iOS 26 los envuelva en su cápsula liquid-glass.
    // Atajos a las etiquetas elegidas en el onboarding.
    featuredTags: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      paddingHorizontal: isWide ? 0 : spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginRight: Platform.OS === 'web' ? 8 : 0,
    },
    headerNativeButton: {
      padding: 6,
    },
    // «En directo» sobre el icono del coro: un punto en su esquina. Sin aro:
    // la cabecera es cristal en iOS y amarilla en Android, y un aro de un
    // color fijo solo encajaría en una de las dos.
    choirLiveDot: {
      position: 'absolute',
      top: spacing.xs,
      right: spacing.xs,
      width: spacing.sm,
      height: spacing.sm,
      borderRadius: radii.pillFull,
    },
    listContent: {
      paddingHorizontal: isWide ? 24 : 16,
      ...(isWide
        ? {
            maxWidth: contentMaxWidth,
            width: '100%',
            alignSelf: 'center',
          }
        : null),
    },
    // ── Móvil: «Tu selección» suelta + lista agrupada ───────────────────
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: themeColors(isDark).background,
      paddingLeft: 14,
    },
    selectionRow: {
      marginTop: 12,
      paddingRight: 12,
      paddingVertical: 12,
      borderRadius: radii.lg,
      backgroundColor: isDark ? KeyPillColors.bgDark : KeyPillColors.bgLight,
      borderWidth: 1,
      borderColor: isDark
        ? KeyPillColors.borderDark
        : KeyPillColors.borderLight,
    },
    selectionIcon: {
      backgroundColor: isDark ? colors.primary : KeyPillColors.borderLight,
    },
    selectionContent: {
      flex: 1,
    },
    selectionTitle: {
      color: themeColors(isDark).link,
      flex: 0,
    },
    selectionSubtitle: {
      ...typography.caption,
      color: themeColors(isDark).textSecondary,
      marginTop: 1,
    },
    groupLabel: {
      ...typography.overline,
      color: themeColors(isDark).textMuted,
      marginTop: 24,
      marginBottom: 8,
      paddingLeft: 14,
    },
    groupRow: {},
    groupFirst: {
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
    },
    groupLast: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: radii.sm,
      backgroundColor: themeColors(isDark).backgroundSunken,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    emojiText: {
      fontSize: 20,
    },
    rowContent: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 52,
      // Aire para cuando el nombre ocupa dos líneas (con una no se nota).
      paddingVertical: spacing.sm,
      paddingRight: 10,
      gap: 6,
    },
    // El separador empieza DESPUÉS del icono, como en iOS: separa filas, no
    // corta la columna de iconos.
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: themeColors(isDark).separator,
    },
    rowTitle: {
      ...typography.body,
      fontWeight: '600',
      color: themeColors(isDark).text,
      letterSpacing: -0.2,
      flex: 1,
    },
    rowCount: {
      ...typography.subhead,
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
    // ── iPad: hero + grid ───────────────────────────────────────────────
    sectionLabel: {
      ...typography.overline,
      color: themeColors(isDark).textMuted,
      marginTop: 22,
      marginBottom: 12,
      paddingLeft: 4,
    },
    heroCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? KeyPillColors.bgDark : KeyPillColors.bgLight,
      borderRadius: radii.xl,
      paddingHorizontal: 22,
      paddingVertical: 20,
      marginTop: 18,
      borderWidth: 1,
      borderColor: isDark
        ? KeyPillColors.borderDark
        : KeyPillColors.borderLight,
      gap: 18,
    },
    heroEmojiWrap: {
      width: 56,
      height: 56,
      borderRadius: radii.lg,
      backgroundColor: isDark ? colors.primary : KeyPillColors.borderLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    heroEmoji: {
      fontSize: 30,
    },
    heroContent: {
      flex: 1,
    },
    heroTitle: {
      ...typography.h2,
      letterSpacing: -0.4,
      color: themeColors(isDark).link,
      marginBottom: 4,
    },
    heroSubtitle: {
      ...typography.subhead,
      color: themeColors(isDark).textSecondary,
      lineHeight: 19,
    },
    gridRow: {
      gap: 14,
      marginBottom: 14,
    },
    gridCard: {
      flex: 1,
      backgroundColor: themeColors(isDark).background,
      borderRadius: radii.xl,
      paddingVertical: 22,
      paddingHorizontal: 18,
      minHeight: 140,
      justifyContent: 'flex-start',
      // La sombra de card del sistema (≤ 0,1). La propia llegaba a 0,3 en
      // oscuro (0,4 en web) y dejaba un halo sucio alrededor de cada tarjeta.
      ...shadows.card,
    },
    gridCardEmojiWrap: {
      width: 52,
      height: 52,
      borderRadius: radii.lg,
      backgroundColor: isDark
        ? Colors.dark.card
        : themeColors(isDark).backgroundSunken,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 14,
    },
    gridCardEmoji: {
      fontSize: 28,
    },
    gridCardTitle: {
      ...typography.title,
      fontWeight: '700',
      letterSpacing: -0.3,
      color: themeColors(isDark).text,
      lineHeight: 21,
      marginBottom: 4,
    },
    gridCardCount: {
      ...typography.caption,
      fontWeight: '500',
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
  });
};
