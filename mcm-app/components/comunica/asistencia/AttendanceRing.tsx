// El anillo de asistencia: lo que ha venido, en el verde de «Vino», y dentro el «80 %». Es un dibujo de lo que ya dice la frase de al lado, así que el
// lector de pantalla no lo lee.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import typography from '@/constants/typography';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import {
  ringText,
  type EventAttendance,
} from '@/utils/comunica/familyAttendance';
import { MARK_FILL } from '../comun/theme';
import { useComunicaTheme } from '../comun/useComunicaTheme';

const SIZES = {
  small: { side: 64, stroke: 6, text: typography.button },
  large: { side: 128, stroke: 12, text: typography.h1 },
} as const;

export default function AttendanceRing({
  data,
  size,
}: {
  data: Pick<EventAttendance, 'came' | 'counted' | 'percent'>;
  size: keyof typeof SIZES;
}) {
  const t = useComunicaTheme();
  const { side, stroke, text } = SIZES[size];
  const r = (side - stroke) / 2;
  const length = 2 * Math.PI * r;
  const ratio = data.counted > 0 ? data.came / data.counted : 0;
  const circle = {
    cx: side / 2,
    cy: side / 2,
    r,
    strokeWidth: stroke,
    fill: 'none',
  };
  return (
    <View
      style={[styles.box, { width: side, height: side }]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={side} height={side} style={StyleSheet.absoluteFill}>
        <Circle {...circle} stroke={t.disabledFill} />
        {ratio > 0 ? (
          <Circle
            {...circle}
            stroke={MARK_FILL.yes}
            strokeLinecap={ratio < 1 ? 'round' : 'butt'}
            strokeDasharray={[length * ratio, length]}
            transform={`rotate(-90 ${side / 2} ${side / 2})`}
          />
        ) : null}
      </Svg>
      <Text
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          text,
          styles.text,
          { color: t.text, maxWidth: side - stroke * 3 },
        ]}
      >
        {ringText(data)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
