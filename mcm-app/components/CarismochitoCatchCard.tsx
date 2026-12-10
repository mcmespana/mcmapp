// Lo que sale al atrapar un Carismochito, en estilo cómic: una estrella de
// golpe donde lo has tocado («¡ZAS!») y una viñeta arriba con quién era, si es
// nuevo y el botón «Ver colección». Tocar la viñeta entera también lleva a la
// colección, con el recién atrapado destacado (`?nuevo=<id>`).

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import { router } from 'expo-router';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import {
  ComicLettering,
  ComicPanel,
  ComicStar,
  INK,
  PAPER,
  POW,
} from '@/components/CarismochitoComic';
import colors, { CarismoColors } from '@/constants/colors';
import { motionEasings, springs } from '@/constants/animations';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';
import {
  RARITY_LABEL,
  type CarismochitoRarity,
  type CarismochitoVariant,
} from '@/utils/carismochitoCollection';

/** Color de cada rareza en la pegatina (el mismo criterio que la colección). */
export const RARITY_INK: Record<CarismochitoRarity, string> = {
  comun: CarismoColors.light,
  poco_comun: colors.info,
  raro: colors.purple,
  muy_raro: colors.accent,
  legendario: POW,
};

/** La onomatopeya según lo que cuesta encontrarlo. */
const POW_WORD: Record<CarismochitoRarity, string> = {
  comun: '¡ZAS!',
  poco_comun: '¡PAM!',
  raro: '¡TOMA!',
  muy_raro: '¡BUAH!',
  legendario: '¡¡GUAU!!',
};

/* -------------------------------------------------------------------------- */
/* «¡ZAS!» donde lo has tocado                                                */
/* -------------------------------------------------------------------------- */

const POW_SIZE = 132;
/** Lo que se queda la estrella antes de irse. */
const POW_HOLD_MS = 520;
const POW_OUT_MS = 220;

