import React, { useState } from 'react';
import { capitalizeFirst } from '@/utils/textCase';
import {
  View,
  StyleSheet,
  ScrollView,
  Linking,
  Platform,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { PressableFeedback } from 'heroui-native';
import SkeletonOf from '@/components/ui/SkeletonOf';
import { MaterialIcons } from '@/components/ui/icons';
import { Colors, KeyPillColors, themeColors } from '@/constants/colors';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import PageContainer from '@/components/ui/PageContainer';
import ScreenHero from '@/components/ui/ScreenHero';
import ComingSoon from '@/components/ui/ComingSoon';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { useCurrentEvent } from '@/hooks/useCurrentEvent';
import { getEventCacheKey, getEventFirebasePath } from '@/constants/events';
import typography from '@/constants/typography';

interface Visita {
  titulo: string;
  subtitulo?: string;
  fecha?: string;
  imagen?: string;
  texto?: string;
  mapa?: string;
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const WEEKDAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

function formatDate(fecha?: string) {
  if (!fecha) return '';
  const d = new Date(fecha);
  if (isNaN(d.getTime())) return fecha;
  // Mayúscula solo en la inicial: el mes va en minúscula en español, y el
  // `textTransform: 'capitalize'` que había en los dos estilos que pintan esto
  // ponía «Jueves 10 Septiembre».
  return capitalizeFirst(
    `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`,
  );
}

export default function VisitasScreen() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = React.useMemo(() => createStyles(scheme), [scheme]);
  const bottomPadding = useTabBarPaddingBottom(24);
  const { height: windowHeight } = useWindowDimensions();
  const event = useCurrentEvent();
  const { data: visitas, loading } = useFirebaseData<Visita[]>(
    getEventFirebasePath(event, 'visitas'),
    getEventCacheKey(event, 'visitas'),
  );
  const [selected, setSelected] = useState<Visita | null>(null);

  const openMap = (url?: string) => {
    if (url) Linking.openURL(url);
  };

  if (!visitas || visitas.length === 0) {
    const showSkeleton = loading && !visitas;
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors[scheme ?? 'light'].background,
        }}
      >
        <ScreenHero title="Visitas" hideOnWeb floatingHeaderInset />
        {!showSkeleton ? (
          <ComingSoon accentColor={event.tintColor} />
        ) : (
          <PageContainer>
            <ScrollView
              contentContainerStyle={{
                ...styles.list,
                paddingBottom: 100,
              }}
            >
              {[0, 1, 2].map((i) => (
                <SkeletonOf key={i} radius={radii.lg}>
                  <View style={styles.card}>
                    <View style={styles.image} />
                    <View style={styles.cardContent}>
                      <View>
                        <Text style={styles.title}>Visita</Text>
                        <Text style={styles.subtitle}>Lugar</Text>
                        <Text style={styles.dateText}>Día</Text>
                      </View>
                    </View>
                  </View>
                </SkeletonOf>
              ))}
            </ScrollView>
          </PageContainer>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHero title="Visitas" hideOnWeb floatingHeaderInset />
      <PageContainer>
        <ScrollView
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottomPadding },
          ]}
        >
          {(visitas || []).map((v, idx) => (
            <PressableFeedback
              key={idx}
              onPress={() => setSelected(v)}
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel={v.titulo}
            >
              <PressableFeedback.Highlight />
              {v.imagen ? (
                <Image
                  source={{ uri: v.imagen }}
                  style={styles.image}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={200}
                />
              ) : null}
              <View style={styles.cardContent}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title} numberOfLines={2}>
                    {v.titulo}
                  </Text>
                  {v.subtitulo ? (
                    <Text style={styles.subtitle} numberOfLines={2}>
                      {v.subtitulo}
                    </Text>
                  ) : null}
                  {v.fecha ? (
                    <View style={styles.dateRow}>
                      <MaterialIcons
                        name="calendar-today"
                        size={14}
                        color={themeColors(isDark).textSecondary}
                      />
                      <Text style={styles.dateText} numberOfLines={1}>
                        {formatDate(v.fecha)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {v.mapa ? (
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation?.();
                      openMap(v.mapa);
                    }}
                    hitSlop={10}
                    style={styles.mapBtn}
                    accessibilityRole="link"
                    accessibilityLabel={`Ver ${v.titulo} en el mapa`}
                  >
                    <MaterialIcons
                      name="map"
                      size={20}
                      color={themeColors(isDark).link}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            </PressableFeedback>
          ))}
        </ScrollView>
      </PageContainer>
      <Modal
        visible={!!selected}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelected(null)}
      >
        <TouchableWithoutFeedback onPress={() => setSelected(null)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback>
              <View style={styles.modalCard}>
                {selected?.imagen ? (
                  <Image
                    source={{ uri: selected.imagen }}
                    style={styles.modalImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={200}
                  />
                ) : null}
                <TouchableOpacity
                  style={styles.modalClose}
                  onPress={() => setSelected(null)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar"
                >
                  <MaterialIcons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
                {selected ? (
                  <View style={styles.modalBody}>
                    <Text style={styles.modalTitle}>{selected.titulo}</Text>
                    {selected.subtitulo ? (
                      <Text style={styles.modalSubtitle}>
                        {selected.subtitulo}
                      </Text>
                    ) : null}
                    {selected.fecha ? (
                      <View style={styles.modalDateRow}>
                        <MaterialIcons
                          name="calendar-today"
                          size={15}
                          color={themeColors(isDark).textSecondary}
                        />
                        <Text style={styles.modalDateText} numberOfLines={1}>
                          {formatDate(selected.fecha)}
                        </Text>
                      </View>
                    ) : null}
                    {selected.texto ? (
                      <ScrollView
                        style={{ maxHeight: windowHeight * 0.32 }}
                        contentContainerStyle={{ paddingVertical: 2 }}
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                      >
                        <Text style={styles.modalText}>{selected.texto}</Text>
                      </ScrollView>
                    ) : null}
                    {selected.mapa ? (
                      <TouchableOpacity
                        style={[
                          styles.dialogMapBtn,
                          {
                            backgroundColor: isDark
                              ? KeyPillColors.bgDark
                              : '#E8F0FE',
                          },
                        ]}
                        accessibilityRole="link"
                        onPress={() => {
                          const url = selected.mapa;
                          setSelected(null);
                          openMap(url);
                        }}
                      >
                        <MaterialIcons
                          name="map"
                          size={18}
                          color={themeColors(isDark).link}
                        />
                        <Text
                          style={[
                            styles.dialogMapBtnText,
                            { color: themeColors(isDark).link },
                          ]}
                        >
                          Ver en mapa
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const createStyles = (scheme: 'light' | 'dark') => {
  const isDark = scheme === 'dark';
  const theme = Colors[scheme ?? 'light'];
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    list: {
      padding: 16,
      gap: 14,
    },
    card: {
      backgroundColor: themeColors(isDark).background,
      borderRadius: radii.lg,
      overflow: 'hidden',
      ...Platform.select({
        web: {
          boxShadow: isDark
            ? '0 2px 8px rgba(0,0,0,0.35)'
            : '0 2px 8px rgba(0,0,0,0.08)',
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.3 : 0.08,
          shadowRadius: 8,
          elevation: 3,
        },
      }),
    },
    image: {
      width: '100%',
      height: 160,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    cardContent: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      gap: 12,
    },
    title: {
      ...typography.body,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: themeColors(isDark).text,
      marginBottom: 4,
    },
    subtitle: {
      ...typography.subhead,
      color: isDark ? '#C7C7CC' : '#3A3A3C',
      marginBottom: 8,
      lineHeight: 19,
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
    },
    dateText: {
      ...typography.caption,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
    },
    mapBtn: {
      width: 40,
      height: 40,
      borderRadius: radii.xl,
      backgroundColor: isDark ? KeyPillColors.bgDark : '#E8F0FE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 460,
      backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
      borderRadius: radii.xl,
      overflow: 'hidden',
      ...Platform.select({
        web: { boxShadow: '0 14px 44px rgba(0,0,0,0.3)' },
        default: {
          shadowColor: '#000',
          shadowOpacity: 0.3,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 14,
        },
      }),
    },
    modalImage: {
      width: '100%',
      height: 170,
      backgroundColor: themeColors(isDark).background,
    },
    modalClose: {
      position: 'absolute',
      top: 12,
      right: 12,
      width: 34,
      height: 34,
      borderRadius: radii.pillFull,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBody: {
      padding: 20,
      gap: 10,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.3,
      color: themeColors(isDark).text,
    },
    modalSubtitle: {
      fontSize: 15,
      color: isDark ? '#C7C7CC' : '#3A3A3C',
      lineHeight: 20,
      marginTop: -2,
    },
    modalDateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    modalDateText: {
      ...typography.caption,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
    },
    modalText: {
      fontSize: 15,
      lineHeight: 22,
      color: isDark ? '#E5E5EA' : '#2C2C2E',
    },
    dialogMapBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 12,
      borderRadius: radii.md,
      marginTop: 4,
    },
    dialogMapBtnText: {
      ...typography.button,
      fontWeight: '600',
    },
  });
};
