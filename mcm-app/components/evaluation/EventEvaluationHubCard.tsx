/**
 * La evaluación en la página del evento (hub), debajo del héroe.
 *
 * · Abierta y sin hacer → aviso destacado con el color del evento y «Evaluar».
 * · Ya hecha            → una fila tranquila: «Evaluación enviada ✓».
 * · Cerrada sin hacer   → nada.
 *
 * El panel puede quitarla de aquí (`showIn.event: false` o `hidden` en el
 * nodo). La decisión es `eventEvaluationPlacement` (constants/evaluation.ts).
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';

import colors, { themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii, shadows } from '@/constants/uiStyles';
import type { EventConfig } from '@/constants/events';
import { useEventEvaluation } from '@/hooks/useEventEvaluation';
import { eventAccentColors } from '@/utils/tintInk';
import { h } from '@/utils/haptics';

interface Props {
  event: EventConfig;
  isDark: boolean;
  /** Abre la evaluación del evento. */
  onOpen: () => void;
}

export default function EventEvaluationHubCard({
  event,
  isDark,
  onOpen,
}: Props) {
  const { config, eventCard } = useEventEvaluation(event);
  if (!eventCard) return null;

  const theme = themeColors(isDark);
  const accent = eventAccentColors(
    config.accentColor || event.tintColor,
    theme.background,
  );
  const title = config.title || 'Evalúa la actividad';

  if (eventCard === 'done') {
    return (
      <View
        style={[styles.doneRow, { backgroundColor: theme.card }]}
        accessible
        accessibilityLabel={`${title}: ya la has hecho. Gracias.`}
      >
        <View style={[styles.doneIcon, { backgroundColor: accent.soft }]}>
          <MaterialIcons name="check-circle" size={22} color={accent.text} />
        </View>
        <View style={styles.textWrap}>
          <Text style={[styles.doneTitle, { color: theme.text }]}>
            Evaluación enviada
          </Text>
          <Text style={[styles.doneBody, { color: theme.textSecondary }]}>
            Gracias por contarnos qué tal fue.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <PressableFeedback
      style={[styles.cta, { backgroundColor: accent.fill }]}
      onPress={() => {
        h.tap();
        onOpen();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}. Evaluar ahora`}
    >
      <PressableFeedback.Highlight />
      <View style={styles.ctaIcon}>
        <MaterialIcons name="star-rate" size={26} color={colors.white} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.ctaTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.ctaBody}>¿Qué tal ha ido? Son solo 2 minutos.</Text>
      </View>
      <View style={styles.ctaBtn}>
        <Text style={[styles.ctaBtnText, { color: accent.fill }]}>Evaluar</Text>
        <MaterialIcons name="arrow-forward" size={15} color={accent.fill} />
      </View>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  cta: {
    width: '100%',
    maxWidth: 1100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.xl,
    overflow: 'hidden',
    ...shadows.raised,
  },
  ctaIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  textWrap: { flex: 1 },
  ctaTitle: {
    ...typography.button,
    fontWeight: '800',
    color: colors.white,
  },
  ctaBody: {
    ...typography.footnote,
    marginTop: 2,
    color: colors.white,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.white,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm + spacing.xs,
    borderRadius: radii.xl,
  },
  ctaBtnText: { ...typography.caption, fontWeight: '800' },
  doneRow: {
    width: '100%',
    maxWidth: 1100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm + spacing.xs,
    borderRadius: radii.lg,
    ...shadows.card,
  },
  doneIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: { ...typography.subhead, fontWeight: '700' },
  doneBody: { ...typography.footnote, marginTop: 1 },
});
