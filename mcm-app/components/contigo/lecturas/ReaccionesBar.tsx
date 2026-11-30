import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { warm } from '@/components/contigo/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';
import type { Contadores, Reaccion, RecursoTipoInfo } from '@/utils/recursos';

/**
 * «Me gusta» y «Lo he leído» de una lectura. Grande en la ficha (dos botones
 * con su número) y en pequeño en las listas (solo los números, sin tocar).
 */
export default function ReaccionesBar({
  counts,
  tipo,
  isDark,
  onToggle,
  compact = false,
}: {
  counts: Contadores;
  tipo: RecursoTipoInfo;
  isDark: boolean;
  onToggle?: (kind: Reaccion, on: boolean) => void;
  compact?: boolean;
}) {
  const W = warm(isDark);

  if (compact) {
    if (!counts.gusta && !counts.hecho) return null;
    return (
      <View
        style={styles.compact}
        accessible
        accessibilityLabel={`${counts.gusta} me gusta, ${counts.hecho} lo han ${tipo.hechoParticipio}`}
      >
        {counts.gusta ? (
          <View style={styles.compactItem}>
            <MaterialIcons
              name={counts.mio.gusta ? 'favorite' : 'favorite-border'}
              size={13}
              color={W.fire}
            />
            <Text style={[styles.compactText, { color: W.textSec }]}>
              {counts.gusta}
            </Text>
          </View>
        ) : null}
        {counts.hecho ? (
          <View style={styles.compactItem}>
            <MaterialIcons name="check" size={13} color={W.green} />
            <Text style={[styles.compactText, { color: W.textSec }]}>
              {counts.hecho}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  const button = (
    kind: Reaccion,
    on: boolean,
    n: number,
    label: string,
    iconOn: 'favorite' | 'check-circle',
    iconOff: 'favorite-border' | 'radio-button-unchecked',
    tint: string,
    tintBg: string,
  ) => (
    <PressableFeedback
      onPress={() => {
        if (on) h.remove();
        else h.add();
        onToggle?.(kind, !on);
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${label}. ${n}`}
      style={[
        styles.btn,
        {
          backgroundColor: on ? tintBg : W.bgCard,
          borderColor: on ? tint : W.border,
        },
      ]}
    >
      <MaterialIcons name={on ? iconOn : iconOff} size={20} color={tint} />
      <Text style={[styles.btnText, { color: W.text }]}>{label}</Text>
      {n > 0 ? (
        <Text style={[styles.btnCount, { color: W.textSec }]}>{n}</Text>
      ) : null}
    </PressableFeedback>
  );

  return (
    <View style={styles.row}>
      {button(
        'gusta',
        counts.mio.gusta,
        counts.gusta,
        'Me gusta',
        'favorite',
        'favorite-border',
        W.fire,
        W.accentLight,
      )}
      {button(
        'hecho',
        counts.mio.hecho,
        counts.hecho,
        tipo.hecho,
        'check-circle',
        'radio-button-unchecked',
        W.green,
        W.greenLight,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: radii.xl,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  btnText: { ...typography.subhead, fontWeight: '600' },
  btnCount: { ...typography.subhead, fontVariant: ['tabular-nums'] },
  compact: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  compactItem: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  compactText: { ...typography.micro, fontWeight: '600' },
});
