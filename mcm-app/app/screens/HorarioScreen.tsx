import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import Animated, {
  cancelAnimation,
  useReducedMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Skeleton } from '@/components/ui/Skeleton';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router/react-navigation';
import colors, { Colors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import useFontScale from '@/hooks/useFontScale';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import PageContainer from '@/components/ui/PageContainer';
import ScreenHero from '@/components/ui/ScreenHero';
import ComingSoon from '@/components/ui/ComingSoon';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { useCurrentEvent, useEventNavigation } from '@/hooks/useCurrentEvent';
import { useEventHorarios } from '@/hooks/useEventHorarios';
import { getEventCacheKey, getEventFirebasePath } from '@/constants/events';
import { chooseHorarioKey, horarioTints } from '@/utils/eventHorarios';
import { eventAccentColors } from '@/utils/tintInk';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { getClosestDateIndex } from '@/utils/dateUtils';
import DateSelector, { DateSelectorSkeleton } from '@/components/DateSelector';
import SkeletonOf from '@/components/ui/SkeletonOf';
import HorarioLiveButton from '@/components/HorarioLiveButton';
import EventItem, { EventItemData } from '@/components/EventItem';
import { ThemedText } from '@/components/ThemedText';

/**
 * Contenedor del conmutador de horarios. Tiene que ser una FILA: el `track` del
 * `SegmentedControl` es `flex: 1`, y en una columna sin alto fijo ese flex colapsa
 * su altura a ~0 (se veía solo una tira gris y la píldora, con las etiquetas
 * tapadas por el selector de días). En fila, el flex es a lo ancho.
 */
/** Fondo de la pantalla en claro (el de `styles.container`). */
const PAGE_LIGHT = '#F8F9FA';

/** El botón de la pantalla de bloqueo, bajo los días. */
const liveRow = {
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.sm,
};

const selectorRow = {
  flexDirection: 'row' as const,
  paddingHorizontal: spacing.lg,
};

/**
 * Un horario (la lista de días). `firebaseKey` es el nodo bajo el evento
 * (`horario`, `horario1`…); `null` = todavía averiguando cuál toca. `selector`
 * es el conmutador entre horarios, si el evento tiene varios.
 */
function HorarioSheetView({
  firebaseKey,
  selector,
  tint,
}: {
  firebaseKey: string | null;
  selector?: React.ReactNode;
  /** Color de ESTE horario (el del evento si solo hay uno). */
  tint: string;
}) {
  const { open } = useEventNavigation();
  const scheme = useColorScheme();
  const fontScale = useFontScale();
  const bottomPadding = useTabBarPaddingBottom(spacing.xl * 2);
  const styles = React.useMemo(
    () => createStyles(scheme, fontScale),
    [scheme, fontScale],
  );
  const event = useCurrentEvent();
  const { data: horarioData, loading: loadingData } = useFirebaseData<any[]>(
    firebaseKey ? getEventFirebasePath(event, firebaseKey) : null,
    getEventCacheKey(event, firebaseKey ?? 'horario'),
  );
  const loading = loadingData || firebaseKey === null;

  // Se abre por el día más cercano a hoy; en cuanto el usuario elige otro,
  // manda su elección. Derivarlo (en vez de sincronizarlo con un efecto) evita
  // además que un refresco de Firebase le devolviera al día de hoy estando en
  // otro día.
  const closestIndex = React.useMemo(
    () => (horarioData?.length ? getClosestDateIndex(horarioData) : 0),
    [horarioData],
  );
  const [pickedIndex, setIndex] = useState<number | null>(null);
  // Acotado por si los datos encogen y el día elegido ya no existe.
  const index = Math.min(
    pickedIndex ?? closestIndex,
    Math.max(0, (horarioData?.length ?? 0) - 1),
  );

  // Animation values for last day
  const shakeAnim = useSharedValue(0);
  const fadeAnim = useSharedValue(1);

  const fechas = horarioData
    ? horarioData.map((d) => ({ fecha: d.fecha, titulo: d.titulo }))
    : [];
  const dia = horarioData ? horarioData[index] : null;

  // Check if current day is the last day (has "Despedida" event)
  const isLastDay =
    dia?.eventos?.some((evento: any) =>
      evento.nombre?.toLowerCase().includes('despedida'),
    ) || false;

  // El último día llama la atención con un temblor y un latido. Es un bucle
  // sin fin: se para si la persona pidió «reducir movimiento» y mientras la
  // pantalla no está a la vista (debajo de otra del stack o en otra pestaña),
  // en vez de seguir gastando frames.
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const animateLastDay = isLastDay && !reduceMotion && focused;
  useEffect(() => {
    if (animateLastDay) {
      let cancelled = false;
      let fadeTimeout: ReturnType<typeof setTimeout> | undefined;
      // Subtle shake animation
      const shake = () => {
        shakeAnim.set(
          withSequence(
            withTiming(3, { duration: 100 }),
            withTiming(-3, { duration: 100 }),
            withTiming(3, { duration: 100 }),
            withTiming(0, { duration: 100 }),
          ),
        );
      };

      // Subtle fade animation
      const scheduleFade = () => {
        if (cancelled) return;
        fadeTimeout = setTimeout(fade, 2000);
      };
      const fade = () => {
        fadeAnim.set(
          withSequence(
            withTiming(0.7, { duration: 1500 }),
            withTiming(1, { duration: 1500 }, () => {
              'worklet';
              // Repeat fade animation
              scheduleOnRN(scheduleFade);
            }),
          ),
        );
      };

      // Start animations with delays
      const shakeTimeout = setTimeout(shake, 1000);
      fade();

      // Repeat shake every 8 seconds
      const shakeInterval = setInterval(shake, 8000);

      return () => {
        cancelled = true;
        clearTimeout(shakeTimeout);
        if (fadeTimeout) clearTimeout(fadeTimeout);
        clearInterval(shakeInterval);
        cancelAnimation(shakeAnim);
        cancelAnimation(fadeAnim);
        shakeAnim.set(0);
        fadeAnim.set(1);
      };
    }
  }, [animateLastDay, shakeAnim, fadeAnim]);

  // Todo el acento sale del color del evento (design.md §2, territorio
  // Evento): antes el día elegido era rojo MIC y la cabecera y las horas un
  // verde fijo de la época del Jubileo, mezclados con el color del evento.
  const accents = React.useMemo(
    () =>
      eventAccentColors(
        tint,
        scheme === 'dark' ? Colors.dark.background : PAGE_LIGHT,
      ),
    [tint, scheme],
  );
  const currentColor = accents.text;

  // Handle navigation to materials with specific day
  const handleNavigateToMateriales = (dayIndex: number) => {
    open('Materiales', {
      initialDayIndex: dayIndex,
      eventId: event.id,
    });
  };

  const dynamicStyles = React.useMemo(
    () => createDynamicStyles(accents, isLastDay),
    [accents, isLastDay],
  );

  // El último día llama la atención con un temblor y un latido suaves.
  const attentionStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeAnim.get() }],
    opacity: fadeAnim.get(),
  }));

  if (!dia) {
    const empty = !loading && (!horarioData || horarioData.length === 0);
    return (
      <View style={styles.container}>
        <ScreenHero title="Horario" hideOnWeb floatingHeaderInset />
        {selector ? (
          <View style={[selectorRow, { paddingTop: spacing.md }]}>
            {selector}
          </View>
        ) : null}
        {empty ? (
          <ComingSoon accentColor={tint} />
        ) : (
          <>
            <View style={styles.headerSection}>
              <DateSelectorSkeleton />
              <View style={liveRow} />
            </View>
            <View
              style={[styles.eventsContainer, { gap: spacing.md }]}
              accessible
              accessibilityLabel="Cargando"
            >
              <SkeletonOf radius={radii.lg}>
                <View style={dynamicStyles.titleWrapper}>
                  <ThemedText style={styles.titleText}>Día</ThemedText>
                </View>
              </SkeletonOf>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton
                  key={i}
                  style={{ height: 120, borderRadius: radii.lg }}
                />
              ))}
            </View>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHero title="Horario" hideOnWeb floatingHeaderInset />
      <View style={styles.headerSection}>
        {selector ? (
          <View style={[selectorRow, { paddingBottom: spacing.sm }]}>
            {selector}
          </View>
        ) : null}
        <DateSelector
          dates={fechas}
          selectedDate={dia.fecha}
          onSelectDate={(_, i) => setIndex(i)}
          accentColor={accents.fill}
        />
        <View style={liveRow}>
          <HorarioLiveButton
            eventId={`${event.id}:${firebaseKey ?? 'horario'}`}
            eventName={event.title}
            tint={tint}
            days={horarioData}
            accents={accents}
          />
        </View>
      </View>
      <PageContainer>
        <ScrollView
          contentContainerStyle={[
            styles.eventsContainer,
            { paddingBottom: bottomPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[dynamicStyles.titleWrapper, isLastDay && attentionStyle]}
          >
            <ThemedText
              style={[styles.titleText, { color: accents.text }]}
              selectable
            >
              {dia.titulo}
            </ThemedText>
            {isLastDay && (
              <ThemedText style={styles.sadEmoji} selectable>
                😢
              </ThemedText>
            )}
          </Animated.View>
          <View style={styles.timeline}>
            {dia.eventos.map((ev: EventItemData, idx: number) => (
              <EventItem
                key={idx}
                event={ev}
                dayIndex={index}
                accentColor={currentColor}
                isFirst={idx === 0}
                isLast={idx === dia.eventos.length - 1}
                onNavigateToMateriales={handleNavigateToMateriales}
              />
            ))}
          </View>
        </ScrollView>
      </PageContainer>
    </View>
  );
}

/**
 * Pantalla de horario de un evento. Si el evento tiene varios horarios
 * (`horario1`, `horario2`… con `meta.nombre`, ver `utils/eventHorarios.ts`) se
 * enseña un selector arriba y se recuerda el último que eligió la persona; si
 * no, es el horario único de siempre.
 */
export default function HorarioScreen() {
  const event = useCurrentEvent();
  const scheme = useColorScheme();
  const { sheets, ready } = useEventHorarios(event);
  const selKey = `horarioSel_${event.id}`;
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(selKey)
      .then((v) => {
        if (alive && v) setPicked((cur) => cur ?? v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [selKey]);

  const activeKey = ready ? chooseHorarioKey(sheets, picked) : null;

  // Cada horario con su color (el primero, el del evento; el resto, colores
  // que lo complementan): al cambiar de horario cambian el segmento activo y
  // los acentos de toda la pantalla.
  const tints = React.useMemo(
    () => horarioTints(event.tintColor, sheets),
    [event.tintColor, sheets],
  );
  const activeIndex = sheets.findIndex((s) => s.key === activeKey);
  const tint = activeIndex >= 0 ? tints[activeIndex] : event.tintColor;
  const fill = React.useMemo(
    () =>
      eventAccentColors(
        tint,
        scheme === 'dark' ? Colors.dark.background : PAGE_LIGHT,
      ).fill,
    [tint, scheme],
  );

  const selector =
    sheets.length > 1 && activeKey ? (
      <SegmentedControl
        options={sheets.map((s) => ({ value: s.key, label: s.nombre }))}
        value={activeKey}
        onChange={(key) => {
          setPicked(key);
          AsyncStorage.setItem(selKey, key).catch(() => {});
        }}
        accentColor={fill}
        accessibilityLabel="Horario"
      />
    ) : undefined;

  // `key`: al cambiar de horario se monta una vista nueva, sin arrastrar el día
  // elegido ni los datos del anterior.
  return (
    <HorarioSheetView
      key={activeKey ?? 'loading'}
      firebaseKey={activeKey}
      selector={selector}
      tint={tint}
    />
  );
}

const createStyles = (scheme: 'light' | 'dark' | null, scale: number) => {
  const theme = Colors[scheme ?? 'light'];
  const isDark = scheme === 'dark';
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: isDark ? theme.background : PAGE_LIGHT,
    },
    headerSection: {
      backgroundColor: theme.background,
      paddingBottom: spacing.sm,
      shadowColor: theme.shadow,
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
      zIndex: 1,
    },
    titleText: {
      color: colors.white,
      textAlign: 'center',
      fontWeight: '800',
      fontSize: 19 * scale,
      letterSpacing: 0.3,
    },
    sadEmoji: {
      fontSize: 16 * scale,
      textAlign: 'center',
      marginTop: spacing.xs / 2,
    },
    timeline: {
      marginTop: spacing.md,
    },
    eventsContainer: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
    },
  });
};

const createDynamicStyles = (accents: { soft: string }, isLastDay: boolean) => {
  return StyleSheet.create({
    // Cabecera del día: fondo suave del color del evento y el título en su
    // tinta. Antes era un bloque macizo con sombra que competía con el día
    // elegido del selector de fechas.
    titleWrapper: {
      backgroundColor: accents.soft,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
      borderRadius: radii.lg,
      marginBottom: spacing.xs,
      ...(isLastDay && {
        borderWidth: 1.5,
        borderColor: '#FF6B6B',
      }),
    },
  });
};
