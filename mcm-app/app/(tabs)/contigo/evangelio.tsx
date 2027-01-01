import { logger } from '@/utils/logger';
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Linking,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { h } from '@/utils/haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Card } from 'heroui-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { LinearGradient } from 'expo-linear-gradient';
import colors, { Colors } from '@/constants/colors';
import Animated from 'react-native-reanimated';
import { useTabScroll } from '@/components/tabs/useTabScroll';
import { useColorScheme } from '@/hooks/useColorScheme';
import useSectionFontScale from '@/hooks/useSectionFontScale';
import { useContigoHabits } from '@/hooks/useContigoHabits';
import { useDailyReadings } from '@/hooks/useDailyReadings';
import { getLiturgicalInfo } from '@/components/contigo/LiturgicalBadge';
import { ReadingCard } from '@/components/contigo/ReadingCard';
import { HighlightableReading } from '@/components/contigo/HighlightableReading';
import { HighlightActionBar } from '@/components/contigo/HighlightActionBar';
import { ReadingCalendarSheet } from '@/components/contigo/ReadingCalendarSheet';
import { DateNavigator } from '@/components/contigo/DateNavigator';
import { CreditsSheet } from '@/components/contigo/CreditsSheet';
import ShareCardSheet from '@/components/contigo/ShareCardSheet';
import { gospelCardSpec } from '@/utils/shareCard';
import { sharePhrases, longDateLabel } from '@/utils/contigoExport';
import ReaderSettingsSheet from '@/components/contigo/ReaderSettingsSheet';
import { hexAlpha } from '@/utils/colorUtils';
import { useReaderBookmarks } from '@/hooks/useReaderBookmarks';
import { useAvailableReadingDates } from '@/hooks/useAvailableReadingDates';
import { segmentReading } from '@/utils/readingSegments';
import { useReadingHighlights } from '@/hooks/useReadingHighlights';
import {
  HIGHLIGHT_SOURCES,
  type HighlightSource,
} from '@/utils/contigoBookmarks';
import { pickStickyHighlightColor } from '@/utils/stickyHighlightColor';
import type { ReadingSelection } from '@/components/contigo/HighlightableReading';

import { CelebrationAnimation } from '@/components/contigo/CelebrationAnimation';
import { styles } from '@/components/contigo/evangelioStyles';
import { HABITS, WARM_DARK, WARM_LIGHT } from '@/components/contigo/theme';
import {
  contigoHeaderChrome,
  useContigoHeaderInset,
} from '@/components/contigo/headerChrome';
import typography from '@/constants/typography';
import EmptyState from '@/components/ui/EmptyState';
import { useSuppressCarismochito } from '@/hooks/useSuppressCarismochito';

// ── Contigo warm palette (aligned with redesign tokens) ──
const WARM = {
  light: {
    accent: WARM_LIGHT.accent,
    /** El acento cuando pinta texto o hace de relleno con texto encima. */
    accentText: WARM_LIGHT.accentText,
    accentSoft: '#FFF8E7',
    surface: WARM_LIGHT.bg,
    warmGray: WARM_LIGHT.textSec,
  },
  dark: {
    accent: WARM_DARK.accent,
    accentText: WARM_DARK.accentText,
    accentSoft: '#2A2112',
    surface: WARM_DARK.bg,
    warmGray: WARM_DARK.textSec,
  },
};

/** Las dos vistas del evangelio del día. Fuera del componente: no cambian. */
const EVANGELIO_VIEWS = [
  { value: 'lectura' as const, label: 'Lectura', icon: 'menu-book' as const },
  {
    value: 'comentario' as const,
    label: 'Comentario',
    icon: 'lightbulb-outline' as const,
  },
];

