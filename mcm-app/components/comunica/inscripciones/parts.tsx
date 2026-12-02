// Las piezas del alta corta y de modificar (plan 14): un grupo de opciones con papel de radio, las preguntas abiertas y los comentarios.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { TEXT_ANSWER_MAX } from '@/services/comunica/contract';
import { h } from '@/utils/haptics';
import CardSurface from '../comun/CardSurface';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { FieldHint, TextFormField } from '../comun/form/FormField';

type IconName = React.ComponentProps<typeof IconSymbol>['name'];

export interface Choice<V extends string | number> {
  value: V;
  label: string;
  icon?: IconName;
  note?: string;
}

/** Un grupo de opciones obligatorio: cada una es una fila entera pulsable con `accessibilityRole="radio"`. */
export function ChoiceGroup<V extends string | number>({
  title,
  options,
  value,
  onChange,
  error,
  showTitle = true,
}: {
  title: string;
  /** `false` cuando una sección ya lleva el mismo título encima (no se repite; el lector de pantalla sigue leyéndolo). */
  showTitle?: boolean;
  options: readonly Choice<V>[];
  value: V | null | undefined;
  onChange: (v: V) => void;
  error?: string;
}) {
  const t = useComunicaTheme();
  return (
    <View style={styles.group}>
      {showTitle ? (
        <Text
          accessibilityRole="header"
          style={[styles.groupTitle, { color: t.text }]}
        >
          {title}
        </Text>
      ) : null}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={title}
        style={styles.options}
      >
        {options.map((o) => {
          const on = o.value === value;
          return (
            <PressableFeedback
              key={String(o.value)}
              onPress={() => {
                h.select();
                onChange(o.value);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.note ? `${o.label}. ${o.note}` : o.label}
            >
              <CardSurface
                background={on ? t.backgroundSunken : undefined}
                style={[
                  styles.option,
                  {
                    borderColor: on ? t.accentFill : t.cardBorder,
                    borderWidth: on ? 1.5 : 1,
                  },
                ]}
              >
                {o.icon ? (
                  <IconSymbol name={o.icon} size={20} color={t.textSecondary} />
                ) : null}
                <View style={styles.optionText}>
                  <Text style={[styles.optionLabel, { color: t.text }]}>
                    {o.label}
                  </Text>
                  {o.note ? (
                    <Text
                      style={[styles.optionNote, { color: t.textSecondary }]}
                    >
                      {o.note}
                    </Text>
                  ) : null}
                </View>
                <IconSymbol
                  name={on ? 'checkmark.circle.fill' : 'circle'}
                  size={22}
                  color={on ? t.accentFill : t.textSecondary}
                />
              </CardSurface>
            </PressableFeedback>
          );
        })}
      </View>
      <FieldHint error={error} />
    </View>
  );
}

/**
 * COMENTARIOS (01/12/2026): un solo cuadro en lugar de «Necesidades especiales: sí/no» + su descripción (había que decir «sí» para poder
 * escribir). Va a los mismos campos del CRM: el «sí» se pone solo si hay texto (`commentsToSpecialNeeds`).
 */
export function CommentsField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <TextFormField
      label="Comentarios, necesidades, avisos…"
      value={value}
      onChangeText={onChange}
      placeholder="Alergias, medicación, si llegáis tarde… (opcional)"
      multiline
      maxLength={TEXT_ANSWER_MAX}
    />
  );
}

/** Una pregunta ABIERTA del evento: respuesta libre y opcional. */
export function TextQuestionField({
  prompt,
  value,
  onChange,
}: {
  prompt: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <TextFormField
      label={prompt}
      value={value}
      onChangeText={onChange}
      placeholder="Opcional"
      multiline
      maxLength={TEXT_ANSWER_MAX}
    />
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  groupTitle: { ...typography.title },
  options: { gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  optionText: { flex: 1 },
  optionLabel: { ...typography.body },
  optionNote: { ...typography.caption },
});
