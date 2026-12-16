import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppTextField from '@/components/ui/AppTextField';
import { PRAYER_EMOTIONS } from '@/components/contigo/theme';
import type { EmotionFamilyId } from '@/constants/emotionWheel';
import { durations, springs } from '@/constants/animations';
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
  makePrincipal,
  removeFeeling,
  searchFeelings,
} from '@/utils/emotionWheel';

/**
 * La rueda de emociones de Contigo: «¿Qué te llevas de tu oración?».
 *
 * Tres capas, como la rueda de Alma Serra en la que se basa:
 *   1. la RUEDA de las siete familias, que se gira con el dedo (o se toca un
 *      gajo) y se para sola en la que queda bajo la marca de arriba;
 *   2. la NUBE de burbujas con las emociones de esa familia;
 *   3. al tocar una burbuja, una tarjeta con sus matices para afinar más,
 *      la «i» con la frase que la explica y «Me quedo con…».
 * Arriba, el buscador encuentra cualquier palabra de las tres capas.
 *
 * Se guarda en cualquier nivel (también la familia sola, tocando el centro) y
 * hasta tres palabras; la primera es la principal y es la que colorea el
 * calendario. La lógica (ids, búsqueda, principal) es `utils/emotionWheel.ts`.
 * Decisiones de diseño: docs/funcionalidades/RUEDA_EMOCIONES.md.
 */

/** Colores del sitio donde se pinta (la tarjeta cálida o la noche del temporizador). */
export interface EmotionWheelPalette {
  isDark: boolean;
  text: string;
  textSec: string;
  surface: string;
  border: string;
  accent: string;
}

const SEG = 360 / EMOTION_FAMILY_IDS.length;
/** Radio interior del aro, sobre el exterior. */
const INNER_RATIO = 0.42;
/** Hueco entre gajos, en grados (a cada lado). */
const SEG_GAP = 1.2;
const MIN_WHEEL = 220;
const MAX_WHEEL = 300;
const FAMILY_ICON = 22;
/** Opacidad de los gajos que no están bajo la marca (en oscuro, más: si no
 *  el fondo los embarra). */
const IDLE_SEG_OPACITY = { light: 0.55, dark: 0.75 } as const;

const FAMILY_STYLE = Object.fromEntries(
  PRAYER_EMOTIONS.map((e) => [e.id, e]),
) as Record<EmotionFamilyId, (typeof PRAYER_EMOTIONS)[number]>;

function polar(c: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [c + r * Math.sin(a), c - r * Math.cos(a)];
}

/** El gajo `i` como un sector del aro, con el 0 arriba y en sentido horario. */
function segmentPath(i: number, size: number): string {
  const c = size / 2;
  const R = c;
  const r = c * INNER_RATIO;
  const a0 = i * SEG - SEG / 2 + SEG_GAP;
  const a1 = i * SEG + SEG / 2 - SEG_GAP;
  const [x0, y0] = polar(c, R, a0);
  const [x1, y1] = polar(c, R, a1);
  const [x2, y2] = polar(c, r, a1);
  const [x3, y3] = polar(c, r, a0);
  return `M${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 0 0 ${x3} ${y3} Z`;
}

/** Ángulo de un punto (0 arriba, horario), en grados. */
function touchAngle(x: number, y: number, c: number): number {
  'worklet';
  return (Math.atan2(x - c, -(y - c)) * 180) / Math.PI;
}

function familyIndexAt(rotation: number): number {
  'worklet';
  const n = Math.round(-rotation / SEG) % EMOTION_FAMILY_IDS.length;
  return n < 0 ? n + EMOTION_FAMILY_IDS.length : n;
}

/** El giro más cercano a `from` que deja el gajo `index` arriba. */
function rotationFor(index: number, from: number): number {
  'worklet';
  const base = -index * SEG;
  const turns = Math.round((from - base) / 360);
  return base + turns * 360;
}

