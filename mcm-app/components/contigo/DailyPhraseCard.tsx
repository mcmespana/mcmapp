import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { warm } from '@/components/contigo/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import type { DailyPhrase } from '@/utils/dailyPhrase';

/**
 * La frase del día, arriba en Contigo: una cita corta en letra de lectura
 * (serif, cursiva), con su fuente debajo. Si es del evangelio, al tocarla se
 * abre el evangelio de hoy.
 */
export default function DailyPhraseCard({
  phrase,
  isDark,
  onPress,
}: {
  phrase: DailyPhrase;
  isDark: boolean;
  onPress?: () => void;
}) {
  const W = warm(isDark);
  const kicker =
    phrase.kind === 'evangelio' ? 'Palabra para hoy' : 'Frase para hoy';
  const body = (
    <>
      <Text style={[styles.kicker, { color: W.accentText }]}>{kicker}</Text>
      <Text style={[styles.quoteMark, { color: W.accentMid }]}>“</Text>
      <Text style={[styles.text, { color: W.text }]}>{phrase.text}</Text>
      <Text style={[styles.source, { color: W.textSec }]}>{phrase.source}</Text>
    </>
  );
  const a11y = `${kicker}: ${phrase.text}. ${phrase.source}`;

  return onPress ? (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="Abre el evangelio de hoy"
      style={styles.wrap}
    >
      {body}
    </PressableFeedback>
  ) : (
    <View style={styles.wrap} accessible accessibilityLabel={a11y}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  // Sin tarjeta: la frase va sobre el fondo cálido, como un epígrafe. Así no
  // compite con la tarjeta del día que va justo debajo.
  wrap: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radii.xl,
  },
  kicker: { ...typography.sectionLabel },
  // Una comilla grande y tenue, de adorno: el epígrafe se reconoce de lejos.
  quoteMark: {
    ...typography.display,
    ...typography.serif,
    fontWeight: '400',
    letterSpacing: 0,
    lineHeight: 64,
    marginTop: spacing.xs,
    marginBottom: -spacing.lg,
  },
  text: {
    ...typography.h3,
    ...typography.serif,
    fontWeight: '400',
    fontStyle: 'italic',
    lineHeight: 26,
  },
  source: { ...typography.caption, marginTop: spacing.sm },
});
