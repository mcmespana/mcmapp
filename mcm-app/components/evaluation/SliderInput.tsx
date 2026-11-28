import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { Colors } from '@/constants/colors';
import typography from '@/constants/typography';
import { radii, shadows } from '@/constants/uiStyles';
import { durations, motionEasings, springs } from '@/constants/animations';
import { hexAlpha } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import { sliderTicks } from '@/utils/sliderTicks';

const THUMB = 34;
const TRACK_H = 12;
const HIT_H = 56;

/**
 * Slider para elegir un número de un rango amplio (la edad, de 12 a 60): una
 * cifra gigante arriba que da un saltito con cada valor, una pista con
 * degradado del color del evento y un tirador que sigue al dedo 1:1 con un
 * «tic» háptico por número, como la rueda de un picker. Tocar la pista salta
 * ahí; los botones − / + afinan de uno en uno (y son la vía de quien no puede
 * arrastrar, junto a las acciones de accesibilidad «adjustable»).
 *
 * Mientras no se toca, el valor está vacío (la pregunta no cuenta como
 * contestada) y el tirador espera en el centro, apagado.
 */
export default function SliderInput({
  min,
  max,
  step = 1,
  unit,
  minLabel,
  maxLabel,
  value,
  onChange,
  accent,
  theme,
}: {
  min: number;
  max: number;
  step?: number;
  unit?: string;
  minLabel?: string;
  maxLabel?: string;
  value: number | null;
  onChange: (n: number) => void;
  accent: string;
  theme: (typeof Colors)['light'];
}) {
  const [width, setWidth] = useState(0);
  const span = Math.max(1, max - min);
  const has = typeof value === 'number';

  const trackW = useSharedValue(0);
  const pos = useSharedValue(0); // px del centro del tirador dentro de la pista
  const last = useSharedValue<number>(has ? value : Number.NaN);
  const dragging = useSharedValue(0);
  const pop = useSharedValue(1);

  const toPx = (v: number, w: number) => ((v - min) / span) * w;

  // Coloca el tirador cuando cambia el valor desde fuera (− / +) o el ancho.
  useEffect(() => {
    if (width <= 0) return;
    trackW.set(width);
    if (dragging.get() === 1) return;
    const target = has ? toPx(value, width) : width / 2;
    pos.set(withSpring(target, springs.settle));
    last.set(has ? value : Number.NaN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, width]);

  // Saltito de la cifra en cada número nuevo.
  useEffect(() => {
    if (!has) return;
    pop.set(
      withSequence(
        withTiming(1.08, { duration: durations.quick / 2 }),
        withSpring(1, springs.settle),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (n: number) => {
    h.select();
    onChange(n);
  };

  const pick = (x: number) => {
    'worklet';
    const w = trackW.get();
    if (w <= 0) return;
    const px = Math.min(Math.max(x - THUMB / 2, 0), w);
    pos.set(px);
    const raw = min + (px / w) * span;
    const n = Math.min(max, Math.max(min, Math.round(raw / step) * step));
    if (n !== last.get()) {
      last.set(n);
      scheduleOnRN(emit, n);
    }
  };

  const settle = (velocity = 0) => {
    'worklet';
    const n = last.get();
    if (Number.isNaN(n)) return;
    pos.set(
      withSpring(((n - min) / span) * trackW.get(), {
        ...springs.snap,
        velocity,
      }),
    );
  };

  const pan = Gesture.Pan()
    // Intención horizontal: un arrastre vertical sigue siendo scroll.
    .activeOffsetX([-3, 3])
    .failOffsetY([-12, 12])
    .onStart((e) => {
      dragging.set(withTiming(1, { duration: durations.quick }));
      pick(e.x);
    })
    .onUpdate((e) => pick(e.x))
    .onFinalize((e) => {
      dragging.set(
        withTiming(0, {
          duration: durations.base,
          easing: motionEasings.out,
        }),
      );
      settle(e.velocityX);
    });

  const tap = Gesture.Tap().onEnd((e) => {
    pick(e.x);
    settle();
  });

  const gesture = Gesture.Race(pan, tap);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pos.get() },
      { scale: interpolate(dragging.get(), [0, 1], [1, 1.18]) },
    ],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: dragging.get(),
    transform: [{ scale: interpolate(dragging.get(), [0, 1], [0.6, 1]) }],
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: pos.get() }));
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: dragging.get(),
    transform: [
      { translateX: pos.get() },
      { translateY: interpolate(dragging.get(), [0, 1], [8, 0]) },
      { scale: interpolate(dragging.get(), [0, 1], [0.7, 1]) },
    ],
  }));
  const numberStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.get() }],
  }));

  const nudge = (d: number) => {
    const base = has ? value : Math.round((min + max) / 2 / step) * step;
    const n = Math.min(max, Math.max(min, has ? base + d * step : base));
    if (n === value) {
      h.limit();
      return;
    }
    emit(n);
  };

  const muted = hexAlpha(theme.icon, '30');
  const ticks = sliderTicks(min, max);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={unit ? `Elige tus ${unit}` : 'Elige un valor'}
      accessibilityValue={{
        min,
        max,
        now: has ? value : undefined,
        text: has ? `${value}${unit ? ` ${unit}` : ''}` : 'Sin elegir',
      }}
      accessibilityActions={[
        { name: 'increment', label: 'Subir' },
        { name: 'decrement', label: 'Bajar' },
      ]}
      onAccessibilityAction={(e) =>
        nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)
      }
    >
      {/* Cifra gigante con − / + a los lados */}
      <View style={styles.readout}>
        <StepButton
          icon="remove"
          onPress={() => nudge(-1)}
          disabled={has && value <= min}
          accent={accent}
          theme={theme}
        />
        <View style={styles.numberWrap}>
          <Animated.View style={[styles.numberRow, numberStyle]}>
            <Text
              style={[
                styles.number,
                { color: has ? accent : hexAlpha(theme.icon, '55') },
              ]}
            >
              {has ? value : '··'}
            </Text>
          </Animated.View>
          <Text style={[styles.unit, { color: theme.icon }]}>
            {has ? (unit ?? '') : 'Desliza para elegir'}
          </Text>
        </View>
        <StepButton
          icon="add"
          onPress={() => nudge(1)}
          disabled={has && value >= max}
          accent={accent}
          theme={theme}
        />
      </View>

      {/* Pista */}
      <GestureDetector gesture={gesture}>
        <View style={styles.hit}>
          <View
            style={styles.trackBox}
            onLayout={(e) =>
              setWidth(Math.max(0, e.nativeEvent.layout.width - THUMB))
            }
          >
            <View style={[styles.track, { backgroundColor: muted }]}>
              <Animated.View style={[styles.fill, fillStyle]}>
                <LinearGradient
                  colors={[hexAlpha(accent, '66'), accent]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </View>

            {/* Globo con el número mientras se arrastra */}
            <Animated.View
              pointerEvents="none"
              style={[styles.bubble, { backgroundColor: accent }, bubbleStyle]}
            >
              <Text style={styles.bubbleText}>{has ? value : ''}</Text>
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[styles.thumbWrap, thumbStyle]}
            >
              <Animated.View
                style={[
                  styles.halo,
                  { backgroundColor: hexAlpha(accent, '26') },
                  haloStyle,
                ]}
              />
              <View
                style={[
                  styles.thumb,
                  {
                    borderColor: has ? accent : hexAlpha(theme.icon, '66'),
                    backgroundColor: theme.background,
                  },
                ]}
              >
                <View
                  style={[
                    styles.thumbDot,
                    {
                      backgroundColor: has
                        ? accent
                        : hexAlpha(theme.icon, '66'),
                    },
                  ]}
                />
              </View>
            </Animated.View>
          </View>
        </View>
      </GestureDetector>

      {/* Regla */}
      <View style={styles.ruler}>
        {width > 0 &&
          ticks.map((t) => (
            <Text
              key={t}
              style={[
                styles.tick,
                {
                  left: THUMB / 2 + toPx(t, width) - 20,
                  color: has && value === t ? accent : theme.icon,
                },
              ]}
            >
              {t}
            </Text>
          ))}
      </View>

      {(minLabel || maxLabel) && (
        <View style={styles.labels}>
          <Text style={[styles.labelText, { color: theme.icon }]}>
            {minLabel ?? ''}
          </Text>
          <Text
            style={[styles.labelText, styles.labelRight, { color: theme.icon }]}
          >
            {maxLabel ?? ''}
          </Text>
        </View>
      )}
    </View>
  );
}

