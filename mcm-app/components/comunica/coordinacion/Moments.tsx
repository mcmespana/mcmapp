// Los momentos de acompañamiento de un vistazo: una barrita por momento del
// objetivo del curso (llena, hecha; la siguiente en azul si ya tiene día, en
// ámbar si el día pasó y falta apuntarlo) y su frase, en ámbar si va con
// retraso. La barra no se lee: quien la use dice lo programado.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { comunicaNow } from '@/services/comunica';
import { momentsState, momentsText } from '@/utils/comunica/accompaniment';
import type { PlanStatus } from '@/utils/comunica/accompanimentPlans';
import { madridDay } from '@/utils/comunica/madrid';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export function MomentsBar({
  count,
  goal,
  planned,
}: {
  count: number;
  goal: number;
  planned?: PlanStatus;
}) {
  const t = useComunicaTheme();
  const next = planned
    ? planned === 'due'
      ? t.warningIcon
      : t.plannedFill
    : null;
  return (
    <View
      style={styles.bar}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: goal }, (_, i) => (
        <View
          key={i}
          style={[
            styles.step,
            i < count
              ? { backgroundColor: t.accentFill, borderColor: t.accentFill }
              : i === count && next
                ? { backgroundColor: next, borderColor: next }
                : { borderColor: t.textMuted },
          ]}
        />
      ))}
    </View>
  );
}

/** La barra y la frase. `null` (sin conexión o es quien mira): nada. */
export default function Moments({
  dates,
  goal,
  planned,
}: {
  dates: readonly string[] | null;
  goal: number;
  /** El estado de lo que hay programado, si hay algo. */
  planned?: PlanStatus;
}) {
  if (!dates) return null;
  const s = momentsState(dates, madridDay(comunicaNow()), goal);
  return (
    <View style={styles.wrap}>
      <MomentsBar count={s.count} goal={goal} planned={planned} />
      <NoticeLine text={momentsText(s, goal)} alert={s.behind} />
    </View>
  );
}

/** Una línea de la fila; si hay algo que mirar, con su icono en ámbar. */
export function NoticeLine({ text, alert }: { text: string; alert: boolean }) {
  const t = useComunicaTheme();
  return (
    <View style={styles.notice}>
      {alert ? (
        <IconSymbol
          name="exclamationmark.triangle.fill"
          size={12}
          color={t.warningIcon}
        />
      ) : null}
      <Text
        style={[
          styles.text,
          { color: alert ? t.warningText : t.textSecondary },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, paddingTop: 2 },
  bar: { flexDirection: 'row', gap: 4 },
  step: {
    width: 28,
    height: 6,
    borderRadius: radii.pillFull,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { ...typography.caption, flexShrink: 1 },
});
