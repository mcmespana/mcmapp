// El resultado de un pago con tarjeta (plan 15, regla 11), en la misma pantalla «Pagar»: icono grande, título, texto y dos botones. Sin confeti: es dinero,
// no un logro. Los textos salen de `cardAttempt.ts` (`resultCopy`).
//
// Pagado sí merece un gesto (pasada Emil, `emil-design-eng`): el ✓ entra con
// un rebote corto y suelta UNA onda que se apaga, la misma firma de «hecho»
// que el final del temporizador de Contigo. Nada con «reducir movimiento», ni
// en los resultados de espera o de error.

import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { durations, motionEasings, springs } from '@/constants/animations';
import { radii } from '@/constants/uiStyles';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import type { ResultCopy } from '@/utils/comunica/cardAttempt';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import { useComunicaTheme } from '../comun/useComunicaTheme';

const ICON = 64;
/** Desde qué tamaño rebota el ✓. */
const POP_FROM = 0.6;
/** Cuánto crece la onda (sobre su tamaño) y con qué opacidad sale. */
const RIPPLE_GROW = 0.8;
const RIPPLE_OPACITY = 0.5;

export default function PaymentResult({
  copy,
  onPrimary,
  onSecondary,
}: {
  copy: ResultCopy;
  onPrimary: () => void;
  onSecondary: () => void;
}) {
  const t = useComunicaTheme();
  const icon =
    copy.tone === 'success'
      ? 'checkmark.circle.fill'
      : copy.tone === 'wait'
        ? 'clock'
        : 'xmark.circle.fill';
  const color =
    copy.tone === 'success'
      ? t.accentText
      : copy.tone === 'wait'
        ? t.textSecondary
        : t.dangerText;
  const reducedMotion = useReducedMotion();
  const celebrate = copy.tone === 'success' && !reducedMotion;
  const pop = useSharedValue(celebrate ? POP_FROM : 1);
  const ripple = useSharedValue(celebrate ? 0 : 1);
  useEffect(() => {
    if (!celebrate) return;
    pop.set(withSpring(1, springs.pop));
    ripple.set(
      withTiming(1, { duration: durations.hero, easing: motionEasings.out }),
    );
  }, [celebrate, pop, ripple]);
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.get() }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + RIPPLE_GROW * ripple.get() }],
    opacity: RIPPLE_OPACITY * (1 - ripple.get()),
  }));
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={styles.iconWrap}>
        {celebrate ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.ripple, { borderColor: color }, rippleStyle]}
          />
        ) : null}
        <Animated.View style={iconStyle}>
          <IconSymbol name={icon} size={ICON} color={color} />
        </Animated.View>
      </View>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: t.text }]}
      >
        {copy.title}
      </Text>
      {copy.body ? (
        <Text style={[styles.body, { color: t.textSecondary }]}>
          {copy.body}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        <AreaPrimaryButton label={copy.primary} onPress={onPrimary} haptic />
        {copy.secondary ? (
          <PressableFeedback
            onPress={onSecondary}
            accessibilityRole="button"
            accessibilityLabel={copy.secondary}
            style={styles.secondary}
          >
            <Text style={[styles.secondaryLabel, { color: t.accentText }]}>
              {copy.secondary}
            </Text>
          </PressableFeedback>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 12, paddingVertical: 32 },
  iconWrap: {
    width: ICON,
    height: ICON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.pillFull,
    borderWidth: 2,
  },
  title: { ...typography.h2, textAlign: 'center' },
  body: { ...typography.body, textAlign: 'center' },
  buttons: { alignSelf: 'stretch', gap: 8, marginTop: 16 },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryLabel: { ...typography.button },
});
