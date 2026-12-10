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
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import colors, { CarismoColors } from '@/constants/colors';
import { motionEasings } from '@/constants/animations';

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

/* -------------------------------------------------------------------------- */
/* Onda de choque                                                             */
/* -------------------------------------------------------------------------- */

const SHOCK_MS = 900;

/**
 * Un anillo de luz que se expande y se apaga. Se monta con una `key` nueva en
 * cada golpe (cada segundo de la cuenta atrás, la activación…).
 */
export function ShockRing({
  size = 240,
  color = CarismoColors.glow,
  to = 2.6,
  durationMs = SHOCK_MS,
}: {
  size?: number;
  color?: string;
  /** Escala final. */
  to?: number;
  durationMs?: number;
}) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.set(withTiming(1, { duration: durationMs, easing: motionEasings.out }));
    return () => cancelAnimation(k);
  }, [k, durationMs]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - k.get()),
    transform: [{ scale: 0.55 + (to - 0.55) * k.get() }],
  }));
  return (
    <View pointerEvents="none" style={styles.center}>
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 3,
            borderColor: color,
          },
          style,
        ]}
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Rayos de luz girando                                                       */
/* -------------------------------------------------------------------------- */

const RAYS = 14;
/** Una vuelta entera de los rayos: lenta, para que se sienta, no que maree. */
const RAYS_TURN_MS = 16000;

function raysPath(size: number): string {
  const c = size / 2;
  const r = size / 2;
  const half = Math.PI / RAYS / 2.2;
  let d = '';
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2;
    const x1 = c + Math.cos(a - half) * r;
    const y1 = c + Math.sin(a - half) * r;
    const x2 = c + Math.cos(a + half) * r;
    const y2 = c + Math.sin(a + half) * r;
    d += `M${c} ${c} L${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(
      1,
    )} ${y2.toFixed(1)} Z `;
  }
  return d;
}

/**
 * Abanico de rayos que gira despacio detrás de la mascota. Es UN dibujo
 * estático (se pinta una vez) que solo rota: coste casi nulo.
 */
export function LightRays({
  intensity,
}: {
  /** 0…1: la cuenta atrás lo va subiendo para que «cargue». */
  intensity: SharedValue<number>;
}) {
  const { width, height } = useWindowDimensions();
  const size = Math.ceil(Math.hypot(width, height) * 1.1);
  const d = useMemo(() => raysPath(size), [size]);
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.set(
      withRepeat(
        withTiming(1, { duration: RAYS_TURN_MS, easing: Easing.linear }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(turn);
  }, [turn]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.55 * intensity.get(),
    transform: [
      { rotate: `${turn.get() * 360}deg` },
      { scale: 0.85 + 0.25 * intensity.get() },
    ],
  }));

  return (
    <View pointerEvents="none" style={styles.center}>
      <Animated.View style={[{ width: size, height: size }, style]}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="cmRay" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0"
                stopColor={CarismoColors.glow}
                stopOpacity={0.55}
              />
              <Stop
                offset="0.6"
                stopColor={CarismoColors.light}
                stopOpacity={0.12}
              />
              <Stop
                offset="1"
                stopColor={CarismoColors.light}
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          <Path d={d} fill="url(#cmRay)" />
        </Svg>
      </Animated.View>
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
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
