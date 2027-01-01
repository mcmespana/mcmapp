import { logger } from '@/utils/logger';
import { trackEvent } from '@/utils/analytics';
import { tramoTamano } from '@/constants/analyticsEvents';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  FlatList,
  Platform,
  Modal,
  ScrollView,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import AppTextField from '@/components/ui/AppTextField';
import { useToast } from '@/contexts/AppToastContext';
import { shareText } from '@/utils/shareText';
import { printWhenReady } from '@/utils/printWhenReady';
import { extractSongMedia } from '@/types/songMedia';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import {
  useNavigation,
  useRoute,
  useHeaderHeight,
} from 'expo-router/react-navigation';
import { MaterialIcons } from '@/components/ui/icons';

import {
  useSelectedSongs,
  SelectedSong,
} from '@/contexts/SelectedSongsContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import { openCantoral } from '@/utils/cantoralNavigation';
import {
  isoDateLocal,
  liturgicalDayOf,
  shortDateEs,
  targetSunday,
} from '@/utils/liturgicalDay';
import { songRouteParams } from '@/utils/songNavList';
import { choirCurrentSongParams } from '@/utils/choirNowPlaying';
import { FlatRows } from '@/components/ListSkeleton';

import { h } from '@/utils/haptics';
import PlaylistRow from '@/components/playlist/PlaylistRow';
import { estimateSongSeconds } from '@/utils/songDuration';
import { parseDuration } from '@/utils/songCategories';
import { createStyles } from '@/components/playlist/selectedSongsStyles';
import SundayReadingsSheet from '@/components/playlist/SundayReadingsSheet';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import SundaySongsButton from '@/components/playlist/SundaySongsButton';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import {
  PlaylistHeaderBar,
  type ViewMode,
} from '@/components/playlist/PlaylistHeaderBar';
import { DraggableManualRow } from '@/components/playlist/DraggableManualRow';
import ContextMenuSheet, {
  ContextMenuAction,
} from '@/components/ContextMenuSheet';
import ReorderableList, {
  ReorderableListReorderEvent,
} from 'react-native-reorderable-list';
import PlaylistActionsBottomSheet, {
  PlaylistAction,
  PlaylistActionSection,
} from '@/components/playlist/PlaylistActionsBottomSheet';
import ExportPdfModal, {
  PdfExportConfig,
} from '@/components/playlist/ExportPdfModal';
import { buildPlaylistPdfHtml } from '@/utils/playlistPdfHtml';
import CodeInputModal, {
  CodeDialogVariant,
} from '@/components/playlist/CodeInputModal';
import ConfirmChoiceModal from '@/components/playlist/ConfirmChoiceModal';
import ShareQrModal from '@/components/playlist/ShareQrModal';
import PasswordPromptModal from '@/components/playlist/PasswordPromptModal';
import ChoirSessionBanner from '@/components/playlist/ChoirSessionBanner';
import ChoirSheet from '@/components/playlist/ChoirSheet';
import SavedPlaylistsSheet from '@/components/playlist/SavedPlaylistsSheet';
import { useSavedPlaylists } from '@/hooks/useSavedPlaylists';
import { withMarkup } from '@/utils/filterSongsData';

import {
  fetchCloudPlaylist,
  uploadCloudPlaylist,
  changeCloudPlaylistCode,
  codeReused,
  deleteCloudPlaylist,
} from '@/services/cloudPlaylistService';
import {
  removeChoirPlaylist,
  upsertChoirPlaylist,
} from '@/services/choirDirectoryService';
import {
  choirSessionExists,
  fetchChoirSession,
  fetchLiveChoirSession,
} from '@/services/choirSessionService';
import {
  usePlaylistSharing,
  SHARED_PASSWORD,
} from '@/hooks/usePlaylistSharing';
import { playlistSignature } from '@/utils/playlistSync';
import { defaultPlaylistName } from '@/utils/playlistCodes';
import { isChoirId } from '@/utils/choirIds';
import { transposeLabel, transposeKey } from '@/utils/transposeKey';
import { convertChord } from '@/utils/chordNotation';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import { useSettings } from '@/contexts/SettingsContext';
import {
  catalogResolvers,
  decodeOfflinePlaylist,
  encodeOfflinePlaylist,
} from '@/utils/offlinePlaylist';
import { themeColors } from '@/constants/colors';

interface Song {
  title: string;
  filename: string;
  author?: string;
  key?: string;
  capo?: number;
  info?: string;
  content?: string;
  duration?: string;
}

interface CategorizedSongs {
  categoryKey: string;
  categoryTitle: string;
  data: (Song & {
    originalCategoryKey: string;
    transpose: number;
    capoOverride: number | null;
    order: number;
  })[];
}

const WEB_BASE_URL = 'https://mcm.expo.app';
/** Esquema propio para deep links offline (playlist embebida en la URL). */
const APP_SCHEME = 'mcmapp://';

