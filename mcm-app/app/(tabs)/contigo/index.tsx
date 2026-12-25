import { RecapFeatured, RecapLink } from '@/components/contigo/RecapTeaser';
import { useRecapSeason } from '@/hooks/useRecapSeason';
import { buildRecap } from '@/utils/contigoRecap';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect, Stack } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { MaterialIcons } from '@/components/ui/icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { durations } from '@/constants/animations';
import { useTabScroll } from '@/components/tabs/useTabScroll';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useContigoHabits } from '@/hooks/useContigoHabits';
import { useDailyReadings } from '@/hooks/useDailyReadings';
import { useDailyPhraseState, usePhraseCatalog } from '@/hooks/useDailyPhrase';
import DailyPhraseCard from '@/components/contigo/DailyPhraseCard';
import LecturasShelf from '@/components/contigo/lecturas/LecturasShelf';
import { useRecursos } from '@/hooks/useRecursos';
import TimerEntryCard from '@/components/contigo/prayer-timer/TimerEntryCard';
import {
  MONTHS_CAP,
  WARM_DARK,
  formatDateLong,
  habitColor,
  warm,
} from '@/components/contigo/theme';
import {
  contigoHeaderChrome,
  useContigoHeaderInset,
} from '@/components/contigo/headerChrome';
import {
  HabitTile,
  HeroCard,
  EvangelioTeaserCard,
  WeekStrip,
  StatCard,
  MonthHeatmap,
} from '@/components/contigo/HomeWidgets';
import DayActionSheet from '@/components/contigo/DayActionSheet';
import { LiturgicalBadge } from '@/components/contigo/LiturgicalBadge';
import { useContigoDayMenu } from '@/hooks/useContigoDayMenu';
import LoginNudgeBanner from '@/components/LoginNudgeBanner';
import { useAuth } from '@/contexts/AuthContext';
import { h } from '@/utils/haptics';
import CelebrationBurst from '@/components/ui/CelebrationBurst';
import {
  DAY_COMPLETE_MS,
  dayCompleteParticles,
  hasCelebratedDay,
  markDayCelebrated,
} from '@/utils/contigoDayComplete';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

