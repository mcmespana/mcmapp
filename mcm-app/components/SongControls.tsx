import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Pressable,
  TouchableOpacity,
  BackHandler,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from 'expo-router/react-navigation';
import Animated, {
  FadeOut,
  ZoomIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { h } from '@/utils/haptics';
import { PressableFeedback } from 'heroui-native';
import GlassSurface from '@/components/ui/GlassSurface';
import { useToast } from '@/contexts/AppToastContext';
import { MaterialIcons } from '@/components/ui/icons';
import { DEFAULT_FONT_SIZE_EM } from '../contexts/SettingsContext';
import { transposeLabel } from '@/utils/transposeKey';
import { openCantoral } from '@/utils/cantoralNavigation';
import { buildSongPrintHtml, printHtmlInNewWindow } from '@/utils/printSong';
import SongFontBottomSheet, {
  type SheetViewOptions,
} from './SongFontBottomSheet';
import TransposeBottomSheet from './TransposeBottomSheet';
import ReportBugsModal from './ReportBugsModal';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { openSongInWebEditor } from '@/utils/webEditor';
import { logger } from '@/utils/logger';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';
import useLargeText from '@/hooks/useLargeText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';
import {
  KeyPillColors,
  SwipeColors,
  SystemGray,
  themeColors,
} from '@/constants/colors';
import { onColor } from '@/utils/colorUtils';
import { radii } from '@/constants/uiStyles';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { durations, motionEasings, springs } from '@/constants/animations';

interface FontOption {
  name: string;
  cssValue: string;
}

interface SongControlsProps {
  chordsVisible: boolean;
  /** La canción tiene al menos una directiva {arr:}. */
  hasArrangements?: boolean;
  /** Arreglos visibles (efímero por canción). */
  arrangementsVisible?: boolean;
  onToggleArrangements?: () => void;
  /** Algún estribillo se repite: tiene sentido plegarlos. */
  hasRepeats?: boolean;
  /** Vista compacta (estribillos repetidos plegados). Preferencia global. */
  compactView?: boolean;
  onToggleCompact?: () => void;
  /** Opciones de vista de la hoja (en «Letra y vista»). */
  view?: SheetViewOptions;
  currentTranspose: number;
  currentFontSizeEm: number;
  currentFontFamily: string;
  availableFonts: FontOption[];
  notation: 'EN' | 'ES';
  onToggleChords: () => void;
  onSetTranspose: (semitones: number) => void;
  onSetFontSize: (sizeEm: number) => void;
  onSetFontFamily: (fontFamily: string) => void;
  onToggleNotation: () => void;
  onNavigateToFullscreen: () => void;
  onCopyLyrics: () => void;
  songTitle?: string;
  songFilename?: string;
  songAuthor?: string;
  songKey?: string;
  songCapo?: number;
  songInfo?: string;
  songContent?: string;
  firebaseCategory?: string;
  /** Override de cejilla para esta sesión/playlist. undefined = no disponible. */
  currentCapoOverride?: number | null;
  onSetCapoOverride?: (capo: number | null) => void;
  /** «Dejar este tono en el cantoral» (solo admin). */
  saveKey?: { busy: boolean; save: () => void };
  /**
   * Avisa cuando se abre o se cierra algo de lo suyo (el menú, una hoja o un
   * modal), para que la pantalla no reaccione a sus propios atajos de teclado
   * mientras tanto.
   */
  onOverlayChange?: (open: boolean) => void;
}

/**
 * Botón del menú de acciones.
 *
 * Vive FUERA de `SongControls` a propósito: definido dentro, React lo trataba
 * como un tipo de componente nuevo en cada render y desmontaba y volvía a
 * montar todo el menú (perdiendo estado y animaciones por el camino). Es lo que
 * señala la regla `react-hooks/static-components` del React Compiler.
 */
function ActionButton({
  icon,
  label,
  onPress,
  isActive = false,
  isDark,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
  isActive?: boolean;
  isDark: boolean;
}) {
  return (
    <PressableFeedback
      style={[
        styles.actionButton,
        isActive &&
          (isDark ? styles.actionButtonActiveDark : styles.actionButtonActive),
      ]}
      onPress={() => {
        h.tap();
        onPress();
      }}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons
        name={icon}
        size={18}
        color={
          isActive
            ? themeColors(isDark).link
            : themeColors(isDark).textSecondary
        }
      />
      <Text
        style={[
          styles.actionButtonText,
          isDark && styles.actionButtonTextDark,
          isActive &&
            (isDark
              ? styles.actionButtonTextActiveDark
              : styles.actionButtonTextActive),
        ]}
      >
        {label}
      </Text>
    </PressableFeedback>
  );
}

const SongControls: React.FC<SongControlsProps> = ({
  chordsVisible,
  hasArrangements = false,
  arrangementsVisible = true,
  onToggleArrangements,
  hasRepeats = false,
  compactView = false,
  onToggleCompact,
  view,
  currentTranspose,
  currentFontSizeEm,
  currentFontFamily,
  availableFonts,
  notation,
  onToggleChords,
  onSetTranspose,
  onSetFontSize,
  onSetFontFamily,
  onToggleNotation,
  onNavigateToFullscreen,
  onCopyLyrics,
  songTitle,
  songFilename,
  songAuthor,
  songKey,
  songCapo,
  songInfo,
  songContent,
  firebaseCategory,
  currentCapoOverride,
  onSetCapoOverride,
  saveKey,
  onOverlayChange,
}) => {
  const [showActionButtons, setShowActionButtons] = useState(false);
  const [showTransposeBottomSheet, setShowTransposeBottomSheet] =
    useState(false);
  const [showFontPanel, setShowFontPanel] = useState(false);
  const [showReportBugsModal, setShowReportBugsModal] = useState(false);
  const { isAdmin } = useAdminStatus();
  const openWebEditor = (category: string, filename: string) =>
    openSongInWebEditor(category, filename).catch((e) => {
      logger.warn('editor web: no se abre', e);
      toast.show({ variant: 'danger', label: 'No se ha podido abrir la web' });
    });
  const scheme = useColorScheme();
  const { toast } = useToast();
  const isDark = scheme === 'dark';
  // El FAB va por encima de la barra de pestañas flotante.
  const tabBarClearance = useTabBarClearance();
  const largeText = useLargeText();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Lo que queda entre la cabecera (~56) y el FAB (56 + 12 de margen).
  const menuMaxHeight = Math.max(
    200,
    windowHeight - insets.top - 56 - (tabBarClearance + 8) - 56 - 12 - 16,
  );
  const layout = useResponsiveLayout();
  const rotateAnim = useSharedValue(0);
  // Visibilidad del menú (0 cerrado → 1 abierto). El menú se queda MONTADO y
  // solo se desvanece: antes se montaba y desmontaba con `entering`/`exiting`,
  // y al cerrarse el contenedor (pegado abajo y con la altura del menú) se
  // encogía de golpe; la copia que Reanimated deja para la animación de salida
  // se quedaba en su sitio relativo al padre, o sea, desplazada hacia abajo
  // tanto como medía el menú: se veía «caer» por encima del botón.
  const menuAnim = useSharedValue(0);

  // En iPad / web amplio el contenido del SongDetail está centrado con
  // `contentMaxWidth`. Alineamos el FAB con el borde derecho de ese
  // contenedor centrado en vez de pegarlo al borde de la pantalla para
  // que visualmente "pertenezca" a la card de la canción.
  const fabRightOffset =
    layout.isWide && layout.width > layout.contentMaxWidth
      ? (layout.width - layout.contentMaxWidth) / 2 + 16
      : 16;

  // Lo que dice el botón cerrado. Antes eran dos puntitos sin explicar: uno
  // rojo de «hay algo cambiado» que se encendía también con la notación
  // inglesa o la letra grande —preferencias GLOBALES, así que salía en todas
  // las canciones para siempre— y otro de «tiene arreglos», que ya se ven en
  // la propia letra. Ahora solo se avisa de lo que es de ESTA canción y no se
  // ve al bajar por ella: el tono y la cejilla cambiados, con su valor.
  const hasCapoOverride =
    currentCapoOverride !== null && currentCapoOverride !== undefined;
  const songBadge = [
    currentTranspose !== 0 ? transposeLabel(currentTranspose) : null,
    hasCapoOverride ? `C${currentCapoOverride}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const setMenuOpen = useCallback(
    (toOpen: boolean) => {
      if (toOpen) {
        h.menuOpen();
      } else {
        h.menuClose();
      }
      setShowActionButtons(toOpen);
      // Muelle con `dampingRatio` explícito: el `{ damping: 6, mass: 1 }` de
      // antes, con los defaults de Reanimated 4 (stiffness 900), oscilaba con
      // ζ≈0,1 — el «+» se pasaba de 45° a casi 80° y tardaba un segundo.
      rotateAnim.set(withSpring(toOpen ? 1 : 0, springs.snap));
      menuAnim.set(
        withTiming(toOpen ? 1 : 0, {
          duration: durations.quick,
          easing: motionEasings.out,
        }),
      );
    },
    [rotateAnim, menuAnim],
  );
  const toggleMenu = () => setMenuOpen(!showActionButtons);

  // Web: Esc cierra el menú, como tocar el velo. Si hay una hoja o un modal
  // encima, ese Esc es suyo (lo cierra la pila de overlays): uno cada vez.
  const sheetOpen =
    showTransposeBottomSheet || showFontPanel || showReportBugsModal;
  useKeyboardShortcut('escape', () => setMenuOpen(false), {
    disabled: !showActionButtons || sheetOpen,
    preventDefault: false,
  });

  const overlayOpen = showActionButtons || sheetOpen;
  useEffect(() => {
    onOverlayChange?.(overlayOpen);
  }, [overlayOpen, onOverlayChange]);

  // Android: con el menú abierto, el atrás lo cierra (como tocar el velo) en
  // vez de salir de la canción. Por foco: con la pantalla completa encima, el
  // atrás es de ella.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !showActionButtons) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setMenuOpen(false);
        return true;
      });
      return () => sub.remove();
    }, [showActionButtons, setMenuOpen]),
  );

  // El icono hace un morph: el «ajustes» gira y se va mientras entra el «+»
  // girando hasta quedarse en «×». Antes era UN icono que cambiaba de glifo
  // de golpe a mitad del giro, así que al cerrar el de ajustes aparecía ya
  // torcido 45° y volvía a su sitio dando un latigazo.
  const fabTuneIconStyle = useAnimatedStyle(() => {
    const p = rotateAnim.get();
    return {
      opacity: interpolate(p, [0, 0.6], [1, 0], 'clamp'),
      transform: [{ rotate: `${p * -90}deg` }],
    };
  });
  const fabCloseIconStyle = useAnimatedStyle(() => {
    const p = rotateAnim.get();
    return {
      opacity: interpolate(p, [0.4, 1], [0, 1], 'clamp'),
      transform: [{ rotate: `${p * 45}deg` }],
    };
  });
  // Opacidad y un desplazamiento corto desde el botón. Sin entradas
  // encadenadas por ítem: el menú no salta de la nada encima del dedo.
  const menuStyle = useAnimatedStyle(() => {
    const p = menuAnim.get();
    return {
      opacity: p,
      transform: [{ translateY: (1 - p) * spacing.sm }],
    };
  });
  const scrimStyle = useAnimatedStyle(() => ({ opacity: menuAnim.get() }));

  useEffect(() => {
    return () => {
      setShowActionButtons(false);
      setShowTransposeBottomSheet(false);
      setShowFontPanel(false);
      setShowReportBugsModal(false);
    };
  }, []);

  const handleOpenTransposeBottomSheet = () =>
    setShowTransposeBottomSheet(true);
  // Cierra el menú: la hoja es baja y la canción de detrás es la muestra.
  const handleOpenFontPanel = () => {
    setMenuOpen(false);
    setShowFontPanel(true);
  };

  const handleReportSuccess = () => {
    // Enviar un aviso es ocasional: se confirma también con la mano.
    h.formSuccess();
    toast.show({
      variant: 'success',
      label: 'Gracias por tu aviso. Lo revisaremos pronto',
      actionLabel: 'OK',
      onActionPress: ({ hide }) => hide(),
    });
  };

  const handleSetTranspose = (semitones: number) => {
    onSetTranspose(semitones);
  };

  return (
    <>
      {/* Velo: siempre montado, solo atrapa toques con el menú abierto. */}
      <Animated.View
        style={[styles.scrim, scrimStyle]}
        pointerEvents={showActionButtons ? 'auto' : 'none'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setMenuOpen(false)}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </Animated.View>

      {/* FAB & Action Menu */}
      <View
        style={[
          styles.fabContainer,
          {
            bottom: tabBarClearance + 8,
            right: fabRightOffset,
          },
        ]}
        pointerEvents="box-none"
      >
        {/* Siempre montado (ver `menuAnim`): cerrado no ocupa toques ni se
            lee con el lector de pantalla, pero tampoco cambia la altura del
            contenedor, que es lo que descolocaba la animación de cierre. */}
        <Animated.View
          style={[
            styles.menuContainer,
            isDark && styles.menuContainerDark,
            menuStyle,
          ]}
          pointerEvents={showActionButtons ? 'auto' : 'none'}
          accessibilityElementsHidden={!showActionButtons}
          importantForAccessibility={
            showActionButtons ? 'auto' : 'no-hide-descendants'
          }
          aria-hidden={!showActionButtons}
        >
          {/* Con la letra del sistema grande las 8-10 opciones no caben
              encima del botón y las de arriba se salían de la pantalla: el
              menú pasa a hacer scroll dentro de la altura que queda. */}
          <ScrollView
            scrollEnabled={largeText}
            style={largeText ? { maxHeight: menuMaxHeight } : undefined}
            showsVerticalScrollIndicator={largeText}
          >
            <ActionButton
              isDark={isDark}
              icon={chordsVisible ? 'music-off' : 'music-note'}
              label={chordsVisible ? 'Ocultar acordes' : 'Mostrar acordes'}
              onPress={onToggleChords}
              isActive={!chordsVisible}
            />
            {hasRepeats && onToggleCompact && (
              <ActionButton
                isDark={isDark}
                icon={compactView ? 'unfold-more' : 'unfold-less'}
                label={
                  compactView
                    ? 'Desplegar estribillos'
                    : 'Plegar estribillos repetidos'
                }
                onPress={onToggleCompact}
                isActive={compactView}
              />
            )}
            {hasArrangements && onToggleArrangements && (
              <ActionButton
                isDark={isDark}
                icon="auto-awesome"
                label={
                  arrangementsVisible ? 'Ocultar arreglos' : 'Mostrar arreglos'
                }
                onPress={onToggleArrangements}
                isActive={!arrangementsVisible}
              />
            )}
            <ActionButton
              isDark={isDark}
              icon="translate"
              label={
                notation === 'ES' ? 'Acordes en inglés' : 'Acordes en español'
              }
              onPress={onToggleNotation}
              isActive={notation !== 'ES'}
            />
            <ActionButton
              isDark={isDark}
              icon="swap-vert"
              label={
                songBadge ? `Tono y cejilla · ${songBadge}` : 'Tono y cejilla'
              }
              onPress={handleOpenTransposeBottomSheet}
              isActive={!!songBadge}
            />
            <ActionButton
              isDark={isDark}
              icon="text-fields"
              label="Letra y vista"
              onPress={handleOpenFontPanel}
              isActive={
                currentFontSizeEm !== DEFAULT_FONT_SIZE_EM ||
                (availableFonts.length > 0 &&
                  currentFontFamily !== availableFonts[0].cssValue)
              }
            />

            {/* El afinador, en hoja encima de la canción. */}
            <ActionButton
              isDark={isDark}
              icon="graphic-eq"
              label="Afinar la guitarra"
              onPress={() => {
                setMenuOpen(false);
                openCantoral('Tuner');
              }}
            />

            <View
              style={[styles.menuDivider, isDark && styles.menuDividerDark]}
            />

            <ActionButton
              isDark={isDark}
              icon="content-copy"
              label="Copiar letra"
              onPress={() => {
                onCopyLyrics();
                toast.show({ label: 'Letra copiada al portapapeles' });
              }}
            />
            <ActionButton
              isDark={isDark}
              icon="fullscreen"
              label="Pantalla completa"
              onPress={onNavigateToFullscreen}
            />
            {Platform.OS === 'web' && !!songContent && (
              <ActionButton
                isDark={isDark}
                icon="print"
                label="Imprimir"
                onPress={() => {
                  // La hoja en papel, como el PDF de la playlist: con el
                  // tono, la cejilla y la vista que se tienen ahora.
                  const html = buildSongPrintHtml(
                    {
                      title: songTitle ?? '',
                      author: songAuthor,
                      key: songKey,
                      capo: songCapo,
                      capoOverride: currentCapoOverride,
                      content: songContent,
                      transpose: currentTranspose,
                    },
                    {
                      notation,
                      showChords: chordsVisible,
                      compact: compactView,
                      chorusStyle: view?.chorusStyle,
                      chorusLabel: view?.chorusLabel,
                      verseNumbers: view?.verseNumbers,
                    },
                  );
                  if (!printHtmlInNewWindow(html)) {
                    toast.show({
                      label: 'Permite las ventanas emergentes para imprimir',
                    });
                  }
                }}
              />
            )}
            {isAdmin && !!songFilename && !!firebaseCategory && (
              <ActionButton
                isDark={isDark}
                icon="edit"
                label="Editar canción"
                onPress={() => {
                  setMenuOpen(false);
                  openCantoral('SongEditor', {
                    filename: songFilename,
                    firebaseCategory,
                  });
                }}
              />
            )}
            {isAdmin && !!songFilename && !!firebaseCategory && (
              <ActionButton
                isDark={isDark}
                icon="open-in-new"
                label="Editar en la web"
                onPress={() => {
                  setMenuOpen(false);
                  void openWebEditor(firebaseCategory, songFilename);
                }}
              />
            )}
            <ActionButton
              isDark={isDark}
              icon="bug-report"
              label="Reportar error"
              onPress={() => setShowReportBugsModal(true)}
            />
          </ScrollView>
        </Animated.View>
        <View style={{ position: 'relative' }}>
          {!!songBadge && !showActionButtons && (
            // Es la única señal de que la canción va transportada: entra con
            // un zoom corto (sin rebote) para que se vea al cerrar la hoja.
            <Animated.View
              entering={ZoomIn.duration(durations.base).easing(
                motionEasings.out,
              )}
              exiting={FadeOut.duration(durations.quick)}
              style={[styles.badge, isDark && styles.badgeDark]}
              pointerEvents="none"
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: onColor(themeColors(isDark).link) },
                ]}
                numberOfLines={1}
              >
                {songBadge}
              </Text>
            </Animated.View>
          )}
          <TouchableOpacity
            style={[
              styles.fabMain,
              Platform.OS !== 'ios' && isDark && styles.fabMainDark,
              Platform.OS !== 'ios' && showActionButtons && styles.fabMainOpen,
            ]}
            onPress={toggleMenu}
            activeOpacity={0.75}
            accessibilityLabel={
              showActionButtons
                ? 'Cerrar opciones de la canción'
                : songBadge
                  ? `Opciones de la canción. Tono cambiado: ${songBadge}`
                  : 'Opciones de la canción'
            }
          >
            {Platform.OS === 'ios' && (
              <GlassSurface
                variant="regular"
                tintColor={showActionButtons ? SwipeColors.remove : undefined}
              />
            )}
            <Animated.View style={fabTuneIconStyle}>
              <MaterialIcons
                name="tune"
                size={22}
                color={themeColors(isDark).text}
              />
            </Animated.View>
            <Animated.View style={[styles.fabIconOverlay, fabCloseIconStyle]}>
              <MaterialIcons
                name="add"
                size={22}
                color={themeColors(isDark).text}
              />
            </Animated.View>
          </TouchableOpacity>
        </View>
      </View>

      <SongFontBottomSheet
        visible={showFontPanel}
        onClose={() => setShowFontPanel(false)}
        availableFonts={availableFonts}
        currentFontSize={currentFontSizeEm}
        currentFontFamily={currentFontFamily}
        onSetFontSize={onSetFontSize}
        onSetFontFamily={onSetFontFamily}
        chordsVisible={chordsVisible}
        onToggleChords={onToggleChords}
        view={view}
      />

      <TransposeBottomSheet
        visible={showTransposeBottomSheet}
        onClose={() => setShowTransposeBottomSheet(false)}
        currentTranspose={currentTranspose}
        onSetTranspose={handleSetTranspose}
        songKey={songKey}
        notation={notation}
        originalCapo={songCapo}
        currentCapoOverride={currentCapoOverride}
        onSetCapoOverride={onSetCapoOverride}
        cantoral={saveKey}
      />

      <ReportBugsModal
        visible={showReportBugsModal}
        onClose={() => setShowReportBugsModal(false)}
        songTitle={songTitle}
        songFilename={songFilename}
        songAuthor={songAuthor}
        songKey={songKey}
        songCapo={songCapo}
        songInfo={songInfo}
        songContent={songContent}
        firebaseCategory={firebaseCategory}
        onSuccess={handleReportSuccess}
      />
    </>
  );
};

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 999,
  },
  fabContainer: {
    position: 'absolute',
    right: 16,
    alignItems: 'flex-end',
    zIndex: 1000,
  },
  menuContainer: {
    marginBottom: 12,
    backgroundColor: '#fff',
    borderRadius: radii.lg,
    paddingVertical: 8,
    paddingHorizontal: 4,
    minWidth: 200,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 24px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.08)',
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 8,
      },
    }),
  },
  // En oscuro el menú y el FAB tienen el mismo relleno que la pantalla
  // (`background`): sin sombra visible en Android oscuro, solo los separa un
  // contorno fino.
  menuContainerDark: {
    backgroundColor: themeColors(true).background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: SystemGray.dark.gray3,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
      },
      default: {
        shadowOpacity: 0.4,
      },
    }),
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginVertical: 4,
    marginHorizontal: 12,
  },
  menuDividerDark: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    marginHorizontal: 4,
    marginVertical: 1,
  },
  actionButtonActive: {
    backgroundColor: '#E8F0FE',
  },
  actionButtonActiveDark: {
    backgroundColor: KeyPillColors.bgDark,
  },
  actionButtonText: {
    marginLeft: 10,
    fontSize: 15,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  actionButtonTextDark: {
    color: '#EBEBF0',
  },
  actionButtonTextActive: {
    color: themeColors(false).link,
    fontWeight: '600',
  },
  actionButtonTextActiveDark: {
    color: themeColors(true).link,
    fontWeight: '600',
  },
  fabMain: {
    backgroundColor: Platform.OS === 'ios' ? 'transparent' : '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    ...Platform.select({
      web: {
        width: 54,
        height: 54,
        borderRadius: radii.pillFull,
        boxShadow: '0 3px 16px rgba(0,0,0,0.18), 0 1px 4px rgba(0,0,0,0.08)',
        cursor: 'pointer',
      },
      default: {
        width: 48,
        height: 48,
        borderRadius: radii.pillFull,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 6,
      },
    }),
  },
  fabIconOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabMainDark: {
    backgroundColor: themeColors(true).background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: SystemGray.dark.gray3,
  },
  fabMainOpen: {
    backgroundColor: SwipeColors.remove,
  },
  // Píldora con el tono/cejilla de esta canción, montada sobre el borde del
  // botón. Mismo azul que el tono transpuesto en la ficha y en la lista.
  badge: {
    position: 'absolute',
    right: -6,
    top: -8,
    backgroundColor: themeColors(false).link,
    borderRadius: radii.pillFull,
    paddingHorizontal: 6,
    paddingVertical: 1,
    zIndex: 10,
    borderWidth: 2,
    borderColor: '#F2F2F7',
  },
  badgeDark: {
    backgroundColor: themeColors(true).link,
    borderColor: '#1C1C1E',
  },
  badgeText: {
    ...typography.micro,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});

export default SongControls;