const SelectedSongsScreen: React.FC = () => {
  const {
    selectedSongs,
    isHydrated,
    addSong,
    removeSong,
    moveSong,
    isSongSelected,
  } = useSelectedSongs();
  const choir = useChoirSession();
  const sung = useChoirHistory();
  // Escalar suelto a propósito: leer `choir.session?.current?.filename` DENTRO
  // de un callback hace que se infiera `choir.session` entera como dependencia,
  // así que el memo se rehace en cada latido del líder aunque la canción en
  // curso no cambie (mismo patrón que el `const uid = user?.uid` de TODO.md §2).
  const nowPlayingFilename = choir.session?.current?.filename;
  const { settings } = useSettings();

  const navigation = useNavigation();
  const route = useRoute();
  const scheme = useColorScheme() || 'light';
  const isDark = scheme === 'dark';
  const layout = useResponsiveLayout();
  // Hueco de la barra de pestañas flotante al final de las tres listas.
  const tabBarBottom = useTabBarPaddingBottom(24);
  const listBottom = useMemo(
    () => ({ paddingBottom: tabBarBottom }),
    [tabBarBottom],
  );
  // En iOS el header es transparente (`headerTransparent`) y las FlatList lo
  // compensan con `contentInsetAdjustmentBehavior="automatic"`. La
  // `ReorderableList` (modo "Orden ajustado") NO respeta ese inset, así que su
  // contenido arrancaba bajo el header y al arrastrar la primera canción
  // quedaba tapada. Le damos el inset superior explícito.
  const headerHeight = useHeaderHeight();
  const reorderableTopInset = Platform.OS === 'ios' ? headerHeight : 0;
  const styles = useMemo(
    () => createStyles(scheme, layout.isWide, layout.readableMaxWidth),
    [scheme, layout.isWide, layout.readableMaxWidth],
  );
  const { data: allSongsData, loading } = useFirebaseData<
    Record<string, { categoryTitle: string; songs: Song[] }>
  >('songs', 'songs');
  const { toast } = useToast();

  // Por defecto "Orden ajustado": es donde se reordena con drag & drop.
  const [viewMode, setViewMode] = useState<ViewMode>('manual');

  // Modales / sheets
  const [showActions, setShowActions] = useState(false);
  const [showExportFileModal, setShowExportFileModal] = useState(false);
  const [exportFileName, setExportFileName] = useState('');
  const [showExportPdfModal, setShowExportPdfModal] = useState(false);
  const [exportPdfDefaultName, setExportPdfDefaultName] = useState('');

  // Diálogo genérico de código (variant decide la operación a hacer en submit).
  const [codeDialog, setCodeDialog] = useState<{
    variant: CodeDialogVariant;
    initial?: string;
  } | null>(null);

  // Diálogo de confirmación múltiple genérico.
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description?: string;
    actions: {
      label: string;
      onPress: () => void;
      variant?: 'primary' | 'secondary' | 'danger';
    }[];
  } | null>(null);

  // Modal de QR (tras subir playlist / iniciar coro, o desde el menú).
  const [qrModal, setQrModal] = useState<{
    title: string;
    url?: string;
    code?: string;
    offlineUrl?: string;
    defaultMode?: 'online' | 'offline';
  } | null>(null);

  // Subida pendiente de contraseña (el código ya existe en la nube).
  const [pendingOverwrite, setPendingOverwrite] = useState<{
    code: string;
    name?: string;
  } | null>(null);

  // Estado de "compartir": coro elegido, enlace con la nube, deshacer,
  // contraseña… todo vive en su propio hook (ver `usePlaylistSharing`).
  const sharing = usePlaylistSharing({
    onShowQr: (l) =>
      setQrModal({
        title: l.name ? `${l.name} · #${l.code}` : `Playlist · #${l.code}`,
        url: `${WEB_BASE_URL}/playlist?p=${l.code}`,
        code: l.code,
      }),
  });
  const link = sharing.link;

  // (Los dos efectos de auto-import por enlace viven más abajo, justo detrás de
  // `handleJoinChoir` y `offlineFilenameResolver`: necesitan leerlos y aquí
  // arriba quedaban en zona muerta.)

  // Mapa filename → datos completos de la canción (con categoría original).
  const allSongsMap = useMemo(() => {
    const map = new Map<string, Song & { originalCategoryKey: string }>();
    if (!allSongsData) return map;
    for (const [categoryKey, categoryData] of Object.entries(allSongsData)) {
      categoryData.songs.forEach((song) => {
        // Con el marcado (2ª voz…), como en las listas del cantoral: lo que se
        // guarde desde la hoja tiene que llevarlo.
        map.set(song.filename, {
          ...withMarkup(song),
          originalCategoryKey: categoryKey,
        });
      });
    }
    return map;
  }, [allSongsData]);

  // --- QR offline -----------------------------------------------------------
  // Para CODIFICAR (filename → categoría y número) y DECODIFICAR (al revés,
  // contra el catálogo cacheado de este móvil).
  const { resolveSongInfo, filenameResolver: offlineFilenameResolver } =
    useMemo(() => catalogResolvers(allSongsData), [allSongsData]);

  // URL del QR offline con la playlist entera embebida.
  const offlineUrl = useMemo(() => {
    if (selectedSongs.length === 0) return undefined;
    const payload = encodeOfflinePlaylist(selectedSongs, resolveSongInfo);
    return `${APP_SCHEME}playlist?d=${encodeURIComponent(payload)}`;
  }, [selectedSongs, resolveSongInfo]);

  // Datos enriquecidos de la selección, ordenados por el campo `order`.
  const enrichedSelected = useMemo(() => {
    return selectedSongs
      .map((sel) => {
        const meta = allSongsMap.get(sel.filename);
        if (!meta) return null;
        return {
          ...meta,
          transpose: sel.transpose,
          capoOverride: sel.capoOverride ?? null,
          order: sel.order,
        };
      })
      .filter(
        (
          s,
        ): s is Song & {
          originalCategoryKey: string;
          transpose: number;
          capoOverride: number | null;
          order: number;
        } => s !== null,
      );
  }, [selectedSongs, allSongsMap]);

  // Lista plana ordenada (para modo "manual") y para navegación entre canciones.
  const flatSelectedSongs = useMemo(
    () => [...enrichedSelected].sort((a, b) => a.order - b.order),
    [enrichedSelected],
  );

  // Contador que coincide con lo que realmente se ve en la lista. La lista
  // filtra canciones que no estén en el catálogo cargado, así que contar
  // `selectedSongs.length` daba descuadres (p. ej. "13" mostrando 12 filas).
  // Mientras el catálogo aún no ha cargado, caemos al total seleccionado para
  // no parpadear a 0.
  const visibleCount = allSongsData
    ? flatSelectedSongs.length
    : selectedSongs.length;

  // «~32 min»: la duración que trae la canción o, si no, una estimación por la
  // letra (`utils/songDuration.ts`). Es orientativa; en el repertorio
  // largo sirve para cuadrar la celebración.
  const totalSeconds = useMemo(() => {
    let total = 0;
    for (const s of flatSelectedSongs) {
      total += parseDuration(s.duration) ?? estimateSongSeconds(s.content) ?? 0;
    }
    return total > 0 ? total : null;
  }, [flatSelectedSongs]);

  const songIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    flatSelectedSongs.forEach((s, i) => m.set(s.filename, i));
    return m;
  }, [flatSelectedSongs]);

  // Agrupación por categoría (modo "category").
  const categorized = useMemo<CategorizedSongs[]>(() => {
    if (!allSongsData) return [];
    const out: CategorizedSongs[] = [];
    for (const [categoryKey, categoryData] of Object.entries(allSongsData)) {
      const selectedInCat = enrichedSelected
        .filter((s) => s.originalCategoryKey === categoryKey)
        .sort((a, b) => a.filename.localeCompare(b.filename));
      if (selectedInCat.length > 0) {
        out.push({
          categoryKey,
          categoryTitle: categoryData.categoryTitle,
          data: selectedInCat,
        });
      }
    }
    out.sort((a, b) => a.categoryTitle.localeCompare(b.categoryTitle));
    return out;
  }, [allSongsData, enrichedSelected]);

  // Si el maestro publica cambios en la playlist, refrescamos.
  useEffect(() => {
    if (choir.mode !== 'master') return;
    void choir.publishPlaylist(selectedSongs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choir.mode, selectedSongs]);

  // --- Acciones --------------------------------------------------------------

  const handleSongPress = useCallback(
    (song: Song) => {
      const completeSong = allSongsMap.get(song.filename);
      if (!completeSong) return;
      const index = songIndexMap.get(completeSong.filename) ?? -1;
      openCantoral(
        'SongDetail',
        songRouteParams({
          filename: completeSong.filename,
          list: flatSelectedSongs.map((s) => ({
            title: s.title,
            filename: s.filename,
            author: s.author,
            key: s.key,
            capo: s.capo,
            content: s.content,
            media: extractSongMedia(s) ?? undefined,
          })),
          currentIndex: index,
          source: 'selection',
          firebaseCategory: completeSong.originalCategoryKey || 'entrada',
        }),
      );
    },
    [allSongsMap, songIndexMap, flatSelectedSongs],
  );

  /** Texto formateado: usa el TONO TRANSPORTADO (no el original). */
  const buildShareText = useCallback(() => {
    const musicalEmojis = [
      '🎹',
      '🎸',
      '🎤',
      '🎶',
      '🎵',
      '🎼',
      '🎷',
      '🎺',
      '🎻',
    ];
    const randomEmoji =
      musicalEmojis[Math.floor(Math.random() * musicalEmojis.length)];
    const title = link?.name || defaultPlaylistName();
    const header = `*${title.toUpperCase()} ${randomEmoji}*`;
    const lines: string[] = [];

    // Recorremos en el orden actualmente visible (manual o por categoría).
    const visibleGroups: { data: typeof flatSelectedSongs }[] =
      viewMode === 'manual'
        ? [{ data: flatSelectedSongs }]
        : categorized.map((c) => ({ data: c.data }));

    // Numeración correlativa (1. 2. 3. …) para que WhatsApp la reconozca como
    // lista, sin reiniciar entre categorías.
    let songNumber = 0;
    visibleGroups.forEach((group) => {
      group.data.forEach((song) => {
        songNumber += 1;
        const cleanTitle = song.title.replace(/^\d+\.\s*/, '');
        let toneStr = '';
        if (song.key) {
          const original = song.key.toUpperCase();
          if (song.transpose === 0) {
            toneStr = `\`${convertChord(original, settings.notation)}\``;
          } else {
            const target = transposeKey(original, song.transpose);
            const lbl = transposeLabel(song.transpose);
            toneStr =
              `\`${convertChord(original, settings.notation)}→` +
              `${convertChord(target, settings.notation)}\` *(${lbl} st)*`;
          }
          const effectiveCapo =
            song.capoOverride !== null && song.capoOverride !== undefined
              ? song.capoOverride
              : song.capo;
          if (effectiveCapo && effectiveCapo > 0) {
            toneStr += ` \`C/${effectiveCapo}${song.capoOverride !== null && song.capoOverride !== undefined ? '✱' : ''}\``;
          }
        }
        const idMatch = song.title.match(/^\d+/);
        const songId = idMatch ? idMatch[0] : '??';
        let line = `${songNumber}. *${cleanTitle}*`;
        if (toneStr) line += ` · ${toneStr}`;
        if (song.author) line += ` · ${song.author}`;
        line += ` · *\`#${songId}\`*`;
        lines.push(line);
      });
    });

    // Si está subida a la nube, cerramos con el enlace y el código.
    if (link) {
      lines.push('');
      lines.push(`☁️ ${WEB_BASE_URL}/playlist?p=${link.code}`);
      lines.push(`Código: *${link.code}*`);
    }

    return [header, ...lines].join('\n');
  }, [viewMode, flatSelectedSongs, categorized, settings.notation, link]);

  const handleShareText = useCallback(() => {
    const text = buildShareText();
    trackEvent('playlist_usada', {
      accion: 'compartida',
      tamano: tramoTamano(flatSelectedSongs.length),
    });
    // En escritorio se copia (es para pegarla en otro sitio); en móvil, hoja
    // del sistema. `shareText` no deja promesas rechazadas sueltas.
    shareText(text, {
      notify: (label) => toast.show({ label }),
      copiedLabel: 'Lista copiada al portapapeles',
      copyOnDesktop: true,
    });
    // `flatSelectedSongs.length` va en las deps aunque hoy `buildShareText` ya
    // cambie con la lista: sin él, el día que ese memo cambie de dependencias
    // la analítica empezaría a reportar el tamaño de una playlist vieja.
  }, [buildShareText, toast, flatSelectedSongs.length]);

  const handleStartExportFile = useCallback(() => {
    setExportFileName(defaultPlaylistName());
    setShowExportFileModal(true);
  }, []);

  const handleConfirmExportFile = useCallback(async () => {
    try {
      const fileName = `${exportFileName}.mcm`;
      const payload = JSON.stringify({
        version: 2,
        createdAt: Date.now(),
        songs: selectedSongs,
      });
      if (Platform.OS === 'web') {
        const blob = new Blob([payload], { type: 'application/octet-stream' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      } else {
        const path = FileSystem.cacheDirectory + fileName;
        await FileSystem.writeAsStringAsync(path, payload, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        await Sharing.shareAsync(path, {
          mimeType: 'application/octet-stream',
          dialogTitle: 'Compartir playlist',
          UTI: 'com.mcmespana.mcmapp.playlist',
        });
      }
      setShowExportFileModal(false);
      toast.show({ label: 'Playlist exportada' });
    } catch (err) {
      logger.error('Error exportando playlist', err);
      setShowExportFileModal(false);
      toast.show({ label: 'Error al exportar' });
    }
  }, [exportFileName, selectedSongs, toast]);

  // --- Exportar a PDF -------------------------------------------------------

  const handleStartExportPdf = useCallback(() => {
    setExportPdfDefaultName(defaultPlaylistName());
    setShowExportPdfModal(true);
  }, []);

  const handleConfirmExportPdf = useCallback(
    async (cfg: PdfExportConfig) => {
      try {
        if (flatSelectedSongs.length === 0) {
          toast.show({ label: 'Playlist vacía' });
          setShowExportPdfModal(false);
          return;
        }
        const html = buildPlaylistPdfHtml({
          playlistName: cfg.playlistName,
          songs: flatSelectedSongs.map((s) => ({
            title: s.title,
            author: s.author,
            key: s.key,
            capo: s.capo,
            capoOverride: s.capoOverride,
            content: s.content,
            transpose: s.transpose,
          })),
          notation: settings.notation,
          pageBreakPerSong: cfg.pageBreakPerSong,
          showChords: cfg.showChords,
          lyricsFontPt: cfg.lyricsFontPt,
          printedDate: cfg.printedDate,
          compact: cfg.compact,
          twoColumns: cfg.twoColumns,
          // El estribillo y los números, como los tiene en la app.
          chorusStyle: settings.chorusStyle,
          chorusLabel: settings.chorusLabel,
          verseNumbers: settings.verseNumbers,
        });

        if (Platform.OS === 'web') {
          // Abre una nueva pestaña con el HTML listo para imprimir/PDF.
          const w = window.open('', '_blank');
          if (!w) {
            toast.show({
              label: 'Permite las ventanas emergentes para exportar',
            });
            return;
          }
          w.document.open();
          w.document.write(html);
          // Imprime cuando la hoja y la fuente (Inter) han llegado, no a
          // ciegas: los saltos de página se calculan para Inter. Se engancha
          // antes de `close()`, que es lo que dispara el `load`.
          void printWhenReady(w);
          w.document.close();
        } else {
          const Print = await import('expo-print');
          const { uri } = await Print.printToFileAsync({
            html,
            base64: false,
            // A4 en puntos (72 PPI); sin esto expo-print asume US Letter.
            width: 595,
            height: 842,
            // iOS ignora el `margin` de @page del CSS, así que ahí los
            // márgenes van por opción nativa (expo-print solo la aplica en
            // iOS; Android sí respeta el @page del HTML).
            margins: { top: 51, bottom: 51, left: 45, right: 45 },
          });
          const safeName =
            cfg.playlistName
              .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
              .trim()
              .slice(0, 60) || 'Playlist';
          const finalPath = FileSystem.cacheDirectory + `${safeName}.pdf`;
          try {
            await FileSystem.moveAsync({ from: uri, to: finalPath });
          } catch {
            // Si el move falla (ya existe), simplemente usamos el original.
          }
          const sharePath = (await FileSystem.getInfoAsync(finalPath)).exists
            ? finalPath
            : uri;
          await Sharing.shareAsync(sharePath, {
            mimeType: 'application/pdf',
            dialogTitle: 'Compartir playlist en PDF',
            UTI: 'com.adobe.pdf',
          });
        }
        setShowExportPdfModal(false);
        toast.show({ label: 'PDF listo' });
      } catch (err) {
        logger.error('Error exportando PDF', err);
        toast.show({ label: 'No se pudo generar el PDF' });
      }
    },
    [
      flatSelectedSongs,
      settings.notation,
      settings.chorusStyle,
      settings.chorusLabel,
      settings.verseNumbers,
      toast,
    ],
  );

  /**
   * Importa una lista desde texto JSON. Soporta:
   *  - v2: { version: 2, songs: SelectedSong[] }
   *  - v1: string[]
   */
  const importFromJson = useCallback((raw: string): SelectedSong[] | null => {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 2 && Array.isArray(parsed.songs)) {
        return parsed.songs as SelectedSong[];
      }
      if (Array.isArray(parsed)) {
        const now = Date.now();
        return parsed.map((filename: string, i: number) => ({
          filename,
          transpose: 0,
          order: i,
          addedAt: now + i,
        }));
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  /**
   * Importación desde ARCHIVO (.mcm). Es el único sitio donde seguimos
   * preguntando "reemplazar o añadir": un archivo suele ser un trozo de
   * repertorio que quieres juntar con lo tuyo, mientras que una playlist del
   * coro o de un enlace es "la lista de hoy" y ahí reemplazar y ofrecer
   * deshacer es más rápido y menos confuso.
   */
  const askMergeOrReplace = useCallback(
    (imported: SelectedSong[]) => {
      if (selectedSongs.length === 0) {
        sharing.replaceWithUndo(
          imported,
          `Playlist importada (${imported.length} canciones)`,
          null,
        );
        return;
      }
      setConfirmDialog({
        title: 'Ya tienes una playlist',
        description: `Tu lista actual tiene ${selectedSongs.length} canciones. La importada tiene ${imported.length}.`,
        actions: [
          {
            label: 'Reemplazar la mía',
            variant: 'primary',
            onPress: () => {
              setConfirmDialog(null);
              sharing.replaceWithUndo(imported, 'Playlist reemplazada', null);
            },
          },
          {
            label: 'Añadir las nuevas',
            variant: 'secondary',
            onPress: () => {
              setConfirmDialog(null);
              const existing = new Set(selectedSongs.map((s) => s.filename));
              imported.forEach((s) => {
                if (!existing.has(s.filename)) {
                  addSong(s.filename, {
                    transpose: s.transpose,
                    capoOverride: s.capoOverride,
                    categoryHint: s.categoryHint,
                  });
                }
              });
              toast.show({ label: 'Canciones añadidas' });
            },
          },
          {
            label: 'Cancelar',
            variant: 'secondary',
            onPress: () => setConfirmDialog(null),
          },
        ],
      });
    },
    [selectedSongs, sharing, addSong, toast],
  );

  const handleImportFile = useCallback(async () => {
    const valid = ['.mcm', '.json', '.mcmsongs'];
    const isValid = (n: string) =>
      valid.some((ext) => n.toLowerCase().endsWith(ext));
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.mcm,.json,.mcmsongs';
        input.onchange = async () => {
          if (!input.files || input.files.length === 0) return;
          const file = input.files[0];
          if (file.name && !isValid(file.name)) {
            toast.show({ label: 'Selecciona un archivo .mcm' });
            return;
          }
          const text = await file.text();
          const songs = importFromJson(text);
          if (!songs || songs.length === 0) {
            toast.show({ label: 'Archivo vacío o inválido' });
            return;
          }
          askMergeOrReplace(songs);
        };
        input.click();
      } else {
        const res = await DocumentPicker.getDocumentAsync({
          type: ['application/json', 'application/octet-stream'],
        });
        if (res.canceled || !res.assets || res.assets.length === 0) return;
        const file = res.assets[0];
        if (file.name && !isValid(file.name)) {
          toast.show({ label: 'Selecciona un archivo .mcm' });
          return;
        }
        const content = await FileSystem.readAsStringAsync(file.uri, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        const songs = importFromJson(content);
        if (!songs || songs.length === 0) {
          toast.show({ label: 'Archivo vacío o inválido' });
          return;
        }
        askMergeOrReplace(songs);
      }
    } catch (err) {
      logger.error('Error importando playlist', err);
      toast.show({ label: 'Error al importar' });
    }
  }, [importFromJson, askMergeOrReplace, toast]);

  // --- Nube -----------------------------------------------------------------

  /** Guarda el enlace local tras subir con código suelto (sin coro). */
  const rememberUpload = useCallback(
    (code: string, name?: string) => {
      sharing.setLink({
        code,
        name,
        choirId: link?.code === code ? link.choirId : undefined,
        choirName: link?.code === code ? link.choirName : undefined,
        signature: playlistSignature(selectedSongs),
        syncedAt: Date.now(),
        owned: true,
      });
    },
    [sharing, link, selectedSongs],
  );

  /**
   * Subida por CÓDIGO (opción secundaria; lo normal es subir al coro).
   *
   * Si el código está ocupado ya no es un callejón sin salida: cualquiera
   * puede machacarlo escribiendo la contraseña, y si la playlist la subiste tú
   * desde este mismo dispositivo ni siquiera se pide.
   */
  const handleUploadToCloud = useCallback(
    async (code: string, name?: string) => {
      const existing = await fetchCloudPlaylist(code);
      const mine =
        !!existing &&
        ((!!existing.ownerDeviceId &&
          existing.ownerDeviceId === sharing.identity.deviceId) ||
          (link?.code === code && link.owned));
      if (existing && !mine) {
        // Ocupado por otra persona: se puede machacar con la contraseña o
        // coger otro código. Cerramos el diálogo para no apilar modales.
        setCodeDialog(null);
        setConfirmDialog({
          title: 'Ese código ya está ocupado',
          description: `Hay una playlist${
            existing.name ? ` («${existing.name}»)` : ''
          } en el código ${code}. Puedes machacarla con la contraseña del coro o subir la tuya con otro código.`,
          actions: [
            {
              label: 'Sobrescribirla…',
              variant: 'danger',
              onPress: () => {
                setConfirmDialog(null);
                setPendingOverwrite({ code, name: name ?? existing.name });
              },
            },
            {
              label: 'Elegir otro código',
              variant: 'primary',
              onPress: () => {
                setConfirmDialog(null);
                setCodeDialog({ variant: 'cloud-upload' });
              },
            },
            {
              label: 'Cancelar',
              variant: 'secondary',
              onPress: () => setConfirmDialog(null),
            },
          ],
        });
        // Lanzamos error para que el diálogo no se cierre automáticamente.
        throw new Error('__handled__');
      }
      await uploadCloudPlaylist(code, selectedSongs, {
        name,
        createdAt: existing?.createdAt,
        choirId: existing?.choirId,
        choirName: existing?.choirName,
        by: sharing.identity.name,
        ownerDeviceId: sharing.identity.deviceId,
      });
      rememberUpload(code, name);
      setCodeDialog(null);
      showUploadSuccess(code, name);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedSongs, link, sharing.identity, rememberUpload],
  );

  /** Subida tras validar la contraseña de sobrescritura. */
  const handleConfirmOverwrite = useCallback(async () => {
    const pending = pendingOverwrite;
    setPendingOverwrite(null);
    if (!pending) return;
    try {
      const existing = await fetchCloudPlaylist(pending.code);
      await uploadCloudPlaylist(pending.code, selectedSongs, {
        name: pending.name,
        createdAt: existing?.createdAt,
        choirId: existing?.choirId,
        choirName: existing?.choirName,
        by: sharing.identity.name,
        ownerDeviceId: sharing.identity.deviceId,
      });
      rememberUpload(pending.code, pending.name);
      showUploadSuccess(pending.code, pending.name);
    } catch (e: any) {
      toast.show({ label: e?.message ?? 'Error al subir' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOverwrite, selectedSongs, sharing.identity, rememberUpload]);

  const showUploadSuccess = useCallback(
    (code: string, name?: string) => {
      setQrModal({
        title: name
          ? `«${name}» subida con el código ${code}`
          : `Subida con el código ${code}`,
        url: `${WEB_BASE_URL}/playlist?p=${code}`,
        code,
        offlineUrl,
      });
    },
    [offlineUrl],
  );

  /** Desde la pestaña "con código" del QR cuando aún no se ha subido. */
  const handleQrRequestUpload = useCallback(() => {
    setQrModal(null);
    setCodeDialog({ variant: 'cloud-upload' });
  }, []);

  const showChoirSuccess = useCallback((code: string) => {
    setQrModal({
      title: `Sesión coro con el código ${code}`,
      url: `${WEB_BASE_URL}/coro?c=${code}`,
      code,
    });
  }, []);

  const handleDownloadFromCloud = useCallback(
    async (code: string) => {
      await sharing.importByCode(code);
      setCodeDialog(null);
    },
    [sharing],
  );

  /**
   * QR offline escaneado desde el diálogo de importar: la playlist viene
   * entera dentro del propio código, así que no hay descarga — se resuelve
   * contra el catálogo cacheado igual que el deep link `?d=`.
   */
  const handleScannedOfflinePlaylist = useCallback(
    (payload: string) => {
      const { songs, missing } = decodeOfflinePlaylist(
        payload,
        offlineFilenameResolver,
      );
      if (songs.length === 0) {
        toast.show({ label: 'No se pudo leer la playlist del QR' });
        return;
      }
      setCodeDialog(null);
      sharing.replaceWithUndo(songs, 'Playlist del QR importada', null);
      if (missing > 0) {
        toast.show({
          label: `${missing} canción(es) del QR no están en este dispositivo`,
        });
      }
    },
    [sharing, offlineFilenameResolver, toast],
  );

  /** QR de coro escaneado desde "importar": traemos su última playlist. */
  const handleScannedChoirQr = useCallback(
    (choirId: string) => {
      setCodeDialog(null);
      void sharing.importLatestFromChoir(choirId).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido importar',
        });
      });
    },
    [sharing, toast],
  );

  const handleChangeCloudCode = useCallback(
    async (newCode: string) => {
      if (!link) return;
      await changeCloudPlaylistCode(link.code, newCode);
      // El índice del coro va por código, así que hay que rehacer la entrada.
      if (link.choirId) {
        try {
          await removeChoirPlaylist(link.choirId, link.code);
          await upsertChoirPlaylist(link.choirId, {
            code: newCode,
            name: link.name ?? `Playlist ${newCode}`,
            createdAt: link.syncedAt,
            updatedAt: Date.now(),
            songCount: selectedSongs.length,
            ownerDeviceId: sharing.identity.deviceId,
          });
        } catch (e) {
          logger.error('reindex choir playlist error', e);
        }
      }
      sharing.setLink({ ...link, code: newCode });
      setCodeDialog(null);
      toast.show({ label: `Código cambiado a ${newCode}` });
    },
    [link, toast, sharing, selectedSongs.length],
  );

  const handleDeleteFromCloud = useCallback(async () => {
    if (!link) return;
    const { code, choirId, name } = link;
    setConfirmDialog({
      title: `Borrar «${name ?? code}» de la nube`,
      description: choirId
        ? 'Desaparece del histórico del coro y nadie podrá importarla.'
        : 'Cualquiera con el código dejará de poder importarla.',
      actions: [
        {
          label: 'Borrar de la nube',
          variant: 'danger',
          onPress: async () => {
            setConfirmDialog(null);
            try {
              const remote = await fetchCloudPlaylist(code);
              // Si el código es ya de otra lista, esa no se toca.
              const taken =
                !!remote && codeReused(link, remote, sharing.identity.deviceId);
              if (!taken) await deleteCloudPlaylist(code);
              if (choirId && !(taken && remote.choirId === choirId))
                await removeChoirPlaylist(choirId, code);
              sharing.setLink(null);
              toast.show({ label: 'Borrada de la nube' });
            } catch (e: any) {
              toast.show({ label: e?.message ?? 'Error al borrar' });
            }
          },
        },
        {
          label: 'Cancelar',
          variant: 'secondary',
          onPress: () => setConfirmDialog(null),
        },
      ],
    });
  }, [link, toast, sharing]);

  // --- Coro -----------------------------------------------------------------

  const handleStartChoir = useCallback(
    async (code: string) => {
      const exists = await choirSessionExists(code);
      if (exists) {
        setCodeDialog(null);
        const existing = await fetchChoirSession(code);
        setConfirmDialog({
          title: 'Código de coro ocupado',
          description: existing
            ? `Ya hay una sesión activa con código ${code}. ¿Sobrescribirla?`
            : 'Ese código ya está en uso.',
          actions: [
            {
              label: 'Sobrescribir',
              variant: 'danger',
              onPress: async () => {
                setConfirmDialog(null);
                try {
                  await choir.startAsMaster(code, selectedSongs, {
                    name: sharing.identity.name,
                  });
                  showChoirSuccess(code);
                } catch (e: any) {
                  toast.show({ label: e?.message ?? 'Error al iniciar' });
                }
              },
            },
            {
              label: 'Elegir otro código',
              variant: 'primary',
              onPress: () => {
                setConfirmDialog(null);
                setCodeDialog({ variant: 'choir-start' });
              },
            },
            {
              label: 'Cancelar',
              variant: 'secondary',
              onPress: () => setConfirmDialog(null),
            },
          ],
        });
        throw new Error('__handled__');
      }
      await choir.startAsMaster(code, selectedSongs, {
        name: sharing.identity.name,
      });
      setCodeDialog(null);
      showChoirSuccess(code);
    },
    [choir, selectedSongs, toast, showChoirSuccess, sharing.identity.name],
  );

  const handleJoinChoir = useCallback(
    async (key: string) => {
      // `fetchLive…` ignora las caducadas (24 h): mejor decir "no hay sesión"
      // que meter al usuario en una que va a expulsarle en el siguiente tic.
      const session = await fetchLiveChoirSession(key);
      if (!session) {
        throw new Error('No hay ninguna sesión de coro abierta ahí');
      }
      // La playlist del líder pasa a ser la nuestra — con 10 s para deshacer,
      // que unirse al coro no debería costarte tu propia lista.
      sharing.replaceWithUndo(
        session.playlist || [],
        `Sigues a ${session.master?.name || 'el líder'}${
          session.choirName ? ` en ${session.choirName}` : ''
        }`,
        null,
      );
      await choir.joinAsSlave(key);
      setCodeDialog(null);
    },
    [choir, sharing],
  );

  const handleChangeChoirCode = useCallback(
    async (newCode: string) => {
      if (!choir.code) return;
      await choir.changeCode(newCode);
      setCodeDialog(null);
      toast.show({ label: `Código coro: ${newCode}` });
    },
    [choir, toast],
  );

  // --- Auto-import al llegar por un enlace -----------------------------------
  // Van AQUÍ, y no arriba con el resto de efectos, porque leen
  // `handleJoinChoir` y `offlineFilenameResolver`, que se declaran justo antes.
  // Declarados antes, el compilador los veía como acceso en zona muerta y
  // dejaba de rastrear sus cambios. Son efectos de un solo disparo (pestillo en
  // un ref), así que su orden relativo al resto da igual.
  //
  //   ?p=1234    → playlist por código
  //   ?coro=id   → la ÚLTIMA playlist de ese coro (siempre la de hoy)
  //   ?c=1234|id → sesión de coro en vivo
  // En los tres casos se reemplaza la selección directamente y el toast deja
  // 10 s para deshacer: venir de un enlace y que te pregunten tres cosas antes
  // de enseñarte nada era el peor momento posible para un diálogo.
  //
  // El pestillo es POR ENLACE, no «una vez en la vida de la pantalla»: si
  // «Tu selección» ya estaba abierta y llega otro enlace (una notificación,
  // un botón de materiales), la ruta trae params nuevos a la MISMA pantalla y
  // hay que importarlos. `t` lo ponen los puentes (`app/playlist.tsx`,
  // `app/coro.tsx`) para que el mismo enlace dos veces vuelva a importar.
  const routeParams: any = (route?.params as any) || {};
  const autoImportKey = [
    routeParams.p ?? routeParams.code,
    routeParams.coro,
    routeParams.c,
    routeParams.t,
  ].join('|');
  const autoImportAttempted = useRef<string | null>(null);
  useEffect(() => {
    if (autoImportAttempted.current === autoImportKey) return;
    const params: any = (route?.params as any) || {};
    const playlistCode = params.p ?? params.code;
    const choirParam = params.coro;
    const liveKey = params.c;

    if (typeof playlistCode === 'string' && /^\d{4}$/.test(playlistCode)) {
      autoImportAttempted.current = autoImportKey;
      void sharing.importByCode(playlistCode).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido importar',
        });
      });
    } else if (typeof choirParam === 'string' && isChoirId(choirParam)) {
      autoImportAttempted.current = autoImportKey;
      void sharing.importLatestFromChoir(choirParam).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido importar',
        });
      });
    } else if (typeof liveKey === 'string' && liveKey) {
      autoImportAttempted.current = autoImportKey;
      void handleJoinChoir(liveKey).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido entrar',
        });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoImportKey]);

  // «?ahora=1»: la canción que SUENA en el coro en vivo (tocar la Live
  // Activity, la notificación fija o el icono del coro de la cabecera). Si
  // está en la lista se abre dentro de ella —quien dirige puede pasar a la
  // siguiente deslizando—; si no, con los datos que publica el líder. Al
  // abrir la app en frío la sesión tarda un momento: el efecto espera a que
  // llegue (y al catálogo) en vez de rendirse.
  const nowPlayingKey =
    routeParams.ahora === '1' ? `ahora|${routeParams.t ?? ''}` : null;
  const nowPlayingHandled = useRef<string | null>(null);
  const nowPlayingCurrent = choir.session?.current ?? null;
  useEffect(() => {
    if (!nowPlayingKey || nowPlayingHandled.current === nowPlayingKey) return;
    if (!nowPlayingCurrent || allSongsMap.size === 0) return;
    nowPlayingHandled.current = nowPlayingKey;
    const inList = allSongsMap.get(nowPlayingCurrent.filename);
    if (inList && songIndexMap.has(nowPlayingCurrent.filename)) {
      handleSongPress(inList);
    } else {
      openCantoral('SongDetail', choirCurrentSongParams(nowPlayingCurrent));
    }
  }, [
    nowPlayingKey,
    nowPlayingCurrent,
    allSongsMap,
    songIndexMap,
    handleSongPress,
  ]);

  // Desde la cabecera del cantoral: «?hoja=coro» abre la hoja del coro (por
  // su inicio, en cuanto se haya leído el coro guardado) y «?hoja=elegir-coro»
  // directamente en «elige tu coro», para quien aún no tiene ninguno.
  // Pestillo por enlace, como los de arriba: «Subir a mi coro» desde los cantos
  // del domingo vuelve a ESTA pantalla, ya montada, con la hoja en los params.
  const sheetKey = `${routeParams.hoja ?? ''}|${routeParams.t ?? ''}`;
  const sheetParamHandled = useRef<string | null>(null);
  useEffect(() => {
    if (sheetParamHandled.current === sheetKey) return;
    const params: any = (route?.params as any) || {};
    if (params.hoja === 'elegir-coro') {
      sheetParamHandled.current = sheetKey;
      sharing.openSheet('choose');
    } else if (params.hoja === 'coro' && sharing.myChoir) {
      sheetParamHandled.current = sheetKey;
      sharing.openSheet('home');
    } else if (params.hoja === 'guardar-coro' && sharing.myChoir) {
      // «Subir a mi coro» desde «Cantos para el domingo»: directo al paso de
      // guardar, con la misa ya puesta como selección.
      sheetParamHandled.current = sheetKey;
      sharing.openSheet('save');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharing.myChoir, sheetKey]);

  // Auto-import de un QR offline (?d=<payload>). Esperamos a que el catálogo
  // esté cargado para poder resolver categoría+número → filename.
  // Mismo pestillo por enlace que el auto-import de arriba.
  const offlineImportKey = `${routeParams.d ?? ''}|${routeParams.t ?? ''}`;
  const offlineImportAttempted = useRef<string | null>(null);
  useEffect(() => {
    if (offlineImportAttempted.current === offlineImportKey) return;
    const params: any = (route?.params as any) || {};
    const payload = params.d;
    if (typeof payload === 'string' && payload && allSongsData) {
      offlineImportAttempted.current = offlineImportKey;
      const { songs, missing } = decodeOfflinePlaylist(
        payload,
        offlineFilenameResolver,
      );
      if (songs.length === 0) {
        toast.show({ label: 'No se pudo leer la playlist del QR' });
        return;
      }
      sharing.replaceWithUndo(songs, 'Playlist del QR importada', null);
      if (missing > 0) {
        toast.show({
          label: `${missing} canción(es) del QR no están en este dispositivo`,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSongsData, offlineImportKey]);

  // --- Reorden manual -------------------------------------------------------

  // Canción sobre la que está abierto el menú contextual (clic derecho en web).
  const [menuFilename, setMenuFilename] = useState<string | null>(null);

  const handleMoveUp = useCallback(
    (filename: string) => {
      const idx = flatSelectedSongs.findIndex((s) => s.filename === filename);
      if (idx > 0) moveSong(filename, idx - 1);
    },
    [flatSelectedSongs, moveSong],
  );

  const handleMoveDown = useCallback(
    (filename: string) => {
      const idx = flatSelectedSongs.findIndex((s) => s.filename === filename);
      if (idx >= 0 && idx < flatSelectedSongs.length - 1) {
        moveSong(filename, idx + 1);
      }
    },
    [flatSelectedSongs, moveSong],
  );

  // --- Acciones del sheet ---------------------------------------------------

  const hasSongs = flatSelectedSongs.length > 0;

  /**
   * El menú «⋯». Reordenado en octubre de 2026: había crecido a 16 opciones
   * mezclando el modelo nuevo (coro) con el antiguo (códigos sueltos), con dos
   * entradas que hacían exactamente lo mismo («Coro: X» y «Dirigir o seguir a
   * mi coro» abrían la misma hoja) y un «Vaciar» que ya está en la cabecera.
   *
   * Ahora arriba solo lo de cada semana —el coro y compartir— y la trastienda
   * (códigos, archivos, gestionar la copia en la nube) queda plegada tras
   * «Más opciones» cuando el menú es largo. Nada se ha quitado: lo que sobra
   * está a un toque más.
   */
  const [showSunday, setShowSunday] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const savedCount = useSavedPlaylists().list.length;
  const openSunday = useCallback(() => setShowSunday(true), []);
  // Fuera del memo y como texto: la pestaña puede quedarse montada días y el
  // domingo cambia.
  const sunday = targetSunday(isoDateLocal());

  const sheetSections = useMemo<PlaylistActionSection[]>(() => {
    const desktopLike =
      Platform.OS === 'web' ||
      Platform.OS === 'windows' ||
      Platform.OS === 'macos';

    // --- Mi coro: la vía principal, nadie tiene que acordarse de códigos ---
    const hub: PlaylistAction = {
      id: 'choir-hub',
      icon: 'groups',
      label: sharing.myChoir ? 'Abrir el coro' : 'Elegir mi coro',
      description: sharing.myChoir
        ? 'Importar la última, ver el histórico o dirigir en vivo'
        : 'Las playlists cuelgan del coro. Elígelo una vez y listo.',
      onPress: () => sharing.openSheet(sharing.myChoir ? 'home' : 'choose'),
    };
    const save: PlaylistAction | null = hasSongs
      ? {
          id: 'choir-save',
          icon: 'cloud-upload',
          label: link
            ? sharing.isSynced
              ? 'Guardada en el coro'
              : 'Guardar cambios en el coro'
            : 'Subir al coro',
          description: link
            ? sharing.isSynced
              ? `«${link.name ?? link.code}» está al día. Toca para subirla como nueva`
              : `Actualizar «${link.name ?? link.code}» o subir una nueva`
            : `${flatSelectedSongs.length} ${
                flatSelectedSongs.length === 1 ? 'canción' : 'canciones'
              } para todo el coro`,
          onPress: () => sharing.openSheet(sharing.myChoir ? 'save' : 'choose'),
        }
      : null;
    // Con cambios sin subir, guardar va lo primero: es lo que se viene a hacer.
    const coroPlaylists: PlaylistAction[] =
      save && link && !sharing.isSynced
        ? [save, hub]
        : save
          ? [hub, save]
          : [hub];
    if (sharing.myChoir) {
      // El historial también aquí: en la cabecera de la lista solo se ve con
      // canciones, y es justo cuando la lista está vacía cuando se monta.
      coroPlaylists.push({
        id: 'choir-history',
        icon: 'history',
        label: sung.enabled
          ? 'Ocultar lo cantado'
          : 'Ver lo cantado por el coro',
        description: sung.enabled
          ? 'Quita los puntos de las últimas semanas'
          : 'Puntos de las últimas 8 semanas y veces del curso en cada canción',
        onPress: () => sung.setEnabled(!sung.enabled),
      });
      coroPlaylists.push({
        id: 'share-choir-link',
        icon: 'link',
        label: 'Enlace del coro',
        description:
          'Abre siempre la última: el mismo sirve todos los domingos',
        onPress: () =>
          setQrModal({
            title: `${sharing.myChoir!.name} · última playlist`,
            url: `${WEB_BASE_URL}/playlist?coro=${sharing.myChoir!.id}`,
          }),
      });
    }

    // --- Mis playlists: varias listas en este móvil, con nombre ------------
    const guardadas: PlaylistAction[] =
      hasSongs || savedCount > 0
        ? [
            {
              id: 'saved-playlists',
              icon: 'bookmarks',
              label: 'Mis playlists',
              description:
                savedCount > 0
                  ? `${savedCount} ${savedCount === 1 ? 'guardada' : 'guardadas'} en este móvil`
                  : 'Guarda esta lista con un nombre para volver a ella',
              onPress: () => setShowSaved(true),
            },
          ]
        : [];

    // --- Compartir esta lista ---------------------------------------------
    const compartir: PlaylistAction[] = hasSongs
      ? [
          {
            id: 'share-text',
            icon: 'share',
            label: desktopLike
              ? 'Copiar la lista al portapapeles'
              : 'Mensaje para WhatsApp',
            description: 'Canciones con su tono y su número',
            onPress: handleShareText,
          },
          {
            id: 'export-pdf',
            icon: 'picture-as-pdf',
            label: 'PDF con letra y acordes',
            onPress: handleStartExportPdf,
          },
        ]
      : [];
    if (hasSongs && offlineUrl) {
      // Un único QR: dentro, el modal ofrece dos pestañas (con código / sin
      // conexión). Si todavía no se ha subido, la online invita a subirla.
      compartir.push({
        id: 'show-qr',
        icon: 'qr-code-2',
        label: 'Código QR',
        description: 'Para escanear con otro móvil, con o sin internet',
        onPress: () =>
          setQrModal({
            title: link
              ? `${link.name ?? 'Playlist'} · #${link.code}`
              : 'Compartir playlist',
            url: link ? `${WEB_BASE_URL}/playlist?p=${link.code}` : undefined,
            code: link?.code,
            offlineUrl,
            defaultMode: link ? 'online' : 'offline',
          }),
      });
    }

    // --- Coro en vivo: solo con una sesión en marcha ----------------------
    // Para empezar una se entra por el coro (la hoja) o, sin coro, por la
    // trastienda «Con código». Aquí solo se gestiona la que ya está abierta.
    const enVivo: PlaylistAction[] = [];
    if (choir.mode !== 'off') {
      // La sesión puede colgar de un coro (clave = id del coro) o ser suelta
      // (clave = 4 dígitos). No es lo mismo: a una sesión de coro NO se le
      // puede cambiar el código, porque la clave *es* el coro — hacerlo la
      // desataría de él y nadie del coro la encontraría.
      const key = choir.code ?? '';
      const esCoro = isChoirId(key);
      // Con un coro de verdad no hace falta QR: quien tiene ese coro elegido
      // lo ve «en directo» en la cabecera del cantoral y entra con un toque.
      // El QR queda para la sesión suelta por código (un ensayo fuera del
      // coro), que no tiene otra forma de encontrarse.
      if (!esCoro) {
        enVivo.push({
          id: 'show-qr-choir',
          icon: 'qr-code-2',
          label: 'QR de la sesión en vivo',
          description: 'Quien lo escanee entra directamente',
          onPress: () =>
            setQrModal({
              title: `Coro · Código ${key}`,
              url: `${WEB_BASE_URL}/coro?c=${key}`,
              code: key,
            }),
        });
        enVivo.push({
          id: 'choir-change-code',
          icon: 'edit',
          label: 'Cambiar código de la sesión',
          description: `Actual: ${key}${choir.mode === 'slave' ? ' (solo el líder puede cambiarlo)' : ''}`,
          onPress: () =>
            setCodeDialog({ variant: 'change-code', initial: key }),
          disabled: choir.mode !== 'master',
        });
      }
      enVivo.push({
        id: 'choir-leave',
        icon: 'logout',
        label:
          choir.mode === 'master'
            ? 'Cerrar la sesión en vivo'
            : 'Salir del coro en vivo',
        variant: 'danger',
        onPress: () => choir.leave(),
      });
    }

    // --- Trastienda: con código, sin coro ---------------------------------
    const conCodigo: PlaylistAction[] = [
      {
        id: 'download-cloud',
        icon: 'download',
        label: 'Importar con un código',
        description: 'Los 4 dígitos que te han pasado, o escanear un QR',
        onPress: () => setCodeDialog({ variant: 'cloud-download' }),
      },
    ];
    if (hasSongs) {
      conCodigo.push({
        id: 'upload-cloud',
        icon: 'pin',
        label: 'Subir con un código',
        description: link
          ? `Sin coro. Código actual: ${link.code}`
          : 'Sin coro: solo quien tenga el código podrá importarla',
        onPress: () => setCodeDialog({ variant: 'cloud-upload' }),
      });
    }
    if (choir.mode === 'off') {
      conCodigo.push(
        {
          id: 'choir-start',
          icon: 'campaign',
          label: 'Dirigir en vivo con un código',
          description: 'Para un ensayo puntual fuera de tu coro',
          onPress: () => setCodeDialog({ variant: 'choir-start' }),
        },
        {
          id: 'choir-join',
          icon: 'headphones',
          label: 'Seguir en vivo con un código',
          description: 'Ves la canción y el tono del líder en tiempo real',
          onPress: () => setCodeDialog({ variant: 'choir-join' }),
        },
      );
    }

    // Cambiar el código o borrar de la nube solo tiene sentido sobre una
    // playlist que subiste tú: sobre la de otra persona sería un destrozo
    // silencioso (para eso está "actualizar", que sí pide la contraseña).
    const nube: PlaylistAction[] = link?.owned
      ? [
          {
            id: 'change-cloud-code',
            icon: 'edit',
            label: 'Cambiar el código',
            description: `Ahora es ${link.code}`,
            onPress: () =>
              setCodeDialog({
                variant: 'change-code',
                initial: link.code,
              }),
          },
          {
            id: 'delete-cloud',
            icon: 'cloud-off',
            label: 'Borrar de la nube',
            description: link.choirId
              ? 'Desaparece también del histórico del coro'
              : undefined,
            variant: 'danger',
            onPress: handleDeleteFromCloud,
          },
        ]
      : [];

    const archivo: PlaylistAction[] = [];
    if (hasSongs) {
      archivo.push({
        id: 'export-file',
        icon: 'file-upload',
        label: 'Exportar archivo .mcm',
        description: 'Incluye tonos cambiados y orden personalizado',
        onPress: handleStartExportFile,
      });
    }
    archivo.push({
      id: 'import-file',
      icon: 'file-download',
      label: 'Importar archivo .mcm',
      description: 'Puedes juntarlo con tu lista o reemplazarla',
      onPress: handleImportFile,
    });

    // --- Para quien elige los cantos -------------------------------------
    // Vivían como chips en la cabecera de la lista y se comían una fila (dos
    // con letra grande) que hace falta para ver canciones; los usa poca gente.
    // Con la lista vacía siguen a la vista (`SundaySongsButton`).
    const sundayDay = liturgicalDayOf(sunday);
    const domingo: PlaylistAction[] = [
      {
        id: 'sunday-songs',
        icon: 'event',
        label: 'Cantos para el domingo',
        description: `${shortDateEs(sunday)} · ${
          sundayDay.feastName ?? sundayDay.name
        }`,
        onPress: () => openCantoral('SundaySongs', { fecha: sunday }),
      },
      {
        id: 'sunday-readings',
        icon: 'menu-book',
        label: 'Lecturas del domingo',
        description: 'Con los cantos que comparten palabras',
        onPress: openSunday,
      },
    ];

    // Orden por frecuencia de uso real: una sesión en vivo abierta es lo más
    // urgente; traer/guardar la del coro es lo de cada semana; el mensaje de
    // WhatsApp y el PDF, casi igual de a menudo. Lo demás es trastienda.
    return [
      { title: 'Coro en vivo', actions: enVivo },
      { title: 'Mi coro', actions: coroPlaylists },
      { title: 'En este móvil', actions: guardadas },
      { title: 'Compartir', actions: compartir },
      { title: 'Domingo', actions: domingo },
      { title: 'Con código', actions: conCodigo, secondary: true },
      {
        title: link ? `En la nube · #${link.code}` : 'En la nube',
        actions: nube,
        secondary: true,
      },
      { title: 'Archivo', actions: archivo, secondary: true },
    ];
  }, [
    sung,
    hasSongs,
    handleShareText,
    handleStartExportFile,
    handleStartExportPdf,
    handleImportFile,
    link,
    sharing,
    flatSelectedSongs.length,
    offlineUrl,
    choir,
    handleDeleteFromCloud,
    openSunday,
    sunday,
    savedCount,
  ]);

  // --- Header ---------------------------------------------------------------

  /** Abre la hoja del coro por el paso que toque según si ya hay coro elegido. */
  const openChoirSheet = useCallback(
    (step: 'home' | 'save' = 'home') =>
      sharing.openSheet(sharing.myChoir ? step : 'choose'),
    [sharing],
  );

  // En iOS el header es transparente (casi negro / blanco según el modo); en
  // Android y web es la barra amarilla del cantoral, donde el blanco no se lee.
  const headerIconColor =
    Platform.OS === 'ios'
      ? themeColors(isDark).headerTint
      : cantoralHeaderTint(isDark);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          {/* El coro a un toque: es el camino principal para traer y dejar
              playlists, así que no puede vivir escondido en el menú. */}
          <TouchableOpacity
            onPress={() => openChoirSheet()}
            style={styles.headerIconBtn}
            hitSlop={6}
            accessibilityLabel="Playlists del coro"
          >
            <MaterialIcons name="groups" size={24} color={headerIconColor} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowActions(true)}
            style={styles.headerIconBtn}
            hitSlop={6}
            accessibilityLabel="Acciones"
          >
            <MaterialIcons
              name="more-horiz"
              size={24}
              color={headerIconColor}
            />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, headerIconColor, styles, openChoirSheet]);

  // --- Render ---------------------------------------------------------------

  const submitForVariant = (
    variant: CodeDialogVariant,
    initial?: string,
  ): ((code: string, name?: string) => Promise<void>) => {
    switch (variant) {
      case 'cloud-upload':
        return handleUploadToCloud;
      case 'cloud-download':
        return handleDownloadFromCloud;
      case 'choir-start':
        return handleStartChoir;
      case 'choir-join':
        return handleJoinChoir;
      case 'change-code':
        // El mismo diálogo sirve para renombrar el código de la playlist y el
        // de la sesión de coro. Lo desambigua el código con el que se abrió:
        // si es el de la sesión en curso, estamos cambiando el del coro.
        return initial && initial === choir.code && choir.mode === 'master'
          ? handleChangeChoirCode
          : link
            ? handleChangeCloudCode
            : async () => {};
    }
  };

  // Vacía: lo primero, traerse la playlist del coro; debajo, código y archivo,
  // y al final, para quien elige los cantos, los del domingo. Con scroll por
  // si la letra es grande.
  const renderEmptyState = () => (
    <ScrollView
      style={styles.emptyScroll}
      contentContainerStyle={[
        styles.emptyContainer,
        styles.emptyScrollContent,
        { paddingBottom: tabBarBottom + 20 },
      ]}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      {/* Dentro del scroll y no encima: en iOS la cabecera es transparente y
          solo el scroll sabe dejarle hueco (antes caía bajo la hora). */}
      <ChoirSessionBanner style={styles.emptyChoirBanner} />
      <View style={styles.emptyContent}>
        <View style={styles.emptyIconContainer}>
          <MaterialIcons
            name="queue-music"
            size={40}
            color={themeColors(isDark).textMuted}
          />
        </View>
        <Text style={styles.emptyTitle}>Sin canciones seleccionadas</Text>
        <Text style={styles.emptyDescription}>
          {Platform.OS === 'web'
            ? 'Pulsa el + de una canción en el cantoral, o haz clic derecho sobre ella.'
            : 'Desliza una canción hacia la izquierda o usa el + al abrirla.'}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        {/* Con la lista vacía, lo que quiere casi todo el mundo es traerse la
            del coro: va la primera, destacada y sin pedir ningún código. */}
        <AppPrimaryButton
          icon="groups"
          label={
            sharing.myChoir
              ? `Traer la playlist de ${sharing.myChoir.name}`
              : 'Elegir mi coro e importar'
          }
          onPress={() => openChoirSheet()}
        />
        {savedCount > 0 ? (
          <PressableFeedback
            onPress={() => setShowSaved(true)}
            style={styles.importButton}
          >
            <PressableFeedback.Highlight />
            <MaterialIcons
              name="bookmarks"
              size={20}
              color={themeColors(isDark).link}
            />
            <Text style={styles.importButtonText}>
              {`Mis playlists (${savedCount})`}
            </Text>
          </PressableFeedback>
        ) : null}
        <PressableFeedback
          onPress={() => setCodeDialog({ variant: 'cloud-download' })}
          style={styles.importButton}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons
            name="pin"
            size={20}
            color={themeColors(isDark).link}
          />
          <Text style={styles.importButtonText}>Tengo un código o un QR</Text>
        </PressableFeedback>
        <PressableFeedback
          onPress={handleImportFile}
          style={styles.importButton}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons
            name="file-download"
            size={20}
            color={themeColors(isDark).link}
          />
          <Text style={styles.importButtonText}>Importar desde archivo</Text>
        </PressableFeedback>
        {/* Para quien elige los cantos: discreto y al final. */}
        <View style={styles.emptySunday}>
          <SundaySongsButton />
        </View>
      </View>
    </ScrollView>
  );

  const headerComponent = useMemo(
    () => (
      <PlaylistHeaderBar
        visibleCount={visibleCount}
        totalSeconds={totalSeconds}
        link={link}
        isSynced={sharing.isSynced}
        onPressStatus={() => openChoirSheet('save')}
        onClear={sharing.clearWithUndo}
        viewMode={viewMode}
        setViewMode={setViewMode}
        styles={styles}
        showSungLegend={sung.enabled}
      />
    ),
    [
      sung.enabled,
      visibleCount,
      totalSeconds,
      link,
      sharing.isSynced,
      sharing.clearWithUndo,
      openChoirSheet,
      viewMode,
      setViewMode,
      styles,
    ],
  );

  // ⚡ Bolt: Memoized render functions for FlatList items using `useCallback`.
  // This preserves referential equality across parent renders, preventing the entire list
  // from unnecessarily unmounting and remounting its child components when state changes.
  const renderCategoryGroup = useCallback(
    ({ item }: { item: CategorizedSongs }) => (
      <View style={styles.categoryContainer}>
        <Text style={styles.categoryTitle}>{item.categoryTitle}</Text>
        {item.data.map((song) => {
          const isNow = nowPlayingFilename === song.filename;
          return (
            <PlaylistRow
              key={song.filename}
              song={song}
              transpose={song.transpose}
              capoOverride={song.capoOverride}
              isNowPlaying={isNow}
              onPress={() => handleSongPress(song)}
              onRemove={() => removeSong(song.filename)}
            />
          );
        })}
      </View>
    ),
    [
      nowPlayingFilename,
      handleSongPress,
      removeSong,
      styles.categoryContainer,
      styles.categoryTitle,
    ],
  );

  const manualRowProps = useCallback(
    (
      item: (typeof flatSelectedSongs)[number],
      index: number,
    ): React.ComponentProps<typeof PlaylistRow> => ({
      song: item,
      transpose: item.transpose,
      capoOverride: item.capoOverride,
      position: index + 1,
      showReorderControls: true,
      canMoveUp: index > 0,
      canMoveDown: index < flatSelectedSongs.length - 1,
      onMoveUp: () => handleMoveUp(item.filename),
      onMoveDown: () => handleMoveDown(item.filename),
      onContextMenu: () => setMenuFilename(item.filename),
      isNowPlaying: nowPlayingFilename === item.filename,
      onPress: () => handleSongPress(item),
      onRemove: () => removeSong(item.filename),
    }),
    [
      flatSelectedSongs.length,
      handleMoveUp,
      handleMoveDown,
      handleSongPress,
      removeSong,
      nowPlayingFilename,
      setMenuFilename,
    ],
  );

  const renderManualItem = useCallback(
    ({
      item,
      index,
    }: {
      item: (typeof flatSelectedSongs)[number];
      index: number;
    }) => <PlaylistRow {...manualRowProps(item, index)} />,
    [manualRowProps],
  );

  const renderDraggableManualItem = useCallback(
    ({
      item,
      index,
    }: {
      item: (typeof flatSelectedSongs)[number];
      index: number;
    }) => <DraggableManualRow {...manualRowProps(item, index)} />,
    [manualRowProps],
  );

  const handleReorder = ({ from, to }: ReorderableListReorderEvent) => {
    const song = flatSelectedSongs[from];
    if (!song || from === to) return;
    h.select();
    moveSong(song.filename, to);
  };

  const isEmpty = selectedSongs.length === 0;

  // Hasta leer lo guardado no se sabe si hay selección: ni «Sin canciones» ni
  // lista. Y el vacío no espera al cantoral, que no le hace falta.
  if (!isHydrated) return <View style={styles.container} />;

  return (
    <View style={styles.container}>
      {isEmpty ? (
        renderEmptyState()
      ) : viewMode === 'manual' ? (
        Platform.OS === 'web' ? (
          // En web no hay drag & drop (la lista reordenable usa gestos
          // nativos); se reordena con las flechas ↑/↓ de cada fila.
          <FlatList
            data={flatSelectedSongs}
            renderItem={renderManualItem}
            keyExtractor={(it) => it.filename}
            ListHeaderComponent={headerComponent}
            contentContainerStyle={[styles.listContentContainer, listBottom]}
            contentInsetAdjustmentBehavior="automatic"
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <ReorderableList
            data={flatSelectedSongs}
            onReorder={handleReorder}
            renderItem={renderDraggableManualItem}
            keyExtractor={(it) => it.filename}
            ListHeaderComponent={headerComponent}
            contentContainerStyle={[
              styles.listContentContainer,
              listBottom,
              { paddingTop: reorderableTopInset },
            ]}
            contentInsetAdjustmentBehavior="never"
            showsVerticalScrollIndicator={false}
          />
        )
      ) : (
        <FlatList
          data={categorized}
          renderItem={renderCategoryGroup}
          keyExtractor={(it) => it.categoryKey}
          ListHeaderComponent={headerComponent}
          ListEmptyComponent={
            loading ? (
              <FlatRows rows={selectedSongs.length} rowHeight={64} />
            ) : undefined
          }
          contentContainerStyle={[styles.listContentContainer, listBottom]}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        />
      )}

      <SundayReadingsSheet
        visible={showSunday}
        onClose={() => setShowSunday(false)}
        songsData={allSongsData}
        isSelected={isSongSelected}
        onAdd={addSong}
        onRemove={removeSong}
      />
      <PlaylistActionsBottomSheet
        visible={showActions}
        sections={sheetSections}
        onClose={() => setShowActions(false)}
        title={
          choir.mode !== 'off'
            ? choir.mode === 'master'
              ? 'Diriges sesión coro'
              : 'Sigues sesión coro'
            : 'Acciones'
        }
      />

      {/* Menú contextual (clic derecho en web) sobre una canción de la lista */}
      {(() => {
        const idx = menuFilename
          ? flatSelectedSongs.findIndex((s) => s.filename === menuFilename)
          : -1;
        const song = idx >= 0 ? flatSelectedSongs[idx] : null;
        const actions: ContextMenuAction[] = song
          ? [
              {
                key: 'up',
                label: 'Subir',
                icon: 'keyboard-arrow-up',
                disabled: idx <= 0,
                onPress: () => handleMoveUp(song.filename),
              },
              {
                key: 'down',
                label: 'Bajar',
                icon: 'keyboard-arrow-down',
                disabled: idx >= flatSelectedSongs.length - 1,
                onPress: () => handleMoveDown(song.filename),
              },
              {
                key: 'remove',
                label: 'Quitar de la lista',
                icon: 'remove-circle-outline',
                destructive: true,
                onPress: () => removeSong(song.filename),
              },
            ]
          : [];
        return (
          <ContextMenuSheet
            visible={menuFilename !== null}
            onClose={() => setMenuFilename(null)}
            title={song?.title.replace(/^\d+\.\s*/, '')}
            actions={actions}
          />
        );
      })()}

      {codeDialog ? (
        <CodeInputModal
          visible
          variant={codeDialog.variant}
          initialCode={codeDialog.initial}
          onClose={() => setCodeDialog(null)}
          onScanOffline={
            codeDialog.variant === 'cloud-download'
              ? handleScannedOfflinePlaylist
              : undefined
          }
          onScanChoir={
            codeDialog.variant === 'cloud-download'
              ? handleScannedChoirQr
              : undefined
          }
          onSubmit={async (code, name) => {
            const fn = submitForVariant(codeDialog.variant, codeDialog.initial);
            try {
              await fn(code, name);
            } catch (e: any) {
              if (e?.message === '__handled__') return;
              throw e;
            }
          }}
        />
      ) : null}

      {confirmDialog ? (
        <ConfirmChoiceModal
          visible
          title={confirmDialog.title}
          description={confirmDialog.description}
          actions={confirmDialog.actions}
          onClose={() => setConfirmDialog(null)}
        />
      ) : null}

      {qrModal ? (
        <ShareQrModal
          visible
          title={qrModal.title}
          url={qrModal.url}
          code={qrModal.code}
          offlineUrl={qrModal.offlineUrl}
          defaultMode={qrModal.defaultMode}
          onRequestUpload={handleQrRequestUpload}
          onClose={() => setQrModal(null)}
        />
      ) : null}

      {/* Hoja del coro: elegir coro, importar la última, histórico, guardar y
          dirigir/seguir en vivo. Es el camino principal; los códigos quedan
          como opción secundaria dentro del menú de acciones. */}
      <ChoirSheet
        visible={sharing.sheetStep !== null}
        initialStep={sharing.sheetStep ?? 'home'}
        myChoir={sharing.myChoir}
        onChooseChoir={sharing.setMyChoir}
        songCount={flatSelectedSongs.length}
        link={link}
        identity={sharing.identity}
        liveMode={choir.mode}
        liveKey={choir.code}
        onImport={(entry, c) => void sharing.importEntry(entry, c)}
        onSaveNew={(name, c) => void sharing.saveNew(name, c)}
        onSaveUpdate={sharing.saveUpdate}
        onLead={sharing.lead}
        onJoinLive={(c, session) => void sharing.joinLive(c, session)}
        onLeaveLive={sharing.leaveLive}
        onClose={sharing.closeSheet}
      />

      <SavedPlaylistsSheet
        visible={showSaved}
        songCount={selectedSongs.length}
        suggestedName={link?.name ?? defaultPlaylistName()}
        onSave={(name) => {
          setShowSaved(false);
          void sharing.saveLocal(name);
        }}
        onOpen={(p) => {
          setShowSaved(false);
          sharing.openLocal(p);
        }}
        onClose={() => setShowSaved(false)}
      />

      {/* Contraseña compartida ('coco'): machacar la playlist de otra persona
          o quitarle el mando al líder de un coro. */}
      {sharing.passwordRequest ? (
        <PasswordPromptModal
          visible
          title={sharing.passwordRequest.title}
          description={sharing.passwordRequest.description}
          expectedPassword={SHARED_PASSWORD}
          confirmLabel={sharing.passwordRequest.confirmLabel}
          onSuccess={sharing.passwordRequest.onSuccess}
          onClose={sharing.dismissPassword}
        />
      ) : null}

      {pendingOverwrite ? (
        <PasswordPromptModal
          visible
          title="Sobrescribir playlist"
          description={`Ya hay una playlist en el código ${pendingOverwrite.code}. Cualquiera puede machacarla con la contraseña del coro.`}
          expectedPassword={SHARED_PASSWORD}
          confirmLabel="Sobrescribir"
          onSuccess={() => void handleConfirmOverwrite()}
          onClose={() => setPendingOverwrite(null)}
        />
      ) : null}

      {/* Modal de exportar a archivo (nombre del .mcm). */}
      <Modal
        visible={showExportFileModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowExportFileModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowExportFileModal(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Exportar playlist</Text>
                <Text style={styles.modalDescription}>
                  Elige un nombre para tu archivo
                </Text>
                <AppTextField
                  value={exportFileName}
                  onChangeText={setExportFileName}
                  placeholder="Playlist 7-ago"
                  autoFocus
                  selectTextOnFocus
                  style={styles.modalInput}
                  onSubmitEditing={() => {
                    if (exportFileName.trim()) handleConfirmExportFile();
                  }}
                  returnKeyType="done"
                />
                <Text style={styles.modalNote}>
                  Se exportará como archivo .mcm para compartirlo
                </Text>
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    onPress={() => setShowExportFileModal(false)}
                    style={[styles.modalBtn, styles.modalBtnSecondary]}
                  >
                    <Text style={styles.modalBtnSecondaryText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleConfirmExportFile}
                    disabled={!exportFileName.trim()}
                    style={[
                      styles.modalBtn,
                      styles.modalBtnPrimary,
                      !exportFileName.trim() && styles.modalBtnDisabled,
                    ]}
                  >
                    <Text style={styles.modalBtnPrimaryText}>Exportar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <ExportPdfModal
        visible={showExportPdfModal}
        initialName={exportPdfDefaultName}
        songCount={flatSelectedSongs.length}
        defaultCompact={settings.compactView}
        onClose={() => setShowExportPdfModal(false)}
        onSubmit={handleConfirmExportPdf}
      />
    </View>
  );
};

export default SelectedSongsScreen;
