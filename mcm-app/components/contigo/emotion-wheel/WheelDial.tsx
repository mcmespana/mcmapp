import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Path } from 'react-native-svg';
import { MaterialIcons } from '@/components/ui/icons';
import { PRAYER_EMOTIONS, PRAYER_NIGHT } from '@/components/contigo/theme';
import { springs } from '@/constants/animations';
import typography from '@/constants/typography';

/**
 * La rueda de las siete familias, enorme y asomando desde abajo (prototipo A
 * del lienzo «Ruleta emocional»). Se gira con el dedo, con inercia, y se para
 * sola con la familia que quede bajo la marca; también se puede tocar un gajo.
 *
 * Va aparte y memorizada a propósito: mientras gira NO se vuelve a pintar con
 * React. El giro vive en `rotation` (hilo de UI), el resaltado de cada gajo y
 * de su nombre se calcula ahí mismo a partir del giro, y el gesto se crea una
 * sola vez. Lo único que cruza a JS es «ha cambiado la familia» (para el
 * título, la nube y la háptica). Antes el gesto se recreaba en cada render y
 * la rueda daba tirones al girar.
 */

export const FAMILY_COUNT = PRAYER_EMOTIONS.length;
export const SEG = 360 / FAMILY_COUNT;
/** Radio del hueco central y del borde interior de los gajos, sobre el radio. */
const HOLE_RATIO = 0.414;
const INNER_RATIO = 0.42;
/** Hueco entre gajos, en grados a cada lado. */
const SEG_GAP = 0.7;
/** Opacidad de un gajo que no está bajo la marca. */
const IDLE_OPACITY = 0.24;
/** Cuánto «lanza» la inercia: segundos de velocidad que se proyectan. */
const FLING_SECONDS = 0.18;
const MAX_FLING_SEGMENTS = 3;
/** Por debajo de esto (px) no se sabe hacia dónde gira el dedo. */
const MIN_FLING_RADIUS = 24;

const N = PRAYER_NIGHT;

function polar(c: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [c + r * Math.sin(a), c - r * Math.cos(a)];
}

function segmentPath(i: number, size: number): string {
  const c = size / 2;
  const r = c * INNER_RATIO;
  const a0 = i * SEG - SEG / 2 + SEG_GAP;
  const a1 = i * SEG + SEG / 2 - SEG_GAP;
  const [x0, y0] = polar(c, c, a0);
  const [x1, y1] = polar(c, c, a1);
  const [x2, y2] = polar(c, r, a1);
  const [x3, y3] = polar(c, r, a0);
  return `M${x0} ${y0} A${c} ${c} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 0 0 ${x3} ${y3} Z`;
}

/** La familia que queda arriba con este giro. */
export function familyIndexAt(rotation: number): number {
  'worklet';
  const n = Math.round(-rotation / SEG) % FAMILY_COUNT;
  // `+ 0` convierte el -0 de `Math.round` en 0.
  return n < 0 ? n + FAMILY_COUNT : n + 0;
}

/** El giro más cercano a `from` que deja la familia `index` arriba. */
export function rotationFor(index: number, from: number): number {
  'worklet';
  const base = -index * SEG;
  return base + Math.round((from - base) / 360) * 360;
}

/** 1 con el gajo `i` justo bajo la marca, 0 a un gajo o más de distancia. */
export function focusWeight(i: number, rotation: number): number {
  'worklet';
  const d = ((((i * SEG + rotation) % 360) + 540) % 360) - 180;
  return Math.max(0, 1 - Math.abs(d) / SEG);
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

const Segment = memo(function Segment({
  i,
  size,
  rotation,
}: {
  i: number;
  size: number;
  rotation: SharedValue<number>;
}) {
  const fam = PRAYER_EMOTIONS[i];
  const props = useAnimatedProps(() => ({
    fillOpacity:
      IDLE_OPACITY + (1 - IDLE_OPACITY) * focusWeight(i, rotation.get()),
  }));
  return (
    <AnimatedPath
      d={segmentPath(i, size)}
      fill={fam.tone}
      animatedProps={props}
    />
  );
});

/**
 * Nombre e icono de un gajo, girados con él. Dos capas (clara y oscura) que se
 * funden según lo cerca que esté de la marca: así el texto cambia de color sin
 * que React tenga que volver a pintar nada.
 */
const SegmentLabel = memo(function SegmentLabel({
  i,
  size,
  rotation,
}: {
  i: number;
  size: number;
  rotation: SharedValue<number>;
}) {
  const fam = PRAYER_EMOTIONS[i];
  const onStyle = useAnimatedStyle(() => ({
    opacity: focusWeight(i, rotation.get()),
  }));
  const offStyle = useAnimatedStyle(() => ({
    opacity: 1 - focusWeight(i, rotation.get()),
  }));
  const big = size >= 520;
  const layer = (color: string) => (
    <>
      <Text
        style={[big ? styles.nameBig : styles.name, { color }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
      >
        {fam.label}
      </Text>
      <MaterialIcons name={fam.icon} size={big ? 24 : 20} color={color} />
    </>
  );
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { transform: [{ rotate: `${i * SEG}deg` }] },
      ]}
    >
      <View style={[styles.labelSlot, { top: size * 0.085 }]}>
        <Animated.View style={[styles.labelLayer, offStyle]}>
          {layer(N.text)}
        </Animated.View>
        <Animated.View style={[styles.labelLayer, onStyle]}>
          {layer(N.onAccent)}
        </Animated.View>
      </View>
    </View>
  );
});

