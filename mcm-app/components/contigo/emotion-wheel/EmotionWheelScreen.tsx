import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppTextField from '@/components/ui/AppTextField';
import { PRAYER_EMOTIONS, PRAYER_NIGHT } from '@/components/contigo/theme';
import {
  DoneView,
  RefineSheet,
} from '@/components/contigo/emotion-wheel/EmotionWheelSheets';
import WheelDial, {
  SEG,
  focusWeight,
  rotationFor,
} from '@/components/contigo/emotion-wheel/WheelDial';
import type { EmotionFamilyId } from '@/constants/emotionWheel';
import { durations, motionEasings, springs } from '@/constants/animations';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { hexAlpha } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import {
  EMOTION_FAMILY_IDS,
  MAX_FEELINGS,
  addFeeling,
  familyChildren,
  feelingPath,
  getFeeling,
  searchFeelings,
  type Feeling,
} from '@/utils/emotionWheel';

/**
 * La rueda de emociones a pantalla completa (prototipo A del lienzo
 * «Ruleta emocional», adaptado a la app): siempre de noche, como el
 * temporizador, porque es el final de un rato de oración.
 *
 *   · arriba, cerrar y el buscador (las tres capas a la vez);
 *   · el nombre de la familia, grande y en su color, con flechas;
 *   · la NUBE: sus emociones como burbujas que flotan;
 *   · abajo, la RUEDA enorme asomando, que se gira con el dedo;
 *   · al tocar una burbuja, una HOJA para afinar el matiz y «Me siento así»;
 *   · al elegir, «Hoy te llevas…»: la principal en grande y, si quedan
 *     huecos (hasta tres), «Añadir otra».
 *
 * Todo lo que se elige llega al momento por `onChange`.
 */

const N = PRAYER_NIGHT;
const FAMILY = Object.fromEntries(
  PRAYER_EMOTIONS.map((e) => [e.id, e]),
) as Record<EmotionFamilyId, (typeof PRAYER_EMOTIONS)[number]>;

// ── Geometría ──
/** La rueda mide 1,44 veces el ancho (como en el prototipo: 560 de 390). */
const WHEEL_WIDTH_RATIO = 1.44;
const MAX_WHEEL = 640;
/** Cuánto asoma la rueda, sobre el alto de la pantalla. */
const WHEEL_PEEK_RATIO = 0.29;
const MIN_PEEK = 190;
const MAX_PEEK = 290;

/**
 * Huecos de la nube, en un lienzo de 390×306 (el del prototipo), del más
 * grande al más pequeño: centro x, centro y, diámetro. Se escalan al hueco
 * real. Las palabras más largas van a las burbujas más grandes.
 */
const SLOTS: Record<number, [number, number, number][]> = {
  4: [
    [105, 85, 112],
    [282, 212, 110],
    [280, 78, 104],
    [130, 222, 104],
  ],
  6: [
    [75, 72, 100],
    [195, 240, 100],
    [315, 78, 98],
    [195, 52, 96],
    [75, 226, 94],
    [315, 220, 92],
  ],
  7: [
    [95, 62, 100],
    [152, 160, 96],
    [322, 92, 88],
    [280, 190, 84],
    [222, 48, 80],
    [196, 262, 78],
    [62, 212, 76],
  ],
  8: [
    [95, 62, 100],
    [152, 160, 96],
    [322, 92, 88],
    [280, 190, 84],
    [222, 48, 80],
    [196, 262, 78],
    [62, 212, 76],
    [330, 268, 70],
  ],
  9: [
    [95, 62, 93],
    [152, 160, 89],
    [322, 92, 82],
    [280, 190, 78],
    [222, 48, 74],
    [196, 262, 73],
    [62, 212, 71],
    [39, 135, 66],
    [330, 268, 65],
  ],
};
const CLOUD_W = 390;
const CLOUD_H = 306;

// ── Movimiento ──
/** Una burbuja tarda esto en subir y bajar (cada una a su ritmo). */
const FLOAT_MS = durations.hero * 3;
const FLOAT_LIFT = 6;
/** Entre burbuja y burbuja al aparecer. */
const BUBBLE_STAGGER_MS = 40;
const BUBBLE_POP_FROM = 0.55;
/** Tamaño de letra de una burbuja, según lo larga que sea su palabra. */
const BUBBLE_MIN_FONT = 10;
const BUBBLE_MAX_FONT = 15;

