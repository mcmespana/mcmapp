import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { MaterialIcons } from '@/components/ui/icons';
import ProgressRing from '@/components/ui/ProgressRing';
import { PRAYER_NIGHT } from '@/components/contigo/theme';
import { durations, reaEasings } from '@/constants/animations';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import {
  formatClock,
  minutesLabel,
  type PrayerTimerConfig,
  type SessionView,
} from '@/utils/prayerTimer';

const N = PRAYER_NIGHT;

export interface TimerPhrase {
  text: string;
  source?: string;
}

/**
 * El rato en marcha: noche cálida, un halo que respira despacio (5 s de ida y
 * 5 de vuelta) y el anillo de puntos de Contigo que se va llenando. Debajo,
 * la frase del día, por si ayuda a centrarse.
 *
 * Con «reducir movimiento» el halo no late: se queda quieto y encendido.
 */
export default function TimerRunning({
  view,
  config,
  phrase,
  topInset,
  bottomInset,
  onPause,
  onResume,
  onFinish,
  onDiscard,
}: {
  view: SessionView;
  config: PrayerTimerConfig;
  phrase: TimerPhrase | null;
  topInset: number;
  bottomInset: number;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onDiscard: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const ring = Math.min(300, width - spacing.xl * 2, height * 0.38);
  const reducedMotion = useReducedMotion();
  const breath = useSharedValue(0);

  const breathing = !view.paused && !reducedMotion;
  useEffect(() => {
    if (!breathing) {
      cancelAnimation(breath);
      breath.set(withTiming(0.5, { duration: durations.slow }));
      return;
    }
    breath.set(
      withRepeat(
        withTiming(1, { duration: durations.breath, easing: reaEasings.cubic }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(breath);
  }, [breathing, breath]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.82 + breath.get() * 0.22 }],
    opacity: 0.55 + breath.get() * 0.45,
  }));
  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.9 + breath.get() * 0.1 }],
  }));

  const prep = view.phase === 'prep';
  const status = view.paused ? 'En pausa' : prep ? 'Acomódate' : 'En oración';
  const clock = prep
    ? String(Math.ceil(view.prepLeftMs / 1000))
    : formatClock(view.remainingMs);
  const clockLabel = prep
    ? `Empieza en ${Math.ceil(view.prepLeftMs / 1000)} segundos`
    : `Quedan ${formatClock(view.remainingMs)}`;

  return (
    <View
      style={[
        styles.root,
        { paddingTop: topInset + spacing.lg, paddingBottom: bottomInset },
      ]}
    >
      <Text style={styles.status} accessibilityRole="header">
        {status}
      </Text>

      <View style={styles.center}>
        <View
          style={{ width: ring, height: ring }}
          accessibilityRole="timer"
          accessibilityLabel={clockLabel}
        >
          <Animated.View
            style={[
              styles.halo,
              { width: ring, height: ring, backgroundColor: N.glow },
              haloStyle,
            ]}
          />
          <Animated.View
            style={[
              styles.halo,
              styles.core,
              {
                width: ring * 0.62,
                height: ring * 0.62,
                top: ring * 0.19,
                left: ring * 0.19,
                backgroundColor: N.glowCore,
              },
              coreStyle,
            ]}
          />
          <View style={StyleSheet.absoluteFill}>
            <ProgressRing
              done={prep ? 0 : view.progress * 1000}
              total={1000}
              size={ring}
              stroke={7}
              dotCount={72}
              color={N.accent}
              trackColor={N.ringTrack}
            />
          </View>
          <View style={[StyleSheet.absoluteFill, styles.clockWrap]}>
            <Text
              style={[styles.clock, prep && styles.clockPrep]}
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {clock}
            </Text>
            <Text style={styles.clockSub}>
              {prep ? 'respira hondo' : `de ${minutesLabel(config.minutes)}`}
            </Text>
          </View>
        </View>

        {phrase ? (
          <View style={styles.phraseWrap}>
            <Text style={styles.phrase} numberOfLines={4}>
              {phrase.text}
            </Text>
            {phrase.source ? (
              <Text style={styles.phraseSource}>{phrase.source}</Text>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.controls}>
        <PressableFeedback
          onPress={prep ? onDiscard : onFinish}
          accessibilityRole="button"
          accessibilityLabel={prep ? 'Cancelar' : 'Terminar el rato'}
          style={styles.sideBtn}
        >
          <Text style={styles.sideText}>{prep ? 'Cancelar' : 'Terminar'}</Text>
        </PressableFeedback>
        <PressableFeedback
          onPress={view.paused ? onResume : onPause}
          accessibilityRole="button"
          accessibilityLabel={view.paused ? 'Seguir' : 'Pausa'}
          style={styles.mainBtn}
        >
          <MaterialIcons
            name={view.paused ? 'play-arrow' : 'pause'}
            size={34}
            color={N.accent}
          />
        </PressableFeedback>
        {/* Hueco del mismo ancho: el botón grande queda en el centro. */}
        <View style={styles.sideBtn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  status: {
    ...typography.sectionLabel,
    color: N.textSec,
  },
  center: { alignItems: 'center', gap: spacing.xl },
  halo: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: radii.pillFull,
  },
  core: {},
  clockWrap: { alignItems: 'center', justifyContent: 'center' },
  clock: {
    ...typography.display,
    fontWeight: '200',
    color: N.text,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: spacing.lg,
  },
  clockPrep: { ...typography.display, fontWeight: '200' },
  clockSub: {
    ...typography.subhead,
    color: N.textSec,
    marginTop: -spacing.xs,
  },
  phraseWrap: { alignItems: 'center', maxWidth: 420, gap: spacing.sm },
  phrase: {
    ...typography.h3,
    ...typography.serif,
    fontWeight: '400',
    fontStyle: 'italic',
    lineHeight: 26,
    color: N.text,
    textAlign: 'center',
  },
  phraseSource: { ...typography.caption, color: N.textSec },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.lg,
  },
  mainBtn: {
    width: 76,
    height: 76,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: N.surfaceActive,
    borderWidth: 1,
    borderColor: N.border,
  },
  sideBtn: {
    width: 96,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideText: { ...typography.button, color: N.textSec },
});
