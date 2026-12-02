import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  ViewStyle,
  TextStyle,
  useWindowDimensions,
  Platform,
  Linking,
  Image,
  ImageStyle,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { trackEvent } from '@/utils/analytics';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { useTabScroll } from '@/components/tabs/useTabScroll';
import { useHeaderHeight, useNavigation } from 'expo-router/react-navigation';
import { MaterialIcons } from '@/components/ui/icons';
import { SvgXml } from 'react-native-svg';
import { paintHeroSvg } from '@/utils/eventHeroSvg';

import { useColorScheme } from '@/hooks/useColorScheme';
import { hexAlpha, darkenHex, readableOn } from '@/utils/colorUtils';
import { eventHeroColors } from '@/utils/tintInk';
import { tintedGlyph } from '@/utils/tintColors';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import useNetworkStatus from '@/hooks/useNetworkStatus';
import OfflineBanner from '@/components/OfflineBanner';
import SurveyBanner from '@/components/SurveyBanner';
import CompartiendoHubCard from '@/components/reflexiones/CompartiendoHubCard';
import EventEvaluationHubCard from '@/components/evaluation/EventEvaluationHubCard';
import { useActiveSurveys } from '@/hooks/useActiveSurveys';
import { useCurrentEvent, useEventNavigation } from '@/hooks/useCurrentEvent';
import { useEventSubscriptions } from '@/contexts/EventSubscriptionsContext';
import { useToast } from '@/contexts/AppToastContext';
import { h } from '@/utils/haptics';
import {
  EventConfig,
  EventSection,
  getEventCacheKey,
  getEventFirebasePath,
  isEventArchived,
} from '@/constants/events';
import { themeColors } from '@/constants/colors';
import { breakpoints } from '@/constants/breakpoints';
import typography from '@/constants/typography';

/**
 * Hub genérico de un evento (Jubileo, encuentros, retiros, etc.).
 *
 * Lee el `eventId` del route param vía `useCurrentEvent()` y renderiza
 * el grid de secciones definido en `constants/events.ts`. Para crear un
 * evento nuevo basta con añadir la config allí y navegar a esta pantalla
 * con `{ eventId }`; todas las sub-pantallas resuelven su path de
 * Firebase a partir del mismo registry.
 */
