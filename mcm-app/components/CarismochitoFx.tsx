// Efectos del modo Carismochito: explosión de partículas, ondas de choque y
// rayos de luz.
//
// Todo corre en el hilo de UI con Reanimated y con UN solo valor animado por
// efecto: cada partícula deriva su posición de ese progreso (tiro parabólico),
// así que no hay temporizadores de JS ni un `Animated` por pieza como en
// `react-native-confetti-cannon`, que movía 180 piezas desde el hilo de JS y se
// notaba en móviles modestos. Solo transform y opacity: nada recalcula layout.
//
// Con «Reducir movimiento» activado, quien llama no pinta estos efectos (o los
// pinta mínimos): ver `useReducedMotion` en `CarismochitoOverlay`.

import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import colors, { CarismoColors } from '@/constants/colors';

/** Paleta festiva: verdes protagonistas y toques de marca. */
export const BURST_COLORS = [
  CarismoColors.light,
  CarismoColors.glow,
  CarismoColors.dark,
  CarismoColors.leaf,
  colors.green,
  colors.yellow,
  colors.info,
  colors.accent,
];

/* -------------------------------------------------------------------------- */
/* Explosión de partículas                                                    */
/* -------------------------------------------------------------------------- */

type Particle = {
  vx: number;
  vy: number;
  spin: number;
  color: string;
  w: number;
  h: number;
  round: boolean;
};

/** Gravedad de las partículas, en px/s². */
const GRAVITY = 1500;

function makeParticles(
  count: number,
  power: number,
  palette: readonly string[],
): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    // Repartidas en abanico, sesgadas hacia arriba para que suban y caigan.
    const angle =
      (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5 - Math.PI / 2;
    const speed = power * (0.45 + Math.random() * 0.55);
    const round = Math.random() < 0.35;
    const size = 8 + Math.random() * 7;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - power * 0.35,
      spin: (Math.random() - 0.5) * 1440,
      color: palette[i % palette.length],
      w: round ? size : size * 0.6,
      h: round ? size : size * 1.5,
      round,
    };
  });
}

function BurstPiece({
  p,
  progress,
  seconds,
}: {
  p: Particle;
  progress: SharedValue<number>;
  seconds: number;
}) {
  const style = useAnimatedStyle(() => {
    const k = progress.get();
    const t = k * seconds;
    return {
      opacity: k < 0.7 ? 1 : Math.max(0, (1 - k) / 0.3),
      transform: [
        { translateX: p.vx * t },
        { translateY: p.vy * t + 0.5 * GRAVITY * t * t },
        { rotate: `${p.spin * k}deg` },
        { scale: 1 - 0.4 * k },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: p.w,
          height: p.h,
          marginLeft: -p.w / 2,
          marginTop: -p.h / 2,
          borderRadius: p.round ? p.w / 2 : 2,
          backgroundColor: p.color,
          // Contorno de tinta: confeti de cómic, no de fiesta de oficina.
          borderWidth: 1.5,
          borderColor: CarismoColors.ink,
        },
        style,
      ]}
    />
  );
}

/**
 * Explosión de partículas desde un punto (por defecto, el centro). Se pinta
 * una vez y avisa con `onDone`; quien la monta la desmonta.
 */
export function CarismoBurst({
  count = 44,
  power = 900,
  durationMs = 2000,
  origin,
  palette = BURST_COLORS,
  onDone,
}: {
  count?: number;
  /** Colores de las partículas (la captura usa los de la variante). */
  palette?: readonly string[];
  /** Velocidad inicial máxima, en px/s. */
  power?: number;
  durationMs?: number;
  /** Punto de salida en px, relativo a la pantalla. */
  origin?: { x: number; y: number };
  onDone?: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const particles = useMemo(
    () => makeParticles(count, power, palette),
    // La paleta solo cuenta al montar: cada explosión se monta una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, power],
  );
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withTiming(1, { duration: durationMs, easing: Easing.linear }, (done) => {
        'worklet';
        if (done && onDone) scheduleOnRN(onDone);
      }),
    );
    return () => cancelAnimation(progress);
    // `onDone` cambia de identidad en cada render del padre: se ignora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, durationMs]);

  const x = origin?.x ?? width / 2;
  const y = origin?.y ?? height / 2;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.origin, { left: x, top: y }]}>
        {particles.map((p, i) => (
          <BurstPiece
            key={i}
            p={p}
            progress={progress}
            seconds={durationMs / 1000}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  origin: {
    position: 'absolute',
    width: 0,
    height: 0,
  },
  piece: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
