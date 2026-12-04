// components/comunica/sesion/ScheduleTimeline.tsx
//
// El horario de la tarde de una sesión, en filas: la hora y qué toca. Si es
// hoy y ya está en marcha, lo pasado en gris, lo de ahora con el punto en el
// acento y «Ahora», y lo que viene normal (lo mismo que la Live Activity).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import type { ScheduleBody } from '@/services/comunica/contract';
import { madridDate } from '@/utils/comunica/madrid';
import { LAST_ITEM_MS } from '@/utils/comunica/sessionPlans';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export default function ScheduleTimeline({
  date,
  schedule,
  now,
}: {
  date: string;
  schedule: ScheduleBody;
  /** La hora de ahora (ms): marca en qué punto está la tarde. */
  now: number;
}) {
  const t = useComunicaTheme();
  const at = schedule.items.map((i) => madridDate(date, i.at).getTime());
  const end = (at.at(-1) ?? 0) + LAST_ITEM_MS;
  let current = -1;
  if (now < end) {
    for (let i = 0; i < at.length; i++) if (at[i]! <= now) current = i;
  }
  return (
    <View style={styles.list}>
      {schedule.items.map((item, i) => {
        const past = i < current || now >= end;
        const isNow = i === current;
        return (
          <View
            key={`${item.at}-${item.label}`}
            style={styles.row}
            accessible
            accessibilityLabel={`${item.at}, ${item.label}${isNow ? ', ahora' : ''}`}
          >
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: isNow
                    ? t.accentFill
                    : past
                      ? t.textMuted
                      : t.cardBorder,
                },
              ]}
            />
            <Text
              style={[styles.clock, { color: past ? t.textSecondary : t.text }]}
            >
              {item.at}
            </Text>
            <Text
              style={[
                styles.label,
                isNow && styles.labelNow,
                { color: past ? t.textSecondary : t.text },
              ]}
            >
              {item.label}
            </Text>
            {isNow ? <StatusChip label="Ahora" tone="accent" /> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  dot: { width: 10, height: 10, borderRadius: radii.pillFull },
  clock: {
    ...typography.body,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  label: { ...typography.body, flex: 1 },
  labelNow: { fontWeight: '700' },
});
