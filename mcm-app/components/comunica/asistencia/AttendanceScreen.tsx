// «Asistencia» (1/1/2027): a qué sesiones ha venido un hijo este curso. Arriba, la respuesta (anillo y frase); debajo, la cartilla: un sello por
// sesión, con su día, mes a mes. Lleno, vino; hueco, no vino. Tocar un sello abre la sesión.
//
//   · Solo sesiones acabadas y con lista pasada. De las demás no se dice NADA (`familyAttendance.ts`).
//   · Sin rojo: a una familia se le informa, no se le riñe. Lleno y hueco se distinguen también sin color.
//   · Con varias actividades en el curso (los sábados y un campamento), chips para elegir.
//   · Es de un hijo. Viéndose a uno mismo (un enlace suelto), el calendario de siempre.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useActiveProfile } from '@/hooks/comunica/useActiveProfile';
import { useFamilyAttendance } from '@/hooks/comunica/useFamilyAttendance';
import useLargeText, { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { monthTitle } from '@/utils/comunica/calendar';
import { longDay } from '@/utils/comunica/dates';
import {
  attendanceSentence,
  MIN_STREAK,
  stampSentence,
  type AttendanceMonth,
  type AttendanceStamp,
  type EventAttendance,
} from '@/utils/comunica/familyAttendance';
import { firstNameOf } from '@/utils/comunica/profiles';
import { onColor } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import CalendarScreen from '../calendario/CalendarScreen';
import AreaScreen from '../comun/AreaScreen';
import AreaState, { AreaSkeleton } from '../comun/AreaState';
import CardSurface from '../comun/CardSurface';
import FilterChips from '../comun/FilterChips';
import Section from '../comun/Section';
import SyncBadge from '../comun/SyncBadge';
import { MARK_FILL } from '../comun/theme';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import AttendanceRing from './AttendanceRing';

export default function AttendanceScreen() {
  const { ready, active, isSelf } = useActiveProfile();
  if (!ready || !active)
    return (
      <AreaScreen>
        <AreaSkeleton kind="cards" />
      </AreaScreen>
    );
  if (isSelf) return <CalendarScreen />;
  // Con la clave del hijo: al cambiar de uno a otro, la actividad elegida no se arrastra.
  return <ChildAttendance key={active.id} name={firstNameOf(active)} />;
}

function ChildAttendance({ name }: { name: string }) {
  const { query, events } = useFamilyAttendance();
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <AreaScreen
      profileBar={{ scope: 'shared', section: 'attendance' }}
      onRefresh={() => query.refetch()}
    >
      <Stack.Screen options={{ title: 'Asistencia' }} />
      <AreaState
        query={{ ...query, data: events }}
        skeleton="cards"
        empty={{
          title: name
            ? `Aquí verás la asistencia de ${name}`
            : 'Aquí verás la asistencia',
          subtitle: 'A qué sesiones ha venido durante el curso.',
          isEmpty: (list) => list.length === 0,
        }}
      >
        {(list) => {
          const current = list.find((e) => e.eventId === chosen) ?? list[0];
          return (
            <View style={styles.body}>
              {list.length > 1 ? (
                <View style={styles.chips}>
                  <FilterChips
                    label="Elegir actividad"
                    chips={list.map((e) => ({
                      key: e.eventId,
                      label: e.label,
                    }))}
                    value={current.eventId}
                    onChange={setChosen}
                  />
                </View>
              ) : null}
              <Detail
                data={current}
                name={name}
                showLabel={list.length === 1}
              />
              <View style={styles.sync}>
                <SyncBadge generatedAt={query.generatedAt} />
              </View>
            </View>
          );
        }}
      </AreaState>
    </AreaScreen>
  );
}

interface DetailProps {
  data: EventAttendance;
  name: string;
  /** Con chips arriba, el nombre de la actividad ya está dicho. */
  showLabel: boolean;
}

function Detail(props: DetailProps) {
  const { data } = props;
  const t = useComunicaTheme();
  const { isWide } = useResponsiveLayout();
  return (
    <View style={isWide ? styles.panes : styles.body}>
      <View style={isWide ? styles.pane : styles.body}>
        <Summary {...props} />
      </View>
      <View style={isWide ? styles.pane : styles.body}>
        <Section title="Sesión a sesión">
          {data.months.map((m) => (
            <Month key={m.month} data={m} />
          ))}
        </Section>
        <View style={styles.legend}>
          <LegendItem came label="Vino" />
          <LegendItem came={false} label="No vino" />
        </View>
        <Text style={[styles.foot, { color: t.textSecondary }]}>
          ¿Algo no cuadra? Coméntaselo a su monitor o monitora.
        </Text>
      </View>
    </View>
  );
}