export default function EvangelioScreen() {
  useSuppressCarismochito();
  // Subruta de Contigo: se registra con la clave del tab (gana el último
  // montado), así el re-tap sube el scroll de la pantalla que se está viendo.
  const { scrollRef, onScroll, contentPaddingBottom } = useTabScroll('contigo');
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const headerInset = useContigoHeaderInset();
  const theme = Colors[scheme ?? 'light'];
  const warm = isDark ? WARM.dark : WARM.light;
  const { scale: fontScale } = useSectionFontScale('contigo');
  const { width: windowWidth } = useWindowDimensions();
  // iPad / large tablet / desktop web — cap content width.
  const isWide = windowWidth >= 720;
  const contentMaxWidth = windowWidth >= 1100 ? 880 : 720;
  const wideWrapperStyle = isWide
    ? {
        width: '100%' as const,
        maxWidth: contentMaxWidth,
        alignSelf: 'center' as const,
      }
    : undefined;

  const { todayStr, getRecord, setReadingDone } = useContigoHabits();
  const params = useLocalSearchParams<{ date?: string }>();
  const initialDate =
    typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : todayStr || new Date().toISOString().split('T')[0];

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const { readings, isLoading, error } = useDailyReadings(selectedDate);
  const [viewMode, setViewMode] = useState<'lectura' | 'comentario'>('lectura');
  const [showCheck, setShowCheck] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [creditsVisible, setCreditsVisible] = useState(false);
  const [shareVisible, setShareVisible] = useState(false);
  const [shareIndex, setShareIndex] = useState(0);
  const [highlightMode, setHighlightMode] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  // Latch: no consultamos las fechas disponibles hasta abrir el calendario.
  const [calendarOpened, setCalendarOpened] = useState(false);
  const availableDates = useAvailableReadingDates(calendarOpened);

  const {
    bookmarks,
    getBookmark,
    isBookmarked: isBookmarkedFn,
    toggleBookmark: toggleBm,
    setHighlights,
  } = useReaderBookmarks();
  const isBookmarked = isBookmarkedFn(selectedDate);
  const bookmark = getBookmark(selectedDate);

  // Subrayado de TODAS las lecturas del día (evangelio, comentario, primera
  // lectura, salmo y segunda lectura). El texto canónico y los rangos viven en
  // el hook — ver hooks/useReadingHighlights.ts.
  const hl = useReadingHighlights(
    selectedDate,
    readings,
    bookmark,
    setHighlights,
  );

  // Lo que se puede compartir como imagen: tus subrayados del día y, si no
  // hay, el arranque del evangelio.
  const phrases = sharePhrases(readings, hl.canonical, hl.ranges);

  /**
   * "Subrayar" desde el menú NATIVO de selección: subraya YA, con el color de
   * turno (`pickStickyHighlightColor`), y enciende el modo lápiz con la barra de
   * colores marcando el color puesto. Así el gesto entero es "selecciono →
   * Subrayar" y se acabó: elegir color pasa a ser opcional, no un toque de
   * peaje. El color se mantiene unos minutos, para que varias frases seguidas
   * salgan del mismo color.
   *
   * El modo lápiz NO desaparece: sigue siendo el único camino en web y el
   * respaldo si el menú nativo no llega a montarse.
   */
  // Se saca el método fuera del memo: usar `hl.applyColor` dentro hace que el
  // React Compiler infiera el objeto `hl` ENTERO como dependencia y se salte la
  // memoización (mismo patrón que el `const uid = user?.uid` de TODO.md §2).
  // `applyColor` es un `useCallback` del hook, así que su identidad es estable.
  const applyHighlightColor = hl.applyColor;

  const onNativeHighlight = useMemo(() => {
    const entries = HIGHLIGHT_SOURCES.map((source) => [
      source,
      (sel: ReadingSelection) => {
        applyHighlightColor(pickStickyHighlightColor(), { source, sel });
        h.tap();
        setHighlightMode(true);
      },
    ]);
    return Object.fromEntries(entries) as Record<
      HighlightSource,
      (sel: ReadingSelection) => void
    >;
  }, [applyHighlightColor]);

  const exitHighlightMode = () => {
    setHighlightMode(false);
    hl.clearSelection();
  };

  const toggleBookmark = async () => {
    h.toggle();
    await toggleBm(selectedDate, readings);
  };

  const toggleHighlightMode = () => {
    h.toggle();
    if (highlightMode) exitHighlightMode();
    else setHighlightMode(true);
  };

  const openCalendar = () => {
    setCalendarOpened(true);
    setCalendarVisible(true);
  };

  const record = getRecord(selectedDate);
  const isDone = record?.readingDone || false;

  const liturgicalInfo = getLiturgicalInfo(selectedDate);

  const changeDate = (date: string) => {
    exitHighlightMode();
    setSelectedDate(date);
  };

  const handleToggleDone = async () => {
    const newValue = !isDone;
    await setReadingDone(selectedDate, newValue);

    if (newValue) {
      h.formSuccess();
      setShowCheck(true);
      setTimeout(() => setShowCheck(false), 2500);
    } else {
      // Desmarcar es un gesto distinto de marcar: el golpe seco lo avisa.
      h.toggle();
    }
  };

  const openSource = () => {
    if (readings?.evangelio?.url) {
      Linking.openURL(readings.evangelio.url).catch((err) =>
        logger.error("Couldn't open URL", err),
      );
    }
  };

  // Liturgical color for subtle tinting
  const liturgicalAccent =
    liturgicalInfo.hex === '#D4A070'
      ? isDark
        ? '#D4A070'
        : '#A0693A'
      : liturgicalInfo.hex;

  return (
    <View style={[styles.container, { backgroundColor: warm.surface }]}>
      {/* Header NATIVO: back del sistema (con la gota de iOS 26) + acciones
          (guardar / ajustes de texto) como bar items. Sustituye al floating
          header custom. */}
      <Stack.Screen
        options={{
          headerShown: true,
          headerTitle: '',
          headerTransparent: true,
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerTintColor: theme.text,
          ...contigoHeaderChrome(isDark),
          headerRight: () => (
            <View style={styles.nativeHeaderActions}>
              <TouchableOpacity
                onPress={openCalendar}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.nativeHeaderBtn}
                accessibilityLabel="Calendario de evangelios"
              >
                <MaterialIcons name="event" size={22} color={theme.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleHighlightMode}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.nativeHeaderBtn}
                accessibilityLabel="Subrayar texto"
                accessibilityState={{ selected: highlightMode }}
              >
                <MaterialIcons
                  name="border-color"
                  size={21}
                  color={highlightMode ? warm.accent : theme.text}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShareIndex(0);
                  setShareVisible(true);
                }}
                disabled={!readings?.evangelio?.texto}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[
                  styles.nativeHeaderBtn,
                  !readings?.evangelio?.texto && { opacity: 0.35 },
                ]}
                accessibilityLabel="Compartir como imagen"
              >
                <MaterialIcons name="ios-share" size={21} color={theme.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleBookmark}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.nativeHeaderBtn}
                accessibilityLabel="Guardar evangelio"
              >
                <MaterialIcons
                  name={isBookmarked ? 'bookmark' : 'bookmark-border'}
                  size={24}
                  color={isBookmarked ? warm.accent : theme.text}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setSettingsVisible(true)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.nativeHeaderBtn}
                accessibilityLabel="Ajustes de lectura"
              >
                <MaterialIcons
                  name="text-fields"
                  size={22}
                  color={theme.text}
                />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: headerInset,
            paddingBottom: contentPaddingBottom,
          },
          // Hueco extra para la barra flotante de subrayado, que se pone por
          // encima de la de pestañas.
          highlightMode && { paddingBottom: contentPaddingBottom + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={wideWrapperStyle}>
          {/* ── Navegador de días (común a las tres pantallas de Contigo) ── */}
          <DateNavigator
            date={selectedDate}
            todayStr={todayStr}
            onChange={changeDate}
            tint={liturgicalAccent}
          >
            {/* Done / Pendiente chip */}
            <View
              style={[
                styles.statusChip,
                isDone
                  ? {
                      backgroundColor: isDark
                        ? 'rgba(163,189,49,0.14)'
                        : 'rgba(58,125,68,0.10)',
                    }
                  : {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.06)'
                        : 'rgba(0,0,0,0.05)',
                    },
              ]}
            >
              {isDone ? (
                <>
                  <MaterialIcons
                    name="check"
                    size={12}
                    color={isDark ? colors.green : WARM_LIGHT.green}
                  />
                  <Text
                    style={[
                      styles.statusChipText,
                      { color: isDark ? colors.green : WARM_LIGHT.green },
                    ]}
                  >
                    Leído
                  </Text>
                </>
              ) : (
                <Text style={[styles.statusChipText, { color: warm.warmGray }]}>
                  Pendiente
                </Text>
              )}
            </View>

            {/* El día y su título, con el sitio de dos líneas cada uno: así no
                crece al llegar las lecturas ni baila al pasar de día. */}
            <View style={styles.diaBox}>
              {/* Liturgical day name / celebration */}
              {readings?.info?.diaLiturgico ? (
                <Text
                  style={[styles.diaLiturgico, { color: liturgicalAccent }]}
                  numberOfLines={2}
                >
                  {readings.info.diaLiturgico}
                </Text>
              ) : null}

              {/* Motivational title */}
              {readings?.info?.titulo ? (
                <Text
                  style={[
                    styles.tituloLiturgico,
                    { color: isDark ? warm.warmGray : '#8B7E6E' },
                  ]}
                  numberOfLines={2}
                >
                  {readings.info.titulo}
                </Text>
              ) : null}
            </View>
          </DateNavigator>

          {/* ── Content ── */}
          {isLoading ? (
            <View
              style={styles.mainContent}
              accessible
              accessibilityLabel="Preparando la Palabra"
              accessibilityState={{ busy: true }}
            >
              <Card
                style={[
                  styles.evangelioCard,
                  { backgroundColor: theme.card, borderColor: 'transparent' },
                ]}
              >
                <Skeleton style={[styles.segmentedContainer, styles.tabsGap]} />
                <View style={styles.cardContent}>
                  <Skeleton style={[styles.citaBadge, styles.citaGap]} />
                  {Array.from({ length: 12 }, (_, i) => (
                    <View
                      key={i}
                      style={[styles.lineGap, { height: 28 * fontScale }]}
                    >
                      <Skeleton style={styles.line} />
                    </View>
                  ))}
                </View>
              </Card>
            </View>
          ) : error || !readings?.evangelio ? (
            <View style={styles.stateContainer}>
              <EmptyState
                icon="cloud-off"
                title="No se encontraron lecturas para este día."
                // En hoy, «Volver a hoy» no llevaba a ningún sitio.
                {...(selectedDate !== todayStr && {
                  actionLabel: 'Volver a hoy',
                  onAction: () => setSelectedDate(todayStr),
                })}
                accentColor={warm.accent}
                titleColor={warm.warmGray}
              />
            </View>
          ) : (
            <View style={styles.mainContent}>
              {/* ── Evangelio Card ── */}
              <Card
                style={[
                  styles.evangelioCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: isDark
                      ? 'rgba(255,255,255,0.06)'
                      : 'rgba(0,0,0,0.04)',
                  },
                ]}
              >
                {/* Lectura / Comentario — `SegmentedControl` (Fase 2 de
                    PLAN_UI_NATIVA §5). Antes eran 110 líneas de conmutador a
                    mano: dos `TouchableOpacity` con el estado activo, el color
                    del icono y el del texto repetidos en cuatro sitios. */}
                {readings.evangelio.comentario ? (
                  <View>
                    <SegmentedControl
                      options={EVANGELIO_VIEWS}
                      value={viewMode}
                      onChange={setViewMode}
                      accentColor={warm.accentText}
                      accessibilityLabel="Lectura o comentario"
                      style={styles.segmentedContainer}
                    />

                    <View style={styles.cardContent}>
                      {viewMode === 'lectura' ? (
                        <>
                          <View
                            style={[
                              styles.citaBadge,
                              { backgroundColor: hexAlpha(warm.accent, '12') },
                            ]}
                          >
                            <MaterialIcons
                              name="auto-awesome"
                              size={12}
                              color={warm.accentText}
                              style={{ marginRight: 6 }}
                            />
                            <Text
                              style={[
                                styles.citaText,
                                { color: warm.accentText },
                              ]}
                            >
                              {readings.evangelio.cita}
                            </Text>
                          </View>
                          <HighlightableReading
                            text={hl.canonical.evangelio}
                            ranges={hl.ranges.evangelio}
                            penMode={highlightMode}
                            onSelectionChange={hl.onSelectionChange.evangelio}
                            onNativeHighlightRequest={
                              onNativeHighlight.evangelio
                            }
                            color={theme.text}
                            fontSize={18 * fontScale}
                            lineHeight={28 * fontScale}
                            fontFamily={
                              Platform.OS === 'ios' ? 'Palatino' : 'serif'
                            }
                            isDark={isDark}
                          />
                        </>
                      ) : (
                        <>
                          <HighlightableReading
                            text={hl.canonical.comentario}
                            ranges={hl.ranges.comentario}
                            penMode={highlightMode}
                            onSelectionChange={hl.onSelectionChange.comentario}
                            onNativeHighlightRequest={
                              onNativeHighlight.comentario
                            }
                            color={theme.text}
                            fontSize={18 * fontScale}
                            lineHeight={28 * fontScale}
                            isDark={isDark}
                          />

                          {readings.evangelio.comentarista ? (
                            <Text
                              style={[
                                styles.authorText,
                                { color: warm.warmGray },
                              ]}
                            >
                              {readings.evangelio.comentarista}
                            </Text>
                          ) : null}

                          {readings.evangelio.url ? (
                            <TouchableOpacity
                              onPress={openSource}
                              style={[
                                styles.sourceLink,
                                {
                                  borderTopColor: isDark
                                    ? 'rgba(255,255,255,0.06)'
                                    : 'rgba(0,0,0,0.04)',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.sourceText,
                                  { color: warm.accentText },
                                ]}
                              >
                                Leer original completo
                              </Text>
                              <MaterialIcons
                                name="open-in-new"
                                size={14}
                                color={warm.accentText}
                              />
                            </TouchableOpacity>
                          ) : null}
                        </>
                      )}
                    </View>
                  </View>
                ) : (
                  <View style={styles.cardContent}>
                    <View
                      style={[
                        styles.citaBadge,
                        { backgroundColor: hexAlpha(warm.accent, '12') },
                      ]}
                    >
                      <MaterialIcons
                        name="auto-awesome"
                        size={12}
                        color={warm.accentText}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={[styles.citaText, { color: warm.accentText }]}
                      >
                        {readings.evangelio.cita}
                      </Text>
                    </View>
                    <HighlightableReading
                      text={hl.canonical.evangelio}
                      ranges={hl.ranges.evangelio}
                      penMode={highlightMode}
                      onSelectionChange={hl.onSelectionChange.evangelio}
                      onNativeHighlightRequest={onNativeHighlight.evangelio}
                      color={theme.text}
                      fontSize={18 * fontScale}
                      lineHeight={28 * fontScale}
                      fontFamily={Platform.OS === 'ios' ? 'Palatino' : 'serif'}
                      isDark={isDark}
                    />
                  </View>
                )}
              </Card>

              {/* ── Tracker button ── */}
              <View style={styles.trackerContainer}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleToggleDone}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel="Leído"
                  style={[
                    styles.trackerBtnWrap,
                    !isDone && {
                      shadowColor: HABITS.evangelio.grad[1],
                      shadowOffset: { width: 0, height: 6 },
                      shadowOpacity: isDark ? 0.45 : 0.35,
                      shadowRadius: 16,
                      elevation: 6,
                    },
                  ]}
                >
                  {isDone ? (
                    <View
                      style={[
                        styles.trackerGradient,
                        {
                          backgroundColor: isDark
                            ? 'rgba(163,189,49,0.12)'
                            : 'rgba(58,125,68,0.08)',
                          borderColor: isDark
                            ? 'rgba(163,189,49,0.28)'
                            : 'rgba(58,125,68,0.22)',
                          borderWidth: 1.5,
                        },
                      ]}
                    >
                      <View style={styles.trackerContent}>
                        <MaterialIcons
                          name="check-circle"
                          size={22}
                          color={isDark ? colors.green : WARM_LIGHT.green}
                        />
                        <Text
                          style={[
                            styles.trackerText,
                            { color: isDark ? colors.green : WARM_LIGHT.green },
                          ]}
                        >
                          {selectedDate === todayStr
                            ? 'Hoy has rezado con el Evangelio'
                            : 'Rezado con el Evangelio este día'}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <LinearGradient
                      colors={HABITS.evangelio.grad}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.trackerGradient}
                    >
                      <View style={styles.trackerContent}>
                        <MaterialIcons
                          name="auto-stories"
                          size={22}
                          color="#FFFFFF"
                        />
                        <Text
                          style={[styles.trackerText, { color: '#FFFFFF' }]}
                        >
                          Marcar como leído
                        </Text>
                      </View>
                    </LinearGradient>
                  )}
                </TouchableOpacity>
                <Text style={[styles.trackerNote, { color: warm.warmGray }]}>
                  {isDone
                    ? 'Toca para desmarcar'
                    : 'Marcando este día sumas a tu constancia en «Contigo».'}
                </Text>
              </View>

              {/* ── Other Readings ── */}
              {(readings.lectura1 || readings.salmo || readings.lectura2) && (
                <View style={styles.otherReadings}>
                  <View
                    style={[
                      styles.divider,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(0,0,0,0.05)',
                      },
                    ]}
                  />
                  <Text
                    style={[styles.otherReadingsTitle, { color: theme.text }]}
                  >
                    Todas las lecturas del día
                  </Text>

                  {readings.lectura1 && (
                    <ReadingCard
                      title="Primera lectura"
                      cita={readings.lectura1.cita}
                      texto={hl.canonical.lectura1}
                      scale={fontScale}
                      highlightable
                      penMode={highlightMode}
                      ranges={hl.ranges.lectura1}
                      onSelectionChange={hl.onSelectionChange.lectura1}
                      onNativeHighlightRequest={onNativeHighlight.lectura1}
                    />
                  )}

                  {readings.salmo && (
                    <ReadingCard
                      title="Salmo"
                      cita={readings.salmo.cita}
                      texto={hl.canonical.salmo}
                      scale={fontScale}
                      highlightable
                      penMode={highlightMode}
                      ranges={hl.ranges.salmo}
                      onSelectionChange={hl.onSelectionChange.salmo}
                      onNativeHighlightRequest={onNativeHighlight.salmo}
                    />
                  )}

                  {readings.lectura2 && (
                    <ReadingCard
                      title="Segunda lectura"
                      cita={readings.lectura2.cita}
                      texto={hl.canonical.lectura2}
                      scale={fontScale}
                      highlightable
                      penMode={highlightMode}
                      ranges={hl.ranges.lectura2}
                      onSelectionChange={hl.onSelectionChange.lectura2}
                      onNativeHighlightRequest={onNativeHighlight.lectura2}
                    />
                  )}
                </View>
              )}

              {/* Compartir como imagen: discreto, al acabar de leer. */}
              {!!readings.evangelio?.texto && (
                <TouchableOpacity
                  onPress={() => {
                    setShareIndex(0);
                    setShareVisible(true);
                  }}
                  style={styles.shareLink}
                  accessibilityRole="button"
                  accessibilityLabel="Compartir como imagen"
                >
                  <MaterialIcons
                    name="ios-share"
                    size={18}
                    color={warm.accent}
                  />
                  <Text style={[styles.shareLinkText, { color: warm.accent }]}>
                    Compartir como imagen
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={() => setCreditsVisible(true)}
                style={{
                  alignItems: 'center',
                  paddingVertical: 24,
                  paddingBottom: 40,
                }}
              >
                <Text
                  style={{
                    ...typography.caption,
                    color: warm.warmGray,
                    textDecorationLine: 'underline',
                  }}
                >
                  ¿De dónde sacamos los textos?
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      {/* Celebration burst animation */}
      <CelebrationAnimation visible={showCheck} isDark={isDark} />

      <ReaderSettingsSheet
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        sectionKey="contigo"
        previewText={
          readings?.evangelio?.texto
            ? segmentReading(readings.evangelio.texto)[0]
            : undefined
        }
      />

      {/* Barra flotante del modo subrayar (colores pastel + goma) */}
      <HighlightActionBar
        visible={highlightMode}
        hasSelection={hl.hasSelection}
        selection={hl.selection}
        onPickColor={hl.applyColor}
        onErase={hl.erase}
        onDone={exitHighlightMode}
        isDark={isDark}
      />

      {/* Calendario de evangelios */}
      <ReadingCalendarSheet
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        selectedDate={selectedDate}
        todayStr={todayStr}
        onSelectDate={(d) => {
          exitHighlightMode();
          setSelectedDate(d);
        }}
        availableDates={availableDates}
        bookmarks={bookmarks}
      />

      <ShareCardSheet
        visible={shareVisible}
        onClose={() => setShareVisible(false)}
        title="Compartir"
        fileName={`evangelio-${selectedDate}.png`}
        color={phrases[shareIndex % phrases.length]?.color}
        count={phrases.length}
        index={shareIndex % Math.max(1, phrases.length)}
        onIndex={setShareIndex}
        build={(style, format) => {
          const ph = phrases[shareIndex % phrases.length];
          return gospelCardSpec({
            phrase: ph?.text ?? '',
            cita: ph?.cita ?? '',
            kicker: ph?.kicker ?? 'Evangelio',
            color: ph?.color,
            dateLabel: longDateLabel(selectedDate),
            style,
            format,
          });
        }}
      />

      {/* Fuentes de los textos */}
      <CreditsSheet
        visible={creditsVisible}
        onClose={() => setCreditsVisible(false)}
      />
    </View>
  );
}
