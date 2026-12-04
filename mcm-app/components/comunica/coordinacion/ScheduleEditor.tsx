// components/comunica/coordinacion/ScheduleEditor.tsx
//
// Editar un horario de la tarde (la sesión del sábado): los momentos con su
// hora y desde qué hora sale «en directo» en la pantalla de bloqueo de los
// monitores. La hora se escribe como se quiera («16», «1625», «16.25») y se
// pone bien al salir del campo. Más o menos partes: «Añadir un momento» y el
// botón de quitar de cada fila. El orden lo pone la hora.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import AppTextField from '@/components/ui/AppTextField';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import {
  PLAN_ITEMS_MAX,
  type ScheduleBody,
} from '@/services/comunica/contract';
import { h } from '@/utils/haptics';
import { isClock, parseClock } from '@/utils/comunica/sessionPlans';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export default function ScheduleEditor({
  value,
  onChange,
}: {
  value: ScheduleBody;
  onChange: (next: ScheduleBody) => void;
}) {
  const t = useComunicaTheme();
  const setItem = (i: number, patch: Partial<ScheduleBody['items'][number]>) =>
    onChange({
      ...value,
      items: value.items.map((x, j) => (j === i ? { ...x, ...patch } : x)),
    });
  const fixClock = (raw: string) => parseClock(raw) ?? raw;
  /** Al salir de una hora: se arregla y la fila se va a su sitio. */
  const settleClock = (i: number) =>
    onChange({
      ...value,
      items: value.items
        .map((x, j) => (j === i ? { ...x, at: fixClock(x.at) } : x))
        .sort((a, b) => a.at.localeCompare(b.at)),
    });

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: t.text }]}>
          En la pantalla de bloqueo desde
        </Text>
        <AppTextField
          value={value.liveFrom}
          onChangeText={(v) => onChange({ ...value, liveFrom: v })}
          onBlur={() =>
            onChange({ ...value, liveFrom: fixClock(value.liveFrom) })
          }
          keyboardType="numbers-and-punctuation"
          accessibilityLabel="Hora desde la que sale en directo"
          accentColor={t.accentText}
          error={!isClock(value.liveFrom)}
          style={styles.clock}
        />
      </View>
      {value.items.map((item, i) => (
        <View key={i} style={styles.row}>
          <AppTextField
            value={item.at}
            onChangeText={(v) => setItem(i, { at: v })}
            onBlur={() => settleClock(i)}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel={`Hora del momento ${i + 1}`}
            accentColor={t.accentText}
            error={!isClock(item.at)}
            style={styles.clock}
          />
          <AppTextField
            value={item.label}
            onChangeText={(v) => setItem(i, { label: v })}
            maxLength={40}
            placeholder="Qué toca"
            accessibilityLabel={`Qué toca en el momento ${i + 1}`}
            accentColor={t.accentText}
            error={!item.label.trim()}
            style={styles.text}
          />
          <PressableFeedback
            onPress={() => {
              h.remove();
              onChange({
                ...value,
                items: value.items.filter((_, j) => j !== i),
              });
            }}
            isDisabled={value.items.length <= 1}
            accessibilityRole="button"
            accessibilityLabel={`Quitar «${item.label || item.at}»`}
            style={styles.icon}
          >
            <IconSymbol
              name="minus.circle"
              size={22}
              color={value.items.length <= 1 ? t.textMuted : t.dangerText}
            />
          </PressableFeedback>
        </View>
      ))}
      {value.items.length < PLAN_ITEMS_MAX ? (
        <PressableFeedback
          onPress={() => {
            h.add();
            const last = value.items.at(-1)?.at ?? '16:00';
            onChange({
              ...value,
              items: [...value.items, { at: last, label: '' }],
            });
          }}
          accessibilityRole="button"
          style={styles.add}
        >
          <IconSymbol name="plus.circle" size={20} color={t.accentText} />
          <Text style={[styles.addText, { color: t.accentText }]}>
            Añadir un momento
          </Text>
        </PressableFeedback>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { ...typography.body, flex: 1 },
  // Cabe «16:25» con la letra grande.
  clock: { width: 84, textAlign: 'center' },
  text: { flex: 1 },
  icon: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  addText: { ...typography.button },
});
