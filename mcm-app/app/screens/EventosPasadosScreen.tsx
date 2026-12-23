import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  ScrollView,
  Platform,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import { tintedGlyph } from '@/utils/tintColors';
import { router } from 'expo-router';
import { MaterialIcons } from '@/components/ui/icons';

import { useColorScheme } from '@/hooks/useColorScheme';
import EmptyState from '@/components/ui/EmptyState';
import { hexAlpha } from '@/utils/colorUtils';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { isEventArchived } from '@/constants/events';
import { useActiveMeta } from '@/contexts/ActiveEventContext';
import { useIsEventVisible } from '@/contexts/EventAccessContext';
import { masHref } from '@/utils/eventRoutes';
import { themeColors } from '@/constants/colors';
import typography from '@/constants/typography';

/**
 * "Eventos pasados": lista los eventos archivados como tarjetas que abren su
 * hub. Son archivados los que tienen `status: 'archived'` una vez aplicado el
 * `_meta` del panel (`activities/<id>/_meta.status`) sobre el registry.
 *
 * B1: antes esta lista salía de `getArchivedEvents()`, que lee SOLO
 * `constants/events.ts`. Resultado: archivar o desarchivar desde el panel
 * cualquier evento que no fuera el activo no hacía absolutamente nada, y el
 * título/color de los pasados ignoraba lo que dijera el panel. Ahora la lista
 * se construye de los eventos ya mergeados que publica `ActiveEventContext`.
 */
export default function EventosPasadosScreen() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = React.useMemo(() => createStyles(isDark), [isDark]);
  const bottomPadding = useTabBarPaddingBottom(spacing.xl);

  const { events: allEvents } = useActiveMeta();
  // Ya vienen con el `_meta` del panel aplicado (incluido el evento en curso,
  // que puede estar archivado sólo en remoto), así que basta con filtrar.
  // Un restringido en modo «invisible» sin acceso no sale (EventAccessContext).
  const isEventVisible = useIsEventVisible();
  const events = React.useMemo(
    () => allEvents.filter((e) => isEventArchived(e) && isEventVisible(e.id)),
    [allEvents, isEventVisible],
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        style={styles.container}
        // El header transparente lo compensa el contentInset automático del
        // ScrollView en iOS (como el cantoral); no añadimos paddingTop manual.
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          padding: spacing.md,
          paddingBottom: bottomPadding,
        }}
        showsVerticalScrollIndicator={false}
      >
        {events.length === 0 ? (
          <EmptyState icon="history" title="Todavía no hay eventos pasados" />
        ) : (
          events.map((event) => {
            // Glifo legible sobre su pastilla teñida (design.md §5): el
            // amarillo de la Visita del Papa sobre amarillo pálido no se veía.
            const surface = themeColors(isDark).background;
            const icon = tintedGlyph(event.tintColor, surface, '18');
            const arrow = tintedGlyph(event.tintColor, surface, '15');
            return (
              <PressableFeedback
                key={event.id}
                style={[
                  styles.card,
                  { backgroundColor: themeColors(isDark).background },
                  Platform.OS !== 'web'
                    ? {
                        shadowColor: event.tintColor,
                        shadowOffset: { width: 0, height: 4 },
                        shadowOpacity: isDark ? 0.3 : 0.15,
                        shadowRadius: 12,
                        elevation: 4,
                      }
                    : ({
                        boxShadow: `0 4px 12px ${hexAlpha(event.tintColor, '30')}`,
                      } as ViewStyle),
                ]}
                onPress={() =>
                  router.push(
                    masHref('JubileoHome', { eventId: event.id }) as never,
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={event.title}
              >
                <PressableFeedback.Highlight />
                <View style={styles.cardBody}>
                  <View
                    style={[styles.iconCircle, { backgroundColor: icon.fill }]}
                  >
                    <MaterialIcons
                      name="history"
                      size={26}
                      color={icon.glyph}
                    />
                  </View>
                  <Text
                    style={[
                      styles.cardTitle,
                      { color: themeColors(isDark).text },
                    ]}
                    numberOfLines={2}
                  >
                    {event.title}
                  </Text>
                  <View
                    style={[
                      styles.arrowCircle,
                      { backgroundColor: arrow.fill },
                    ]}
                  >
                    <MaterialIcons
                      name="arrow-forward"
                      size={18}
                      color={arrow.glyph}
                    />
                  </View>
                </View>
              </PressableFeedback>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

type Styles = {
  safeArea: ViewStyle;
  container: ViewStyle;
  card: ViewStyle;
  cardBody: ViewStyle;
  iconCircle: ViewStyle;
  cardTitle: TextStyle;
  arrowCircle: ViewStyle;
};

const createStyles = (isDark: boolean) =>
  StyleSheet.create<Styles>({
    safeArea: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    container: {
      flex: 1,
    },
    card: {
      borderRadius: radii.lg,
      marginBottom: spacing.md,
      overflow: 'hidden',
    },
    cardBody: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      gap: spacing.md,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: radii.md,
      justifyContent: 'center',
      alignItems: 'center',
      flexShrink: 0,
    },
    cardTitle: {
      flex: 1,
      ...typography.h3,
      fontWeight: '700',
      letterSpacing: -0.3,
    },
    arrowCircle: {
      width: 36,
      height: 36,
      borderRadius: radii.xl,
      justifyContent: 'center',
      alignItems: 'center',
      flexShrink: 0,
    },
  });
