// Piezas del estilo cómic del modo Carismochito (rediseño del 10/12/2026).
//
// Carismochito es un dibujo de tinta y color plano, así que su modo habla el
// mismo idioma: contornos gruesos de tinta, sombras duras desplazadas (sin
// desenfoque), estrellas de golpe con onomatopeyas, líneas cinéticas de manga
// que «hierven» y tramas de puntos. Nada de neón, brillos ni degradados.
//
// Coste: todo se dibuja una vez y se anima solo con transform y opacity en el
// hilo de UI. Las líneas que hierven son tres dibujos fijos que se turnan.

import React, { useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Path,
  Pattern,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { CarismoColors } from '@/constants/colors';

export const INK = CarismoColors.ink;
export const PAPER = CarismoColors.paper;
export const POW = CarismoColors.pow;
/** Grosor del contorno de tinta. */
export const INK_W = 3;
/** Desplazamiento de la sombra dura. */
export const HARD_SHADOW = 5;

/* -------------------------------------------------------------------------- */
/* Viñeta con sombra dura                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Una viñeta: fondo plano, contorno de tinta y una sombra dura desplazada
 * (otra caja de tinta detrás, no `shadow*`: así es igual en iOS, Android y
 * web, y no cuesta nada).
 */
export function ComicPanel({
  children,
  color = PAPER,
  radius = 14,
  shadow = HARD_SHADOW,
  style,
  innerStyle,
}: {
  children?: React.ReactNode;
  color?: string;
  radius?: number;
  shadow?: number;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            backgroundColor: INK,
            transform: [{ translateX: shadow }, { translateY: shadow }],
          },
        ]}
      />
      <View
        style={[
          {
            borderRadius: radius,
            backgroundColor: color,
            borderWidth: INK_W,
            borderColor: INK,
          },
          innerStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Rotulación de cómic: letras con contorno de tinta                          */
/* -------------------------------------------------------------------------- */

/**
 * Texto rotulado: relleno de color con contorno grueso de tinta y una sombra
 * dura. Con SVG porque el `Text` de RN no sabe hacer contorno.
 */
export function ComicLettering({
  text,
  size = 40,
  fill = POW,
  stroke = INK,
  tilt = 0,
}: {
  text: string;
  size?: number;
  fill?: string;
  stroke?: string;
  /** Inclinación en grados, como un rótulo hecho a mano. */
  tilt?: number;
}) {
  // Ancho aproximado de una letra gruesa en cursiva; un poco de holgura para
  // el contorno y la sombra.
  const w = Math.ceil(text.length * size * 0.66 + size * 0.6);
  const h = Math.ceil(size * 1.35);
  const sw = Math.max(3, size * 0.12);
  const common = {
    x: w / 2,
    y: size * 1.02,
    fontSize: size,
    fontWeight: '900' as const,
    fontStyle: 'italic' as const,
    textAnchor: 'middle' as const,
  };
  return (
    <View style={{ transform: [{ rotate: `${tilt}deg` }] }}>
      <Svg width={w} height={h}>
        {/* Sombra dura */}
        <SvgText
          {...common}
          x={w / 2 + size * 0.07}
          y={common.y + size * 0.08}
          fill={stroke}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        >
          {text}
        </SvgText>
        <SvgText
          {...common}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        >
          {text}
        </SvgText>
        {/* El relleno otra vez encima: el contorno queda solo por fuera. */}
        <SvgText {...common} fill={fill}>
          {text}
        </SvgText>
      </Svg>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Estrella de golpe («¡ZAS!»)                                                */
/* -------------------------------------------------------------------------- */

function starPath(size: number, spikes: number, seed: number): string {
  const c = size / 2;
  const outer = size / 2 - 4;
  const inner = outer * 0.62;
  let d = '';
  for (let i = 0; i < spikes * 2; i++) {
    // Picos irregulares, como dibujados a mano (pseudoaleatorio fijo).
    const jitter = 0.86 + 0.14 * Math.abs(Math.sin((i + 1) * 12.9898 + seed));
    const r = (i % 2 === 0 ? outer : inner) * (i % 2 === 0 ? jitter : 1);
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  return `${d}Z`;
}

/** Estrella de golpe con contorno de tinta. El texto va encima, aparte. */
export function ComicStar({
  size = 200,
  fill = POW,
  spikes = 12,
  seed = 1,
  children,
}: {
  size?: number;
  fill?: string;
  spikes?: number;
  seed?: number;
  children?: React.ReactNode;
}) {
  const d = useMemo(() => starPath(size, spikes, seed), [size, spikes, seed]);
  const off = size * 0.035;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Path d={d} fill={INK} transform={`translate(${off} ${off})`} />
        <Path
          d={d}
          fill={fill}
          stroke={INK}
          strokeWidth={INK_W + 1}
          strokeLinejoin="round"
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Líneas cinéticas de manga que «hierven»                                    */
/* -------------------------------------------------------------------------- */

/** Cada cuánto cambia el dibujo de las líneas (el «hervor» de los dibujos). */
const BOIL_MS = 110;
const BOIL_FRAMES = 3;

function speedLinesPath(size: number, seed: number, count: number): string {
  const c = size / 2;
  const outer = size / 2;
  let d = '';
  for (let i = 0; i < count; i++) {
    const rnd = (k: number) =>
      Math.abs(Math.sin((i + 1) * (12.9898 + k) + seed * 78.233)) % 1;
    const a = (i / count) * Math.PI * 2 + rnd(1) * 0.08;
    // Cada línea entra desde el borde hasta un radio distinto, dejando el
    // centro limpio: es donde va lo importante.
    const inner = outer * (0.42 + rnd(2) * 0.3);
    const half = 0.006 + rnd(3) * 0.012;
    const x1 = c + Math.cos(a - half) * outer;
    const y1 = c + Math.sin(a - half) * outer;
    const x2 = c + Math.cos(a + half) * outer;
    const y2 = c + Math.sin(a + half) * outer;
    const xi = c + Math.cos(a) * inner;
    const yi = c + Math.sin(a) * inner;
    d += `M${x1.toFixed(1)} ${y1.toFixed(1)} L${xi.toFixed(1)} ${yi.toFixed(
      1,
    )} L${x2.toFixed(1)} ${y2.toFixed(1)} Z `;
  }
  return d;
}

function BoilFrame({
  d,
  size,
  index,
  frame,
  color,
}: {
  d: string;
  size: number;
  index: number;
  frame: SharedValue<number>;
  color: string;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.floor(frame.get()) % BOIL_FRAMES === index ? 1 : 0,
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={size} height={size}>
        <Path d={d} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/**
 * Líneas cinéticas alrededor del centro, que tiemblan como en los dibujos
 * animados hechos a mano. Con `still` se queda en el primer dibujo.
 */
export function SpeedLines({
  color = INK,
  count = 64,
  still = false,
}: {
  color?: string;
  count?: number;
  still?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const size = Math.ceil(Math.hypot(width, height));
  const frames = useMemo(
    () =>
      Array.from({ length: BOIL_FRAMES }, (_, i) =>
        speedLinesPath(size, i + 1, count),
      ),
    [size, count],
  );
  const frame = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    frame.set(
      withRepeat(
        withTiming(BOIL_FRAMES, {
          duration: BOIL_MS * BOIL_FRAMES,
          easing: Easing.linear,
        }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(frame);
  }, [frame, still]);

  return (
    <View pointerEvents="none" style={styles.center}>
      <View style={{ width: size, height: size }}>
        {frames.map((d, i) => (
          <BoilFrame
            key={i}
            d={d}
            size={size}
            index={i}
            frame={frame}
            color={color}
          />
        ))}
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Trama de puntos                                                            */
/* -------------------------------------------------------------------------- */

/** Trama de puntos de imprenta, a toda la pantalla. Es un dibujo fijo. */
export function Halftone({
  color = INK,
  opacity = 0.12,
  gap = 12,
}: {
  color?: string;
  opacity?: number;
  gap?: number;
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="cmDots"
            width={gap}
            height={gap}
            patternUnits="userSpaceOnUse"
          >
            <Circle cx={gap / 2} cy={gap / 2} r={gap * 0.17} fill={color} />
          </Pattern>
        </Defs>
        <Rect
          width="100%"
          height="100%"
          fill="url(#cmDots)"
          opacity={opacity}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