type WheelView = 'wheel' | 'done';

export interface EmotionWheelScreenProps {
  value: readonly string[];
  onChange: (next: string[]) => void;
  onClose: () => void;
  /** Con algo ya elegido se abre en «Hoy te llevas…». */
  initialView: WheelView;
  /** Cambia cuando el modal termina de entrar (la rueda vuelve a medirse). */
  shownTick?: number;
}

export default function EmotionWheelScreen({
  value,
  onChange,
  onClose,
  initialView,
  shownTick,
}: EmotionWheelScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const wheelSize = Math.min(MAX_WHEEL, width * WHEEL_WIDTH_RATIO);
  const peek = Math.max(
    MIN_PEEK,
    Math.min(MAX_PEEK, height * WHEEL_PEEK_RATIO),
  );

  const startFamily: EmotionFamilyId =
    (value.length && getFeeling(value[0])?.family) || 'calm';
  const startIndex = EMOTION_FAMILY_IDS.indexOf(startFamily);
  const [index, setIndex] = useState(startIndex);
  const rotation = useSharedValue(-startIndex * SEG);
  const lastIndex = useSharedValue(startIndex);

  const [view, setView] = useState<WheelView>(initialView);
  const [query, setQuery] = useState('');
  const [touched, setTouched] = useState(false);
  /** La emoción abierta en la hoja (2.º nivel) y la palabra elegida en ella. */
  const [sheet, setSheet] = useState<{ open: string; pick: string } | null>(
    null,
  );
  const [showDef, setShowDef] = useState(false);

  const famId = EMOTION_FAMILY_IDS[index];
  const fam = FAMILY[famId];
  const famInfo = getFeeling(famId)!;
  const results = useMemo(() => searchFeelings(query, 6), [query]);
  const searching = query.trim().length >= 2;
  const full = value.length >= MAX_FEELINGS;

  // Si se quitan todas desde «Hoy te llevas», se ve la rueda: el render de
  // abajo solo enseña el resumen mientras haya una principal.

  // Estables: la rueda crea su gesto una sola vez con ellos.
  const onIndex = useCallback((i: number) => {
    h.select();
    setIndex(i);
    setSheet(null);
  }, []);
  const onTouched = useCallback(() => setTouched(true), []);
  const spinTo = (i: number) => {
    const target = rotationFor(i, rotation.get());
    lastIndex.set(i);
    rotation.set(reducedMotion ? target : withSpring(target, springs.snap));
    setIndex(i);
  };
  const step = (dir: 1 | -1) => {
    h.select();
    setTouched(true);
    setSheet(null);
    spinTo(
      (index + dir + EMOTION_FAMILY_IDS.length) % EMOTION_FAMILY_IDS.length,
    );
  };

  const keep = (id: string) => {
    if (value.includes(id)) {
      setSheet(null);
      setView('done');
      return;
    }
    if (full) {
      h.limit();
      return;
    }
    h.formSuccess();
    onChange(addFeeling(value, id));
    setSheet(null);
    setView('done');
  };

  const openFromSearch = (f: Feeling) => {
    h.select();
    setQuery('');
    setTouched(true);
    spinTo(EMOTION_FAMILY_IDS.indexOf(f.family));
    if (f.level === 1) setSheet(null);
    else {
      setShowDef(false);
      setSheet({ open: f.level === 2 ? f.id : f.parent!, pick: f.id });
    }
  };

  const principal = value.length ? getFeeling(value[0]) : null;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={N.bgGradient}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Glow rotation={rotation} width={width} top={insets.top} />

      {view === 'done' && principal ? (
        <DoneView
          value={value}
          principal={principal}
          onChange={onChange}
          onAddAnother={() => {
            setView('wheel');
            spinTo(EMOTION_FAMILY_IDS.indexOf(principal.family));
          }}
          onClose={onClose}
          insets={insets}
          reducedMotion={reducedMotion}
        />
      ) : (
        <>
          {/* ── Cerrar y buscar ── */}
          <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
            <PressableFeedback
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar la rueda"
              style={styles.roundBtn}
            >
              <MaterialIcons name="close" size={20} color={N.text} />
            </PressableFeedback>
            <View style={styles.searchWrap}>
              <MaterialIcons
                name="search"
                size={18}
                color={N.textSec}
                style={styles.searchIcon}
                pointerEvents="none"
              />
              <AppTextField
                value={query}
                onChangeText={setQuery}
                placeholder="Busca: agrade, agobi, paz…"
                placeholderTextColor={N.textSec}
                accentColor={N.accent}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel="Buscar una emoción"
                style={styles.search}
              />
            </View>
          </View>

          <Text style={styles.question}>¿Qué te llevas de tu oración?</Text>

          {/* ── La familia ── */}
          <View style={styles.famRow}>
            <PressableFeedback
              onPress={() => step(-1)}
              accessibilityRole="button"
              accessibilityLabel="Familia anterior"
              style={styles.chevron}
            >
              <MaterialIcons name="chevron-left" size={26} color={N.textSec} />
            </PressableFeedback>
            <View
              style={styles.famTitle}
              accessible
              accessibilityRole="header"
              accessibilityLabel={fam.label}
              accessibilityLiveRegion="polite"
            >
              <MaterialIcons name={fam.icon} size={28} color={fam.tone} />
              <Text
                style={[styles.famName, { color: fam.tone }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.2}
              >
                {fam.label}
              </Text>
            </View>
            <PressableFeedback
              onPress={() => step(1)}
              accessibilityRole="button"
              accessibilityLabel="Familia siguiente"
              style={styles.chevron}
            >
              <MaterialIcons name="chevron-right" size={26} color={N.textSec} />
            </PressableFeedback>
          </View>
          <Text style={styles.famHint} numberOfLines={1}>
            {famInfo.def.replace(/\.$/, '')} · {famInfo.children.length}{' '}
            emociones
          </Text>

          {/* ── Nube o resultados ── */}
          <View style={styles.middle}>
            {searching ? (
              <Results results={results} onPick={openFromSearch} />
            ) : (
              <BubbleCloud
                key={famId}
                family={famId}
                value={value}
                openId={sheet?.open ?? null}
                reducedMotion={reducedMotion}
                onPick={(b) => {
                  h.select();
                  setTouched(true);
                  setShowDef(false);
                  setSheet({ open: b.id, pick: b.id });
                }}
              />
            )}
          </View>

          {!searching ? (
            <View style={styles.keepFamRow}>
              <PressableFeedback
                onPress={() => keep(famId)}
                accessibilityRole="button"
                accessibilityLabel={
                  value.includes(famId)
                    ? `Ya te llevas «${fam.label}»`
                    : `Me quedo con «${fam.label}»`
                }
                style={styles.keepFam}
              >
                <Text style={styles.keepFamText}>
                  {value.includes(famId)
                    ? `Ya te llevas «${fam.label}»`
                    : `Me quedo con «${fam.label}»`}
                </Text>
              </PressableFeedback>
            </View>
          ) : null}

          {/* ── La rueda, asomando desde abajo ── */}
          <MaterialIcons
            name="arrow-drop-down"
            size={30}
            color={fam.tone}
            style={styles.marker}
          />
          <View style={[styles.wheelWindow, { height: peek + insets.bottom }]}>
            <View
              style={[
                styles.wheelHolder,
                { left: (width - wheelSize) / 2, width: wheelSize },
              ]}
            >
              <WheelDial
                size={wheelSize}
                rotation={rotation}
                lastIndex={lastIndex}
                reducedMotion={reducedMotion}
                onIndex={onIndex}
                onTouched={onTouched}
                measureTick={shownTick}
              />
            </View>
            {!touched ? (
              <Text
                pointerEvents="none"
                style={[
                  styles.dragHint,
                  { bottom: insets.bottom + spacing.md },
                ]}
              >
                Desliza para girar
              </Text>
            ) : null}
          </View>

          {sheet ? (
            <RefineSheet
              open={sheet.open}
              pick={sheet.pick}
              value={value}
              full={full}
              showDef={showDef}
              bottomInset={insets.bottom}
              onToggleDef={() => setShowDef((v) => !v)}
              onPick={(id) => {
                h.select();
                setShowDef(false);
                setSheet({ open: sheet.open, pick: id });
              }}
              onKeep={keep}
              onClose={() => setSheet(null)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

// ── El brillo de fondo: el color de la familia que esté arriba ──
/**
 * Siete manchas de luz (una por familia) cuya intensidad sigue al giro: al
 * pasar de una familia a otra el color se funde, no salta.
 */
function Glow({
  rotation,
  width,
  top,
}: {
  rotation: SharedValue<number>;
  width: number;
  top: number;
}) {
  const size = width * 0.95;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.glow,
        {
          top: top + spacing.xl,
          left: (width - size) / 2,
          width: size,
          height: size,
        },
      ]}
    >
      {PRAYER_EMOTIONS.map((f, i) => (
        <GlowLayer
          key={f.id}
          i={i}
          color={f.tone}
          size={size}
          rotation={rotation}
        />
      ))}
    </View>
  );
}

const GLOW_OPACITY = 0.42;

const GlowLayer = memo(function GlowLayer({
  i,
  color,
  size,
  rotation,
}: {
  i: number;
  color: string;
  size: number;
  rotation: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: GLOW_OPACITY * focusWeight(i, rotation.get()),
  }));
  const id = `glow-${i}`;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
});

// ── La nube ──
function BubbleCloud({
  family,
  value,
  openId,
  reducedMotion,
  onPick,
}: {
  family: EmotionFamilyId;
  value: readonly string[];
  openId: string | null;
  reducedMotion: boolean;
  onPick: (b: Feeling) => void;
}) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: hh } = e.nativeEvent.layout;
    setBox((b) => (b && b.w === w && b.h === hh ? b : { w, h: hh }));
  };
  const items = familyChildren(family);
  const slots = SLOTS[items.length] ?? SLOTS[9];
  // Las palabras más largas, a las burbujas más grandes.
  const order = items
    .map((f, j) => j)
    .sort((a, b) => items[b].word.length - items[a].word.length);

  let content = null;
  if (box) {
    const k = Math.min(box.w / CLOUD_W, box.h / CLOUD_H);
    const ox = (box.w - CLOUD_W * k) / 2;
    const oy = (box.h - CLOUD_H * k) / 2;
    content = order.map((j, slot) => {
      const [cx, cy, d] = slots[slot];
      const f = items[j];
      return (
        <Bubble
          key={f.id}
          feeling={f}
          family={family}
          size={d * k}
          left={ox + (cx - d / 2) * k}
          top={oy + (cy - d / 2) * k}
          order={slot}
          active={openId === f.id}
          kept={
            value.includes(f.id) || f.children.some((c) => value.includes(c))
          }
          reducedMotion={reducedMotion}
          onPress={() => onPick(f)}
        />
      );
    });
  }
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      {content}
    </View>
  );
}