/** La respuesta: el anillo, la frase, la racha si la hay y la última vez. */
function Summary({ data, name, showLabel }: DetailProps) {
  const t = useComunicaTheme();
  const stacked = useLargeText();
  return (
    <CardSurface clip elevated>
      <View style={[styles.hero, stacked && styles.heroStacked]}>
        <AttendanceRing data={data} size="large" />
        <View style={stacked ? styles.heroTextStacked : styles.heroText}>
          {showLabel ? (
            <Text style={[styles.label, { color: t.textSecondary }]}>
              {data.label}
            </Text>
          ) : null}
          <Text
            accessibilityRole="header"
            style={[styles.sentence, { color: t.text }]}
          >
            {attendanceSentence(data, name)}
          </Text>
          {data.streak >= MIN_STREAK && data.came < data.counted ? (
            <Text style={[styles.streak, { color: t.accentText }]}>
              Ha venido a las {data.streak} últimas
            </Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.last, { borderTopColor: t.cardBorder }]}>
        <IconSymbol name="calendar" size={18} color={t.iconTile.glyph} />
        <Text style={[styles.lastText, { color: t.text }]}>
          {stampSentence(data.last)}
        </Text>
      </View>
    </CardSurface>
  );
}

function Month({ data }: { data: AttendanceMonth }) {
  const t = useComunicaTheme();
  return (
    <View style={styles.month}>
      <View style={styles.monthHead}>
        <Text
          accessibilityRole="header"
          style={[styles.monthName, { color: t.text }]}
        >
          {monthTitle(data.month).split(' ')[0]}
        </Text>
        <Text style={[styles.monthCount, { color: t.textSecondary }]}>
          {data.came} de {data.stamps.length}
        </Text>
      </View>
      <View style={styles.stamps}>
        {data.stamps.map((s) => (
          <Stamp key={s.sessionId} data={s} />
        ))}
      </View>
    </View>
  );
}

function useStampLook(came: boolean) {
  const t = useComunicaTheme();
  return came
    ? {
        box: { backgroundColor: MARK_FILL.yes, borderColor: MARK_FILL.yes },
        ink: onColor(MARK_FILL.yes),
      }
    : { box: { borderColor: t.textMuted }, ink: t.textSecondary };
}

function Stamp({ data }: { data: AttendanceStamp }) {
  const router = useRouter();
  const look = useStampLook(data.came);
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        router.push({
          pathname: '/comunica/calendario/sesion/[id]',
          params: { id: data.sessionId },
        });
      }}
      accessibilityRole="button"
      accessibilityLabel={`${longDay(data.day, true)}, ${data.came ? 'vino' : 'no vino'}`}
      style={[styles.stamp, look.box]}
    >
      <Text
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        style={[styles.stampDay, { color: look.ink }]}
      >
        {Number(data.day.slice(8))}
      </Text>
    </PressableFeedback>
  );
}

function LegendItem({ came, label }: { came: boolean; label: string }) {
  const t = useComunicaTheme();
  const look = useStampLook(came);
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, look.box]} />
      <Text style={[styles.legendText, { color: t.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 24 },
  panes: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  pane: { flex: 1, gap: 24 },
  // Los chips traen su propio margen: de borde a borde, como en las listas.
  chips: { marginHorizontal: -16, marginVertical: -8 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  heroStacked: { flexDirection: 'column' },
  heroText: { flex: 1, gap: 4 },
  heroTextStacked: { gap: 4, alignSelf: 'stretch' },
  label: { ...typography.subhead },
  sentence: { ...typography.h2 },
  streak: { ...typography.subhead, fontWeight: '600' },
  last: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  lastText: { ...typography.subhead, flex: 1 },
  month: { paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  monthHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  monthName: { ...typography.title },
  monthCount: { ...typography.subhead, fontVariant: ['tabular-nums'] },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stamp: {
    width: 44,
    height: 44,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampDay: {
    ...typography.body,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingHorizontal: 4,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
  },
  legendText: { ...typography.subhead },
  foot: { ...typography.subhead, paddingHorizontal: 4 },
  sync: { alignItems: 'center' },
});
