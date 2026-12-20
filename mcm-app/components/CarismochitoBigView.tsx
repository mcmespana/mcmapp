// Un Carismochito de la colección, en grande (se abre al tocar su tarjeta).
//
// Va en un `Modal`, así que anima con el `Animated` de React Native: ahí las
// animaciones de Reanimated no corren (ver PopCard en CarismochitoDialogs).

import React, { useEffect } from 'react';
import {
  Animated,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import useAnimatedValue from '@/hooks/useAnimatedValue';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import { ComicPanel, INK, INK_W } from '@/components/CarismochitoComic';
import { RARITY_INK } from '@/components/CarismochitoCatchCard';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import { h } from '@/utils/haptics';
import {
  RARITY_LABEL,
  type CarismochitoVariant,
} from '@/utils/carismochitoCollection';

/** Ancho máximo del dibujo, para que en iPad no ocupe la pantalla entera. */
const MAX_ART = 340;

function firstSeen(ms: number | undefined): string | null {
  if (!ms) return null;
  return new Date(ms).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function CarismochitoBigView({
  variant,
  count,
  firstAt,
  onClose,
}: {
  /** `null` = cerrado. */
  variant: CarismochitoVariant | null;
  count: number;
  firstAt?: number;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const art = Math.min(MAX_ART, width - 2 * spacing.xl - 40);
  const enter = useAnimatedValue(0);

  useEffect(() => {
    if (!variant) return;
    enter.setValue(0);
    Animated.spring(enter, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      tension: 90,
      friction: 7,
    }).start();
  }, [variant, enter]);

  const cardStyle = {
    opacity: enter.interpolate({
      inputRange: [0, 0.3, 1],
      outputRange: [0, 1, 1],
    }),
    transform: [
      {
        rotate: enter.interpolate({
          inputRange: [0, 1],
          outputRange: ['8deg', '-1deg'],
        }),
      },
      {
        scale: enter.interpolate({
          inputRange: [0, 1],
          outputRange: [0.6, 1],
        }),
      },
    ],
  };

  const close = () => {
    h.tap();
    onClose();
  };
  const seen = firstSeen(firstAt);

  return (
    <Modal
      visible={variant != null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <PressableFeedback
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        style={styles.backdrop}
      >
        {variant ? (
          <Animated.View style={[styles.cardWrap, cardStyle]}>
            <ComicPanel radius={radii.lg} shadow={7} innerStyle={styles.card}>
              <View
                style={[
                  styles.artBox,
                  { backgroundColor: RARITY_INK[variant.rarity] },
                ]}
              >
                <CarismochitoMascot size={art} dance={0} variant={variant.id} />
              </View>
              <Text style={styles.name}>{variant.name}</Text>
              <View
                style={[
                  styles.rarity,
                  { backgroundColor: RARITY_INK[variant.rarity] },
                ]}
              >
                <Text style={styles.rarityText}>
                  {RARITY_LABEL[variant.rarity]}
                </Text>
              </View>
              <Text style={styles.hint}>{variant.hint}</Text>
              <Text style={styles.meta}>
                Atrapado {count} {count === 1 ? 'vez' : 'veces'}
                {seen ? ` · el primero, el ${seen}` : ''}
              </Text>
              <Text style={styles.closeHint}>Toca para cerrar</Text>
            </ComicPanel>
          </Animated.View>
        ) : null}
      </PressableFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(21, 18, 14, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  cardWrap: {
    width: '100%',
    maxWidth: MAX_ART + 40,
  },
  card: {
    alignItems: 'center',
    padding: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  artBox: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: INK_W,
    borderColor: INK,
    paddingVertical: spacing.sm,
  },
  name: {
    color: INK,
    ...typography.h1,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  rarity: {
    borderWidth: INK_W,
    borderColor: INK,
    borderRadius: radii.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    transform: [{ rotate: '-3deg' }],
  },
  rarityText: {
    color: INK,
    ...typography.caption,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  hint: {
    color: INK,
    ...typography.body,
    textAlign: 'center',
  },
  meta: {
    color: INK,
    ...typography.subhead,
    textAlign: 'center',
    opacity: 0.7,
  },
  closeHint: {
    color: INK,
    ...typography.footnote,
    opacity: 0.5,
  },
});
