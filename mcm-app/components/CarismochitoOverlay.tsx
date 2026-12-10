import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { useCarismochito } from '@/contexts/CarismochitoContext';
import { useCarismochitoHunt } from '@/contexts/CarismochitoHuntContext';
import { useToast } from '@/contexts/AppToastContext';
import {
  RARITY_LABEL,
  pickVariant,
  type CarismochitoVariant,
} from '@/utils/carismochitoCollection';
import { h } from '@/utils/haptics';
import { useShakeDetector } from '@/hooks/useShakeDetector';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import ChargeDots from '@/components/CarismochitoChargeDots';
import { AwakenFlash, CelebrationBurst } from '@/components/CarismochitoAwaken';
import {
  CarismoBurst,
  LightRays,
  ShockRing,
} from '@/components/CarismochitoFx';
import {
  CarismochitoOnboarding,
  CarismochitoExitConfirm,
  CarismochitoIconAsk,
} from '@/components/CarismochitoDialogs';
import { CarismoColors, CarismochitoPalettes } from '@/constants/colors';
import { motionEasings, springs } from '@/constants/animations';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

/* Verdes del HUD del modo (distintos tonos). */
const G = CarismoColors.light; // verde principal
const G_LIGHT = CarismoColors.dark; // verde lima claro
const G_GLOW = CarismoColors.glow; // verde brillo
const G_DARK = CarismoColors.deep; // verde casi negro

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/* -------------------------------------------------------------------------- */
/* Cuenta atrás: el modo «se carga»                                           */
/* -------------------------------------------------------------------------- */
/*
 * Tres segundos que tienen que sentirse como algo que se carga y va a
 * estallar: rayos de luz que giran y ganan fuerza, una onda de choque en cada
 * segundo, el número que entra de un golpe y la mascota temblando cada vez
 * más. Todo en el hilo de UI y solo con transform/opacity.
 */

const RING_SIZE = 230;
const RING_STROKE = 10;
// Deja sitio al brillo ancho del trazo: si no, el SVG lo recorta en cuadrado.
const RING_R = (RING_SIZE - RING_STROKE * 2.4) / 2;
const RING_C = 2 * Math.PI * RING_R;
/** Entrada del fondo y del contenido. */
const ENTER_MS = 320;
/** Golpe de cada número al entrar. */
const NUMBER_MS = 420;
/** Medio ciclo del temblor de la mascota (rápido: es un zumbido). */
const SHIVER_MS = 55;

