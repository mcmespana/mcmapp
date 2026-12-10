import { useAdminStatus } from '@/hooks/useAdminStatus';
import { logger } from '@/utils/logger';
import {
  useCallback,
  useEffect,
  useState,
  useLayoutEffect,
  useRef,
  useMemo,
} from 'react';
import {
  StyleSheet,
  View,
  Platform,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import SongSwipePeek from '@/components/SongSwipePeek';
import { useGestureHint } from '@/hooks/useGestureHint';
import { scheduleOnRN } from 'react-native-worklets';
import { MaterialIcons } from '@/components/ui/icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { rubberBand, shouldCommitGesture } from '@/utils/gesturePhysics';
import { PressableFeedback } from 'heroui-native';
import SongDisplay from '@/components/SongDisplay';
import { useSongProcessor } from '@/hooks/useSongProcessor';
import { useForceCompact } from '@/components/tabs/tabBarController';
import { useKeepAwakeWhileFocused } from '@/hooks/useKeepAwakeWhileFocused';
import { useSuppressCarismochito } from '@/hooks/useSuppressCarismochito';
import { trackEvent } from '@/utils/analytics';
import SongControls from '@/components/SongControls';
import type { SheetViewOptions } from '@/components/SongFontBottomSheet';
import {
  useHeaderHeight,
  useIsFocused,
  useNavigation,
  type NavigationProp,
  type ParamListBase,
} from 'expo-router/react-navigation';
import { useLocalSearchParams } from 'expo-router';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';
import { useRouteSong } from '@/hooks/useRouteSong';
import { openCantoral } from '@/utils/cantoralNavigation';
import {
  songRouteParams,
  type SongFullscreenRouteParams,
  type SongNavItem,
  type SongRouteParams,
  type SongSource,
} from '@/utils/songNavList';
import EmptyState from '@/components/ui/EmptyState';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { choirCurrentForSong } from '@/services/choirSessionService';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { SONG_FONTS, useSettings } from '@/contexts/SettingsContext';
import { hasArrangements, insertArrangementAtLine } from '@/utils/arrangements';
import { useColorScheme } from '@/hooks/useColorScheme';
import ChoirSessionBanner, {
  CHOIR_BANNER_SPACING,
} from '@/components/playlist/ChoirSessionBanner';
import ArrangementInputModal from '@/components/ArrangementInputModal';
import * as Clipboard from 'expo-clipboard';
import brandColors, { SwipeColors, themeColors } from '@/constants/colors';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import {
  durations,
  motionEasings,
  reaEasings,
  springs,
} from '@/constants/animations';
import { h } from '@/utils/haptics';
import { useToast } from '@/contexts/AppToastContext';
import { pushWithRetry } from '@/services/firebaseWrites';
import { hasSongMedia } from '@/types/songMedia';
import { useSongTags } from '@/hooks/useSongTags';
import { resolveTag, tagCategoryId, type ResolvedTag } from '@/utils/songTags';
import SongMediaSheet from '@/components/song-media/SongMediaSheet';
import FloatingMediaPlayer, {
  type FloatingMediaSource,
} from '@/components/song-media/FloatingMediaPlayer';
import { radii } from '@/constants/uiStyles';
import { useSongWebLocation } from '@/hooks/useSongWebLocation';
import SongLinkViewer, {
  type SongLinkSource,
} from '@/components/song-media/SongLinkViewer';

// Apple iOS system green — used as a "selected/done" tint inside the
// add/remove song button. Not part of the MCM brand palette: it's an
// intentional native iOS convention preserved for visual consistency.
const APPLE_SYSTEM_GREEN = SwipeColors.add;
/** Desde qué tamaño rebota el ✓ al añadir la canción a tu selección. */
const ADD_POP_FROM = 0.6;

const availableFonts = SONG_FONTS.map((f) => ({ ...f }));

// Atajos de teclado del detalle (web). Fuera del componente: un array nuevo en
// cada render haría que el atajo se volviera a registrar cada vez.
/**
 * Swipe entre canciones: se cambia al soltar si se ha arrastrado más de esto
 * (px) o se suelta más rápido que esto (px/s). Basta con UNO de los dos.
 */
const SONG_SWIPE_DISTANCE = 80;
const SONG_SWIPE_VELOCITY = 500;
/**
 * Pista de las primeras veces: la letra se aparta esto (px) — menos que el
 * umbral, así que la pastilla asoma sin «armarse» — y vuelve.
 */
const HINT_NUDGE = 64;
/** Espera antes de la pista (que la letra haya cargado) y cuánto se queda. */
const HINT_DELAY_MS = 1100;
const HINT_HOLD_MS = 900;
const HINT_REVEAL_MS = 2200;

/** Título para la pastilla, sin el «12. » del número del cantoral. */
const peekTitle = (title: string | undefined) =>
  (title ?? '').replace(/^\d+\.\s*/, '');

const KEYS_TRANSPOSE_UP = ['+', '='];
const KEYS_TRANSPOSE_DOWN = ['-'];

/** La canción que se pinta, ya resuelta (ver `hooks/useRouteSong.ts`). */
interface SongDetailParams {
  filename: string;
  title?: string;
  author?: string;
  key?: string;
  capo?: number;
  duration?: string;
  content?: string;
  media?: SongNavItem['media'];
  /** Lista por la que se pasa de canción y su id en `utils/songNavList`. */
  navigationList?: SongNavItem[];
  currentIndex?: number;
  source?: SongSource;
  firebaseCategory?: string;
}

/**
 * Ruta `/cancionero/cancion`. Los params son texto (`filename`, `list`,
 * `currentIndex`…): la canción se lee de la lista con la que se abrió o del
 * catálogo. Mientras el catálogo carga en frío (un enlace, una recarga) se
 * espera; si no aparece, se dice.
 */
export default function SongDetailScreen() {
  const params = useLocalSearchParams<SongRouteParams>();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { song, list, index, firebaseCategory, loading } = useRouteSong(params);
  const isDark = useColorScheme() === 'dark';
  if (!song) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: themeColors(isDark).background },
        ]}
      >
        {loading ? null : (
          <EmptyState
            icon="music-off"
            title="No encontramos esta canción"
            subtitle="Puede que la hayan quitado del cantoral o que el enlace esté mal copiado."
            actionLabel="Volver"
            onAction={() =>
              navigation.canGoBack()
                ? navigation.goBack()
                : openCantoral('Categories')
            }
          />
        )}
      </View>
    );
  }
  return (
    <SongDetailBody
      navigation={navigation}
      route={{
        params: {
          filename: song.filename,
          // En las listas el título lleva el número delante («18. Alegre…»).
          title: song.title?.replace(/^\d+\.\s*/, ''),
          author: song.author,
          key: song.key,
          capo: song.capo,
          duration: song.duration,
          content: song.content ?? '',
          media: song.media,
          navigationList: list ?? undefined,
          currentIndex: index,
          source: params.source,
          firebaseCategory,
        },
      }}
    />
  );
}

