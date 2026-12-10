// El despertar del modo Carismochito: al acabar la cuenta atrás, su fondo
// estalla (destello, ondas de choque, la mascota sale disparada hacia la
// cámara) y deja ver la app ya teñida de verde; detrás, la explosión de
// partículas. Va aparte de `CarismochitoOverlay` para que este no pase de
// las 1.000 líneas.

import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { LinearGradient } from 'expo-linear-gradient';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import { CarismoBurst, ShockRing } from '@/components/CarismochitoFx';
import { CarismoColors } from '@/constants/colors';
import { motionEasings } from '@/constants/animations';
import { radii } from '@/constants/uiStyles';

const G_LIGHT = CarismoColors.dark;
const G_DARK = CarismoColors.deep;
/** Igual que el anillo de la cuenta atrás, para que el estallido salga de él. */
const AWAKEN_RING = 230;

/* -------------------------------------------------------------------------- */
/* El despertar: el fondo de la cuenta atrás estalla y deja ver la app verde  */
/* -------------------------------------------------------------------------- */

/** Cuánto dura el estallido hasta dejar la app a la vista. */
const AWAKEN_MS = 760;
/** El destello blanco, más corto: un fogonazo. */
const FLASH_MS = 380;

export function AwakenFlash({ reducedMotion }: { reducedMotion: boolean }) {
  // `k` lleva todo: el fondo se desvanece, la mascota sale disparada hacia la
  // cámara y el destello se abre. Al acabar se desmonta solo.
  const k = useSharedValue(0);
  const flash = useSharedValue(reducedMotion ? 0 : 1);
  const [done, setDone] = useState(false);

  useEffect(() => {
    k.set(
      withTiming(
        1,
        // `inOut`: el fondo aguanta un instante y luego se abre de golpe.
        { duration: AWAKEN_MS, easing: motionEasings.inOut },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(setDone, true);
        },
      ),
    );
    if (!reducedMotion) {
      flash.set(
        withTiming(0, { duration: FLASH_MS, easing: motionEasings.out }),
      );
    }
    return () => {
      cancelAnimation(k);
      cancelAnimation(flash);
    };
  }, [k, flash, reducedMotion]);

  const bgStyle = useAnimatedStyle(() => ({
    opacity: interpolate(k.get(), [0, 0.3, 1], [1, 1, 0]),
  }));
  const mascotStyle = useAnimatedStyle(() => ({
    opacity: interpolate(k.get(), [0, 0.7], [1, 0], 'clamp'),
    transform: [
      { scale: reducedMotion ? 1 : interpolate(k.get(), [0, 1], [1.06, 4.2]) },
    ],
  }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flash.get(),
    transform: [{ scale: interpolate(flash.get(), [1, 0], [0.3, 7]) }],
  }));

  if (done) return null;

  return (
    <View pointerEvents="none" style={styles.modalRoot}>
      <Animated.View style={[StyleSheet.absoluteFill, bgStyle]}>
        <LinearGradient
          colors={[CarismoColors.abyss, G_DARK, CarismoColors.deepEdge]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <View style={styles.haloOuter}>
        <Animated.View style={[styles.flash, flashStyle]} />
      </View>
      {reducedMotion ? null : (
        <>
          <ShockRing size={AWAKEN_RING} to={4} durationMs={AWAKEN_MS} />
          <ShockRing
            size={AWAKEN_RING * 0.7}
            color={G_LIGHT}
            to={5.5}
            durationMs={AWAKEN_MS + 200}
          />
        </>
      )}
      <View style={styles.haloOuter}>
        <Animated.View style={mascotStyle}>
          <CarismochitoMascot size={132} dance={2} />
        </Animated.View>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Celebración: explosión de partículas tras el despertar                     */
/* -------------------------------------------------------------------------- */

/** El estallido sale cuando el fondo ya se abre, no antes. */
const BURST_DELAY_MS = 120;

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
        count={56}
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
  },
  haloOuter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flash: {
    width: 220,
    height: 220,
    borderRadius: radii.pillFull,
    backgroundColor: CarismoColors.onDeep,
  },
  confettiRoot: {
    zIndex: 9600,
    elevation: 58,
  },
});