export function CatchPow({
  x,
  y,
  rarity,
  onDone,
}: {
  x: number;
  y: number;
  rarity: CarismochitoRarity;
  onDone: () => void;
}) {
  const k = useSharedValue(0);
  const out = useSharedValue(0);
  const big =
    rarity === 'raro' || rarity === 'muy_raro' || rarity === 'legendario';
  const size = big ? POW_SIZE * 1.25 : POW_SIZE;

  useEffect(() => {
    k.set(withSpring(1, springs.pop));
    out.set(
      withDelay(
        POW_HOLD_MS,
        withTiming(1, { duration: POW_OUT_MS }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(onDone);
        }),
      ),
    );
    return () => {
      cancelAnimation(k);
      cancelAnimation(out);
    };
    // `onDone` cambia de identidad con cada render del padre: se ignora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, out]);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - out.get(),
    transform: [
      { scale: interpolate(k.get(), [0, 1], [0.1, 1]) + 0.3 * out.get() },
      { rotate: `${interpolate(k.get(), [0, 1], [-40, -8])}deg` },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.pow,
          {
            left: x - size / 2,
            top: y - size / 2,
            width: size,
            height: size,
          },
          style,
        ]}
      >
        <ComicStar
          size={size}
          fill={big ? RARITY_INK[rarity] : POW}
          spikes={11}
          seed={rarity.length}
        >
          <ComicLettering
            text={POW_WORD[rarity]}
            size={big ? 30 : 26}
            fill={big ? PAPER : colors.accent}
          />
        </ComicStar>
      </Animated.View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* La viñeta de la captura                                                    */
/* -------------------------------------------------------------------------- */

/** Lo que se queda la viñeta en pantalla antes de irse sola. */
const CARD_VISIBLE_MS = 5000;
const CARD_OUT_MS = 260;

export type CatchInfo = {
  variant: CarismochitoVariant;
  isNew: boolean;
  count: number;
  /** Para que dos capturas seguidas monten dos viñetas. */
  key: number;
};

export function CatchCard({
  info,
  onDone,
}: {
  info: CatchInfo;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(0);
  const stamp = useSharedValue(0);
  const [leaving, setLeaving] = useState(false);
  const { variant, isNew, count } = info;

  useEffect(() => {
    enter.set(withSpring(1, springs.pop));
    if (isNew && !reducedMotion) {
      // El sello de «¡NUEVO!» cae un instante después, de un golpe.
      stamp.set(withDelay(240, withSpring(1, springs.pop)));
    } else {
      stamp.set(1);
    }
    const t = setTimeout(() => setLeaving(true), CARD_VISIBLE_MS);
    return () => {
      clearTimeout(t);
      cancelAnimation(enter);
      cancelAnimation(stamp);
    };
  }, [enter, stamp, isNew, reducedMotion]);

  useEffect(() => {
    if (!leaving) return;
    enter.set(
      withTiming(
        0,
        { duration: CARD_OUT_MS, easing: motionEasings.out },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(onDone);
        },
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, enter]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get() * 2),
    transform: [
      { translateY: interpolate(enter.get(), [0, 1], [-160, 0]) },
      { rotate: `${interpolate(enter.get(), [0, 1], [6, -2])}deg` },
    ],
  }));
  const stampStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.get() * 2),
    transform: [
      { scale: interpolate(stamp.get(), [0, 1], [2.6, 1]) },
      { rotate: '12deg' },
    ],
  }));

  const openCollection = () => {
    h.tap();
    setLeaving(true);
    router.push({ pathname: '/carismochito', params: { nuevo: variant.id } });
  };

  const rarity = RARITY_LABEL[variant.rarity];

  return (
    <View
      pointerEvents="box-none"
      style={[styles.cardRoot, { top: insets.top + 10 }]}
    >
      <Animated.View style={cardStyle}>
        <PressableFeedback
          onPress={openCollection}
          accessibilityRole="button"
          accessibilityLabel={`${isNew ? 'Nuevo: ' : ''}${variant.name}, ${rarity}. Ver la colección`}
        >
          <ComicPanel innerStyle={styles.card}>
            <View style={styles.thumb}>
              <ComicStar
                size={70}
                fill={RARITY_INK[variant.rarity]}
                spikes={10}
                seed={4}
              >
                <CarismochitoMascot size={46} variant={variant.id} />
              </ComicStar>
            </View>
            <View style={styles.cardText}>
              <Text style={styles.cardKicker}>
                {isNew ? '¡Uno nuevo!' : '¡Atrapado!'}
              </Text>
              <Text style={styles.cardName} numberOfLines={1}>
                {variant.name}
              </Text>
              <View style={styles.metaRow}>
                <View
                  style={[
                    styles.rarity,
                    { backgroundColor: RARITY_INK[variant.rarity] },
                  ]}
                >
                  <Text style={styles.rarityText}>{rarity}</Text>
                </View>
                <Text style={styles.cardMeta}>
                  {count === 1 ? 'el primero' : `llevas ${count}`}
                </Text>
              </View>
            </View>
            <View style={styles.cta}>
              <Text style={styles.ctaText}>Ver{'\n'}colección</Text>
            </View>
          </ComicPanel>
        </PressableFeedback>
        {isNew ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.stamp, stampStyle]}
          >
            <Text style={styles.stampText}>¡NUEVO!</Text>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pow: {
    position: 'absolute',
  },
  cardRoot: {
    position: 'absolute',
    left: 14,
    right: 14 + 5,
    zIndex: 9550,
    elevation: 61,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 6,
    paddingRight: 8,
  },
  thumb: {
    width: 70,
    height: 70,
  },
  cardText: {
    flex: 1,
    minWidth: 0,
  },
  cardKicker: {
    color: colors.accent,
    ...typography.footnote,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
  },
  cardName: {
    color: INK,
    ...typography.title,
    fontWeight: '900',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  rarity: {
    borderWidth: 2,
    borderColor: INK,
    borderRadius: radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  rarityText: {
    color: INK,
    ...typography.caption,
    fontWeight: '900',
  },
  cardMeta: {
    color: INK,
    ...typography.caption,
    fontWeight: '700',
  },
  cta: {
    backgroundColor: CarismoColors.light,
    borderWidth: 2.5,
    borderColor: INK,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  ctaText: {
    color: PAPER,
    ...typography.footnote,
    fontWeight: '900',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  stamp: {
    position: 'absolute',
    top: -12,
    right: 72,
    backgroundColor: colors.accent,
    borderWidth: 2.5,
    borderColor: INK,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  stampText: {
    color: PAPER,
    ...typography.footnote,
    fontWeight: '900',
    fontStyle: 'italic',
  },
});
