import React, { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { PRAYER_EMOTIONS } from '@/components/contigo/theme';
import EmotionWheelScreen from '@/components/contigo/emotion-wheel/EmotionWheelScreen';
import type { EmotionFamilyId } from '@/constants/emotionWheel';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { hexAlpha } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import { getFeeling } from '@/utils/emotionWheel';

/**
 * «¿Qué te llevas de tu oración?» dentro de una pantalla: un resumen de lo
 * elegido (o la invitación a elegir) que abre la rueda de emociones a
 * pantalla completa (`EmotionWheelScreen`). La rueda NO se mete dentro de una
 * tarjeta: necesita la pantalla entera para girar, flotar y respirar (así era
 * el prototipo A, y apretada en una tarjeta quedaba fatal).
 *
 * Decisiones y datos: docs/funcionalidades/RUEDA_EMOCIONES.md.
 */

/** Colores del sitio donde se pinta el resumen (tarjeta cálida o noche). */
export interface EmotionWheelPalette {
  isDark: boolean;
  text: string;
  textSec: string;
  surface: string;
  border: string;
  accent: string;
}

const FAMILY = Object.fromEntries(
  PRAYER_EMOTIONS.map((e) => [e.id, e]),
) as Record<EmotionFamilyId, (typeof PRAYER_EMOTIONS)[number]>;

/** La rueda en pequeño, como icono de «elige en la rueda». */
function MiniWheel({ size }: { size: number }) {
  const c = size / 2;
  const r = c * 0.42;
  const seg = 360 / PRAYER_EMOTIONS.length;
  const pt = (rad: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${c + rad * Math.sin(a)} ${c - rad * Math.cos(a)}`;
  };
  return (
    <Svg width={size} height={size}>
      {PRAYER_EMOTIONS.map((f, i) => {
        const a0 = i * seg - seg / 2 + 2;
        const a1 = i * seg + seg / 2 - 2;
        return (
          <Path
            key={f.id}
            d={`M${pt(c, a0)} A${c} ${c} 0 0 1 ${pt(c, a1)} L${pt(r, a1)} A${r} ${r} 0 0 0 ${pt(r, a0)} Z`}
            fill={f.tone}
          />
        );
      })}
    </Svg>
  );
}

export default function EmotionWheel({
  value,
  onChange,
  palette: P,
}: {
  /** Ids elegidos (la primera, la principal). */
  value: readonly string[];
  onChange: (next: string[]) => void;
  palette: EmotionWheelPalette;
}) {
  const [open, setOpen] = useState(false);
  const [openedWith, setOpenedWith] = useState<'wheel' | 'done'>('wheel');
  /** Sube al terminar de entrar el modal: la rueda se vuelve a medir. */
  const [shownTick, setShownTick] = useState(0);
  const show = () => {
    h.tap();
    setOpenedWith(value.length ? 'done' : 'wheel');
    setOpen(true);
  };

  const chipBg = (f: EmotionFamilyId, principal: boolean) =>
    P.isDark
      ? hexAlpha(FAMILY[f].tone, principal ? '66' : '33')
      : principal
        ? FAMILY[f].tone
        : FAMILY[f].color;
  const chipInk = (f: EmotionFamilyId) =>
    P.isDark ? FAMILY[f].color : FAMILY[f].iconColor;

  return (
    <>
      <PressableFeedback
        onPress={show}
        accessibilityRole="button"
        accessibilityLabel={
          value.length
            ? `Te llevas ${value
                .map((id) => getFeeling(id)?.word)
                .filter(Boolean)
                .join(', ')}. Cambiar en la rueda`
            : 'Elegir en la rueda de emociones'
        }
        style={[
          styles.card,
          { backgroundColor: P.surface, borderColor: P.border },
        ]}
      >
        {value.length ? (
          <View style={styles.chosen}>
            <View style={styles.chips}>
              {value.map((id, i) => {
                const f = getFeeling(id);
                if (!f) return null;
                return (
                  <View
                    key={id}
                    style={[
                      styles.chip,
                      { backgroundColor: chipBg(f.family, i === 0) },
                    ]}
                  >
                    {i === 0 ? (
                      <MaterialIcons
                        name={FAMILY[f.family].icon}
                        size={16}
                        color={chipInk(f.family)}
                      />
                    ) : null}
                    <Text
                      style={[styles.chipText, { color: chipInk(f.family) }]}
                    >
                      {f.word}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.change, { color: P.accent }]}>Cambiar</Text>
          </View>
        ) : (
          <View style={styles.invite}>
            <MiniWheel size={48} />
            <View style={styles.inviteText}>
              <Text style={[styles.inviteTitle, { color: P.text }]}>
                Elige en la rueda
              </Text>
              <Text style={[styles.inviteSub, { color: P.textSec }]}>
                Gira, explora y quédate con lo que más se parezca
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={22} color={P.textSec} />
          </View>
        )}
      </PressableFeedback>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
        onShow={() => setShownTick((t) => t + 1)}
      >
        <GestureHandlerRootView style={styles.flex}>
          <StatusBar style="light" />
          <EmotionWheelScreen
            value={value}
            onChange={onChange}
            initialView={openedWith}
            onClose={() => setOpen(false)}
            shownTick={shownTick}
          />
        </GestureHandlerRootView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  invite: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  inviteText: { flex: 1, gap: 2 },
  inviteTitle: { ...typography.title },
  inviteSub: { ...typography.caption },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 34,
    paddingHorizontal: spacing.md - 4,
    borderRadius: radii.pillFull,
  },
  chipText: { ...typography.subhead, fontWeight: '700' },
  change: { ...typography.button },
});
