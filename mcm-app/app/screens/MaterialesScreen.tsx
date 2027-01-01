import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Text, Platform } from 'react-native';
import { PressableFeedback } from 'heroui-native';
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
import { getEventCacheKey, getEventFirebasePath } from '@/constants/events';
import DateSelector, { DateSelectorSkeleton } from '@/components/DateSelector';
import SkeletonOf from '@/components/ui/SkeletonOf';
import { eventAccentColors } from '@/utils/tintInk';
import { useLocalSearchParams } from 'expo-router';
import { useSuppressCarismochito } from '@/hooks/useSuppressCarismochito';

interface Actividad {
  nombre: string;
  color?: string;
  emoji?: string;
  paginas: any[];
}

function parseDateString(dateStr: string): Date | null {
  if (!dateStr) return null;

  const months: { [key: string]: number } = {
    enero: 0,
    febrero: 1,
    marzo: 2,
    abril: 3,
    mayo: 4,
    junio: 5,
    julio: 6,
    agosto: 7,
    septiembre: 8,
    octubre: 9,
    noviembre: 10,
    diciembre: 11,
  };

  const parts = dateStr.toLowerCase().split(' de ');
  if (parts.length !== 2) return null;

  const day = parseInt(parts[0]);
  const monthName = parts[1];
  const monthIndex = months[monthName];

  if (isNaN(day) || monthIndex === undefined) return null;

  const currentYear = new Date().getFullYear();
  let year = currentYear;

  const testDate = new Date(year, monthIndex, day);
  const today = new Date();

  if (
    testDate < today &&
    today.getTime() - testDate.getTime() > 6 * 30 * 24 * 60 * 60 * 1000
  ) {
    year = currentYear + 1;
  }

  return new Date(year, monthIndex, day);
}

function getClosestDateIndex(data: any[]): number {
  if (!data || data.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let closestFutureIndex = -1;
  let minFutureDistance = Number.MAX_SAFE_INTEGER;
  const lastDateIndex = data.length - 1;

  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!item.fecha) continue;

    const eventDate = parseDateString(item.fecha);
    if (eventDate) {
      const distance = eventDate.getTime() - today.getTime();
      if (distance >= 0 && distance < minFutureDistance) {
        minFutureDistance = distance;
        closestFutureIndex = i;
      }
    }
  }

  return closestFutureIndex >= 0 ? closestFutureIndex : lastDateIndex;
}

export default function MaterialesScreen() {
  useSuppressCarismochito();
  const { open } = useEventNavigation();
  // Los params de ruta son texto: `initialDayIndex` llega como «2».
  const { initialDayIndex } = useLocalSearchParams<{
    initialDayIndex?: string;
  }>();
  const initialDay =
    initialDayIndex !== undefined && !Number.isNaN(Number(initialDayIndex))
      ? Number(initialDayIndex)
      : undefined;
  const scheme = useColorScheme();
  const fontScale = useFontScale(1.2);
  const bottomPadding = useTabBarPaddingBottom(spacing.xl);
  const styles = React.useMemo(
    () => createStyles(scheme, fontScale),
    [scheme, fontScale],
  );
  const event = useCurrentEvent();
  const { data: materialesData, loading } = useFirebaseData<any[]>(
    getEventFirebasePath(event, 'materiales'),
    getEventCacheKey(event, 'materiales'),
  );

  // Día por defecto: el que pida la navegación y, si no viene ninguno, el más
  // cercano a hoy. En cuanto el usuario elige otro, manda su elección. Se deriva
  // en vez de sincronizarse con un efecto, así un refresco de Firebase ya no le
  // devuelve al día de hoy estando en otro.
  const defaultIndex = React.useMemo(() => {
    if (initialDay !== undefined) return initialDay;
    return materialesData?.length ? getClosestDateIndex(materialesData) : 0;
  }, [materialesData, initialDay]);

  const [pickedIndex, setIndex] = useState<number | null>(null);
  // Acotado por si los datos encogen y el día elegido ya no existe.
  const index = Math.min(
    pickedIndex ?? defaultIndex,
    Math.max(0, (materialesData?.length ?? 0) - 1),
  );

  const fechas = materialesData
    ? materialesData.map((d) => ({ fecha: d.fecha }))
    : [];
  const dia = materialesData ? materialesData[index] : null;

  if (!dia) {
    const empty = !loading && (!materialesData || materialesData.length === 0);
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors[scheme ?? 'light'].background,
        }}
      >
        <ScreenHero title="Materiales" hideOnWeb floatingHeaderInset />
        {empty ? (
          <ComingSoon accentColor={event.tintColor} />
        ) : (
          <>
            <DateSelectorSkeleton />
            <PageContainer>
              <View style={styles.list}>
                {[0, 1, 2, 3].map((i) => (
                  <SkeletonOf key={i} radius={radii.lg} style={styles.gap}>
                    <View style={[styles.card, styles.flush]}>
                      <Text style={styles.emoji}>🎒</Text>
                      <Text style={styles.cardText}>Actividad</Text>
                    </View>
                  </SkeletonOf>
                ))}
              </View>
            </PageContainer>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHero title="Materiales" hideOnWeb floatingHeaderInset />
      <View style={styles.headerSection}>
        <DateSelector
          dates={fechas}
          selectedDate={dia.fecha}
          onSelectDate={(_, i) => setIndex(i)}
          accentColor={eventAccentColors(event.tintColor, '#FFFFFF').fill}
        />
      </View>
      <PageContainer>
        <ScrollView
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPadding },
          ]}
        >
          {dia.actividades.map((act: Actividad, idx: number) => (
            <PressableFeedback
              key={idx}
              accessibilityRole="button"
              accessibilityLabel={act.nombre}
              accessibilityHint="Abre los materiales de la actividad"
              style={[
                styles.card,
                { backgroundColor: act.color || colors.primary },
              ]}
              onPress={() =>
                // La actividad NO viaja por la ruta (es un objeto): van el día
                // y su posición, y `MaterialPages` la lee de la misma caché.
                open('MaterialPages', {
                  dia: index,
                  act: idx,
                  eventId: event.id,
                })
              }
            >
              <PressableFeedback.Highlight />
              <Text style={styles.emoji} selectable>
                {act.emoji}
              </Text>
              <Text style={styles.cardText} selectable>
                {act.nombre.toUpperCase()}
              </Text>
            </PressableFeedback>
          ))}
        </ScrollView>
      </PageContainer>
    </View>
  );
}

const createStyles = (scheme: 'light' | 'dark', scale: number) => {
  const theme = Colors[scheme ?? 'light'];
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    // El DateSelector es un FlatList horizontal: si va suelto como hijo directo
    // de un contenedor flex en columna, crece en vertical y empuja las tarjetas
    // hacia abajo. Envolverlo en una View lo limita a su altura natural.
    headerSection: { backgroundColor: theme.background },
    list: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
    },
    card: {
      borderRadius: radii.lg,
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: spacing.md,
      ...Platform.select({
        web: {
          boxShadow: '0 2px 10px rgba(0,0,0,0.10)',
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.12,
          shadowRadius: 8,
          elevation: 3,
        },
      }),
    },
    gap: { marginBottom: spacing.md },
    flush: { marginBottom: 0 },
    emoji: {
      fontSize: 40 * scale,
      marginBottom: spacing.sm,
    },
    cardText: {
      color: colors.white,
      fontWeight: 'bold',
      fontSize: 18 * scale,
    },
  });
};
