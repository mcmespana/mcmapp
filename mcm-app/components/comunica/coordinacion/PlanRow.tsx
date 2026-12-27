// Un acompañamiento programado en una fila: el día, con quién (o la hora) y su
// pastilla de color: azul, programado; violeta, hoy; ámbar, por apuntar. Tocar
// abre la hoja de ese acompañamiento.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { comunicaNow } from '@/services/comunica';
import type { AccompanimentPlan } from '@/services/comunica/contract';
import {
  PLAN_STATUS_CHIP,
  planStatus,
} from '@/utils/comunica/accompanimentPlans';
import { longDay } from '@/utils/comunica/dates';
import DateCapsule from '../comun/DateCapsule';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export default function PlanRow({
  plan,
  name,
  bare,
  onPress,
}: {
  plan: AccompanimentPlan;
  /** Con quién. Sin él (en su ficha), encabeza el día. */
  name?: string;
  /** Dentro de una tarjeta que ya tiene su margen. */
  bare?: boolean;
  onPress: () => void;
}) {
  const t = useComunicaTheme();
  const now = comunicaNow();
  const status = planStatus(plan, now);
  const due = status === 'due';
  const chip = PLAN_STATUS_CHIP[status];
  const at = [`a las ${plan.time}`, plan.place].filter(Boolean).join(' · ');
  const day = longDay(plan.date, true);
  const title = name ?? day;
  // El número y el mes ya los pone la cápsula: aquí, solo el día de la semana.
  const line = due
    ? 'Escribe lo que hablasteis'
    : name
      ? `${day.split(' ')[0]} ${at}`
      : at;
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${chip.label}, ${day}. ${line}`}
      accessibilityHint={
        due ? 'Abre la hoja para escribirlo' : 'Abre para cambiarlo o quitarlo'
      }
      style={[styles.row, bare ? styles.bare : null]}
    >
      <DateCapsule day={plan.date} tone={due ? 'neutral' : 'brand'} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: t.text }]}>{title}</Text>
        <Text style={[styles.line, { color: t.textSecondary }]}>{line}</Text>
        <StatusChip label={chip.label} tone={chip.tone} />
      </View>
      <IconSymbol name="chevron.right" size={16} color={t.textMuted} />
      <PressableFeedback.Highlight />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bare: { paddingHorizontal: 0, paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
  title: { ...typography.body, fontWeight: '600' },
  line: { ...typography.caption },
});
