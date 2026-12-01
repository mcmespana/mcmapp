import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import colors from '@/constants/colors';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import type { EventAccentColors } from '@/utils/tintInk';
import { h } from '@/utils/haptics';
import { horarioIsLive } from '@/utils/liveActivity/horarioNowNext';
import { liveSurfacesAvailable } from '@/services/liveActivity/surfaces';
import {
  disableHorarioLive,
  enableHorarioLive,
  updateHorarioLiveDays,
  useHorarioLiveOn,
} from '@/services/liveActivity/horarioLive';
import {
  readNoticePermission,
  requestNoticePermission,
} from '@/services/comunica/localNotices';

/**
 * «Ver en la pantalla de bloqueo», en el horario de un evento: lo que toca
 * ahora y lo siguiente, sin abrir la app (Live Activity en iOS, notificación
 * fija en Android). Solo sale mientras el evento tiene algo por delante y donde
 * se puede: Android ya (es una notificación), iOS desde el binario 2.7.
 */
export default function HorarioLiveButton({
  eventId,
  eventName,
  tint,
  days,
  accents,
}: {
  eventId: string;
  eventName: string;
  /** El color del evento (el de verdad, no el ajustado al texto). */
  tint: string;
  days: unknown;
  accents: EventAccentColors;
}) {
  const on = useHorarioLiveOn(eventId);
  // La hora al abrir la pantalla basta para saber si el evento sigue vivo.
  const [openedAt] = useState(() => Date.now());
  const live = horarioIsLive(days, openedAt);

  // Si cambia el horario (el panel movió algo) con el botón puesto, se lleva.
  useEffect(() => {
    if (on) updateHorarioLiveDays(eventId, days);
  }, [on, eventId, days]);

  if (!liveSurfacesAvailable() || (!live && !on)) return null;

  const toggle = async () => {
    if (on) {
      h.remove();
      disableHorarioLive();
      return;
    }
    // En Android es una notificación: hace falta el permiso.
    if (
      Platform.OS === 'android' &&
      (await readNoticePermission()) !== 'granted' &&
      (await requestNoticePermission()) !== 'granted'
    ) {
      h.error();
      return;
    }
    h.add();
    enableHorarioLive({ eventId, eventName, tint, days });
  };

  return (
    <PressableFeedback
      onPress={() => void toggle()}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Ver el horario en la pantalla de bloqueo"
      accessibilityHint="Lo que toca ahora y lo siguiente, sin abrir la app"
      style={[
        styles.pill,
        { backgroundColor: on ? accents.fill : accents.soft },
      ]}
    >
      <MaterialIcons
        name={on ? 'lock-clock' : 'lock-outline'}
        size={18}
        color={on ? colors.white : accents.text}
      />
      <View style={styles.text}>
        <Text
          style={[styles.label, { color: on ? colors.white : accents.text }]}
          numberOfLines={1}
        >
          {on ? 'En tu pantalla de bloqueo' : 'Ver en la pantalla de bloqueo'}
        </Text>
      </View>
      <Text
        style={[styles.action, { color: on ? colors.white : accents.text }]}
      >
        {on ? 'Quitar' : 'Poner'}
      </Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.xl,
  },
  text: { flex: 1 },
  label: { ...typography.subhead, fontWeight: '600' },
  action: { ...typography.footnote, fontWeight: '700' },
});