export default function ContigoScreen() {
  // Pantalla raíz del tab Contigo.
  const { scrollRef, onScroll, contentPaddingBottom } = useTabScroll('contigo');
  const router = useRouter();
  const recap = useRecapSeason();
  // El brillo de «Tu año» es un bucle: solo con Contigo en pantalla (las
  // pestañas de Android y web siguen montadas detrás).
  const isFocused = useIsFocused();
  // Al volver de «Tu año», recontar visitas: a la tercera se apaga el brillo.
  const refreshRecap = recap.refresh;
  useFocusEffect(useCallback(() => refreshRecap(), [refreshRecap]));
  const openRecap = useCallback(
    () => router.push('/(tabs)/contigo/resumen' as never),
    [router],
  );
  const scheme = useColorScheme();
  const { user: authUser, loading: authLoading } = useAuth();
  const isDark = scheme === 'dark';
  const headerInset = useContigoHeaderInset();
  const W = warm(isDark);
  const { width: windowWidth } = useWindowDimensions();
  // iPad / large tablet / desktop web — cap content width so the layout
  // doesn't stretch into a sparse, unbalanced canvas.
  const isWide = windowWidth >= 720;
  const contentMaxWidth = windowWidth >= 1100 ? 880 : 720;

  const {
    todayStr,
    todayRecord,
    records,
    getStreak,
    getTotalMinutesWeek,
    getReadingsMonth,
    getActiveDaysMonth,
    reloadRecords,
    isRevisionDone,
    isLoading: habitsLoading,
  } = useContigoHabits();
  const recapMonths = useMemo(
    () =>
      recap.season
        ? buildRecap(records, [], recap.season.year).months.map(
            (m) => m.activeDays / m.days.length,
          )
        : undefined,
    [records, recap.season],
  );
  // Sin nada en todo el año, «Ya está aquí tu año» llevaba a una pantalla
  // vacía: no se anuncia.
  const recapHasData = recapMonths?.some((v) => v > 0) ?? false;

  const { readings, isLoading: readingsLoading } = useDailyReadings(todayStr);
  const { phrase, settled: phraseSettled } = useDailyPhraseState(todayStr);
  // La portada no se pinta hasta saber qué lleva arriba (frase, aviso de
  // iniciar sesión, evangelio): cada pieza llegaba un instante tarde y
  // empujaba todo lo de debajo, 210 px de golpe (CLS 0,31). Casi siempre es
  // local e inmediato; si algo tarda (sin red ni caché), se pinta igual al
  // cabo de CONTENT_MAX_WAIT_MS (pasada Emil, `fix-layout-shift`).
  const dataSettled =
    !habitsLoading && !authLoading && !readingsLoading && phraseSettled;
  const [waitedEnough, setWaitedEnough] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaitedEnough(true), CONTENT_MAX_WAIT_MS);
    return () => clearTimeout(t);
  }, []);
  // Una vez pintada, se queda (un refresco no la vuelve a esconder).
  const [contentShown, setContentShown] = useState(false);
  if (!contentShown && (dataSettled || waitedEnough)) setContentShown(true);
  const phraseCatalog = usePhraseCatalog();
  const phraseCardOn = (phraseCatalog?.frases.length ?? 0) > 0;
  const lecturas = useRecursos();

  useFocusEffect(
    useCallback(() => {
      reloadRecords();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const readingDone = !!todayRecord?.readingDone;
  const prayerDone = !!todayRecord?.prayerDone;
  const revisionDone = isRevisionDone(todayStr);
  const doneCount = [readingDone, prayerDone, revisionDone].filter(
    Boolean,
  ).length;

  // Los tres hábitos hechos: UNA celebración al día, sobria, la primera vez que
  // se vuelve a la home con 3/3 (no mientras está tapada por la pantalla del
  // hábito, que ya tiene la suya). Se re-evalúa al cambiar `doneCount` estando
  // enfocada. Ver `utils/contigoDayComplete`.
  const [dayBurst, setDayBurst] = useState(false);
  const dayBurstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (dayBurstTimer.current) clearTimeout(dayBurstTimer.current);
    },
    [],
  );
  useFocusEffect(
    useCallback(() => {
      if (doneCount < 3 || !todayStr) return;
      let cancelled = false;
      (async () => {
        if (await hasCelebratedDay(todayStr)) return;
        if (cancelled) return;
        await markDayCelebrated(todayStr);
        h.formSuccess();
        setDayBurst(true);
        if (dayBurstTimer.current) clearTimeout(dayBurstTimer.current);
        dayBurstTimer.current = setTimeout(() => {
          dayBurstTimer.current = null;
          setDayBurst(false);
        }, DAY_COMPLETE_MS);
      })();
      return () => {
        cancelled = true;
      };
    }, [doneCount, todayStr]),
  );

  const prayStreak = getStreak('prayer');
  const totalMins = getTotalMinutesWeek(todayStr);
  const totalReads = getReadingsMonth(todayStr);

  // Mes que se ve en el calendario de abajo. Arranca en el de hoy y se mueve
  // con las flechas: el calendario ya no está clavado al mes en curso, así se
  // puede volver a un evangelio de hace dos meses (o ir al de la semana que
  // viene) sin entrar antes en la pantalla del evangelio.
  const [monthKey, setMonthKey] = React.useState(() => todayStr.slice(0, 7));
  // Si la app pasa la noche de fin de mes abierta, el calendario que enseñaba
  // el mes en curso sigue enseñando el mes en curso.
  const [monthToday, setMonthToday] = React.useState(todayStr);
  if (monthToday !== todayStr) {
    setMonthToday(todayStr);
    if (monthKey === monthToday.slice(0, 7)) setMonthKey(todayStr.slice(0, 7));
  }
  const [mYear, mMonth] = monthKey.split('-').map(Number);
  const monthLabel = `${MONTHS_CAP[mMonth - 1]} ${mYear}`;
  const isCurrentMonth = monthKey === todayStr.slice(0, 7);
  const daysInMonth = new Date(mYear, mMonth, 0).getDate();
  // `getActiveDaysMonth` corta en el día que se le pasa: hoy si es el mes en
  // curso (no cuenta días que aún no han pasado) y el mes entero si es otro.
  const monthAnchor = isCurrentMonth
    ? todayStr
    : `${monthKey}-${String(daysInMonth).padStart(2, '0')}`;
  const shiftMonth = (delta: number) => {
    h.select();
    const d = new Date(mYear, mMonth - 1 + delta, 1);
    setMonthKey(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    );
  };
  const activeDays = getActiveDaysMonth(monthAnchor);

  // Pulsar un día (racha o calendario) abre lo que haya guardado; si hay
  // varias cosas, pregunta. Ver `useContigoDayMenu`.
  const {
    dayMenu,
    handleDayPress,
    chooseFromMenu,
    onMenuClosed,
    closeDayMenu,
  } = useContigoDayMenu();

  return (
    <View style={styles.container}>
      {/* Header NATIVO: título pequeño "Contigo" + badge litúrgico y favoritos
          como bar items. La fecha pasa al cuerpo. */}
      <Stack.Screen
        options={{
          headerShown: true,
          headerTitle: 'Contigo',
          headerTransparent: true,
          headerShadowVisible: false,
          headerTintColor: isDark ? WARM_DARK.text : '#2A1E0E',
          headerTitleStyle: {
            color: isDark ? WARM_DARK.text : '#2A1E0E',
            fontWeight: '700',
            fontSize: 17,
          },
          // El título va centrado. En iOS la insignia y los dos iconos son
          // botones NATIVOS (`Stack.Toolbar`, más abajo). Los dos de la derecha
          // comparten UNA cápsula de cristal (iOS 26 junta los botones
          // contiguos; ni un `Spacer` ni `hidesSharedBackground` los separa: el
          // segundo no cambia nada y el primero quita el cristal). En Android
          // y web, vistas normales.
          headerTitleAlign: 'center',
          ...(Platform.OS === 'ios'
            ? {}
            : {
                headerLeft: () => (
                  <View style={styles.headerBadgeWrap}>
                    <LiturgicalBadge dateStr={todayStr} />
                  </View>
                ),
                headerRight: () => (
                  <View style={styles.nativeHeaderRight}>
                    <TouchableOpacity
                      onPress={() =>
                        router.push('/(tabs)/contigo/recordatorios')
                      }
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={{ padding: 4 }}
                      accessibilityLabel="Recordatorios"
                    >
                      <MaterialIcons
                        name="notifications"
                        size={22}
                        color={W.accentText}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => router.push('/(tabs)/contigo/bookmarks')}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={{ padding: 4 }}
                      accessibilityLabel="Ver evangelios guardados"
                    >
                      <MaterialIcons
                        name="bookmarks"
                        size={22}
                        color={W.accentText}
                      />
                    </TouchableOpacity>
                  </View>
                ),
              }),
          ...contigoHeaderChrome(isDark),
        }}
      />
      {Platform.OS === 'ios' && (
        <>
          <Stack.Toolbar placement="left">
            {/* Sin el cristal de iOS 26 alrededor: la insignia ya es una
                pastilla de color y dentro del cristal quedaba pesada (igual que
                el logo de Inicio). */}
            <Stack.Toolbar.View hidesSharedBackground>
              <View style={styles.headerBadgeWrap}>
                <LiturgicalBadge dateStr={todayStr} />
              </View>
            </Stack.Toolbar.View>
          </Stack.Toolbar>
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.Button
              icon="bell"
              tintColor={W.accentText}
              accessibilityLabel="Recordatorios"
              onPress={() => router.push('/(tabs)/contigo/recordatorios')}
            />
            <Stack.Toolbar.Button
              icon="bookmark"
              tintColor={W.accentText}
              accessibilityLabel="Ver evangelios guardados"
              onPress={() => router.push('/(tabs)/contigo/bookmarks')}
            />
          </Stack.Toolbar>
        </>
      )}
      <LinearGradient
        colors={W.bgGradient}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
      />
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: headerInset,
          paddingBottom: contentPaddingBottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        {contentShown ? (
          <Animated.View
            entering={FadeIn.duration(durations.quick)}
            style={
              isWide
                ? {
                    width: '100%',
                    maxWidth: contentMaxWidth,
                    alignSelf: 'center',
                  }
                : undefined
            }
          >
            {/* Fecha (el título y acciones están ahora en el header nativo) */}
            <Text style={[styles.dateLine, { color: W.textSec }]}>
              {formatDateLong(todayStr)}
            </Text>

            {/* ── Login nudge (solo si hay hábitos y no hay sesión) ── */}
            {!authUser && Object.keys(records).length > 0 && (
              <View style={[styles.section, { alignItems: 'center' }]}>
                <LoginNudgeBanner />
              </View>
            )}

            {/* ── Frase del día ──────────────────────────── */}
            {/* APAGADA hasta que estén cargadas las frases de María Rosa Molas
                (decisión del usuario, 3/12/2026), y entonces con otro sitio y
                otro diseño: aquí arriba quedaba fea. Ver FRASE_DEL_DIA.md. */}
            {phrase && phraseCardOn ? (
              <View style={styles.section}>
                <DailyPhraseCard
                  phrase={phrase}
                  isDark={isDark}
                  onPress={
                    phrase.kind === 'evangelio'
                      ? () => router.push('/(tabs)/contigo/evangelio')
                      : undefined
                  }
                />
              </View>
            ) : null}

            {/* ── Hero card ──────────────────────────────── */}
            <View style={styles.section}>
              <HeroCard
                doneCount={doneCount}
                prayStreak={prayStreak}
                totalMins={totalMins}
                isDark={isDark}
              />
            </View>

            {/* ── Three habit tiles ──────────────────────── */}
            <View style={[styles.section, styles.tilesRow]}>
              <HabitTile
                habitKey="evangelio"
                done={readingDone}
                onPress={() => router.push('/(tabs)/contigo/evangelio')}
                isDark={isDark}
              />
              <HabitTile
                habitKey="oracion"
                done={prayerDone}
                onPress={() => router.push('/(tabs)/contigo/oracion')}
                isDark={isDark}
              />
              <HabitTile
                habitKey="revision"
                done={revisionDone}
                onPress={() => router.push('/(tabs)/contigo/revision' as never)}
                isDark={isDark}
              />
            </View>

            {/* ── Rato de oración con temporizador ───────── */}
            <View style={styles.section}>
              <TimerEntryCard
                isDark={isDark}
                onPress={() =>
                  router.push('/(tabs)/contigo/temporizador' as never)
                }
              />
            </View>

            {/* ── Evangelio teaser ───────────────────────── */}
            <View style={styles.section}>
              <EvangelioTeaserCard
                titulo={readings?.info?.titulo}
                cita={readings?.evangelio?.cita}
                texto={readings?.evangelio?.texto}
                readingDone={readingDone}
                onOpen={() => router.push('/(tabs)/contigo/evangelio')}
                isDark={isDark}
              />
            </View>

            {/* ── Tu año (solo en Adviento y comienzo de año) ── */}
            {recap.season && recapHasData ? (
              <View style={styles.section}>
                <RecapFeatured
                  year={recap.season.year}
                  months={recapMonths}
                  animate={recap.animate && isFocused}
                  isDark={isDark}
                  onPress={openRecap}
                />
              </View>
            ) : null}

            {/* ── Esta semana ────────────────────────────── */}
            <View style={[styles.section, { paddingTop: 18 }]}>
              <Text style={[styles.smallLabel, { color: W.textSec }]}>
                ÚLTIMOS 7 DÍAS
              </Text>
              <View
                style={[
                  styles.cardSurface,
                  {
                    backgroundColor: W.bgCard,
                    borderColor: W.border,
                    shadowColor: W.shadow,
                  },
                ]}
              >
                <WeekStrip
                  records={records}
                  todayStr={todayStr}
                  isDark={isDark}
                  onDayPress={handleDayPress}
                />
              </View>
            </View>

            {/* ── Stats ──────────────────────────────────── */}
            {/* Tres ceros seguidos no informan: la fila sale cuando hay algo que contar. */}
            {prayStreak > 0 || totalMins > 0 || totalReads > 0 ? (
              <View style={[styles.section, styles.statsRow]}>
                <StatCard
                  icon="local-fire-department"
                  value={prayStreak}
                  label={'racha de\noración'}
                  color={W.fire}
                  isDark={isDark}
                />
                <StatCard
                  icon="timer"
                  value={`${totalMins}'`}
                  label={'min\nesta sem.'}
                  color={W.accentText}
                  isDark={isDark}
                />
                <StatCard
                  icon="menu-book"
                  value={totalReads}
                  label={'lecturas\neste mes'}
                  color={W.blue}
                  isDark={isDark}
                />
              </View>
            ) : null}

            {/* ── Calendario completo ────────────────────── */}
            <View style={[styles.section, { paddingTop: 18 }]}>
              <View style={styles.monthHdr}>
                <View style={styles.monthNavGroup}>
                  <TouchableOpacity
                    onPress={() => shiftMonth(-1)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
                    accessibilityLabel="Mes anterior"
                  >
                    <MaterialIcons
                      name="chevron-left"
                      size={20}
                      color={W.textSec}
                    />
                  </TouchableOpacity>
                  <Text
                    style={[
                      styles.smallLabel,
                      styles.monthNavLabel,
                      { color: W.textSec },
                    ]}
                  >
                    {monthLabel.toUpperCase()}
                  </Text>
                  <TouchableOpacity
                    onPress={() => shiftMonth(1)}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
                    accessibilityLabel="Mes siguiente"
                  >
                    <MaterialIcons
                      name="chevron-right"
                      size={20}
                      color={W.textSec}
                    />
                  </TouchableOpacity>
                  {!isCurrentMonth ? (
                    <TouchableOpacity
                      onPress={() => {
                        h.select();
                        setMonthKey(todayStr.slice(0, 7));
                      }}
                      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                      accessibilityLabel="Volver al mes de hoy"
                    >
                      <MaterialIcons
                        name="today"
                        size={16}
                        color={W.accentText}
                      />
                    </TouchableOpacity>
                  ) : null}
                </View>
                {activeDays > 0 ? (
                  <View
                    style={[
                      styles.monthBadge,
                      {
                        backgroundColor: isDark
                          ? 'rgba(218,165,32,0.12)'
                          : 'rgba(196,146,42,0.10)',
                      },
                    ]}
                  >
                    <Text
                      style={[styles.monthBadgeText, { color: W.accentText }]}
                    >
                      {activeDays}{' '}
                      {activeDays === 1 ? 'día activo' : 'días activos'}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View
                style={[
                  styles.cardSurface,
                  {
                    backgroundColor: W.bgCard,
                    borderColor: W.border,
                    shadowColor: W.shadow,
                  },
                ]}
              >
                <MonthHeatmap
                  records={records}
                  todayStr={todayStr}
                  monthDate={`${monthKey}-01`}
                  isDark={isDark}
                  onDayPress={handleDayPress}
                />
              </View>
            </View>
            {/* ── Lecturas para seguir creciendo ─────────── */}
            <View style={[styles.section, { paddingTop: 24 }]}>
              <LecturasShelf
                oficiales={lecturas.oficiales}
                propuestas={lecturas.propuestas}
                isDark={isDark}
                onOpen={(id) =>
                  router.push({
                    pathname: '/(tabs)/contigo/lectura',
                    params: { id },
                  } as never)
                }
                onOpenAll={() =>
                  router.push('/(tabs)/contigo/lecturas' as never)
                }
                onPropose={() =>
                  router.push('/(tabs)/contigo/proponer-lectura' as never)
                }
              />
            </View>

            {/* Tu año, el resto del tiempo: una línea discreta al final. */}
            {!recap.season ? (
              <RecapLink isDark={isDark} onPress={openRecap} />
            ) : null}
          </Animated.View>
        ) : null}
      </Animated.ScrollView>

      <CelebrationBurst
        visible={dayBurst}
        particles={dayCompleteParticles([
          habitColor('evangelio', isDark),
          habitColor('oracion', isDark),
          habitColor('revision', isDark),
        ])}
        emoji="✨"
      />

      <DayActionSheet
        visible={!!dayMenu}
        onClose={closeDayMenu}
        date={dayMenu?.date ?? null}
        record={dayMenu?.rec ?? null}
        onSelect={chooseFromMenu}
        onCloseComplete={onMenuClosed}
      />
    </View>
  );
}

/** Lo más que espera la portada a sus datos antes de pintarse igual. */
const CONTENT_MAX_WAIT_MS = 800;

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 6,
  },
  title: {
    ...typography.h0,
    fontWeight: '800',
    letterSpacing: -1.4,
    lineHeight: 38,
  },
  subtitle: {
    ...typography.caption,
    fontWeight: '500',
    marginTop: 4,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  nativeHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dateLine: {
    ...typography.caption,
    fontWeight: '500',
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  headerBadgeWrap: { transform: [{ scale: 0.92 }] },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  section: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  tilesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cardSurface: {
    borderWidth: 1,
    borderRadius: radii.xl,
    padding: 16,
  },
  smallLabel: {
    ...typography.sectionLabel,
    marginBottom: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  monthHdr: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  monthNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  // `smallLabel` lleva un `marginBottom` pensado para cuando va suelto encima
  // de una tarjeta; dentro de la fila de flechas ese hueco descuadraba el mes
  // respecto a los chevrones.
  monthNavLabel: {
    marginBottom: 0,
  },
  monthBadge: {
    borderRadius: radii.pillFull,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  monthBadgeText: { fontSize: 11, fontWeight: '700' },
});