/** Aparece creciendo desde `BUBBLE_POP_FROM`, una detrás de otra. */
function popIn(delay: number) {
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: BUBBLE_POP_FROM }] },
      animations: {
        opacity: withDelay(
          delay,
          withTiming(1, {
            duration: durations.base,
            easing: motionEasings.out,
          }),
        ),
        transform: [{ scale: withDelay(delay, withSpring(1, springs.snap)) }],
      },
    };
  };
}

function Bubble({
  feeling,
  family,
  size,
  left,
  top,
  order,
  active,
  kept,
  reducedMotion,
  onPress,
}: {
  feeling: Feeling;
  family: EmotionFamilyId;
  size: number;
  left: number;
  top: number;
  order: number;
  active: boolean;
  kept: boolean;
  reducedMotion: boolean;
  onPress: () => void;
}) {
  const tone = FAMILY[family].tone;
  // Flota despacio, cada una a su ritmo y desfasada (quieta con «reducir
  // movimiento»).
  const lift = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    const half = (FLOAT_MS * (1 + (order % 3) * 0.2)) / 2;
    lift.set(
      withDelay(
        (order * durations.hero) % FLOAT_MS,
        withRepeat(
          withSequence(
            withTiming(-FLOAT_LIFT, {
              duration: half,
              easing: motionEasings.inOut,
            }),
            withTiming(0, { duration: half, easing: motionEasings.inOut }),
          ),
          -1,
        ),
      ),
    );
  }, [lift, order, reducedMotion]);
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() }],
  }));

  const longest = Math.max(...feeling.word.split(' ').map((w) => w.length));
  // Ninguna palabra se parte: «Abandono» se partía en «Abandon / o». En
  // negrita una letra ocupa ~0,64 de su tamaño.
  const fontSize = Math.max(
    BUBBLE_MIN_FONT,
    Math.min(BUBBLE_MAX_FONT, (size - 18) / (longest * 0.64)),
  );

  return (
    <Animated.View
      entering={reducedMotion ? undefined : popIn(order * BUBBLE_STAGGER_MS)}
      style={[styles.bubbleSlot, { left, top, width: size, height: size }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, floatStyle]}>
        <PressableFeedback
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={feeling.word}
          accessibilityState={{ selected: kept, expanded: active }}
          style={[
            styles.bubble,
            {
              backgroundColor: active
                ? tone
                : hexAlpha(tone, kept ? '55' : '24'),
              borderColor: active ? tone : hexAlpha(tone, kept ? 'CC' : '66'),
            },
          ]}
        >
          <Text
            style={[
              styles.bubbleText,
              { fontSize, color: active ? N.onAccent : N.text },
            ]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.15}
          >
            {feeling.word}
          </Text>
          {kept ? (
            <MaterialIcons
              name="check"
              size={14}
              color={active ? N.onAccent : tone}
            />
          ) : null}
        </PressableFeedback>
      </Animated.View>
    </Animated.View>
  );
}