function StepButton({
  icon,
  onPress,
  disabled,
  accent,
  theme,
}: {
  icon: 'add' | 'remove';
  onPress: () => void;
  disabled: boolean;
  accent: string;
  theme: (typeof Colors)['light'];
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      isDisabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'Uno más' : 'Uno menos'}
      style={[
        styles.stepBtn,
        {
          borderColor: hexAlpha(accent, disabled ? '22' : '55'),
          backgroundColor: hexAlpha(accent, '12'),
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <PressableFeedback.Scale />
      <MaterialIcons
        name={icon}
        size={24}
        color={disabled ? theme.icon : accent}
      />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  readout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  numberWrap: { flex: 1, alignItems: 'center' },
  numberRow: { flexDirection: 'row', alignItems: 'flex-end' },
  number: {
    ...typography.display,
    fontVariant: ['tabular-nums'],
    lineHeight: 96,
  },
  unit: { ...typography.button, marginTop: -4 },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hit: { height: HIT_H, justifyContent: 'center' },
  trackBox: { height: HIT_H, justifyContent: 'center' },
  track: {
    height: TRACK_H,
    marginHorizontal: THUMB / 2,
    borderRadius: radii.pillFull,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radii.pillFull, overflow: 'hidden' },
  thumbWrap: {
    position: 'absolute',
    left: 0,
    width: THUMB,
    height: THUMB,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: THUMB * 1.9,
    height: THUMB * 1.9,
    borderRadius: radii.pillFull,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radii.pillFull,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.raised,
  },
  thumbDot: { width: 10, height: 10, borderRadius: radii.pillFull },
  bubble: {
    position: 'absolute',
    left: 0,
    top: -36,
    width: THUMB + 10,
    marginLeft: -5,
    height: 32,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleText: {
    ...typography.title,
    color: '#fff',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  ruler: { height: 20, marginTop: 2 },
  tick: {
    position: 'absolute',
    width: 40,
    textAlign: 'center',
    ...typography.footnote,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  labelText: { ...typography.footnote, fontWeight: '600', maxWidth: '45%' },
  labelRight: { textAlign: 'right' },
});
