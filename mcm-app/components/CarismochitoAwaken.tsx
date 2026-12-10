// El despertar del modo Carismochito, en estilo cómic: al acabar la cuenta
// atrás, ¡ZAS! — una estrella de golpe enorme revienta en el centro,
// Carismochito pega un salto y la viñeta entera sale volando hacia arriba,
// girada, como una página arrancada, dejando ver la app ya verde. Detrás, el
// confeti de tinta. Va aparte de `CarismochitoOverlay` para que este no pase
// de las 1.000 líneas.

import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import { CarismoBurst } from '@/components/CarismochitoFx';
import {
  ComicLettering,
  ComicStar,
  Halftone,
  SpeedLines,
} from '@/components/CarismochitoComic';
import colors, { CarismoColors } from '@/constants/colors';
import { motionEasings, springs } from '@/constants/animations';

/** Cuánto se queda el «¡ZAS!» en pantalla antes de arrancar la página. */
const HOLD_MS = 420;
/** La página saliendo volando. */
const TEAR_MS = 460;
const STAR_SIZE = 300;

export function AwakenFlash({ reducedMotion }: { reducedMotion: boolean }) {
  const { height } = useWindowDimensions();
  const pow = useSharedValue(0);
  const tear = useSharedValue(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    pow.set(withSpring(1, springs.pop));
    const t = setTimeout(() => {
      tear.set(
        withTiming(
          1,
          { duration: TEAR_MS, easing: motionEasings.inOut },
          (finished) => {
            'worklet';
            if (finished) scheduleOnRN(setDone, true);
          },
        ),
      );
    }, HOLD_MS);
    return () => {
      clearTimeout(t);
      cancelAnimation(pow);
      cancelAnimation(tear);
    };
  }, [pow, tear]);

  const pageStyle = useAnimatedStyle(() =>
    reducedMotion
      ? { opacity: 1 - tear.get() }
      : {
          transform: [
            { translateY: -height * 1.15 * tear.get() },
            { rotate: `${-9 * tear.get()}deg` },
          ],
        },
  );
  const starStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(pow.get(), [0, 1], [0.1, 1]) },
      { rotate: `${interpolate(pow.get(), [0, 1], [-30, -6])}deg` },
    ],
  }));
  const mascotStyle = useAnimatedStyle(() => ({
    transform: [
      // Salta hacia arriba al despertar.
      { translateY: interpolate(pow.get(), [0, 1], [40, -70]) },
      { scale: interpolate(pow.get(), [0, 1], [0.8, 1.1]) },
    ],
  }));

  if (done) return null;

  return (
    <View pointerEvents="none" style={styles.modalRoot}>
      <Animated.View style={[StyleSheet.absoluteFill, pageStyle]}>
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: CarismoColors.light },
          ]}
        />
        <Halftone opacity={0.14} />
        <SpeedLines still={reducedMotion} />
        <View style={styles.center}>
          <Animated.View style={starStyle}>
            <ComicStar size={STAR_SIZE} spikes={16} seed={7}>
              <ComicLettering text="¡ZAS!" size={72} fill={colors.accent} />
            </ComicStar>
          </Animated.View>
        </View>
        <View style={styles.center}>
          <Animated.View style={[styles.mascot, mascotStyle]}>
            <CarismochitoMascot size={140} dance={2} />
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Celebración: confeti de tinta tras el despertar                            */
/* -------------------------------------------------------------------------- */

/** El confeti sale cuando la página ya se va, no antes. */
const BURST_DELAY_MS = HOLD_MS + 80;

export function CelebrationBurst() {
  const { height } = useWindowDimensions();
  const [phase, setPhase] = useState<'wait' | 'go' | 'done'>('wait');

  useEffect(() => {
    const t = setTimeout(() => setPhase('go'), BURST_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  if (phase !== 'go') return null;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.confettiRoot]}
    >
      <CarismoBurst
        count={48}
        power={height * 1.15}
        durationMs={2200}
        onDone={() => setPhase('done')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 9998,
    elevation: 80,
    overflow: 'hidden',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascot: {
    marginTop: STAR_SIZE * 0.55,
  },
  confettiRoot: {
    zIndex: 9600,
    elevation: 58,
  },
});
