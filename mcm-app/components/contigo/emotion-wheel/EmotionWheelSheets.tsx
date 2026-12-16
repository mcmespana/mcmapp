import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { PRAYER_EMOTIONS, PRAYER_NIGHT } from '@/components/contigo/theme';
import type { EmotionFamilyId } from '@/constants/emotionWheel';
import { durations, motionEasings, springs } from '@/constants/animations';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii, shadows } from '@/constants/uiStyles';
import { hexAlpha } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import {
  MAX_FEELINGS,
  feelingPath,
  getFeeling,
  makePrincipal,
  removeFeeling,
  type Feeling,
} from '@/utils/emotionWheel';

/**
 * Las dos capas que tapan la rueda en `EmotionWheelScreen`: la hoja para
 * afinar una emoción («Me siento así») y el resumen «Hoy te llevas…». Van
 * aparte solo para que la pantalla no pase de las 1.000 líneas.
 */

/** El círculo de «Hoy te llevas» crece desde aquí (como las burbujas). */
const POP_FROM = 0.55;

const N = PRAYER_NIGHT;
const FAMILY = Object.fromEntries(
  PRAYER_EMOTIONS.map((e) => [e.id, e]),
) as Record<EmotionFamilyId, (typeof PRAYER_EMOTIONS)[number]>;