export default function EventHomeScreen() {
  const navigation = useNavigation();
  const { open: openEventScreen } = useEventNavigation();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const event = useCurrentEvent();

  React.useEffect(() => {
    trackEvent('evento_abierto', { evento: event.id });
  }, [event.id]);
  const eventSurveys = useActiveSurveys('event-banner', event.id);

  // ── Suscripción opt-in a avisos del evento ──
  const {
    isSubscribed,
    toggle: toggleSubscription,
    subscribe,
    wasPrompted,
    markPrompted,
    loading: subsLoading,
  } = useEventSubscriptions();
  const { toast } = useToast();
  const subscribed = isSubscribed(event.id);

  // Auto-suscripción (opt-out): la PRIMERA vez que se abre un evento, suscribimos
  // automáticamente. `wasPrompted` marca que ya se hizo una vez por evento, así
  // que si el usuario se desuscribe luego con la campana, NO le volvemos a
  // suscribir al reentrar.
  //
  // Los eventos ARCHIVADOS quedan fuera: entrar a mirar un encuentro que ya
  // pasó (desde "Más > Eventos pasados") no es pedir que te avisen de él. La
  // campana sigue ahí por si alguien la quiere activar a mano.
  const archived = isEventArchived(event);
  React.useEffect(() => {
    if (subsLoading) return;
    if (archived) return;
    if (wasPrompted(event.id)) return;
    subscribe(event.id);
    markPrompted(event.id);
    toast.show({
      variant: 'success',
      label: `Te avisaremos de ${event.title}. Desactívalo con la campana 🔔`,
    });
  }, [
    subsLoading,
    archived,
    event.id,
    event.title,
    wasPrompted,
    subscribe,
    markPrompted,
    toast,
  ]);

  const handleToggleSubscription = React.useCallback(() => {
    const willSubscribe = !isSubscribed(event.id);
    h.toggle();
    toggleSubscription(event.id);
    markPrompted(event.id);
    toast.show({
      variant: willSubscribe ? 'success' : 'default',
      label: willSubscribe
        ? `Te avisaremos de ${event.title}`
        : `Ya no recibirás avisos de ${event.title}`,
    });
  }, [
    event.id,
    event.title,
    isSubscribed,
    toggleSubscription,
    markPrompted,
    toast,
  ]);

  const { width } = useWindowDimensions();
  const isWide = width >= breakpoints.md;
  const columns = isWide ? 3 : 2;
  const containerPadding = spacing.md;
  const gap = spacing.md;
  const itemWidth =
    (Math.min(width, 1100) - containerPadding * 2 - gap * (columns - 1)) /
    columns;

  const styles = React.useMemo(() => createStyles(isDark), [isDark]);

  // Pre-filtro: secciones ocultas en el config local nunca se montan.
  // Las ocultas desde Firebase se filtran dentro de SectionCard (que
  // retorna null), manteniendo el orden de hooks estable.
  const visibleSections = React.useMemo(
    () => event.sections.filter((s) => !s.hidden),
    [event.sections],
  );

  const isConnected = useNetworkStatus();
  const offline = isConnected === false;

  // El header nativo solo se muestra cuando el hub está apilado sobre otra
  // pantalla (índice > 0, p.ej. abierto desde "Más"). En la tab propia del
  // evento es la raíz del stack → sin header, así que aquí añadimos el
  // safe-area top y evitamos el hueco blanco que había antes.
  const stackIndex =
    (navigation.getState?.() as { index?: number } | undefined)?.index ?? 0;
  const isPushed = stackIndex > 0;
  // Apilado (desde «Más» o «Eventos pasados») el header de iOS es TRANSPARENTE:
  // el scroll empieza debajo de él y el hero quedaba tapado por la barra (el
  // logo y la campana, cortados arriba). Se reserva su altura a mano. En
  // Android y web el header es opaco y ya ocupa su sitio.
  const headerHeight = useHeaderHeight();
  const topInset = isPushed && Platform.OS === 'ios' ? headerHeight : 0;
  // Esta pantalla es el tab "Visita Papa" cuando se abre como tab, pero
  // también se apila desde Más (Jubileo). Apilada NO se registra como scroller
  // del tab: el del tab es el de MasHomeScreen.
  const { scrollRef, onScroll, contentPaddingBottom } = useTabScroll(
    isPushed ? null : 'visitapapa',
  );

  const tint = event.tintColor;
  // Tinta del hero por contraste real con el tinte (onColor), no por un
  // umbral de brillo: con el verde del Jubileo, el umbral elegía blanco (2,1:1).
  const { fg: heroFg, muted: heroMuted, emblemBg } = eventHeroColors(tint);
  // Emblema por defecto del hero, para eventos sin logo (ni imagen ni SVG).
  const emblem = (
    <View style={[styles.heroEmblem, { backgroundColor: emblemBg }]}>
      <MaterialIcons name="auto-awesome" size={26} color={heroFg} />
    </View>
  );

  // La campana de suscripción va SIEMPRE en el hero, para que todos los eventos
  // se vean igual tanto si se abren como tab propio (Visita Papa) como apilados
  // desde "Más" (Jubileo). (Antes la metíamos en el header nativo cuando estaba
  // apilado, lo que hacía que la campana se viera distinta entre eventos.)
  return (
    <SafeAreaView style={styles.container} edges={isPushed ? [] : ['top']}>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          {
            padding: containerPadding,
            paddingTop: containerPadding + topInset,
            rowGap: gap,
            paddingBottom: contentPaddingBottom,
          },
        ]}
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {offline && <OfflineBanner text="Mostrando datos sin conexión" />}

        {/* ── Hero del evento ── */}
        {/* Rellena el espacio superior con identidad: emblema/logo + título +
            lema. Si el evento define `heroImage` se muestra su logo; si no, un
            emblema-placeholder discreto. */}
        <LinearGradient
          colors={[tint, darkenHex(tint, 0.22)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          {event.heroImage ? (
            <Image
              source={event.heroImage}
              style={styles.heroImage}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          ) : event.heroSvg ? (
            <HeroSvg svg={event.heroSvg} color={heroFg} fallback={emblem} />
          ) : (
            emblem
          )}
          <Text style={[styles.heroTitle, { color: heroFg }]}>
            {event.title}
          </Text>
          {event.bannerText ? (
            <Text style={[styles.heroSubtitle, { color: heroMuted }]}>
              {event.bannerText}
            </Text>
          ) : null}

          {/* Campana de suscripción (opt-in) — siempre en el hero. */}
          <PressableFeedback
            style={[styles.bellButton, { backgroundColor: emblemBg }]}
            onPress={handleToggleSubscription}
            accessibilityRole="switch"
            accessibilityState={{ checked: subscribed }}
            accessibilityLabel={
              subscribed
                ? `Dejar de recibir avisos de ${event.title}`
                : `Recibir avisos de ${event.title}`
            }
          >
            <PressableFeedback.Highlight />
            <MaterialIcons
              name={subscribed ? 'notifications-active' : 'notifications-none'}
              size={22}
              color={heroFg}
            />
          </PressableFeedback>
        </LinearGradient>

        {/* ── Evaluación del evento: el aviso para hacerla o «ya la has
            hecho». Sale aunque el evento esté archivado. ── */}
        <EventEvaluationHubCard
          event={event}
          isDark={isDark}
          onOpen={() => openEventScreen('Evaluacion', { eventId: event.id })}
        />

        {/* ── Compartiendo: la puerta al muro de reflexiones ── */}
        <CompartiendoHubCard
          event={event}
          isDark={isDark}
          onOpen={() => openEventScreen('Reflexiones', { eventId: event.id })}
          onWrite={() =>
            openEventScreen('Reflexiones', {
              eventId: event.id,
              openComposer: '1',
            })
          }
        />

        {/* ── Encuestas activas del evento (banner automático) ── */}
        {eventSurveys.map((s) => (
          <SurveyBanner key={s.id} entry={s} />
        ))}

        <View style={[styles.gridContainer, { gap }]}>
          {visibleSections.map((section) => (
            <SectionCard
              key={section.firebaseKey ?? section.url ?? section.label}
              section={section}
              event={event}
              width={itemWidth}
              isDark={isDark}
              onPress={() => {
                // Sección-enlace: abre la URL externa (ej. Google Maps).
                if (section.url) {
                  Linking.openURL(section.url).catch(() => {});
                  return;
                }
                if (section.target) {
                  openEventScreen(section.target as never, {
                    eventId: event.id,
                  });
                }
              }}
            />
          ))}
        </View>

        {/* ── Lema del encuentro (solo si el evento tiene) ── */}
        {event.motto ? (
          <View style={styles.motto}>
            <View
              style={[
                styles.mottoLine,
                { backgroundColor: hexAlpha(tint, '55') },
              ]}
            />
            <MaterialIcons
              name="arrow-upward"
              size={15}
              color={readableOn(tint, themeColors(isDark).background, 3)}
            />
            <Text
              style={[
                styles.mottoText,
                { color: themeColors(isDark).textSecondary },
              ]}
            >
              {event.motto}
            </Text>
            <View
              style={[
                styles.mottoLine,
                { backgroundColor: hexAlpha(tint, '55') },
              ]}
            />
          </View>
        ) : null}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

// ─── Card de sección ─────────────────────────────────────────────────
// Cada card lee el nodo Firebase de su sección (si tiene firebaseKey)
// para: (a) calentar la caché para la sub-pantalla y (b) respetar el
// flag `hidden` que el panel MCM puede poner en Firebase.

function SectionCard({
  section,
  event,
  width,
  isDark,
  onPress,
}: {
  section: EventSection;
  event: EventConfig;
  width: number;
  isDark: boolean;
  onPress: () => void;
}) {
  const styles = React.useMemo(() => createStyles(isDark), [isDark]);
  // Glifo legible sobre su pastilla teñida (design.md §5): el celeste de
  // Materiales o el amarillo de un evento, a su color puro, no se leían.
  const glyph = tintedGlyph(
    section.tintColor,
    themeColors(isDark).background,
    '18',
  );
  const sectionSlug = section.firebaseKey ?? section.target ?? section.label;
  // Sin `firebaseKey` esta sección no vive en Firebase: no hay nada que mirar
  // y `hidden` es siempre false. Se pasa `null` en vez de un path inventado.
  const { hidden: firebaseHidden } = useFirebaseData(
    section.firebaseKey
      ? getEventFirebasePath(event, section.firebaseKey)
      : null,
    section.firebaseKey
      ? getEventCacheKey(event, section.firebaseKey)
      : `noop_${event.id}_${sectionSlug}`,
  );

  if (firebaseHidden) return null;

  return (
    <PressableFeedback
      style={[
        styles.card,
        {
          width,
          backgroundColor: themeColors(isDark).background,
        },
        Platform.OS !== 'web'
          ? {
              shadowColor: section.tintColor,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.3 : 0.15,
              shadowRadius: 12,
              elevation: 4,
            }
          : ({
              boxShadow: `0 4px 12px ${hexAlpha(section.tintColor, '30')}`,
            } as ViewStyle),
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        section.subtitle
          ? `${section.label}. ${section.subtitle}`
          : section.label
      }
    >
      <PressableFeedback.Highlight />

      <View style={styles.cardBody}>
        <View style={[styles.iconCircle, { backgroundColor: glyph.fill }]}>
          {section.materialIcon ? (
            <MaterialIcons
              name={section.materialIcon}
              size={26}
              color={glyph.glyph}
            />
          ) : (
            <Text style={styles.emoji}>{section.emoji}</Text>
          )}
        </View>

        <Text
          style={[styles.cardTitle, { color: themeColors(isDark).text }]}
          numberOfLines={1}
        >
          {section.label}
        </Text>

        {section.subtitle && (
          <Text
            style={[
              styles.cardSubtitle,
              { color: themeColors(isDark).textSecondary },
            ]}
            numberOfLines={2}
          >
            {section.subtitle}
          </Text>
        )}

        {/* Indica que la tarjeta lleva a otro sitio: chevron si abre una
            sección, flecha de salida si es un enlace externo (antes repetía
            en pequeño el mismo icono de la sección, que no decía nada). */}
        <View style={styles.arrowPill}>
          <MaterialIcons
            name={section.url ? 'open-in-new' : 'chevron-right'}
            size={section.url ? 16 : 20}
            color={themeColors(isDark).textMuted}
          />
        </View>
      </View>
    </PressableFeedback>
  );
}

/**
 * Logo dibujado con código (`event.heroSvg`). Si el SVG no se puede interpretar
 * se enseña el emblema por defecto, nunca una pantalla rota.
 */
function HeroSvg({
  svg,
  color,
  fallback,
}: {
  svg: string;
  color: string;
  fallback: React.ReactElement;
}) {
  const [failed, setFailed] = React.useState(false);
  const xml = React.useMemo(() => paintHeroSvg(svg, color), [svg, color]);
  if (failed) return fallback;
  return (
    <SvgXml
      xml={xml}
      width={HERO_MARK_SIZE}
      height={HERO_MARK_SIZE}
      style={{ alignSelf: 'flex-start', marginBottom: spacing.md }}
      onError={() => setFailed(true)}
      fallback={fallback}
      accessibilityElementsHidden
    />
  );
}

/** Lado del logo del hero (el mismo que `heroImage`). */
const HERO_MARK_SIZE = 132;

type Styles = {
  container: ViewStyle;
  scrollView: ViewStyle;
  scrollContent: ViewStyle;
  hero: ViewStyle;
  heroEmblem: ViewStyle;
  heroImage: ImageStyle;
  heroTitle: TextStyle;
  heroSubtitle: TextStyle;
  bellButton: ViewStyle;
  suggestCard: ViewStyle;
  suggestIcon: ViewStyle;
  suggestTextWrap: ViewStyle;
  suggestTitle: TextStyle;
  suggestSubtitle: TextStyle;
  suggestActions: ViewStyle;
  suggestBtn: ViewStyle;
  suggestBtnText: TextStyle;
  suggestDismiss: ViewStyle;
  suggestDismissText: TextStyle;
  motto: ViewStyle;
  mottoLine: ViewStyle;
  mottoText: TextStyle;
  gridContainer: ViewStyle;
  card: ViewStyle;
  cardBody: ViewStyle;
  iconCircle: ViewStyle;
  emoji: TextStyle;
  cardTitle: TextStyle;
  cardSubtitle: TextStyle;
  arrowPill: ViewStyle;
};

const createStyles = (isDark: boolean) =>
  StyleSheet.create<Styles>({
    container: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      alignItems: 'center',
    },
    hero: {
      width: '100%',
      maxWidth: 1100,
      borderRadius: radii.xl,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      marginBottom: spacing.xs,
      overflow: 'hidden',
      ...(Platform.OS === 'web'
        ? ({ boxShadow: '0 10px 30px rgba(0,0,0,0.16)' } as ViewStyle)
        : (shadows.hero as ViewStyle)),
    },
    heroEmblem: {
      width: 52,
      height: 52,
      borderRadius: radii.lg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    heroImage: {
      width: 132,
      height: 132,
      alignSelf: 'flex-start',
      marginBottom: spacing.md,
    },
    heroTitle: {
      fontSize: 26,
      fontWeight: '800',
      letterSpacing: -0.6,
      lineHeight: 30,
    },
    heroSubtitle: {
      ...typography.subhead,
      fontWeight: '500',
      lineHeight: 19,
      marginTop: 6,
      maxWidth: 460,
    },
    bellButton: {
      position: 'absolute',
      top: spacing.md,
      right: spacing.md,
      width: 44,
      height: 44,
      borderRadius: radii.xl,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    suggestCard: {
      width: '100%',
      maxWidth: 1100,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radii.lg,
      borderWidth: StyleSheet.hairlineWidth * 2,
      backgroundColor: themeColors(isDark).background,
    },
    suggestIcon: {
      width: 40,
      height: 40,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    suggestTextWrap: {
      flex: 1,
      gap: 2,
    },
    suggestTitle: {
      ...typography.subhead,
      fontWeight: '700',
      letterSpacing: -0.2,
    },
    suggestSubtitle: {
      ...typography.footnote,
      lineHeight: 16,
    },
    suggestActions: {
      alignItems: 'flex-end',
      gap: 4,
    },
    suggestBtn: {
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      borderRadius: radii.md,
    },
    suggestBtnText: {
      ...typography.caption,
      fontWeight: '700',
    },
    suggestDismiss: {
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
    },
    suggestDismissText: {
      ...typography.footnote,
      fontWeight: '600',
    },
    motto: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    mottoLine: {
      height: StyleSheet.hairlineWidth * 2,
      width: 28,
      borderRadius: 1,
    },
    mottoText: {
      ...typography.caption,
      fontWeight: '700',
      fontStyle: 'italic',
      letterSpacing: 0.3,
      textTransform: 'uppercase',
    },
    gridContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      width: '100%',
      maxWidth: 1100,
    },
    card: {
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    cardBody: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      alignItems: 'flex-start',
      gap: 6,
      minHeight: 150,
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: radii.lg,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 4,
    },
    emoji: {
      fontSize: 28,
    },
    cardTitle: {
      fontSize: 17,
      fontWeight: '700',
      letterSpacing: -0.3,
    },
    cardSubtitle: {
      ...typography.footnote,
      lineHeight: 16,
    },
    arrowPill: {
      position: 'absolute',
      top: spacing.sm,
      right: spacing.sm,
      width: 28,
      height: 28,
      borderRadius: radii.lg,
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
