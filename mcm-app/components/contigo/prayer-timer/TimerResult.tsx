import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { durations, motionEasings, springs } from '@/constants/animations';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { PRAYER_NIGHT } from '@/components/contigo/theme';
import EmotionWheel, {
  type EmotionWheelPalette,
} from '@/components/contigo/emotion-wheel/EmotionWheel';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { minutesLabel } from '@/utils/prayerTimer';
import type { PrayerTimerResult } from '@/hooks/usePrayerTimer';

const N = PRAYER_NIGHT;
/** Desde qué tamaño rebota el ✓ al acabar. */
const BADGE_POP_FROM = 0.6;
/** Cuánto crece la onda (sobre su tamaño) y con qué opacidad sale. */
const RIPPLE_GROW = 0.9;
const RIPPLE_OPACITY = 0.6;
/** La rueda de emociones, en los colores de la noche. */
const WHEEL_PALETTE: EmotionWheelPalette = {
  isDark: true,
  text: N.text,
  textSec: N.textSec,
  surface: N.surface,
  border: N.border,
  accent: N.accent,
};

/**
 * Después del rato: cuánto se ha rezado, que ya está apuntado, y la pregunta
 * de Contigo —«¿Qué te llevas de tu oración?», con la rueda de emociones— por
 * si se quiere contestar. Cada cambio se guarda al momento.
 */
export default function TimerResult({
  result,
  topInset,
  bottomInset,
  initialFeelings,
  onFeelings,
  onDone,
  onAgain,
  streak,
}: {
  result: PrayerTimerResult;
  /** Días seguidos rezando (ya contando hoy). */
  streak: number;
  topInset: number;
  bottomInset: number;
  /** Lo que ya hubiera elegido hoy (otro rato de oración del mismo día). */
  initialFeelings: string[];
  onFeelings: (feelings: string[]) => void;
  onDone: () => void;
  onAgain: () => void;
}) {
  const [feelings, setFeelings] = useState<string[]>(initialFeelings);
  const [wheelDragging, setWheelDragging] = useState(false);
  const recorded = result.minutes > 0;

  // Acabar un rato de oración es el momento de esta pantalla: el ✓ entra con
  // un rebote corto y suelta UNA onda dorada que se apaga, como la campana.
  // Sin confeti: Contigo es contemplativo. Solo si se ha apuntado algo, y
  // nada con «reducir movimiento» (pasada Emil, `emil-design-eng`).
  const reducedMotion = useReducedMotion();
  const celebrate = recorded && !reducedMotion;
  const pop = useSharedValue(celebrate ? BADGE_POP_FROM : 1);
  const ripple = useSharedValue(celebrate ? 0 : 1);
  useEffect(() => {
    if (!celebrate) return;
    pop.set(withSpring(1, springs.pop));
    ripple.set(
      withTiming(1, { duration: durations.hero, easing: motionEasings.out }),
    );
  }, [celebrate, pop, ripple]);
  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.get() }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + RIPPLE_GROW * ripple.get() }],
    opacity: RIPPLE_OPACITY * (1 - ripple.get()),
  }));

  return (
    <View
      style={[
        styles.root,
        { paddingTop: topInset + spacing.lg, paddingBottom: bottomInset },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.middle}
        scrollEnabled={!wheelDragging}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <View style={styles.badgeWrap}>
            <Animated.View
              pointerEvents="none"
              style={[styles.ripple, rippleStyle]}
            />
            <Animated.View style={[styles.badge, badgeStyle]}>
              <MaterialIcons
                name={recorded ? 'check' : 'spa'}
                size={30}
                color={N.accent}
              />
            </Animated.View>
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {recorded
              ? `Has rezado ${minutesLabel(result.minutes)}`
              : 'Un momento de silencio'}
          </Text>
          <Text style={styles.sub}>
            {!recorded
              ? 'Ha sido muy cortito, así que no se ha apuntado. Cualquier momento vale.'
              : result.totalToday > result.minutes
                ? `Apuntado. Hoy llevas ${minutesLabel(result.totalToday)} de oración.`
                : 'Apuntado en tu oración de hoy.'}
          </Text>
          {recorded && streak > 1 ? (
            <View style={styles.streak}>
              <MaterialIcons
                name="local-fire-department"
                size={16}
                color={N.accent}
              />
              <Text style={styles.streakText}>
                {streak} días seguidos rezando
              </Text>
            </View>
          ) : null}
        </View>

        {recorded ? (
          <View style={styles.emotions}>
            <Text style={styles.ask}>¿Qué te llevas de tu oración?</Text>
            <EmotionWheel
              value={feelings}
              onChange={(next) => {
                setFeelings(next);
                onFeelings(next);
              }}
              palette={WHEEL_PALETTE}
              horizontalInset={spacing.lg * 2}
              onDragActiveChange={setWheelDragging}
            />
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        <AppPrimaryButton
          label="Listo"
          onPress={onDone}
          color={N.accent}
          textColor={N.onAccent}
        />
        <PressableFeedback
          onPress={onAgain}
          accessibilityRole="button"
          accessibilityLabel="Otro rato"
          style={styles.again}
        >
          <Text style={styles.againText}>Otro rato</Text>
        </PressableFeedback>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  // Lo de arriba y las emociones, juntos y centrados en el alto que sobra.
  scroll: { flex: 1 },
  middle: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.md,
  },
  top: { alignItems: 'center', gap: spacing.md },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pillFull,
    backgroundColor: N.surfaceActive,
  },
  streakText: { ...typography.footnote, fontWeight: '700', color: N.accent },
  badgeWrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.pillFull,
    borderWidth: 2,
    borderColor: N.accent,
  },
  badge: {
    width: 72,
    height: 72,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: N.surfaceActive,
    borderWidth: 1,
    borderColor: N.border,
  },
  title: {
    ...typography.h1,
    ...typography.serif,
    fontWeight: '400',
    color: N.text,
    textAlign: 'center',
  },
  sub: {
    ...typography.body,
    color: N.textSec,
    textAlign: 'center',
    lineHeight: 22,
  },
  emotions: { gap: spacing.md },
  ask: { ...typography.sectionLabel, color: N.textSec, textAlign: 'center' },
  actions: { gap: spacing.sm, paddingBottom: spacing.lg },
  again: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  againText: { ...typography.button, color: N.textSec },
});