// ── Resultados del buscador ──
function Results({
  results,
  onPick,
}: {
  results: Feeling[];
  onPick: (f: Feeling) => void;
}) {
  if (!results.length) {
    return (
      <Text style={styles.noResults}>
        No la encuentro. Prueba con otra palabra, o gira la rueda y explora.
      </Text>
    );
  }
  return (
    <View style={styles.results}>
      {results.map((f) => (
        <PressableFeedback
          key={f.id}
          onPress={() => onPick(f)}
          accessibilityRole="button"
          accessibilityLabel={`${f.word}, en ${feelingPath(f.id)}`}
          style={styles.resultRow}
        >
          <View
            style={[
              styles.resultDot,
              { backgroundColor: FAMILY[f.family].tone },
            ]}
          />
          <Text style={styles.resultWord} numberOfLines={1}>
            {f.word}
          </Text>
          {f.level > 1 ? (
            <Text style={styles.resultPath} numberOfLines={1}>
              {feelingPath(f.parent ?? f.family).replace(/ · /g, ' › ')}
            </Text>
          ) : null}
        </PressableFeedback>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: N.bg },
  glow: { position: 'absolute' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pillFull,
    backgroundColor: N.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: { flex: 1, justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: spacing.md, zIndex: 1 },
  search: {
    height: 44,
    borderRadius: radii.pillFull,
    backgroundColor: N.surface,
    borderColor: N.border,
    color: N.text,
    paddingLeft: spacing.xl + spacing.sm,
  },
  question: {
    ...typography.subhead,
    color: N.textSec,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  famRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  chevron: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  famTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  famName: { ...typography.h0, flexShrink: 1 },
  famHint: {
    ...typography.subhead,
    color: N.textSec,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  middle: { flex: 1, marginTop: spacing.sm },
  bubbleSlot: { position: 'absolute' },
  bubble: {
    flex: 1,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xs + 2,
  },
  bubbleText: {
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  keepFamRow: { alignItems: 'center', paddingVertical: spacing.xs },
  keepFam: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: N.border,
    backgroundColor: N.surface,
    justifyContent: 'center',
  },
  keepFamText: { ...typography.subhead, color: N.text },
  marker: { alignSelf: 'center', marginBottom: -spacing.sm },
  wheelWindow: { overflow: 'hidden' },
  wheelHolder: { position: 'absolute', top: 0 },
  dragHint: {
    ...typography.caption,
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    color: N.textSec,
  },
  results: { paddingHorizontal: spacing.md, gap: spacing.xs + 2 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    minHeight: 54,
    paddingHorizontal: spacing.md,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: N.border,
    backgroundColor: N.surface,
  },
  resultDot: { width: 14, height: 14, borderRadius: radii.pillFull },
  resultWord: {
    ...typography.title,
    fontWeight: '700',
    color: N.text,
    flex: 1,
  },
  resultPath: { ...typography.caption, color: N.textSec, flexShrink: 1 },
  noResults: {
    ...typography.body,
    color: N.textSec,
    paddingHorizontal: spacing.lg,
    lineHeight: 22,
  },
});