export default function EmotionWheel({
  value,
  onChange,
  palette,
  horizontalInset = 96,
  onDragActiveChange,
}: {
  /** Ids elegidos (la primera, la principal). */
  value: readonly string[];
  onChange: (next: string[]) => void;
  palette: EmotionWheelPalette;
  /** Lo que ocupa alrededor (márgenes de la pantalla y la tarjeta). */
  horizontalInset?: number;
  /** Mientras se gira la rueda, el scroll de fuera debería estarse quieto. */
  onDragActiveChange?: (active: boolean) => void;
}) {
  const P = palette;
  const reducedMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const size = Math.max(
    MIN_WHEEL,
    Math.min(MAX_WHEEL, width - horizontalInset),
  );
  const c = size / 2;
  const inner = c * INNER_RATIO;

  const startFamily: EmotionFamilyId =
    (value.length && getFeeling(value[0])?.family) || 'calm';
  const [focus, setFocus] = useState<EmotionFamilyId>(startFamily);
  const [openId, setOpenId] = useState<string | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const [showDef, setShowDef] = useState(false);
  const [query, setQuery] = useState('');

  const rotation = useSharedValue(
    -EMOTION_FAMILY_IDS.indexOf(startFamily) * SEG,
  );
  const lastAngle = useSharedValue(0);
  const lastIndex = useSharedValue(EMOTION_FAMILY_IDS.indexOf(startFamily));

  const fam = FAMILY_STYLE[focus];
  const bubbles = useMemo(() => familyChildren(focus), [focus]);
  const results = useMemo(() => searchFeelings(query), [query]);
  const full = value.length >= MAX_FEELINGS;

  // ── Foco ──
  const focusFamily = (id: EmotionFamilyId) => {
    setFocus(id);
    setOpenId(null);
    setCardId(null);
    setShowDef(false);
  };
  const onWheelIndex = (i: number) => {
    h.select();
    focusFamily(EMOTION_FAMILY_IDS[i]);
  };
  const spinTo = (i: number) => {
    const target = rotationFor(i, rotation.get());
    lastIndex.set(i);
    rotation.set(reducedMotion ? target : withSpring(target, springs.snap));
  };
  /** Lleva la rueda, la nube y la tarjeta a una palabra cualquiera. */
  const reveal = (id: string) => {
    const f = getFeeling(id);
    if (!f) return;
    spinTo(EMOTION_FAMILY_IDS.indexOf(f.family));
    setFocus(f.family);
    setShowDef(false);
    if (f.level === 1) {
      setOpenId(null);
      setCardId(null);
    } else {
      setOpenId(f.level === 2 ? f.id : f.parent);
      setCardId(f.id);
    }
  };

  // ── Gestos de la rueda ──
  const pan = Gesture.Pan()
    .minDistance(4)
    .onBegin((e) => {
      lastAngle.set(touchAngle(e.x, e.y, c));
    })
    .onStart(() => {
      if (onDragActiveChange) scheduleOnRN(onDragActiveChange, true);
    })
    .onUpdate((e) => {
      const a = touchAngle(e.x, e.y, c);
      let d = a - lastAngle.get();
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      lastAngle.set(a);
      rotation.set(rotation.get() + d);
      const i = familyIndexAt(rotation.get());
      if (i !== lastIndex.get()) {
        lastIndex.set(i);
        scheduleOnRN(onWheelIndex, i);
      }
    })
    .onEnd(() => {
      const target = rotationFor(lastIndex.get(), rotation.get());
      rotation.set(reducedMotion ? target : withSpring(target, springs.snap));
    })
    .onFinalize(() => {
      if (onDragActiveChange) scheduleOnRN(onDragActiveChange, false);
    });
  const tap = Gesture.Tap().onEnd((e) => {
    const dist = Math.hypot(e.x - c, e.y - c);
    if (dist < inner || dist > c) return;
    const i = familyIndexAt(rotation.get() - touchAngle(e.x, e.y, c));
    if (i === lastIndex.get()) return;
    lastIndex.set(i);
    rotation.set(
      reducedMotion
        ? rotationFor(i, rotation.get())
        : withSpring(rotationFor(i, rotation.get()), springs.snap),
    );
    scheduleOnRN(onWheelIndex, i);
  });
  const gesture = Gesture.Race(pan, tap);

  const wheelStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.get()}deg` }],
  }));
  // Los iconos giran con la rueda pero se quedan de pie.
  const uprightStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-rotation.get()}deg` }],
  }));

  const onA11yAction = (e: AccessibilityActionEvent) => {
    const step = e.nativeEvent.actionName === 'increment' ? 1 : -1;
    const n = EMOTION_FAMILY_IDS.length;
    const i = (EMOTION_FAMILY_IDS.indexOf(focus) + step + n) % n;
    spinTo(i);
    onWheelIndex(i);
  };

  // ── Elegir ──
  const keep = (id: string) => {
    if (value.includes(id) || full) {
      h.limit();
      return;
    }
    h.add();
    onChange(addFeeling(value, id));
  };

  const bubbleBg = (f: EmotionFamilyId, active = false) => {
    const s = FAMILY_STYLE[f];
    if (P.isDark) return hexAlpha(s.tone, active ? '66' : '38');
    return active ? s.tone : s.color;
  };
  const bubbleInk = (f: EmotionFamilyId) =>
    P.isDark ? FAMILY_STYLE[f].color : FAMILY_STYLE[f].iconColor;

  const card = cardId ? getFeeling(cardId) : null;
  const open = openId ? getFeeling(openId) : null;
  const cardKept = !!card && value.includes(card.id);
  const keepLabel = !card
    ? ''
    : cardKept
      ? `Ya te llevas «${card.word}»`
      : full
        ? 'Ya tienes tres: quita una para cambiar'
        : `Me quedo con «${card.word}»`;

  return (
    <View style={styles.root}>
      {/* ── Lo elegido ── */}
      {value.length ? (
        <View style={styles.tray}>
          <View style={styles.trayRow}>
            {value.map((id, idx) => {
              const f = getFeeling(id);
              if (!f) return null;
              return (
                <View
                  key={id}
                  style={[
                    styles.keptChip,
                    { backgroundColor: bubbleBg(f.family, idx === 0) },
                  ]}
                >
                  <PressableFeedback
                    onPress={() => {
                      if (idx === 0) return;
                      h.select();
                      onChange(makePrincipal(value, id));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      idx === 0
                        ? `${f.word}, la principal`
                        : `${f.word}. Toca para que sea la principal`
                    }
                    style={styles.keptMain}
                  >
                    {idx === 0 ? (
                      <MaterialIcons
                        name="star"
                        size={14}
                        color={bubbleInk(f.family)}
                      />
                    ) : null}
                    <Text
                      style={[styles.keptText, { color: bubbleInk(f.family) }]}
                    >
                      {f.word}
                    </Text>
                  </PressableFeedback>
                  <PressableFeedback
                    onPress={() => {
                      h.remove();
                      onChange(removeFeeling(value, id));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${f.word}`}
                    hitSlop={8}
                    style={styles.keptRemove}
                  >
                    <MaterialIcons
                      name="close"
                      size={14}
                      color={bubbleInk(f.family)}
                    />
                  </PressableFeedback>
                </View>
              );
            })}
          </View>
          {value.length > 1 ? (
            <Text style={[styles.note, { color: P.textSec }]}>
              La primera es la principal: es la que colorea tu calendario.
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* ── Buscador ── */}
      <View>
        <AppTextField
          value={query}
          onChangeText={setQuery}
          placeholder="Busca una palabra: agradecido, paz…"
          placeholderTextColor={P.textSec}
          accentColor={P.accent}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel="Buscar una emoción"
          style={{
            backgroundColor: P.surface,
            borderColor: P.border,
            color: P.text,
          }}
        />
        {query.trim().length >= 2 ? (
          <View
            style={[
              styles.results,
              { borderColor: P.border, backgroundColor: P.surface },
            ]}
          >
            {results.length ? (
              results.map((f) => (
                <PressableFeedback
                  key={f.id}
                  onPress={() => {
                    h.select();
                    setQuery('');
                    reveal(f.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.word}, en ${feelingPath(f.id)}`}
                  style={styles.resultRow}
                >
                  <View
                    style={[
                      styles.resultDot,
                      { backgroundColor: FAMILY_STYLE[f.family].tone },
                    ]}
                  />
                  <Text style={[styles.resultWord, { color: P.text }]}>
                    {f.word}
                  </Text>
                  {f.level > 1 ? (
                    <Text
                      numberOfLines={1}
                      style={[styles.resultPath, { color: P.textSec }]}
                    >
                      {feelingPath(f.parent ?? f.family)}
                    </Text>
                  ) : null}
                </PressableFeedback>
              ))
            ) : (
              <Text
                style={[styles.note, styles.noResults, { color: P.textSec }]}
              >
                No la encontramos. Prueba con otra parecida o busca en la rueda.
              </Text>
            )}
          </View>
        ) : null}
      </View>

      {/* ── La rueda ── */}
      <View style={styles.wheelBlock}>
        <MaterialIcons
          name="arrow-drop-down"
          size={28}
          color={P.accent}
          style={styles.marker}
        />
        <View
          style={{ width: size, height: size }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Rueda de emociones"
          accessibilityHint="Desliza arriba o abajo para cambiar de familia"
          accessibilityValue={{ text: fam.label }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onA11yAction}
        >
          <GestureDetector gesture={gesture}>
            <Animated.View style={[StyleSheet.absoluteFill, wheelStyle]}>
              <Svg width={size} height={size}>
                {EMOTION_FAMILY_IDS.map((id, i) => (
                  <Path
                    key={id}
                    d={segmentPath(i, size)}
                    fill={FAMILY_STYLE[id].tone}
                    opacity={
                      id === focus
                        ? 1
                        : IDLE_SEG_OPACITY[P.isDark ? 'dark' : 'light']
                    }
                  />
                ))}
              </Svg>
              {EMOTION_FAMILY_IDS.map((id, i) => {
                const [x, y] = polar(c, (c + inner) / 2, i * SEG);
                return (
                  <Animated.View
                    key={id}
                    pointerEvents="none"
                    style={[
                      styles.segIcon,
                      {
                        left: x - FAMILY_ICON / 2,
                        top: y - FAMILY_ICON / 2,
                      },
                      uprightStyle,
                    ]}
                  >
                    <MaterialIcons
                      name={FAMILY_STYLE[id].icon}
                      size={FAMILY_ICON}
                      color={FAMILY_STYLE[id].iconColor}
                    />
                  </Animated.View>
                );
              })}
            </Animated.View>
          </GestureDetector>

          {/* Centro: la familia bajo la marca; tocarlo se la queda. */}
          <PressableFeedback
            onPress={() => {
              // El centro va y viene: si la familia ya está, la quita.
              if (value.includes(focus)) {
                h.remove();
                onChange(removeFeeling(value, focus));
              } else keep(focus);
            }}
            accessibilityRole="button"
            accessibilityLabel={
              value.includes(focus)
                ? `Quitar ${fam.label}`
                : `Me quedo con ${fam.label}`
            }
            style={[
              styles.center,
              {
                width: inner * 2 - spacing.md,
                height: inner * 2 - spacing.md,
                left: c - inner + spacing.md / 2,
                top: c - inner + spacing.md / 2,
                backgroundColor: bubbleBg(focus),
              },
            ]}
          >
            <Text
              style={[styles.centerWord, { color: bubbleInk(focus) }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {fam.label}
            </Text>
            <MaterialIcons
              name={value.includes(focus) ? 'check' : 'add'}
              size={18}
              color={bubbleInk(focus)}
            />
          </PressableFeedback>
        </View>
        <Text style={[styles.note, styles.centered, { color: P.textSec }]}>
          Gira la rueda o toca una familia
        </Text>
      </View>

      {/* ── La nube de la familia ── */}
      <Animated.View
        key={focus}
        entering={reducedMotion ? undefined : FadeIn.duration(durations.base)}
        style={styles.cloud}
      >
        {bubbles.map((b) => {
          const active = b.id === openId;
          const kept = value.includes(b.id);
          return (
            <PressableFeedback
              key={b.id}
              onPress={() => {
                h.select();
                setShowDef(false);
                setOpenId(active ? null : b.id);
                setCardId(active ? null : b.id);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: active, selected: kept }}
              accessibilityLabel={b.word}
              style={[
                styles.bubble,
                { backgroundColor: bubbleBg(focus, active) },
                active && { borderColor: bubbleInk(focus) },
              ]}
            >
              {kept ? (
                <MaterialIcons
                  name="check"
                  size={14}
                  color={bubbleInk(focus)}
                />
              ) : null}
              <Text style={[styles.bubbleText, { color: bubbleInk(focus) }]}>
                {b.word}
              </Text>
            </PressableFeedback>
          );
        })}
      </Animated.View>

      {/* ── Afinar ── */}
      {open && card ? (
        <Animated.View
          key={open.id}
          entering={reducedMotion ? undefined : FadeIn.duration(durations.base)}
          style={[
            styles.card,
            { borderColor: P.border, backgroundColor: P.surface },
          ]}
        >
          <View style={styles.cardHead}>
            <Text style={[styles.cardWord, { color: P.text }]}>
              {card.word}
            </Text>
            <PressableFeedback
              onPress={() => setShowDef((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showDef }}
              accessibilityLabel={`Qué es ${card.word}`}
              style={styles.infoBtn}
            >
              <MaterialIcons name="info-outline" size={18} color={P.textSec} />
            </PressableFeedback>
          </View>
          {showDef ? (
            <Text style={[styles.def, { color: P.textSec }]}>{card.def}</Text>
          ) : null}

          {open.children.length ? (
            <>
              <Text style={[styles.note, { color: P.textSec }]}>
                Afina un poco más, si quieres
              </Text>
              <View style={styles.chips}>
                {open.children.map((tid) => {
                  const t = getFeeling(tid);
                  if (!t) return null;
                  const on = cardId === tid;
                  return (
                    <PressableFeedback
                      key={tid}
                      onPress={() => {
                        h.select();
                        setShowDef(false);
                        setCardId(on ? open.id : tid);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={t.word}
                      style={[
                        styles.chip,
                        { backgroundColor: bubbleBg(focus, on) },
                      ]}
                    >
                      <Text
                        style={[styles.chipText, { color: bubbleInk(focus) }]}
                      >
                        {t.word}
                      </Text>
                    </PressableFeedback>
                  );
                })}
              </View>
            </>
          ) : null}

          <PressableFeedback
            onPress={() => keep(card.id)}
            isDisabled={cardKept || full}
            accessibilityRole="button"
            accessibilityLabel={keepLabel}
            accessibilityState={{ disabled: cardKept || full }}
            style={[
              styles.keepBtn,
              { backgroundColor: FAMILY_STYLE[focus].tone },
              (cardKept || full) && styles.keepOff,
            ]}
          >
            <Text
              style={[
                styles.keepText,
                { color: FAMILY_STYLE[focus].iconColor },
              ]}
            >
              {keepLabel}
            </Text>
          </PressableFeedback>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  tray: { gap: spacing.xs },
  trayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  keptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pillFull,
    paddingLeft: spacing.sm,
  },
  keptMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.xs,
  },
  keptText: { ...typography.subhead, fontWeight: '600' },
  keptRemove: {
    minWidth: 32,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: spacing.xs,
  },
  note: { ...typography.footnote },
  centered: { textAlign: 'center' },
  noResults: { padding: spacing.md },
  results: {
    marginTop: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  resultDot: { width: 10, height: 10, borderRadius: radii.pillFull },
  resultWord: { ...typography.body, fontWeight: '600' },
  resultPath: { ...typography.caption, flexShrink: 1 },
  wheelBlock: { alignItems: 'center', gap: spacing.xs },
  marker: { marginBottom: -spacing.sm },
  segIcon: {
    position: 'absolute',
    width: FAMILY_ICON,
    height: FAMILY_ICON,
  },
  center: {
    position: 'absolute',
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm,
  },
  centerWord: { ...typography.title },
  cloud: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  bubbleText: { ...typography.subhead, fontWeight: '600' },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  cardWord: { ...typography.title, flex: 1 },
  infoBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.sm,
  },
  def: { ...typography.subhead },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
  },
  chipText: { ...typography.caption, fontWeight: '600' },
  keepBtn: {
    minHeight: 48,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  keepOff: { opacity: 0.55 },
  keepText: { ...typography.button, textAlign: 'center' },
});