// ── La hoja para afinar ──
export function RefineSheet({
  open,
  pick,
  value,
  full,
  showDef,
  bottomInset,
  onToggleDef,
  onPick,
  onKeep,
  onClose,
}: {
  open: string;
  pick: string;
  value: readonly string[];
  full: boolean;
  showDef: boolean;
  bottomInset: number;
  onToggleDef: () => void;
  onPick: (id: string) => void;
  onKeep: (id: string) => void;
  onClose: () => void;
}) {
  const sec = getFeeling(open);
  const focus = getFeeling(pick);
  if (!sec || !focus) return null;
  const tone = FAMILY[sec.family].tone;
  const icon = FAMILY[sec.family].icon;
  const kept = value.includes(focus.id);
  const options = [sec, ...sec.children.map((c) => getFeeling(c)!)];
  const label = kept
    ? `Ya te llevas «${focus.word}»`
    : full
      ? 'Ya tienes tres: quita una para cambiar'
      : 'Me siento así';

  return (
    <>
      <Animated.View
        entering={FadeIn.duration(durations.base)}
        exiting={FadeOut.duration(durations.quick)}
        style={StyleSheet.absoluteFill}
      >
        <PressableFeedback
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Volver a la rueda"
          style={styles.scrim}
        />
      </Animated.View>
      <Animated.View
        entering={FadeInDown.duration(durations.slow).easing(motionEasings.out)}
        exiting={FadeOutDown.duration(durations.quick)}
        style={[styles.sheet, { paddingBottom: bottomInset + spacing.lg }]}
      >
        <View style={styles.sheetHead}>
          <View
            style={[
              styles.sheetIcon,
              { backgroundColor: tone, shadowColor: tone },
            ]}
          >
            <MaterialIcons name={icon} size={30} color={N.onAccent} />
          </View>
          <View style={styles.sheetTitles}>
            <View style={styles.sheetWordRow}>
              <Text
                style={styles.sheetWord}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {focus.word}
              </Text>
              <PressableFeedback
                onPress={onToggleDef}
                accessibilityRole="button"
                accessibilityState={{ expanded: showDef }}
                accessibilityLabel={`Qué es ${focus.word}`}
                style={styles.infoBtn}
              >
                <MaterialIcons
                  name="info-outline"
                  size={18}
                  color={N.textSec}
                />
              </PressableFeedback>
            </View>
            <Text style={[styles.sheetPath, { color: tone }]} numberOfLines={1}>
              {feelingPath(focus.parent ?? focus.family).replace(/ · /g, ' › ')}
            </Text>
          </View>
        </View>

        {showDef ? <Text style={styles.def}>{focus.def}</Text> : null}

        {sec.children.length ? (
          <View style={styles.refine}>
            <Text style={styles.refineLabel}>Afina un poco más</Text>
            <View
              style={styles.chips}
              accessibilityRole="radiogroup"
              accessibilityLabel="Afina un poco más"
            >
              {options.map((o) => {
                const on = o.id === pick;
                return (
                  <PressableFeedback
                    key={o.id}
                    onPress={() => onPick(o.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={o.word}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: on ? tone : 'transparent',
                        borderColor: on ? tone : hexAlpha(tone, '80'),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: on ? N.onAccent : N.text },
                      ]}
                    >
                      {o.word}
                    </Text>
                  </PressableFeedback>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.sheetActions}>
          <AppPrimaryButton
            label={label}
            accessibilityLabel={label}
            onPress={() => onKeep(focus.id)}
            disabled={full && !kept}
            color={tone}
            textColor={N.onAccent}
          />
          <PressableFeedback
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Seguir explorando"
            style={styles.textBtn}
          >
            <Text style={styles.textBtnText}>Seguir explorando</Text>
          </PressableFeedback>
        </View>
      </Animated.View>
    </>
  );
}

// ── «Hoy te llevas…» ──
export function DoneView({
  value,
  principal,
  onChange,
  onAddAnother,
  onClose,
  insets,
  reducedMotion,
}: {
  value: readonly string[];
  principal: Feeling;
  onChange: (next: string[]) => void;
  onAddAnother: () => void;
  onClose: () => void;
  insets: { top: number; bottom: number };
  reducedMotion: boolean;
}) {
  const f = FAMILY[principal.family];
  const pop = useSharedValue(reducedMotion ? 1 : POP_FROM);
  useEffect(() => {
    if (!reducedMotion) pop.set(withSpring(1, springs.snap));
  }, [pop, reducedMotion, principal.id]);
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.get() }],
  }));
  const path =
    principal.level === 1
      ? 'Sin concretar más'
      : feelingPath(principal.parent ?? principal.family).replace(
          / · /g,
          ' › ',
        );

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeIn.duration(durations.slow)}
      style={[
        styles.done,
        {
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      <View style={styles.doneMiddle}>
        <Animated.View
          style={[
            styles.doneCircle,
            { backgroundColor: f.tone, shadowColor: f.tone },
            popStyle,
          ]}
        >
          <MaterialIcons name={f.icon} size={56} color={N.onAccent} />
        </Animated.View>
        <Text style={styles.doneKicker}>Hoy, en tu oración, te llevas</Text>
        <Text style={styles.doneWord} numberOfLines={2} adjustsFontSizeToFit>
          {principal.word}
        </Text>
        <Text style={[styles.donePath, { color: f.tone }]}>{path}</Text>

        {value.length > 1 ? (
          <View style={styles.doneChips}>
            {value.map((id, i) => {
              const it = getFeeling(id);
              if (!it) return null;
              const tone = FAMILY[it.family].tone;
              return (
                <View
                  key={id}
                  style={[
                    styles.doneChip,
                    {
                      backgroundColor: i === 0 ? tone : hexAlpha(tone, '30'),
                      borderColor: hexAlpha(tone, '99'),
                    },
                  ]}
                >
                  <PressableFeedback
                    onPress={() => {
                      if (i === 0) return;
                      h.select();
                      onChange(makePrincipal(value, id));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      i === 0
                        ? `${it.word}, la principal`
                        : `${it.word}. Toca para que sea la principal`
                    }
                    style={styles.doneChipMain}
                  >
                    {i === 0 ? (
                      <MaterialIcons name="star" size={14} color={N.onAccent} />
                    ) : null}
                    <Text
                      style={[
                        styles.doneChipText,
                        { color: i === 0 ? N.onAccent : N.text },
                      ]}
                    >
                      {it.word}
                    </Text>
                  </PressableFeedback>
                  <PressableFeedback
                    onPress={() => {
                      h.remove();
                      onChange(removeFeeling(value, id));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${it.word}`}
                    style={styles.doneChipX}
                  >
                    <MaterialIcons
                      name="close"
                      size={14}
                      color={i === 0 ? N.onAccent : N.textSec}
                    />
                  </PressableFeedback>
                </View>
              );
            })}
          </View>
        ) : null}

        <Text style={styles.doneNote}>
          {value.length > 1
            ? `La primera es la principal: tu calendario guardará este día con el color de ${f.label}.`
            : `Tu calendario de oración guardará este día con el color de ${f.label}.`}
        </Text>
      </View>

      <View style={styles.doneActions}>
        <AppPrimaryButton
          label="Listo"
          onPress={onClose}
          color={N.accent}
          textColor={N.onAccent}
        />
        {value.length < MAX_FEELINGS ? (
          <PressableFeedback
            onPress={onAddAnother}
            accessibilityRole="button"
            accessibilityLabel="Añadir otra emoción"
            style={styles.textBtn}
          >
            <Text style={styles.textBtnText}>Añadir otra emoción</Text>
          </PressableFeedback>
        ) : null}
        {value.length === 1 ? (
          <PressableFeedback
            onPress={() => {
              h.remove();
              onChange([]);
            }}
            accessibilityRole="button"
            accessibilityLabel="Volver a elegir"
            style={styles.textBtn}
          >
            <Text style={styles.textBtnText}>Volver a elegir</Text>
          </PressableFeedback>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: hexAlpha(N.bgGradient[2], '80') },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.lg + 4,
    paddingHorizontal: spacing.lg,
    gap: spacing.md + 2,
    borderTopLeftRadius: radii.full,
    borderTopRightRadius: radii.full,
    backgroundColor: N.bgGradient[0],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: N.border,
    ...shadows.overlay,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sheetIcon: {
    width: 60,
    height: 60,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.7,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
  },
  sheetTitles: { flex: 1, gap: 2 },
  sheetWordRow: { flexDirection: 'row', alignItems: 'center' },
  sheetWord: {
    ...typography.h1,
    fontWeight: '800',
    color: N.text,
    flexShrink: 1,
  },
  infoBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPath: { ...typography.subhead },
  def: { ...typography.h3, fontWeight: '400', color: N.text, lineHeight: 26 },
  refine: { gap: spacing.sm },
  refineLabel: { ...typography.caption, color: N.textSec },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  chipText: { ...typography.button, fontWeight: '700' },
  sheetActions: { gap: spacing.xs },
  textBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textBtnText: { ...typography.button, fontWeight: '400', color: N.textSec },
  done: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: spacing.xl,
    justifyContent: 'space-between',
  },
  doneMiddle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm + 6,
  },
  doneCircle: {
    width: 132,
    height: 132,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md + 2,
    shadowOpacity: 0.8,
    shadowRadius: 45,
    shadowOffset: { width: 0, height: 0 },
  },
  doneKicker: { ...typography.button, fontWeight: '400', color: N.textSec },
  doneWord: { ...typography.h0, color: N.text, textAlign: 'center' },
  donePath: { ...typography.button, fontWeight: '400', textAlign: 'center' },
  doneChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  doneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pillFull,
    borderWidth: 1,
    paddingLeft: spacing.sm + 4,
  },
  doneChipMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
  },
  doneChipText: { ...typography.subhead, fontWeight: '700' },
  doneChipX: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneNote: {
    ...typography.button,
    fontWeight: '400',
    color: N.textSec,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 300,
    marginTop: spacing.sm,
  },
  doneActions: { gap: spacing.xs },
});
