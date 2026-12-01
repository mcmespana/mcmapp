import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';

import colors from '@/constants/colors';
import type { EventConfig } from '@/constants/events';
import { useEventEvaluation } from '@/hooks/useEventEvaluation';
import { readableOn } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import { styles } from '@/components/home/homeStyles';

/**
 * Relleno del CTA: el rojo MIC oscurecido lo justo para que el texto BLANCO
 * de encima llegue a 4,5:1 (blanco sobre `accent` da 3,6:1).
 */
const EVAL_ACCENT_FILL = readableOn(colors.accent, colors.white);

/**
 * CTA «Evalúa …» de la pantalla principal para UN evento. Se pinta solo si
 * su evaluación lo pide (`useEventEvaluation`: abierta, `showIn.home` del
 * panel, campanita del evento y aún sin hacer). NO mira si el evento está
 * archivado: al acabar un encuentro se archiva y es justo cuando toca pedir
 * la evaluación.
 */
export default function EventEvaluationCta({
  event,
  large,
  onOpen,
}: {
  event: EventConfig;
  /** Letra del sistema grande: botón debajo del texto y sin icono. */
  large: boolean;
  onOpen: (eventId: string) => void;
}) {
  const { config, showOnHome } = useEventEvaluation(event);
  if (!showOnHome) return null;

  const title = config.title || `Evalúa ${event.title}`;
  return (
    <TouchableOpacity
      style={[
        styles.evalCta,
        { backgroundColor: EVAL_ACCENT_FILL },
        large && styles.evalCtaLarge,
      ]}
      onPress={() => {
        h.tap();
        onOpen(event.id);
      }}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`${title}. Evaluar ahora`}
    >
      {!large && (
        <View style={styles.evalCtaIcon}>
          <MaterialIcons name="star-rate" size={26} color={colors.white} />
        </View>
      )}
      <View style={large ? undefined : styles.evalCtaTextWrap}>
        <Text style={styles.evalCtaTitle} numberOfLines={large ? undefined : 1}>
          {title}
        </Text>
        <Text style={styles.evalCtaBody} numberOfLines={large ? undefined : 2}>
          ¿Qué tal ha ido? Tu opinión nos ayuda. Son solo 2 minutos.
        </Text>
      </View>
      <View style={styles.evalCtaBtn}>
        <Text style={[styles.evalCtaBtnText, { color: EVAL_ACCENT_FILL }]}>
          Evaluar
        </Text>
        <MaterialIcons
          name="arrow-forward"
          size={15}
          color={EVAL_ACCENT_FILL}
        />
      </View>
    </TouchableOpacity>
  );
}