function SongDetailBody({
  route,
  navigation,
}: {
  route: { params: SongDetailParams };
  navigation: NavigationProp<ParamListBase>;
}) {
  // La barra de pestañas se queda COMPACTA mientras se lee una canción: aquí
  // lo que importa es que quepa la mayor cantidad de letra posible.
  useForceCompact(true);
  // Con el móvil en el atril la pantalla no se apaga a mitad de canción. Solo
  // con el foco: al abrir la pantalla completa encima o irse a otra pestaña,
  // el detalle sigue montado y no hace falta.
  useKeepAwakeWhileFocused('song-detail');
  // Es la hoja con la que se canta: Carismochito no se asoma aquí.
  useSuppressCarismochito();

  const {
    filename,
    title: _navScreenTitle,
    author,
    key,
    capo,
    duration,
    content,
    media: routeMedia,
    navigationList,
    currentIndex,
    source,
    firebaseCategory,
  } = route.params;

  // Web: título de la pestaña y URL `/cancion?f=…` de la canción abierta.
  useSongWebLocation(filename, _navScreenTitle);

  // Analítica: una canción abierta por navegación, no por render. `source` lo
  // pone quien navega: 'category' desde una categoría, 'selection' desde la
  // playlist, y sin valor cuando se llega por la búsqueda global.
  useEffect(() => {
    trackEvent('cancion_abierta', {
      categoria: firebaseCategory ?? 'desconocida',
      origen:
        source === 'selection'
          ? 'playlist'
          : source === 'category'
            ? 'lista'
            : 'busqueda',
    });
    // Solo al cambiar de canción, no en cada re-render de la misma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);
  const {
    addSong,
    removeSong,
    isSongSelected,
    getSelectedSong,
    setTranspose: setSelectionTranspose,
    setCapoOverride: setSelectionCapoOverride,
  } = useSelectedSongs();
  const { toast } = useToast();
  const choir = useChoirSession();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  // Alto real del header transparente (incluye la barra de estado). En iPad
  // es más alto que los 44 pt del iPhone que se daban por hechos.
  const headerHeight = useHeaderHeight();

  const { settings, setSettings, isLoadingSettings } = useSettings();
  const { isAdmin } = useAdminStatus();
  const {
    chordsVisible,
    fontSize: currentFontSizeEm,
    fontFamily: currentFontFamily,
    notation,
    compactView,
    verseNumbers,
    chorusStyle,
    chorusLabel,
    airy,
    songMap,
  } = settings;

  // Edición de arreglos por long-press (solo admin). El índice apunta a una
  // línea del ChordPro vivo (`originalChordPro`); el texto de preview es la
  // línea sobre la que se insertará.
  const [arrModalVisible, setArrModalVisible] = useState(false);
  const [arrLineIndex, setArrLineIndex] = useState<number | null>(null);
  const [arrSaving, setArrSaving] = useState(false);
  const [arrError, setArrError] = useState<string | null>(null);

  // El ChordPro VIVO: el que llega con la canción, salvo que se haya editado
  // aquí mismo (arreglos del admin). La edición se guarda JUNTO al fichero al
  // que pertenece, así que al pasar a otra canción deja de contar sola — antes
  // hacía falta un efecto que volcara `content` en estado en cada cambio.
  const [edited, setEdited] = useState<{
    filename?: string;
    text: string;
  } | null>(null);
  const originalChordPro =
    edited && filename !== undefined && edited.filename === filename
      ? edited.text
      : (content ?? null);
  const setOriginalChordPro = (text: string) => setEdited({ filename, text });
  // Si la canción está en la selección, su `transpose` vive en el contexto
  // (single source of truth). Si no, usamos este estado local efímero.
  const selectedMeta = getSelectedSong(filename);
  const [localTranspose, setLocalTranspose] = useState(0);
  const [localCapoOverride, setLocalCapoOverride] = useState<number | null>(
    null,
  );
  // Arreglos {arr:}: visibilidad efímera por canción. Si la canción tiene
  // arreglos, se muestran activados por defecto; ocultarlos no se persiste ni
  // se arrastra a otras canciones (se resetea al cambiar de canción).
  // Basado en el ChordPro VIVO (`originalChordPro`) para que, si el admin añade
  // un arreglo, se detecte y se muestre al instante. Cae a `content` mientras
  // el estado vivo aún no está poblado.
  const songHasArrangements = useMemo(
    () => hasArrangements(originalChordPro ?? content),
    [originalChordPro, content],
  );
  const [arrangementsVisible, setArrangementsVisible] = useState(true);
  // En modo coro:
  //  - el MAESTRO publica el transpose visible (local o seleccionado).
  //  - el ESCLAVO usa el transpose del maestro salvo que tenga override.
  const masterCurrent = choir.session?.current;
  const slaveTransposeFromChoir =
    choir.mode === 'slave' && masterCurrent?.filename === filename
      ? (choir.overrideTranspose ?? masterCurrent.transpose)
      : null;
  const currentTranspose =
    slaveTransposeFromChoir !== null
      ? slaveTransposeFromChoir
      : selectedMeta
        ? selectedMeta.transpose
        : localTranspose;

  // Capo override: selección > local efímero. El coro master publica el
  // override; el esclavo usa el de la selección local (no el del master).
  const currentCapoOverride =
    selectedMeta?.capoOverride !== undefined
      ? (selectedMeta.capoOverride ?? null)
      : localCapoOverride;
  const effectiveCapo =
    currentCapoOverride !== null ? currentCapoOverride : capo;

  const slideAnim = useSharedValue(0);
  // Pastillas «Anterior/Siguiente» (SongSwipePeek): se apagan al cambiar de
  // canción para que no asome la del otro lado mientras entra la nueva.
  const peekEnabled = useSharedValue(1);
  const swipeArmed = useSharedValue(false);
  // Pista de las primeras veces (ver el efecto junto al gesto).
  const hintReveal = useSharedValue(0);
  const hintPlayed = useRef(false);
  const swipeHint = useGestureHint('cantoral.swipeSong');
  const markSwipeLearned = swipeHint.markLearned;
  const reducedMotion = useReducedMotion();
  // El ✓ de «Añadir a tu selección» entra con un rebote corto: guardar una
  // canción es un momento ocasional y merece su pequeño «¡hecho!». Al quitarla
  // no hay rebote (quitar no se celebra).
  const addPop = useSharedValue(1);
  const addPopStyle = useAnimatedStyle(() => ({
    transform: [{ scale: addPop.get() }],
  }));
  const screenWidth = Dimensions.get('window').width;

  const {
    songHtml,
    isLoadingSong: isSongProcessing,
    styleState,
    songError,
    sheetInfo,
  } = useSongProcessor({
    originalChordPro,
    currentTranspose,
    chordsVisible,
    arrangementsVisible: songHasArrangements && arrangementsVisible,
    compact: compactView,
    verseNumbers,
    chorusStyle,
    chorusLabel,
    airy,
    songMap,
    currentFontSizeEm,
    currentFontFamily,
    notation,
    author,
    key,
    capo: effectiveCapo,
    duration,
    isDark,
    adminMode: isAdmin,
  });

  const isSelected = isSongSelected(filename);

  // ── Reporte de canciones con error de sintaxis (cola `songs/fallitos`) ──
  // Si una canción no se puede parsear, avisamos a quien mantiene el cantoral
  // dejando el fallo en Firebase. Solo una vez por canción+línea para no
  // inundar la cola en cada re-render.
  const reportedFallitoRef = useRef<string | null>(null);
  useEffect(() => {
    if (!songError || !filename) return;
    const reportKey = `${filename}::${songError.line ?? '?'}::${songError.column ?? '?'}`;
    if (reportedFallitoRef.current === reportKey) return;
    reportedFallitoRef.current = reportKey;
    (async () => {
      try {
        await pushWithRetry('songs/fallitos', {
          filename,
          category: firebaseCategory ?? null,
          title: _navScreenTitle ?? null,
          author: author ?? null,
          message: songError.message,
          line: songError.line,
          column: songError.column,
          lineText: songError.lineText,
          reportedAt: new Date().toISOString(),
          timestamp: Date.now(),
          platform: Platform.OS,
          status: 'syntax-error',
        });
      } catch (err) {
        logger.error('Error reportando canción con fallo a Firebase:', err);
      }
    })();
  }, [songError, filename, firebaseCategory, _navScreenTitle, author]);

  // ── Multimedia ──
  const media = useMemo(() => routeMedia ?? null, [routeMedia]);
  const songHasMedia = hasSongMedia(media);
  const [showMediaSheet, setShowMediaSheet] = useState(false);

  // Etiquetas de la canción, resueltas contra el catálogo para pintarlas con
  // su emoji y su nombre bonito en la ficha.
  const tagIndex = useSongTags();
  const songTags = useMemo(
    () => (media?.tags ?? []).map((slug) => resolveTag(slug, tagIndex)),
    [media?.tags, tagIndex],
  );
  const pendingTagRef = useRef<ResolvedTag | null>(null);
  const [floatingMedia, setFloatingMedia] =
    useState<FloatingMediaSource | null>(null);
  // Fuente elegida en la hoja que espera a que la hoja termine de cerrarse.
  const pendingMediaRef = useRef<FloatingMediaSource | null>(null);
  // Enlace (partitura de Drive u otra web) a ver a pantalla completa. Mismo
  // baile que el reproductor: se apunta y nace cuando la hoja se desmonta.
  const [linkSource, setLinkSource] = useState<SongLinkSource | null>(null);
  const pendingLinkRef = useRef<SongLinkSource | null>(null);

  // Al cambiar de canción (swipe) se resetean los estados efímeros: se cierra
  // el cajón de multimedia —el reproductor flotante NO, que sobrevive porque es
  // la misma instancia montada— y vuelven a su sitio transposición, cejilla y
  // visibilidad de arreglos. Se ajusta DURANTE el render (el patrón que
  // documenta React para "cambiar estado cuando cambia una prop"), así la
  // canción nueva ya sale con sus valores en el primer render en vez de pintar
  // uno intermedio con los de la anterior.
  const [lastSong, setLastSong] = useState({ filename, content });
  if (lastSong.filename !== filename) {
    setShowMediaSheet(false);
    // El visor de enlaces SÍ se cierra (a diferencia del reproductor): lo que
    // hay abierto es la partitura de la canción que acabas de dejar atrás.
    // El ref pendiente no se toca aquí (no se puede escribir un ref durante el
    // render), igual que pendingMediaRef/pendingTagRef: lo limpia quien lo
    // consume en `onCloseComplete`.
    setLinkSource(null);
  }
  if (lastSong.filename !== filename || lastSong.content !== content) {
    setLastSong({ filename, content });
    setLocalTranspose(0);
    setLocalCapoOverride(null);
    setArrangementsVisible(true);
  }

  // Pantalla completa: desde el menú «⋯» y, más a mano, desde la cabecera.
  const openFullscreen = useCallback(() => {
    // La letra viva (con los arreglos que el admin acabe de añadir) y el tono
    // con el que se está viendo: antes la pantalla completa volvía siempre al
    // tono original. La letra no cabe en la ruta: viaja en la lista
    // (`utils/songNavList`), que sin lista es solo esta canción.
    const live = originalChordPro ?? content ?? '';
    const inList =
      navigationList && typeof currentIndex === 'number'
        ? navigationList
        : null;
    const list: SongNavItem[] = inList
      ? inList.map((s, i) => (i === currentIndex ? { ...s, content: live } : s))
      : [
          {
            filename,
            title: _navScreenTitle ?? filename,
            author,
            key,
            capo,
            content: live,
            media: routeMedia,
          },
        ];
    const params: SongFullscreenRouteParams = {
      ...songRouteParams({
        filename,
        list,
        currentIndex: inList ? currentIndex : 0,
        source,
        firebaseCategory,
      }),
      transpose: String(currentTranspose),
      ...(currentCapoOverride !== null && {
        capoOverride: String(currentCapoOverride),
      }),
    };
    openCantoral('SongFullscreen', params);
  }, [
    filename,
    _navScreenTitle,
    author,
    key,
    capo,
    routeMedia,
    originalChordPro,
    content,
    currentTranspose,
    currentCapoOverride,
    navigationList,
    currentIndex,
    source,
    firebaseCategory,
  ]);

  // Header NATIVO transparente, HEREDANDO la config del stack del cantoral
  // (headerTransparent + glass en iOS 26), igual que Categorías y dentro de una
  // categoría. Solo añadimos las acciones (multimedia + añadir/quitar) como bar
  // items; el back y la transparencia los pone el stack. Sin título para no
  // tapar letra. El FAB de abajo (SongControls) se queda.
  useLayoutEffect(() => {
    // Mismo color que el back del stack: en Android/web la cabecera es la
    // barra amarilla sólida y el amarillo/azul de iOS no se leía sobre ella.
    const headerIconColor = cantoralHeaderTint(isDark);
    navigation.setOptions({
      headerShown: true,
      headerTitle: '',
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 28 }}>
          <PressableFeedback
            onPress={() => {
              h.tap();
              openFullscreen();
            }}
            hitSlop={10}
            style={{ paddingHorizontal: 6, paddingVertical: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Pantalla completa"
          >
            <MaterialIcons
              name="fullscreen"
              size={26}
              color={headerIconColor}
            />
          </PressableFeedback>
          {songHasMedia && (
            <TouchableOpacity
              onPress={() => {
                h.tap();
                setShowMediaSheet(true);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{ paddingHorizontal: 6, paddingVertical: 4 }}
              accessibilityLabel="Multimedia y ficha"
            >
              <MaterialIcons
                name="ondemand-video"
                size={22}
                color={headerIconColor}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => {
              if (isSelected) {
                h.remove();
                removeSong(filename);
              } else {
                h.add();
                addSong(filename);
                if (!reducedMotion) {
                  addPop.set(ADD_POP_FROM);
                  addPop.set(withSpring(1, springs.pop));
                }
                toast.show({
                  label: 'Añadida a tu selección',
                  actionLabel: 'Ver',
                  onActionPress: ({ hide }) => {
                    hide();
                    openCantoral('SelectedSongs');
                  },
                });
              }
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ paddingHorizontal: 6, paddingVertical: 4 }}
            accessibilityLabel={
              isSelected ? 'Quitar de tu selección' : 'Añadir a tu selección'
            }
          >
            <Animated.View style={addPopStyle}>
              <IconSymbol
                name={isSelected ? 'checkmark.circle.fill' : 'plus.circle'}
                size={24}
                // El estado ya lo dice la forma (✓ relleno frente a +). El
                // verde de iOS no se lee sobre la barra amarilla de
                // Android/web.
                color={
                  isSelected && Platform.OS === 'ios'
                    ? APPLE_SYSTEM_GREEN
                    : headerIconColor
                }
              />
            </Animated.View>
          </TouchableOpacity>
        </View>
      ),
    });
  }, [
    navigation,
    isDark,
    songHasMedia,
    isSelected,
    filename,
    addSong,
    removeSong,
    openFullscreen,
    toast,
    reducedMotion,
    addPop,
    addPopStyle,
  ]);

  useEffect(() => {
    if (content) return;
    // Casi siempre es una canción del catálogo sin letra todavía (dato, no
    // código): con el fichero para poder encontrarla.
    logger.warn(
      filename
        ? `[cantoral] canción sin letra: ${filename}`
        : '[cantoral] canción sin letra ni fichero',
    );
  }, [filename, content]);

  // Modo coro - MAESTRO: cuando entro a una canción, lo publico para los
  // esclavos junto con todos los metadatos para que la puedan renderizar
  // sin tener que buscarla en su cantoral local.
  // Siempre el `current` COMPLETO (letra incluida): el servicio lo reemplaza
  // entero, y un cambio de tono sin `content` dejaba sin letra a los oyentes.
  const publishToChoir = (
    transpose: number,
    capoOverride: number | null | undefined,
  ) =>
    choir.publishCurrent(
      choirCurrentForSong(
        {
          filename,
          title: _navScreenTitle,
          author,
          songKey: key,
          capo,
          content,
          firebaseCategory,
        },
        { transpose, capoOverride, screen: 'detail' },
      ),
    );

  useEffect(() => {
    if (choir.mode !== 'master' || !filename) return;
    void publishToChoir(currentTranspose, currentCapoOverride);
    // Solo al montar / cambiar de canción, no en cada cambio de transpose
    // (eso lo hace explícitamente handleSetTranspose).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choir.mode, filename]);

  // (la navegación del esclavo la lleva `useChoirFollower`, en
  //  `app/(tabs)/cancionero/_layout.tsx`)

  const handleSetCapoOverride = (newCapo: number | null) => {
    if (selectedMeta) {
      setSelectionCapoOverride(filename, newCapo);
    } else {
      setLocalCapoOverride(newCapo);
    }
    // Si soy maestro, publico el cambio.
    if (choir.mode === 'master') {
      void publishToChoir(currentTranspose, newCapo);
    }
  };

  const handleToggleChords = () =>
    setSettings({ chordsVisible: !chordsVisible });
  const handleToggleArrangements = () => setArrangementsVisible((v) => !v);
  const handleToggleCompact = () => setSettings({ compactView: !compactView });
  const sheetView: SheetViewOptions = {
    hasChorus: sheetInfo.hasChorus,
    hasVerseNumbers: sheetInfo.hasVerseNumbers,
    chorusStyle,
    chorusLabel,
    verseNumbers,
    airy,
    songMap: { available: sheetInfo.hasSongMap, on: songMap },
    onChange: (patch) => setSettings(patch),
  };
  const handleSetTranspose = (semitones: number) => {
    let newTranspose = semitones;
    if (newTranspose >= 12 || newTranspose <= -12)
      newTranspose = newTranspose % 12;

    if (slaveTransposeFromChoir !== null) {
      // Esclavo: cambiar tono = override local (no afecta a la sesión remota).
      choir.setOverrideTranspose(newTranspose);
      return;
    }
    if (selectedMeta) {
      // Persistir en la selección.
      setSelectionTranspose(filename, newTranspose);
    } else {
      setLocalTranspose(newTranspose);
    }
    // Si soy maestro, publico el cambio aunque la canción no esté seleccionada
    // (el maestro puede abrir cualquier canción del cantoral).
    if (choir.mode === 'master') {
      void publishToChoir(newTranspose, currentCapoOverride);
    }
  };
  const handleSetFontSize = (newSizeEm: number) =>
    setSettings({ fontSize: newSizeEm });
  const handleSetFontFamily = (newFontFamily: string) =>
    setSettings({ fontFamily: newFontFamily });
  const handleToggleNotation = () =>
    setSettings({ notation: notation === 'EN' ? 'ES' : 'EN' });

  const handleNavigateToFullscreen = openFullscreen;

  const handleCopyLyrics = async () => {
    if (!originalChordPro) return;
    let text = originalChordPro
      .replace(/\{soc\}/gi, '{start_of_chorus}')
      .replace(/\{eoc\}/gi, '{end_of_chorus}')
      .replace(
        /\{start_of_chorus\}([\s\S]*?)\{end_of_chorus\}/gi,
        (_match, inner) =>
          `{start_of_chorus}` + String(inner).toUpperCase() + `{end_of_chorus}`,
      )
      .replace(/\[[^\]]+\]/g, '')
      .replace(/\{[^}]+\}\n?/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/ *\n */g, '\n');
    text = text
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
      .replace(/\n{2,}/g, '\n\n')
      .trim();
    await Clipboard.setStringAsync(text);
  };

  // ── Arreglos por long-press (admin) ──
  // Mensaje desde el WebView/iframe: el usuario mantuvo pulsada una línea.
  const handleSongMessage = (data: any) => {
    if (!isAdmin || !data || data.type !== 'arr-longpress') return;
    if (typeof data.line !== 'number') return;
    h.select();
    setArrLineIndex(data.line);
    setArrError(null);
    setArrModalVisible(true);
  };

  // Texto (preview) de la línea sobre la que se insertará el arreglo.
  const arrPreviewLine = useMemo(() => {
    if (arrLineIndex === null || !originalChordPro) return undefined;
    const line = originalChordPro.split(/\r?\n/)[arrLineIndex];
    if (!line) return undefined;
    // Mostramos la letra sin los acordes entre corchetes, más legible.
    const clean = line.replace(/\[[^\]]*\]/g, '').trim();
    return clean || line.trim();
  }, [arrLineIndex, originalChordPro]);

  const handleSaveArrangement = async (text: string) => {
    if (arrLineIndex === null || !originalChordPro) {
      setArrModalVisible(false);
      return;
    }
    setArrSaving(true);
    setArrError(null);
    const before = originalChordPro;
    const after = insertArrangementAtLine(before, arrLineIndex, text);
    try {
      // 1) Render en vivo inmediato en el dispositivo.
      setOriginalChordPro(after);

      // 2) Proponer la edición a Firebase (songs/ediciones). Solo si tenemos
      //    los identificadores necesarios; si no, el cambio local ya está hecho.
      if (firebaseCategory && filename) {
        await pushWithRetry('songs/ediciones', {
          filename,
          category: firebaseCategory,
          contentOld: before,
          contentNew: after,
          editedAt: new Date().toISOString(),
          timestamp: Date.now(),
          platform: Platform.OS,
          status: 'arrangement',
        });
      }
      h.formSuccess();
      setArrModalVisible(false);
      setArrLineIndex(null);
    } catch (err) {
      logger.error('Error guardando arreglo:', err);
      // El render local ya se aplicó; avisamos de que no se pudo sincronizar.
      setArrError(
        'Se añadió en el dispositivo, pero no se pudo sincronizar. Reintenta.',
      );
    } finally {
      setArrSaving(false);
    }
  };

  const animateAndSet = (
    params: Pick<SongRouteParams, 'filename' | 'currentIndex'>,
    direction: 'next' | 'prev',
    velocity?: number,
  ) => {
    // Con el teclado (flechas, en web) no hay velocidad: se cambia la
    // canción en seco. Es la tecla que se pulsa en ráfaga para buscar una
    // canción, y una animación por pulsación solo estorba (pasada Emil,
    // `review-animations`: lo del teclado no se anima).
    if (velocity === undefined) {
      navigation.setParams(params);
      slideAnim.set(0);
      return;
    }
    const toValue = direction === 'next' ? -screenWidth : screenWidth;
    // La canción actual se va por un lado (acelerando: algo que se va sí
    // acelera); al terminar se cambian los params y la nueva entra desde el
    // lado contrario con un muelle que hereda la velocidad del dedo, en vez
    // de una curva que la reiniciaba.
    const swapAndSlideIn = () => {
      navigation.setParams(params);
      slideAnim.set(-toValue);
      slideAnim.set(withSpring(0, { ...springs.snap, velocity }));
    };
    // Con un flick sale con un muelle sembrado con su velocidad, desde donde
    // el dedo la dejó; si el dedo la arrastró despacio (velocidad 0), con la
    // curva corta de salida.
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(swapAndSlideIn);
    };
    slideAnim.set(
      velocity !== 0
        ? withSpring(
            toValue,
            { ...springs.snap, velocity, overshootClamping: true },
            done,
          )
        : withTiming(
            toValue,
            { duration: durations.quick, easing: reaEasings.exit },
            done,
          ),
    );
  };

  const handleSwipeLeft = (velocity?: number) => {
    if (
      navigationList &&
      typeof currentIndex === 'number' &&
      currentIndex > 0
    ) {
      h.navigate();
      const prevSong = navigationList[currentIndex - 1];
      animateAndSet(
        {
          filename: prevSong.filename,
          currentIndex: String(currentIndex - 1),
        },
        'prev',
        velocity,
      );
    }
  };

  const handleSwipeRight = (velocity?: number) => {
    if (
      navigationList &&
      typeof currentIndex === 'number' &&
      currentIndex < navigationList.length - 1
    ) {
      h.navigate();
      const nextSong = navigationList[currentIndex + 1];
      animateAndSet(
        {
          filename: nextSong.filename,
          currentIndex: String(currentIndex + 1),
        },
        'next',
        velocity,
      );
    }
  };

  // ── Teclado (web) ──
  // ←/→ cambian de canción (en web no hay swipe), +/− transponen, C muestra u
  // oculta los acordes, F abre la pantalla completa y Esc vuelve. Solo con la
  // pantalla delante (la pantalla completa se apila ENCIMA y este detalle
  // sigue montado) y sin nada abierto por encima: el menú del FAB, sus hojas
  // y modales, la ficha de multimedia, el visor de enlaces o el de arreglos.
  // Con el foco dentro de la letra también llegan: el iframe las reenvía.
  const isFocused = useIsFocused();
  const [controlsOverlayOpen, setControlsOverlayOpen] = useState(false);
  const keysOff =
    Platform.OS !== 'web' ||
    !isFocused ||
    controlsOverlayOpen ||
    showMediaSheet ||
    arrModalVisible ||
    linkSource !== null;
  const keyOpts = { disabled: keysOff };
  useKeyboardShortcut('arrowright', () => handleSwipeRight(), keyOpts);
  useKeyboardShortcut('arrowleft', () => handleSwipeLeft(), keyOpts);
  // Con Shift o sin él: «+» es Shift+= en un teclado inglés y una tecla
  // propia en el español.
  useKeyboardShortcut(
    KEYS_TRANSPOSE_UP,
    () => handleSetTranspose(currentTranspose + 1),
    { ...keyOpts, shift: 'any' },
  );
  useKeyboardShortcut(
    KEYS_TRANSPOSE_DOWN,
    () => handleSetTranspose(currentTranspose - 1),
    { ...keyOpts, shift: 'any' },
  );
  useKeyboardShortcut('c', handleToggleChords, keyOpts);
  useKeyboardShortcut('f', openFullscreen, keyOpts);
  useKeyboardShortcut(
    'escape',
    () => {
      if (navigation.canGoBack()) navigation.goBack();
    },
    { ...keyOpts, preventDefault: false },
  );

  if (isLoadingSettings) {
    // Brief settings loading
  }

  // Mismo color que el fondo del HTML de la letra (`bodyBg` en useSongProcessor)
  // para que el header transparente y la letra full-bleed se vean como un único
  // fondo (sin el efecto de "dos fondos").
  const screenBg = themeColors(isDark).background;

  // Banner del coro. En iOS la cabecera es transparente y la letra empieza en
  // y=0 (se desplaza con `topInset`): metido en el flujo, el banner caía bajo
  // la hora y la batería y además empujaba la letra (hueco en blanco). Ahí
  // flota justo debajo de la cabecera y la letra le deja su alto.
  const headerInset = headerHeight > 0 ? headerHeight : insets.top + 44;
  const choirBannerFloats =
    Platform.OS === 'ios' && choir.mode !== 'off' && !!choir.code;
  const [choirBannerHeight, setChoirBannerHeight] = useState(0);
  const songTopInset =
    headerInset +
    (choirBannerFloats && choirBannerHeight > 0
      ? choirBannerHeight + CHOIR_BANNER_SPACING
      : 0);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideAnim.get() }],
  }));

  const contentView = (
    <Animated.View
      style={[styles.container, { backgroundColor: screenBg }, slideStyle]}
    >
      {choirBannerFloats ? null : <ChoirSessionBanner />}
      {/* Letra a pantalla completa: scrollea bajo el header transparente (en
          iOS, vía contentInset = altura del header). */}
      <SongDisplay
        songHtml={songHtml}
        isLoading={isSongProcessing || isLoadingSettings}
        styleState={styleState}
        onMessage={isAdmin ? handleSongMessage : undefined}
        // Misma canción → transponer o cambiar la notación se pinta sin
        // recargar la hoja (ni volver arriba).
        docKey={filename}
        fullBleed
        topInset={songTopInset}
      />
      {choirBannerFloats ? (
        <ChoirSessionBanner
          floating
          topOffset={headerInset}
          onHeightChange={setChoirBannerHeight}
        />
      ) : null}
      <SongControls
        chordsVisible={chordsVisible}
        hasArrangements={songHasArrangements}
        arrangementsVisible={arrangementsVisible}
        onToggleArrangements={handleToggleArrangements}
        hasRepeats={sheetInfo.hasRepeats}
        compactView={compactView}
        onToggleCompact={handleToggleCompact}
        view={sheetView}
        currentTranspose={currentTranspose}
        currentFontSizeEm={currentFontSizeEm}
        currentFontFamily={currentFontFamily}
        availableFonts={availableFonts}
        notation={notation}
        onToggleChords={handleToggleChords}
        onSetTranspose={handleSetTranspose}
        onSetFontSize={handleSetFontSize}
        onSetFontFamily={handleSetFontFamily}
        onToggleNotation={handleToggleNotation}
        onNavigateToFullscreen={handleNavigateToFullscreen}
        onCopyLyrics={handleCopyLyrics}
        songTitle={_navScreenTitle}
        songFilename={filename}
        songAuthor={author}
        songKey={key}
        songCapo={capo}
        songInfo=""
        songContent={content}
        firebaseCategory={firebaseCategory}
        currentCapoOverride={currentCapoOverride}
        onSetCapoOverride={handleSetCapoOverride}
        onOverlayChange={setControlsOverlayOpen}
      />
    </Animated.View>
  );

  // Swipe entre canciones (skill `gestures`). Antes solo se miraba al SOLTAR
  // —la letra no se movía con el dedo— y pedía distancia Y velocidad a la vez,
  // así que un flick corto o un arrastre lento no cambiaban de canción.
  //   · SEGUIR: la letra va pegada al dedo, 1:1. Hacia un lado sin canción
  //     (la primera o la última) cede elástica: se nota el tope.
  //   · SOLTAR: distancia o velocidad; si no, vuelve rápida con la velocidad.
  const canSwipe =
    !!navigationList &&
    typeof currentIndex === 'number' &&
    Platform.OS !== 'web';
  const hasPrev = canSwipe && (currentIndex as number) > 0;
  const hasNext =
    canSwipe && (currentIndex as number) < (navigationList?.length ?? 0) - 1;

  // ── Pista de gesto: «desliza para pasar de canción» ──
  // Mucha gente no descubre que en una lista (su selección, una categoría) se
  // pasa de canción deslizando. Las primeras veces (`useGestureHint`), al
  // entrar, la letra se aparta un poco hacia la canción de al lado, asoma la
  // pastilla «Siguiente · Título» y vuelve: es el propio gesto, demostrado
  // sobre la letra real. Si el usuario toca mientras, su dedo manda (el
  // gesto escribe `slideAnim` y corta la demo). En cuanto pasa de canción
  // deslizando, no vuelve a salir. Con «reducir movimiento», la letra no se
  // mueve: solo aparece la pastilla un par de segundos.
  const hintTarget: 'prev' | 'next' | null = hasNext
    ? 'next'
    : hasPrev
      ? 'prev'
      : null;
  const { due: hintDue, consume: consumeHint } = swipeHint;
  const hintSide = hintDue ? hintTarget : null;
  useEffect(() => {
    if (!hintSide || hintPlayed.current) return;
    hintPlayed.current = true;
    consumeHint();
    peekEnabled.set(1);
    if (reducedMotion) {
      hintReveal.set(
        withDelay(
          HINT_DELAY_MS,
          withSequence(
            withTiming(1, { duration: durations.base }),
            withDelay(
              HINT_REVEAL_MS,
              withTiming(0, { duration: durations.base }),
            ),
          ),
        ),
      );
      return;
    }
    const dir = hintSide === 'next' ? -1 : 1;
    slideAnim.set(
      withDelay(
        HINT_DELAY_MS,
        withSequence(
          withTiming(dir * HINT_NUDGE, {
            duration: durations.slow,
            easing: motionEasings.out,
          }),
          withDelay(HINT_HOLD_MS, withSpring(0, springs.settle)),
        ),
      ),
    );
  }, [
    hintSide,
    consumeHint,
    reducedMotion,
    slideAnim,
    hintReveal,
    peekEnabled,
  ]);

  const songSwipe = Gesture.Pan()
    .enabled(canSwipe)
    .activeOffsetX([-20, 20])
    .failOffsetY([-15, 15])
    .onStart(() => {
      peekEnabled.set(1);
      swipeArmed.set(false);
    })
    .onUpdate((e) => {
      const tx = e.translationX;
      const blocked = (tx > 0 && !hasPrev) || (tx < 0 && !hasNext);
      slideAnim.set(blocked ? rubberBand(tx) : tx);
      // Tic al cruzar el umbral (soltar ya cambia de canción), a la vez que
      // la pastilla se arma. Uno por cruce, nunca por frame.
      const armed = !blocked && Math.abs(tx) >= SONG_SWIPE_DISTANCE;
      if (armed !== swipeArmed.get()) {
        swipeArmed.set(armed);
        if (armed) scheduleOnRN(h.select);
      }
    })
    .onEnd((e, success) => {
      const tx = e.translationX;
      const commit =
        success &&
        shouldCommitGesture(
          tx,
          e.velocityX,
          SONG_SWIPE_DISTANCE,
          SONG_SWIPE_VELOCITY,
        );
      if (commit && tx > 0 && hasPrev) {
        peekEnabled.set(0);
        scheduleOnRN(markSwipeLearned);
        scheduleOnRN(handleSwipeLeft, e.velocityX);
      } else if (commit && tx < 0 && hasNext) {
        peekEnabled.set(0);
        scheduleOnRN(markSwipeLearned);
        scheduleOnRN(handleSwipeRight, e.velocityX);
      } else {
        // Vuelta rápida, heredando la velocidad (también si el gesto se
        // canceló: lo robó el scroll, entró una llamada…).
        slideAnim.set(
          withSpring(0, { ...springs.snap, velocity: e.velocityX }),
        );
      }
    });

  const prevTitle = hasPrev
    ? peekTitle(navigationList?.[(currentIndex as number) - 1]?.title)
    : '';
  const nextTitle = hasNext
    ? peekTitle(navigationList?.[(currentIndex as number) + 1]?.title)
    : '';

  // Siempre dentro del detector (el gesto se apaga con `.enabled(canSwipe)`):
  // alternar entre «con detector» y «sin él» remonta la hoja (un WebView) y la
  // letra parpadea o no sale.
  const gestureContent = (
    <GestureDetector gesture={songSwipe}>{contentView}</GestureDetector>
  );

  return (
    <View style={{ flex: 1, backgroundColor: screenBg }}>
      {gestureContent}
      {hasPrev && (
        <SongSwipePeek
          side="prev"
          title={prevTitle}
          slide={slideAnim}
          enabled={peekEnabled}
          armAt={SONG_SWIPE_DISTANCE}
          reveal={hintSide === 'prev' ? hintReveal : undefined}
          isDark={isDark}
        />
      )}
      {hasNext && (
        <SongSwipePeek
          side="next"
          title={nextTitle}
          slide={slideAnim}
          enabled={peekEnabled}
          armAt={SONG_SWIPE_DISTANCE}
          reveal={hintSide === 'next' ? hintReveal : undefined}
          isDark={isDark}
        />
      )}
      <SongMediaSheet
        visible={showMediaSheet}
        onClose={() => setShowMediaSheet(false)}
        media={media}
        songTitle={_navScreenTitle}
        tags={songTags}
        onTagPress={(tag) => {
          pendingTagRef.current = tag;
          setShowMediaSheet(false);
        }}
        // Al pulsar reproducir NO se abre el reproductor todavía: se apunta la
        // fuente y se cierra la hoja. El reproductor nace cuando la hoja ya está
        // desmontada (`onCloseComplete`), porque en iOS la hoja es un Modal en
        // su propia ventana: aparecer por debajo de él dejaba el reproductor
        // tapado y el WebView arrancando en una ventana que no se ve.
        onPlayMedia={(source) => {
          pendingMediaRef.current = source;
          setShowMediaSheet(false);
        }}
        onOpenLink={(source) => {
          pendingLinkRef.current = source;
          setShowMediaSheet(false);
        }}
        onCloseComplete={() => {
          // La hoja ya está desmontada: aquí es donde se puede navegar o
          // presentar el reproductor sin que iOS se coma la transición.
          const pendingTag = pendingTagRef.current;
          if (pendingTag) {
            pendingTagRef.current = null;
            openCantoral('SongsList', {
              categoryId: tagCategoryId([pendingTag.slug]),
              categoryName: pendingTag.label,
            });
            return;
          }
          const pendingLink = pendingLinkRef.current;
          if (pendingLink) {
            pendingLinkRef.current = null;
            setLinkSource(pendingLink);
            return;
          }
          const pending = pendingMediaRef.current;
          if (!pending) return;
          pendingMediaRef.current = null;
          setFloatingMedia(pending);
        }}
      />
      <FloatingMediaPlayer
        source={floatingMedia}
        onClose={() => setFloatingMedia(null)}
      />
      <SongLinkViewer source={linkSource} onClose={() => setLinkSource(null)} />
      {isAdmin && (
        <ArrangementInputModal
          visible={arrModalVisible}
          previewLine={arrPreviewLine}
          saving={arrSaving}
          error={arrError}
          onCancel={() => {
            setArrModalVisible(false);
            setArrLineIndex(null);
            setArrError(null);
          }}
          onSave={handleSaveArrangement}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 0,
  },
  floatBtn: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: radii.xl,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    zIndex: 10,
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(0,0,0,0.15)' } as any,
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
        elevation: 4,
      },
    }),
  },
  mediaDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: radii.xs,
    backgroundColor: brandColors.accent,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
  },
});
