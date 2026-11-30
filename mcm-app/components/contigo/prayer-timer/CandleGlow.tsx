import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { PRAYER_NIGHT } from '@/components/contigo/theme';
import { durations, reaEasings } from '@/constants/animations';

/**
 * La luz del rato de oración: un resplandor dorado que se apaga hacia los
 * bordes, como una vela en una capilla a oscuras (degradado radial, no
 * discos). Respira despacio —5 s de ida y 5 de vuelta, `durations.breath`— y
 * se queda quieta en pausa o con «reducir movimiento».
 *
 * Solo transform y opacidad: lo anima el hilo de UI.
 */
export default function CandleGlow({
  size,
  breathing,
}: {
  size: number;
  breathing: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const breath = useSharedValue(0.5);
  const animate = breathing && !reducedMotion;

  useEffect(() => {
    if (!animate) {
      cancelAnimation(breath);
      breath.set(withTiming(0.5, { duration: durations.slow }));
      return;
    }
    breath.set(0);
    breath.set(
      withRepeat(
        withTiming(1, { duration: durations.breath, easing: reaEasings.cubic }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(breath);
  }, [animate, breath]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.86 + breath.get() * 0.18 }],
    opacity: 0.7 + breath.get() * 0.3,
  }));

  const r = size / 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.root, { width: size, height: size }, style]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="candle" cx="50%" cy="50%" r="50%">
            <Stop
              offset="0"
              stopColor={PRAYER_NIGHT.accent}
              stopOpacity={0.34}
            />
            <Stop
              offset="0.35"
              stopColor={PRAYER_NIGHT.accent}
              stopOpacity={0.16}
            />
            <Stop
              offset="0.7"
              stopColor={PRAYER_NIGHT.accent}
              stopOpacity={0.05}
            />
            <Stop offset="1" stopColor={PRAYER_NIGHT.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill="url(#candle)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute' },
});