function CountdownScreen({
  countdown,
  totalSeconds,
  onCancel,
  reducedMotion,
}: {
  countdown: number;
  totalSeconds: number;
  onCancel: () => void;
  reducedMotion: boolean;
}) {
  const insets = useSafeAreaInsets();
  const enter = useSharedValue(0);
  const numberIn = useSharedValue(1);
  const punch = useSharedValue(0);
  const shiver = useSharedValue(0);
  // Progreso continuo de toda la cuenta atrás: 0 → 1.
  const progress = useSharedValue(0);

  useEffect(() => {
    enter.set(withTiming(1, { duration: ENTER_MS, easing: motionEasings.out }));
    progress.set(
      withTiming(1, {
        duration: totalSeconds * 1000,
        easing: Easing.linear,
      }),
    );
    if (!reducedMotion) {
      shiver.set(withRepeat(withTiming(1, { duration: SHIVER_MS }), -1, true));
    }
    return () => {
      cancelAnimation(progress);
      cancelAnimation(shiver);
    };
  }, [enter, progress, shiver, totalSeconds, reducedMotion]);

  useEffect(() => {
    // Cada segundo: el número entra desde grande y desenfocado (escala +
    // opacidad) y la mascota recibe un golpe.
    numberIn.set(0);
    numberIn.set(
      withTiming(1, { duration: NUMBER_MS, easing: motionEasings.out }),
    );
    punch.set(1);
    punch.set(
      withTiming(0, { duration: NUMBER_MS, easing: motionEasings.out }),
    );
  }, [countdown, numberIn, punch]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: enter.get() }));
  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(enter.get(), [0, 1], [24, 0]) },
      { scale: interpolate(enter.get(), [0, 1], [0.94, 1]) },
    ],
  }));
  const numberStyle = useAnimatedStyle(() => ({
    opacity: numberIn.get(),
    transform: [{ scale: interpolate(numberIn.get(), [0, 1], [1.9, 1]) }],
  }));
  const mascotStyle = useAnimatedStyle(() => {
    const p = progress.get();
    // El temblor crece con la carga: casi nada al empezar, 3 px al final.
    const amp = reducedMotion ? 0 : 0.4 + 2.6 * p;
    return {
      transform: [
        { translateX: (shiver.get() - 0.5) * 2 * amp },
        { scale: 0.92 + 0.14 * p + 0.1 * punch.get() },
      ],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.18 + 0.4 * progress.get() + 0.3 * punch.get(),
    transform: [{ scale: 0.8 + 0.35 * progress.get() + 0.08 * punch.get() }],
  }));
  // El anillo es una prop de SVG, no un estilo: va por `useAnimatedProps`.
  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: interpolate(progress.get(), [0, 1], [0, RING_C]),
  }));
  const ringGlowProps = useAnimatedProps(() => ({
    strokeDashoffset: interpolate(progress.get(), [0, 1], [0, RING_C]),
  }));

  return (
    <Animated.View
      style={[styles.countdownRoot, rootStyle]}
      pointerEvents="auto"
    >
      <LinearGradient
        colors={[CarismoColors.abyss, G_DARK, CarismoColors.deepEdge]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {reducedMotion ? null : <LightRays intensity={progress} />}
      {/* Halo difuso que crece con la carga */}
      <View pointerEvents="none" style={styles.haloOuter}>
        <Animated.View style={[styles.halo, glowStyle]} />
      </View>
      {/* Una onda de choque por segundo */}
      {reducedMotion ? null : <ShockRing key={countdown} size={RING_SIZE} />}

      <Animated.View
        style={[
          styles.countdownContent,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
          contentStyle,
        ]}
      >
        <Text style={styles.activatingLabel}>Despertando a</Text>
        <Text style={styles.carismoTitle}>CARISMOCHITO</Text>

        {/* Anillo + mascota cargándose + número dentro */}
        <View style={styles.ringBox}>
          <Svg
            width={RING_SIZE}
            height={RING_SIZE}
            style={StyleSheet.absoluteFill}
          >
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_R}
              stroke="rgba(255,255,255,0.10)"
              strokeWidth={RING_STROKE}
              fill="none"
            />
            {/* Brillo ancho y suave bajo el trazo: el anillo «arde». */}
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_R}
              stroke={G_GLOW}
              strokeOpacity={0.25}
              strokeWidth={RING_STROKE * 2.4}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${RING_C} ${RING_C}`}
              animatedProps={ringGlowProps}
              transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
            />
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_R}
              stroke={G_LIGHT}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${RING_C} ${RING_C}`}
              animatedProps={ringProps}
              // Empieza arriba (12 en punto).
              transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
            />
          </Svg>

          <View style={styles.ringInner} pointerEvents="none">
            <Animated.View style={mascotStyle}>
              <CarismochitoMascot size={132} dance={2} />
            </Animated.View>
            <Animated.Text style={[styles.number, numberStyle]}>
              {countdown}
            </Animated.Text>
          </View>
        </View>

        <Text style={styles.subtle}>
          Agita otra vez o pulsa Cancelar para cortar
        </Text>

        <PressableFeedback
          onPress={onCancel}
          style={styles.cancelBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Cancelar la activación"
        >
          <Text style={styles.cancelText}>Cancelar</Text>
        </PressableFeedback>
      </Animated.View>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Mascota que se asoma girada 90° desde un lateral, de vez en cuando          */
/* -------------------------------------------------------------------------- */

const PEEK_SIZE = 96;
/** Cuánto salta hacia dentro al atraparlo. */
const CATCH_JUMP = 64;
/** La captura entera: salto + remolino hasta desaparecer. */
const CATCH_MS = 760;
/** Cuánto del cuerpo queda dentro de la pantalla cuando asoma. */
const PEEK_REVEAL = 58;
/** Tiempo visible asomándose antes de retirarse. */
const PEEK_HOLD_MS = 2200;
/** Rango aleatorio entre asomadas (raro: un guiño de vez en cuando). */
const PEEK_MIN_GAP_MS = 45000;
const PEEK_MAX_GAP_MS = 90000;

/** Con la caza encendida se asoma más a menudo: si no, probarla es eterno. */
const HUNT_MIN_GAP_MS = 20000;
const HUNT_MAX_GAP_MS = 45000;
/** Y se queda un poco más, para que dé tiempo a tocarlo. */
const HUNT_HOLD_MS = 3000;
/** Anillo que se abre donde lo atrapas. */
const CATCH_RING = 90;

function randomGap(hunting: boolean) {
  const [min, max] = hunting
    ? [HUNT_MIN_GAP_MS, HUNT_MAX_GAP_MS]
    : [PEEK_MIN_GAP_MS, PEEK_MAX_GAP_MS];
  return min + Math.random() * (max - min);
}

type Peek = {
  side: 'left' | 'right';
  topPct: number;
  /** `null` = el de siempre, sin caza. */
  variant: CarismochitoVariant | null;
};

/**
 * El cuerpo de la asomada. Va en su propio componente porque `hiddenX`/`shownX`
 * sólo se conocen DESPUÉS del `if (!peek) return null`, y `useAnimatedStyle` no
 * puede ir detrás de un return condicional.
 */
function PeekMascotBody({
  slide,
  caught,
  isRight,
  hiddenX,
  shownX,
  topPct,
  palette,
  onCatch,
}: {
  slide: SharedValue<number>;
  caught: SharedValue<number>;
  isRight: boolean;
  hiddenX: number;
  shownX: number;
  topPct: number;
  palette: CarismochitoVariant['palette'];
  /** Solo con la caza encendida: sin esto, no se puede tocar. */
  onCatch: (() => void) | null;
}) {
  const style = useAnimatedStyle(() => {
    // Al atraparlo, en dos tiempos: sale del escondite de un salto (se
    // endereza, crece y entra en pantalla) y luego se lo «traga» la colección
    // girando sobre sí mismo hasta desaparecer.
    const c = caught.get();
    const inward = isRight ? -CATCH_JUMP : CATCH_JUMP;
    const lean = isRight ? -90 : 90;
    return {
      opacity: slide.get() * interpolate(c, [0, 0.8, 1], [1, 1, 0]),
      transform: [
        {
          translateX:
            interpolate(slide.get(), [0, 1], [hiddenX, shownX]) +
            inward * interpolate(c, [0, 0.35, 1], [0, 1, 1.1]),
        },
        { translateY: interpolate(c, [0, 0.35, 1], [0, -18, -40]) },
        // Girada 90°: asoma tumbada de lado desde el borde. Al atraparlo se
        // endereza y, al final, da una vuelta entera mientras se encoge.
        {
          rotate: `${interpolate(c, [0, 0.35, 1], [lean, 0, -lean * 4])}deg`,
        },
        { scale: interpolate(c, [0, 0.35, 1], [1, 1.75, 0]) },
      ],
    };
  });

  const mascot = (
    <CarismochitoMascot size={PEEK_SIZE} dance={1} palette={palette} />
  );

  return (
    <Animated.View
      pointerEvents={onCatch ? 'auto' : 'none'}
      style={[
        styles.peekMascot,
        isRight ? { right: 0 } : { left: 0 },
        { top: `${topPct * 100}%` },
        style,
      ]}
    >
      {onCatch ? (
        <PressableFeedback
          onPress={onCatch}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="¡Un Carismochito! Tócalo para atraparlo"
        >
          {mascot}
        </PressableFeedback>
      ) : (
        mascot
      )}
    </Animated.View>
  );
}

function SidePeekMascot() {
  const { huntEnabled, suppressed, summonToken, catchCarismochito } =
    useCarismochitoHunt();
  const { toast } = useToast();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [peek, setPeek] = useState<Peek | null>(null);
  // Chispas al atraparlo, donde estaba. `key` para que dos capturas seguidas
  // monten dos explosiones y no reutilicen la anterior.
  const [sparks, setSparks] = useState<{
    x: number;
    y: number;
    key: number;
    /** Raro o legendario: más chispas y un segundo anillo. */
    rare: boolean;
    colors: string[];
  } | null>(null);
  const slide = useSharedValue(0);
  const caught = useSharedValue(0);
  const sideRef = useRef<'left' | 'right'>('right');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // El bucle de asomadas vive en un efecto; lo que cambia mientras corre se
  // lee por ref para no reiniciar el bucle (y su primera asomada) cada vez.
  const huntRef = useRef(huntEnabled);
  const suppressedRef = useRef(suppressed);
  const cancelledRef = useRef(false);
  const startPeekRef = useRef<() => void>(() => {});
  const catchingRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const scheduleNext = useCallback(
    (delay: number) => {
      clearTimer();
      timerRef.current = setTimeout(() => {
        if (cancelledRef.current) return;
        startPeekRef.current();
      }, delay);
    },
    [clearTimer],
  );

  const finishPeek = useCallback(() => {
    if (cancelledRef.current) return;
    catchingRef.current = false;
    setPeek(null);
    scheduleNext(randomGap(huntRef.current));
  }, [scheduleNext]);

  const startPeek = useCallback(() => {
    // En una pantalla protegida (lectura, presentación) no se asoma: se
    // vuelve a intentar más tarde, sin gastar la asomada.
    if (suppressedRef.current) {
      scheduleNext(randomGap(huntRef.current));
      return;
    }
    const hunting = huntRef.current;
    sideRef.current = sideRef.current === 'right' ? 'left' : 'right';
    setPeek({
      side: sideRef.current,
      // Altura aleatoria, entre el 25% y el 60% de la pantalla.
      topPct: 0.25 + Math.random() * 0.35,
      variant: hunting ? pickVariant() : null,
    });
    caught.set(0);
    slide.set(0);
    slide.set(
      withSequence(
        withSpring(1, { stiffness: 70, damping: 9, mass: 1 }),
        withDelay(
          hunting ? HUNT_HOLD_MS : PEEK_HOLD_MS,
          withTiming(
            0,
            { duration: 380, easing: Easing.in(Easing.cubic) },
            (finished) => {
              'worklet';
              // Si se canceló porque lo han atrapado, el cierre lo lleva la
              // animación de captura, no esta.
              if (finished) scheduleOnRN(finishPeek);
            },
          ),
        ),
      ),
    );
  }, [caught, slide, scheduleNext, finishPeek]);
  // Refs al día tras cada render (en un efecto, no durante el render). Se
  // declara antes que los efectos que las leen, así que corre primero.
  useEffect(() => {
    huntRef.current = huntEnabled;
    suppressedRef.current = suppressed;
    startPeekRef.current = startPeek;
  });

  useEffect(() => {
    cancelledRef.current = false;
    // Primera asomada relativamente pronto para dar señal de vida del modo.
    scheduleNext(6000 + Math.random() * 6000);
    return () => {
      cancelledRef.current = true;
      clearTimer();
      cancelAnimation(slide);
      cancelAnimation(caught);
    };
  }, [scheduleNext, clearTimer, slide, caught]);

  // "Que aparezca ya", desde el laboratorio.
  useEffect(() => {
    if (summonToken === 0) return;
    clearTimer();
    cancelAnimation(slide);
    catchingRef.current = false;
    startPeekRef.current();
  }, [summonToken, clearTimer, slide]);

  // Si se entra en una pantalla protegida con él asomado, se esconde ya.
  useEffect(() => {
    if (!suppressed || !peek || catchingRef.current) return;
    slide.set(
      withTiming(0, { duration: 200 }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(finishPeek);
      }),
    );
  }, [suppressed, peek, slide, finishPeek]);

  const onCatch = useCallback(() => {
    if (!peek?.variant || catchingRef.current) return;
    catchingRef.current = true;
    const result = catchCarismochito(peek.variant.id);
    h.formSuccess();
    if (!reducedMotion) {
      // Donde aterriza el salto, que es donde estalla.
      const inset = PEEK_REVEAL / 2 + CATCH_JUMP;
      const v = peek.variant;
      const pal = v.palette ? CarismochitoPalettes[v.palette] : null;
      setSparks({
        x: peek.side === 'right' ? width - inset : inset,
        y: peek.topPct * height + PEEK_SIZE / 2 - 18,
        key: Date.now(),
        rare: v.rarity === 'raro' || v.rarity === 'legendario',
        colors: [
          pal?.skin ?? G,
          pal?.mohawkA ?? G_GLOW,
          pal?.mohawkB ?? G_LIGHT,
          G_GLOW,
          CarismoColors.onDeep,
        ],
      });
    }
    cancelAnimation(slide);
    slide.set(1);
    caught.set(
      withTiming(
        1,
        { duration: CATCH_MS, easing: motionEasings.out },
        (finished) => {
          'worklet';
          // Si una aparición forzada la interrumpe, no cerrar la nueva.
          if (finished) scheduleOnRN(finishPeek);
        },
      ),
    );
    if (result) {
      const rarity = RARITY_LABEL[result.variant.rarity];
      toast.show({
        variant: 'success',
        label: result.isNew
          ? `¡Nuevo! ${result.variant.name} · ${rarity}`
          : `${result.variant.name} atrapado · llevas ${result.count}`,
      });
    }
  }, [
    peek,
    catchCarismochito,
    slide,
    caught,
    finishPeek,
    toast,
    reducedMotion,
    width,
    height,
  ]);

  const sparksLayer = sparks ? (
    <View pointerEvents="none" style={styles.peekRoot} key={sparks.key}>
      <View
        style={[
          styles.catchRing,
          { left: sparks.x - CATCH_RING / 2, top: sparks.y - CATCH_RING / 2 },
        ]}
      >
        <ShockRing size={CATCH_RING} color={sparks.colors[0]} to={2.4} />
        {sparks.rare ? (
          <ShockRing
            size={CATCH_RING * 0.7}
            color={sparks.colors[2]}
            to={3.6}
            durationMs={CATCH_MS + 300}
          />
        ) : null}
      </View>
      <CarismoBurst
        count={sparks.rare ? 34 : 20}
        power={sparks.rare ? 620 : 460}
        durationMs={sparks.rare ? 1300 : 1000}
        origin={{ x: sparks.x, y: sparks.y }}
        palette={sparks.colors}
        onDone={() => setSparks(null)}
      />
    </View>
  ) : null;

  if (!peek) return sparksLayer;

  const isRight = peek.side === 'right';
  // Oculta fuera de pantalla → asoma dejando PEEK_REVEAL px dentro.
  const hiddenX = isRight ? PEEK_SIZE : -PEEK_SIZE;
  const shownX = isRight ? PEEK_SIZE - PEEK_REVEAL : -(PEEK_SIZE - PEEK_REVEAL);

  return (
    <View pointerEvents="box-none" style={styles.peekRoot}>
      <PeekMascotBody
        slide={slide}
        caught={caught}
        isRight={isRight}
        hiddenX={hiddenX}
        shownX={shownX}
        topPct={peek.topPct}
        palette={peek.variant?.palette ?? null}
        onCatch={peek.variant ? onCatch : null}
      />
      {sparksLayer}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Badge flotante                                                             */
/* -------------------------------------------------------------------------- */

/** Tiempo que el badge superior permanece visible antes de retirarse solo. */
const BADGE_VISIBLE_MS = 4200;
/** El badge entra cuando el despertar ya ha abierto la pantalla. */
const BADGE_DELAY_MS = 450;
/** Destello que le cruza una vez al llegar. */
const SHINE_MS = 900;
const SHINE_DELAY_MS = 350;
const BADGE_EXIT_MS = 420;

function FloatingBadge({ onOpenInfo }: { onOpenInfo: () => void }) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(0);
  const shine = useSharedValue(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // Celebración: aquí sí rebota (design.md §6, «bouncy solo para
    // celebración»).
    enter.set(withDelay(BADGE_DELAY_MS, withSpring(1, springs.pop)));
    if (!reducedMotion) {
      shine.set(
        withDelay(
          BADGE_DELAY_MS + SHINE_DELAY_MS,
          withTiming(1, { duration: SHINE_MS, easing: motionEasings.inOut }),
        ),
      );
    }

    // Se asoma para anunciar el modo y, pasados unos segundos, se desliza
    // hacia arriba y se desmonta para no estorbar (se sigue saliendo agitando).
    const t = setTimeout(() => {
      enter.set(
        withTiming(
          0,
          { duration: BADGE_EXIT_MS, easing: Easing.in(Easing.cubic) },
          () => {
            'worklet';
            scheduleOnRN(setHidden, true);
          },
        ),
      );
    }, BADGE_DELAY_MS + BADGE_VISIBLE_MS);
    return () => {
      clearTimeout(t);
      cancelAnimation(enter);
      cancelAnimation(shine);
    };
  }, [enter, shine, reducedMotion]);

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get()),
    transform: [
      { translateY: interpolate(enter.get(), [0, 1], [-70, 0]) },
      { scale: interpolate(enter.get(), [0, 1], [0.7, 1]) },
    ],
  }));
  const shineStyle = useAnimatedStyle(() => ({
    opacity: shine.get() > 0 && shine.get() < 1 ? 1 : 0,
    transform: [
      { translateX: interpolate(shine.get(), [0, 1], [-90, 320]) },
      { rotate: '18deg' },
    ],
  }));

  if (hidden) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.badgeRoot, { top: insets.top + 8 }, badgeStyle]}
    >
      <PressableFeedback
        onPress={onOpenInfo}
        accessibilityRole="button"
        accessibilityLabel="Modo Carismochito activo. Tócame para saber más"
        style={styles.badge}
        hitSlop={6}
      >
        <CarismochitoMascot size={38} dance={1} />
        <View style={styles.badgeText}>
          <Text style={styles.badgeTitle}>MODO CARISMOCHITO</Text>
          <Text style={styles.badgeSubtitle}>Tócame para saber más</Text>
        </View>
        {/* El recorte va aparte: con `overflow` en el badge, iOS perdería su
            sombra. */}
        <View pointerEvents="none" style={styles.shineClip}>
          <Animated.View style={[styles.shine, shineStyle]}>
            <LinearGradient
              colors={[
                'rgba(255,255,255,0)',
                'rgba(232,255,184,0.55)',
                'rgba(255,255,255,0)',
              ]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
      </PressableFeedback>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Overlay principal                                                          */
/* -------------------------------------------------------------------------- */

export default function CarismochitoOverlay() {
  const {
    state,
    countdown,
    countdownSeconds,
    freshlyActivated,
    chargeCount,
    shakesNeeded,
    toggleByShake,
    cancelCountdown,
    onboardingVisible,
    openOnboarding,
    dismissOnboarding,
    requestExit,
    exitConfirmVisible,
    confirmExit,
    cancelExit,
    iconAskVisible,
    chooseAppIcon,
    openIconAsk,
    appIconOn,
    canChangeIcon,
  } = useCarismochito();

  const { huntEnabled, suppressed } = useCarismochitoHunt();
  const reducedMotion = useReducedMotion();

  // El contexto decide qué hacer con cada sacudida según el estado. El
  // acelerómetro se pausa en las pantallas de lectura y presentación (las
  // mismas donde no se asoma la mascota): en el atril, con el móvil en un
  // soporte, solo gastaba hilo JS y podía activar el modo sin querer.
  useShakeDetector(toggleByShake, { enabled: !suppressed });

  return (
    <>
      {state === 'active' ? <SidePeekMascot /> : null}
      {/* Celebración (despertar + explosión + badge) sólo en activación
          nueva, no al restaurar el modo al reabrir la app. */}
      {state === 'active' && freshlyActivated ? (
        <AwakenFlash reducedMotion={reducedMotion} />
      ) : null}
      {state === 'active' && freshlyActivated && !reducedMotion ? (
        <CelebrationBurst />
      ) : null}
      {state === 'active' && freshlyActivated ? (
        <FloatingBadge onOpenInfo={openOnboarding} />
      ) : null}
      {state === 'idle' && chargeCount > 0 ? (
        <ChargeDots count={chargeCount} total={shakesNeeded} />
      ) : null}
      {state === 'countingDown' ? (
        <View style={styles.modalRoot} pointerEvents="auto">
          <CountdownScreen
            countdown={countdown}
            totalSeconds={countdownSeconds}
            onCancel={cancelCountdown}
            reducedMotion={reducedMotion}
          />
        </View>
      ) : null}
      {/* Explicación / onboarding del modo (primera activación o al tocar el
          badge). */}
      <CarismochitoOnboarding
        visible={onboardingVisible}
        onDismiss={dismissOnboarding}
        onExit={state === 'active' ? requestExit : undefined}
        huntEnabled={huntEnabled}
        onChangeIcon={
          state === 'active' && canChangeIcon ? openIconAsk : undefined
        }
        appIconOn={appIconOn}
      />
      {/* ¿Cambiar también el icono de la app? Nunca se cambia sin preguntar. */}
      <CarismochitoIconAsk
        visible={iconAskVisible}
        currentlyOn={appIconOn}
        onChoose={chooseAppIcon}
      />
      {/* Confirmación antes de salir (tras un par de sacudidas fuertes). */}
      <CarismochitoExitConfirm
        visible={exitConfirmVisible}
        onConfirm={confirmExit}
        onCancel={cancelExit}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Estilos                                                                    */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  /* Mascota asomándose girada 90° desde un lateral */
  peekRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 9300,
    elevation: 52,
  },
  peekMascot: {
    position: 'absolute',
    ...Platform.select({
      ios: {
        shadowColor: G_GLOW,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.7,
        shadowRadius: 14,
      },
      android: { elevation: 12 },
      default: {
        // `drop-shadow` y no `boxShadow`: el primero sigue la silueta del
        // dibujo (como la sombra de iOS); el segundo pintaba la caja entera.
        // @ts-ignore - web only
        filter: `drop-shadow(0px 0px 10px ${G_GLOW})`,
      },
    }),
  },

  catchRing: {
    position: 'absolute',
    width: CATCH_RING,
    height: CATCH_RING,
  },
  shineClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: -20,
    bottom: -20,
    left: 0,
    width: 60,
  },

  /* Badge flotante */
  badgeRoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9500,
    elevation: 60,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: G_DARK,
    borderRadius: radii.full,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 16,
    gap: 10,
    borderWidth: 2,
    borderColor: G,
    ...Platform.select({
      ios: {
        shadowColor: G,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.55,
        shadowRadius: 18,
      },
      android: {
        elevation: 16,
      },
      default: {
        // @ts-ignore - web only
        boxShadow: `0px 6px 22px ${G}AA`,
      },
    }),
  },
  badgeText: {
    paddingRight: 4,
  },
  badgeTitle: {
    color: G_LIGHT,
    fontWeight: '900',
    ...typography.footnote,
    letterSpacing: 1.4,
  },
  badgeSubtitle: {
    color: CarismoColors.onDeepSoft,
    fontSize: 10,
    marginTop: 2,
    letterSpacing: 0.3,
  },

  /* Modal de cuenta atrás */
  modalRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 9998,
    elevation: 80,
  },
  countdownRoot: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  countdownContent: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  haloOuter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    width: 360,
    height: 360,
    borderRadius: radii.pillFull,
    backgroundColor: G,
    opacity: 0.16,
    ...Platform.select({
      ios: {
        shadowColor: G_GLOW,
        shadowOpacity: 0.7,
        shadowRadius: 80,
        shadowOffset: { width: 0, height: 0 },
      },
      android: { elevation: 0 },
      default: {
        // @ts-ignore - web only
        boxShadow: `0px 0px 120px ${G_GLOW}`,
      },
    }),
  },
  activatingLabel: {
    color: G_LIGHT,
    ...typography.subhead,
    fontWeight: '600',
    letterSpacing: 4,
    textTransform: 'uppercase',
    opacity: 0.85,
  },
  carismoTitle: {
    color: CarismoColors.onDeep,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 3,
    marginTop: 4,
    marginBottom: 18,
    textShadowColor: G_GLOW,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  ringBox: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    position: 'absolute',
    bottom: 6,
    color: '#ffffff',
    fontSize: 52,
    fontWeight: '900',
    textShadowColor: G_GLOW,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
    includeFontPadding: false,
  },
  subtle: {
    color: CarismoColors.onDeepMuted,
    ...typography.caption,
    marginTop: 22,
    marginBottom: 28,
    textAlign: 'center',
    opacity: 0.85,
  },
  cancelBtn: {
    paddingVertical: 14,
    paddingHorizontal: 36,
    borderRadius: 30,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: G,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
      android: { elevation: 8 },
      default: {
        // @ts-ignore - web only
        boxShadow: '0px 4px 14px rgba(0,0,0,0.3)',
      },
    }),
  },
  cancelText: {
    color: G_DARK,
    fontWeight: '800',
    ...typography.body,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
});
