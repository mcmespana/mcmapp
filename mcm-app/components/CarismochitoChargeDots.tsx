import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import { CarismoColors } from '@/constants/colors';
import { durations, motionEasings, springs } from '@/constants/animations';
import { radii } from '@/constants/uiStyles';

/*
 * El medidor de carga del modo: cada sacudida enciende un segmento con un
 * fogonazo, la cápsula da un respingo y la mascota de la izquierda se
 * despierta un poco más. Al llenarse, arranca la cuenta atrás.
 */

const SEG_W = 22;
const SEG_H = 8;
const SEG_GAP = 5;
const G_GLOW = CarismoColors.glow;
const G_DIM = 'rgba(90, 224, 138, 0.18)';
/** Respingo de la cápsula en cada sacudida (medio golpe). */
const KICK_MS = 70;

function Segment({ filled }: { filled: boolean }) {
  const on = useSharedValue(filled ? 1 : 0);
  const flash = useSharedValue(0);

  useEffect(() => {
    if (filled) {
      on.set(withTiming(1, { duration: durations.quick }));
      // Fogonazo: se hincha y se apaga, como una chispa al encenderse.
      flash.set(1);
      flash.set(
        withTiming(0, { duration: durations.slow, easing: motionEasings.out }),
      );
    } else {
      on.set(withTiming(0, { duration: durations.base }));
    }
  }, [filled, on, flash]);

  const fillStyle = useAnimatedStyle(() => ({
    opacity: on.get(),
    transform: [{ scaleX: interpolate(on.get(), [0, 1], [0.2, 1]) }],
  }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flash.get() * 0.9,
    transform: [{ scale: 1 + 1.4 * flash.get() }],
  }));

  return (
    <View style={styles.seg}>
      <Animated.View style={[styles.segFlash, flashStyle]} />
      <Animated.View style={[styles.segFill, fillStyle]} />
    </View>
  );
}

export default function CarismochitoChargeDots({
  count,
  total,
}: {
  count: number;
  total: number;
}) {
  // El medidor se dibuja sobre la barra de pestañas flotante.
  const tabBarClearance = useTabBarClearance();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(0);
  const kick = useSharedValue(0);
  const charge = useSharedValue(0);

  useEffect(() => {
    enter.set(withSpring(1, springs.snap));
  }, [enter]);

  useEffect(() => {
    charge.set(
      withTiming(count / total, {
        duration: durations.base,
        easing: motionEasings.out,
      }),
    );
    if (reducedMotion) return;
    // Un respingo de lado a lado, más fuerte cuanto más cargado.
    kick.set(
      withSequence(
        withTiming(1, { duration: KICK_MS }),
        withTiming(-1, { duration: KICK_MS }),
        withTiming(0, { duration: KICK_MS }),
      ),
    );
  }, [count, total, charge, kick, reducedMotion]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [
      { translateY: interpolate(enter.get(), [0, 1], [24, 0]) },
      { translateX: kick.get() * (2 + 4 * charge.get()) },
      { scale: 1 + 0.04 * charge.get() },
    ],
  }));
  const mascotStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${kick.get() * 12}deg` },
      { scale: 0.8 + 0.35 * charge.get() },
    ],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.15 + 0.6 * charge.get(),
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.root, { bottom: tabBarClearance + 8 }]}
    >
      <Animated.View style={[styles.pill, rootStyle]}>
        <Animated.View style={[styles.pillGlow, glowStyle]} />
        <Animated.View style={mascotStyle}>
          <CarismochitoMascot size={26} />
        </Animated.View>
        <View style={styles.row}>
          {Array.from({ length: total }).map((_, i) => (
            <Segment key={i} filled={i < count} />
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9400,
    elevation: 55,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(6, 33, 15, 0.82)',
    paddingLeft: 8,
    paddingRight: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(90, 224, 138, 0.35)',
  },
  pillGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: G_GLOW,
  },
  row: {
    flexDirection: 'row',
    gap: SEG_GAP,
  },
  seg: {
    width: SEG_W,
    height: SEG_H,
    borderRadius: SEG_H / 2,
    backgroundColor: G_DIM,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segFill: {
    ...StyleSheet.absoluteFill,
    borderRadius: SEG_H / 2,
    backgroundColor: G_GLOW,
  },
  segFlash: {
    position: 'absolute',
    width: SEG_W,
    height: SEG_H,
    borderRadius: SEG_H / 2,
    backgroundColor: CarismoColors.onDeep,
  },
});
