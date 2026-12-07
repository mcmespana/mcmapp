// La tarjeta de un evento en «Eventos» (plan 13, `sticpa_events_cards`): cápsula con el inicio (apagada si es de otro día pasado, nunca aquí),
// nombre, fechas en palabras, lugar y plazo, un chip y, al pie, UNA acción compacta si lleva a otro sitio. Tocar la tarjeta abre la ficha.
// La acción es un botón pequeño con el acento, no el principal a lo ancho: con cinco tarjetas serían cinco degradados (FAM-a13).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import typography from '@/constants/typography';
import type { EventCard as EventCardData } from '@/services/comunica/contract';
import {
  cardAction,
  cardChip,
  cardPlazo,
  isPast,
  type CardAction,
} from '@/utils/comunica/activityList';
import { dateRangeText } from '@/utils/comunica/recordDates';
import { h } from '@/utils/haptics';
import { radii } from '@/constants/uiStyles';
import CardSurface from '../comun/CardSurface';
import DateCapsule from '../comun/DateCapsule';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export default function EventCard({
  event,
  today,
  onOpen,
  onAction,
}: {
  event: EventCardData;
  today: string;
  onOpen: () => void;
  onAction: (action: CardAction) => void;
}) {
  const t = useComunicaTheme();
  const chip = cardChip(event, today);
  const plazo = cardPlazo(event, today);
  const action = cardAction(event, today);
  const dates = dateRangeText(event.startDate, event.endDate);
  const lines = [dates, event.place, plazo].filter(Boolean) as string[];
  const label = [chip?.label, event.name, ...lines].filter(Boolean).join(', ');
  // El botón de la acción va AL LADO del cuerpo que abre la actividad, no
  // dentro (un botón dentro de otro: HTML inválido en web y, en el móvil, el
  // lector de pantalla no llega al de dentro; pasada Emil, tanda 4).
  return (
    <CardSurface clip style={styles.card}>
      <PressableFeedback
        onPress={() => {
          h.tap();
          onOpen();
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Abre la actividad"
        style={[styles.body, action && styles.bodyWithAction]}
      >
        <View style={styles.top}>
          <View style={styles.main}>
            {chip ? <StatusChip label={chip.label} tone={chip.tone} /> : null}
            <Text style={[styles.title, { color: t.text }]} numberOfLines={3}>
              {event.name}
            </Text>
            {/* Un trozo de la información: de qué va, sin tener que entrar (01/12/2026). */}
            {event.excerpt ? (
              <Text
                style={[styles.excerpt, { color: t.textSecondary }]}
                numberOfLines={2}
              >
                {event.excerpt}
              </Text>
            ) : null}
            {lines.map((l) => (
              <Text
                key={l}
                style={[styles.line, { color: t.textSecondary }]}
                numberOfLines={2}
              >
                {l}
              </Text>
            ))}
          </View>
          {event.startDate ? (
            <DateCapsule
              day={event.startDate}
              tone={isPast(event, today) ? 'neutral' : 'brand'}
            />
          ) : null}
        </View>
      </PressableFeedback>
      {action ? (
        <View style={styles.footer}>
          <PressableFeedback
            onPress={() => {
              h.tap();
              onAction(action);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${action.label}: ${event.name}`}
            style={[styles.action, { backgroundColor: t.accentFill }]}
          >
            <Text style={[styles.actionLabel, { color: t.onAccent }]}>
              {action.label}
            </Text>
          </PressableFeedback>
        </View>
      ) : null}
    </CardSurface>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'stretch' },
  body: { padding: 16 },
  bodyWithAction: { paddingBottom: 12 },
  footer: { paddingHorizontal: 16, paddingBottom: 16 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  main: { flex: 1, gap: 6 },
  title: { ...typography.title },
  line: { ...typography.subhead },
  excerpt: { ...typography.subhead },
  action: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { ...typography.button },
});