function WheelDial({
  size,
  rotation,
  lastIndex,
  reducedMotion,
  onIndex,
  onTouched,
  measureTick,
}: {
  /** Diámetro de la rueda. */
  size: number;
  rotation: SharedValue<number>;
  /** La familia arriba, tal y como la ve el hilo de UI. */
  lastIndex: SharedValue<number>;
  reducedMotion: boolean;
  /** Ha cambiado la familia de arriba. Tiene que ser estable. */
  onIndex: (i: number) => void;
  /** El primer toque (quita la pista «Desliza para girar»). Estable. */
  onTouched: () => void;
  /** Cambia cuando la pantalla termina de entrar: hay que volver a medir. */
  measureTick?: number;
}) {
  const c = size / 2;
  // El último ángulo del dedo. Tiene que ser un valor compartido: cada
  // callback del gesto es un worklet con su propia copia de las variables.
  const prevAngle = useSharedValue(0);
  // El centro de la rueda en la pantalla. Se trabaja con coordenadas
  // absolutas: las «locales» de un toque en web son las del trozo de SVG que
  // se toca, no las de la rueda. Se mide al colocarse, cuando la pantalla
  // termina de entrar (`measureTick`).
  const holder = useRef<React.ComponentRef<typeof View>>(null);
  const center = useSharedValue({ x: c, y: c });
  const remeasure = useCallback(() => {
    holder.current?.measureInWindow((x, y, w, hh) => {
      if (w > 0) center.set({ x: x + w / 2, y: y + hh / 2 });
    });
  }, [center]);
  useEffect(() => {
    remeasure();
  }, [remeasure, measureTick]);

  // `onIndex` y `onTouched` llegan estables (useCallback en la pantalla): el
  // gesto se crea una sola vez y no se recrea a mitad de un giro.
  const emitIndex = onIndex;
  const emitTouched = onTouched;

  const gesture = useMemo(() => {
    const settleTo = (target: number, velocity: number) => {
      'worklet';
      rotation.set(
        reducedMotion
          ? target
          : withSpring(target, { ...springs.snap, velocity }),
      );
    };
    /** Ángulo y distancia del dedo respecto al centro de la rueda. */
    const at = (ax: number, ay: number) => {
      'worklet';
      const { x, y } = center.get();
      return {
        angle: (Math.atan2(ax - x, -(ay - y)) * 180) / Math.PI,
        rx: ax - x,
        ry: ay - y,
      };
    };
    const pan = Gesture.Pan()
      .minDistance(6)
      .onBegin((e) => {
        prevAngle.set(at(e.absoluteX, e.absoluteY).angle);
      })
      .onStart(() => {
        scheduleOnRN(emitTouched);
      })
      .onUpdate((e) => {
        const a = at(e.absoluteX, e.absoluteY).angle;
        let d = a - prevAngle.get();
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        prevAngle.set(a);
        rotation.set(rotation.get() + d);
        const i = familyIndexAt(rotation.get());
        if (i !== lastIndex.get()) {
          lastIndex.set(i);
          scheduleOnRN(emitIndex, i);
        }
      })
      .onEnd((e) => {
        // Inercia: la velocidad del dedo alrededor del centro, en grados/s.
        const { rx, ry } = at(e.absoluteX, e.absoluteY);
        const r2 = rx * rx + ry * ry;
        const omega =
          r2 > MIN_FLING_RADIUS * MIN_FLING_RADIUS
            ? (((rx * e.velocityY - ry * e.velocityX) / r2) * 180) / Math.PI
            : 0;
        const reach = MAX_FLING_SEGMENTS * SEG;
        const projected =
          rotation.get() +
          Math.max(-reach, Math.min(reach, omega * FLING_SECONDS));
        const i = familyIndexAt(projected);
        if (i !== lastIndex.get()) {
          lastIndex.set(i);
          scheduleOnRN(emitIndex, i);
        }
        settleTo(rotationFor(i, projected), omega);
      });
    const tap = Gesture.Tap().onEnd((e) => {
      const p = at(e.absoluteX, e.absoluteY);
      const dist = Math.hypot(p.rx, p.ry);
      if (dist < c * INNER_RATIO || dist > c) return;
      scheduleOnRN(emitTouched);
      const i = familyIndexAt(rotation.get() - p.angle);
      if (i === lastIndex.get()) return;
      lastIndex.set(i);
      settleTo(rotationFor(i, rotation.get()), 0);
      scheduleOnRN(emitIndex, i);
    });
    return Gesture.Race(pan, tap);
  }, [
    c,
    rotation,
    lastIndex,
    prevAngle,
    center,
    reducedMotion,
    emitIndex,
    emitTouched,
  ]);

  const wheelStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.get()}deg` }],
  }));

  return (
    // El gesto va en un contenedor QUIETO: si fuera en la vista que gira, las
    // coordenadas del dedo girarían con ella y el giro se realimentaría (la
    // rueda daba tirones y se «liaba»).
    <GestureDetector gesture={gesture}>
      <View
        ref={holder}
        collapsable={false}
        onLayout={remeasure}
        style={{ width: size, height: size }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, wheelStyle]}>
          <Svg width={size} height={size}>
            {PRAYER_EMOTIONS.map((f, i) => (
              <Segment key={f.id} i={i} size={size} rotation={rotation} />
            ))}
            <Circle cx={c} cy={c} r={c * HOLE_RATIO} fill={N.bg} />
          </Svg>
          {PRAYER_EMOTIONS.map((f, i) => (
            <SegmentLabel key={f.id} i={i} size={size} rotation={rotation} />
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

export default memo(WheelDial);

const styles = StyleSheet.create({
  labelSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  labelLayer: {
    position: 'absolute',
    alignItems: 'center',
    gap: 4,
  },
  name: { ...typography.subhead, fontWeight: '800' },
  nameBig: { ...typography.body, fontWeight: '800' },
});
