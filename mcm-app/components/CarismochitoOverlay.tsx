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
import { useCarismochito } from '@/contexts/CarismochitoContext';
import { useCarismochitoHunt } from '@/contexts/CarismochitoHuntContext';
import {
  pickVariant,
  type CarismochitoVariant,
} from '@/utils/carismochitoCollection';
import {
  rollGap,
  rollPeek,
  type PeekRoll,
  type PeekSide,
} from '@/utils/carismochitoPeek';
import { h } from '@/utils/haptics';
import { useShakeDetector } from '@/hooks/useShakeDetector';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import ChargeDots from '@/components/CarismochitoChargeDots';
import { AwakenFlash, CelebrationBurst } from '@/components/CarismochitoAwaken';
import { CarismoBurst } from '@/components/CarismochitoFx';
import {
  CatchCard,
  CatchPow,
  type CatchInfo,
} from '@/components/CarismochitoCatchCard';
import {
  ComicLettering,
  ComicPanel,
  ComicStar,
  Halftone,
  INK,
  PAPER,
  SpeedLines,
} from '@/components/CarismochitoComic';
import {
  CarismochitoOnboarding,
  CarismochitoExitConfirm,
  CarismochitoIconAsk,
} from '@/components/CarismochitoDialogs';
import { CarismoColors } from '@/constants/colors';
import { motionEasings, springs } from '@/constants/animations';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

/* Verdes del HUD del modo (distintos tonos). */
const G = CarismoColors.light; // verde principal
const G_LIGHT = CarismoColors.dark; // verde lima claro
const G_GLOW = CarismoColors.glow; // verde brillo

/* -------------------------------------------------------------------------- */
/* Cuenta atrás: viñeta de cómic que se carga                                 */
/* -------------------------------------------------------------------------- */
/*
 * Tres segundos en estilo cómic: fondo verde plano con trama de puntos, líneas
 * cinéticas de manga que hierven y aprietan hacia el centro, Carismochito
 * temblando dentro de una estrella de golpe y el número rotulado a mano que
 * entra de un porrazo, cada vez con otra inclinación. Solo transform/opacity.
 */

const STAR_SIZE = 270;
/** Entrada de la viñeta: cae desde arriba y se asienta. */
const ENTER_MS = 360;
/** Medio ciclo del temblor de la mascota (rápido: es un zumbido). */
const SHIVER_MS = 55;
/** Inclinación del número en cada segundo: como rotulado a mano. */
const NUMBER_TILTS = [-10, 8, -6, 0];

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
    enter.set(withSpring(1, springs.pop));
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
    // Cada segundo, ¡pam!: el número entra desde grande y la estrella recibe
    // el golpe.
    numberIn.set(0);
    numberIn.set(withSpring(1, springs.pop));
    punch.set(1);
    punch.set(withTiming(0, { duration: ENTER_MS, easing: motionEasings.out }));
  }, [countdown, numberIn, punch]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get() * 2),
  }));
  const captionStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(enter.get(), [0, 1], [-140, 0]) },
      { rotate: '-3deg' },
    ],
  }));
  const linesStyle = useAnimatedStyle(() => ({
    // Las líneas aprietan hacia el centro a medida que se carga.
    transform: [{ scale: 1.25 - 0.3 * progress.get() }],
  }));
  const starStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(enter.get(), [0, 1], [0.2, 1]) + 0.12 * punch.get(),
      },
      { rotate: `${-8 * punch.get() + 4 * progress.get()}deg` },
    ],
  }));
  const mascotStyle = useAnimatedStyle(() => {
    const p = progress.get();
    // El temblor crece con la carga: casi nada al empezar, 4 px al final.
    const amp = reducedMotion ? 0 : 0.5 + 3.5 * p;
    return {
      transform: [
        { translateX: (shiver.get() - 0.5) * 2 * amp },
        { scale: 0.9 + 0.12 * p },
      ],
    };
  });
  const tilt = NUMBER_TILTS[countdown % NUMBER_TILTS.length];
  const numberStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, numberIn.get() * 2),
    transform: [
      { scale: interpolate(numberIn.get(), [0, 1], [2.4, 1]) },
      { rotate: `${tilt}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[styles.countdownRoot, rootStyle]}
      pointerEvents="auto"
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: G }]} />
      <Halftone opacity={0.14} />
      <Animated.View style={[StyleSheet.absoluteFill, linesStyle]}>
        <SpeedLines still={reducedMotion} />
      </Animated.View>

      <View
        style={[
          styles.countdownContent,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <Animated.View style={captionStyle}>
          <ComicPanel innerStyle={styles.caption}>
            <Text style={styles.captionKicker}>Despertando a…</Text>
            <ComicLettering text="CARISMOCHITO" size={30} />
          </ComicPanel>
        </Animated.View>

        <View style={styles.starBox}>
          <Animated.View style={starStyle}>
            <ComicStar size={STAR_SIZE} fill={PAPER} spikes={14} seed={3}>
              <Animated.View style={mascotStyle}>
                <CarismochitoMascot size={150} dance={2} />
              </Animated.View>
            </ComicStar>
          </Animated.View>
          <Animated.View style={[styles.numberBox, numberStyle]}>
            <ComicLettering text={String(countdown)} size={96} />
          </Animated.View>
        </View>

        <Text style={styles.subtle}>Agita otra vez o pulsa Cancelar</Text>

        <PressableFeedback
          onPress={onCancel}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Cancelar la activación"
        >
          <ComicPanel innerStyle={styles.cancelBtn} radius={radii.pillFull}>
            <Text style={styles.cancelText}>Cancelar</Text>
          </ComicPanel>
        </PressableFeedback>
      </View>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Mascota que se asoma girada 90° desde un lateral, de vez en cuando          */
/* -------------------------------------------------------------------------- */

const PEEK_SIZE = 96;
/**
 * Se dibuja a este tamaño y se encoge con `scale` hasta PEEK_SIZE: al crecer
 * (tamaño sorteado y el salto de la captura, hasta ×2,2) el dibujo nunca se
 * amplía por encima de su tamaño real y no se ve borroso.
 */
const PEEK_RENDER = PEEK_SIZE * 2.25;
const PEEK_DOWN = PEEK_SIZE / PEEK_RENDER;
/** Lo que sobra a cada lado por dibujarlo más grande. */
const PEEK_PAD = (PEEK_RENDER - PEEK_SIZE) / 2;
/** Cuánto salta hacia dentro al atraparlo. */
const CATCH_JUMP = 64;
/** La captura entera: salto + remolino hasta desaparecer. */
const CATCH_MS = 760;
/** Cuánto del cuerpo queda dentro de la pantalla cuando asoma. */
const PEEK_REVEAL = 58;
type Peek = PeekRoll & {
  /** `null` = el de siempre, sin caza. */
  variant: CarismochitoVariant | null;
};

/** Postura de cada borde: tumbado en los laterales, boca abajo por arriba. */
const EDGE_LEAN: Record<PeekSide, number> = {
  left: 90,
  right: -90,
  bottom: 0,
  top: 180,
};

/**
 * El cuerpo de la asomada. Va en su propio componente porque
 * `useAnimatedStyle` no puede ir detrás del `if (!peek) return null`.
 */
function PeekMascotBody({
  slide,
  caught,
  peek,
  variantId,
  onCatch,
}: {
  slide: SharedValue<number>;
  caught: SharedValue<number>;
  peek: PeekRoll;
  variantId: string | null;
  /** Solo con la caza encendida: sin esto, no se puede tocar. */
  onCatch: (() => void) | null;
}) {
  const { side, along, tilt, scale } = peek;
  const vertical = side === 'top' || side === 'bottom';
  // +1 si «hacia dentro» es sumar al desplazamiento (izquierda y arriba).
  const inSign = side === 'left' || side === 'top' ? 1 : -1;
  const hidden = -inSign * PEEK_SIZE;
  const shown = -inSign * (PEEK_SIZE - PEEK_REVEAL);
  const lean = EDGE_LEAN[side] + tilt;

  const style = useAnimatedStyle(() => {
    // Al atraparlo, en dos tiempos: sale del escondite de un salto (se
    // endereza, crece y entra en pantalla) y luego se lo «traga» la colección
    // girando sobre sí mismo hasta desaparecer.
    const c = caught.get();
    const out = interpolate(slide.get(), [0, 1], [hidden, shown]);
    const jump =
      inSign * CATCH_JUMP * interpolate(c, [0, 0.35, 1], [0, 1, 1.1]);
    const lift = interpolate(c, [0, 0.35, 1], [0, -18, -40]);
    return {
      opacity: slide.get() * interpolate(c, [0, 0.8, 1], [1, 1, 0]),
      transform: [
        { translateX: vertical ? 0 : out + jump },
        { translateY: vertical ? out + jump : lift },
        {
          rotate: `${interpolate(c, [0, 0.35, 1], [lean, 0, -lean * 4])}deg`,
        },
        {
          scale: PEEK_DOWN * scale * interpolate(c, [0, 0.35, 1], [1, 1.75, 0]),
        },
      ],
    };
  });

  const mascot = (
    <CarismochitoMascot size={PEEK_RENDER} dance={1} variant={variantId} />
  );

  return (
    <Animated.View
      pointerEvents={onCatch ? 'auto' : 'none'}
      style={[
        styles.peekMascot,
        { [side]: -PEEK_PAD },
        vertical
          ? { left: `${along * 100}%`, marginLeft: -PEEK_RENDER / 2 }
          : { top: `${along * 100}%`, marginTop: -PEEK_RENDER / 2 },
        style,
      ]}
    >
      {onCatch ? (
        <PressableFeedback
          onPress={onCatch}
          // En unidades del dibujo grande, que luego se encoge.
          hitSlop={28}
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
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [peek, setPeek] = useState<Peek | null>(null);
  // Chispas al atraparlo, donde estaba. `key` para que dos capturas seguidas
  // monten dos explosiones y no reutilicen la anterior.
  const [sparks, setSparks] = useState<{
    x: number;
    y: number;
    key: number;
    rarity: CarismochitoVariant['rarity'];
    colors: string[];
  } | null>(null);
  // La viñeta de la captura, con «Ver colección».
  const [catchInfo, setCatchInfo] = useState<CatchInfo | null>(null);
  const slide = useSharedValue(0);
  const caught = useSharedValue(0);
  const sideRef = useRef<PeekSide | null>(null);
  const lastVariantRef = useRef<string | null>(null);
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
    scheduleNext(rollGap(huntRef.current));
  }, [scheduleNext]);

  const startPeek = useCallback(() => {
    // En una pantalla protegida (lectura, presentación) no se asoma: se
    // vuelve a intentar más tarde, sin gastar la asomada.
    if (suppressedRef.current) {
      scheduleNext(rollGap(huntRef.current));
      return;
    }
    const hunting = huntRef.current;
    const roll = rollPeek(hunting, sideRef.current);
    sideRef.current = roll.side;
    let variant = hunting ? pickVariant() : null;
    // Que no salga el mismo dos veces seguidas (un segundo sorteo basta).
    if (variant && variant.id === lastVariantRef.current) {
      variant = pickVariant();
    }
    lastVariantRef.current = variant?.id ?? null;
    setPeek({ ...roll, variant });
    caught.set(0);
    slide.set(0);
    slide.set(
      withSequence(
        withSpring(1, { stiffness: 70, damping: 9, mass: 1 }),
        withDelay(
          roll.holdMs,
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
      const vertical = peek.side === 'top' || peek.side === 'bottom';
      const edge = (size: number, far: boolean) => (far ? size - inset : inset);
      setSparks({
        x: vertical ? peek.along * width : edge(width, peek.side === 'right'),
        y: vertical
          ? edge(height, peek.side === 'bottom')
          : peek.along * height - 18,
        key: Date.now(),
        rarity: v.rarity,
        colors: [G, CarismoColors.pow, G_LIGHT, CarismoColors.paper, G_GLOW],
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
      setCatchInfo({
        variant: result.variant,
        isNew: result.isNew,
        count: result.count,
        key: Date.now(),
      });
    }
  }, [
    peek,
    catchCarismochito,
    slide,
    caught,
    finishPeek,
    reducedMotion,
    width,
    height,
  ]);

  const rare =
    sparks?.rarity === 'raro' ||
    sparks?.rarity === 'muy_raro' ||
    sparks?.rarity === 'legendario';
  const sparksLayer = (
    <>
      {sparks ? (
        <View
          pointerEvents="none"
          style={styles.peekRoot}
          // Prefijo propio: la viñeta nace en el mismo milisegundo y son
          // hermanas; con la misma `key` React avisa y puede duplicar una.
          key={`sparks-${sparks.key}`}
        >
          <CarismoBurst
            count={rare ? 30 : 18}
            power={rare ? 620 : 460}
            durationMs={rare ? 1300 : 1000}
            origin={{ x: sparks.x, y: sparks.y }}
            palette={sparks.colors}
            onDone={() => setSparks(null)}
          />
          <CatchPow
            x={sparks.x}
            y={sparks.y}
            rarity={sparks.rarity}
            onDone={() => {}}
          />
        </View>
      ) : null}
      {catchInfo ? (
        <CatchCard
          key={`card-${catchInfo.key}`}
          info={catchInfo}
          onDone={() => setCatchInfo(null)}
        />
      ) : null}
    </>
  );

  // Una sola forma de árbol, haya asomada o no: si el aviso de captura
  // cambiara de sitio al acabar el salto, React lo montaría otra vez y la
  // estrella y la viñeta salían dos veces.
  return (
    <View pointerEvents="box-none" style={styles.peekRoot}>
      {peek ? (
        <PeekMascotBody
          slide={slide}
          caught={caught}
          peek={peek}
          variantId={peek.variant?.id ?? null}
          onCatch={peek.variant ? onCatch : null}
        />
      ) : null}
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
/** Meneo de la viñeta al llegar. */
const WIGGLE_MS = 90;
const WIGGLE_DELAY_MS = 380;
const BADGE_EXIT_MS = 420;

function FloatingBadge({ onOpenInfo }: { onOpenInfo: () => void }) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(0);
  const wiggle = useSharedValue(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // Celebración: aquí sí rebota (design.md §6, «bouncy solo para
    // celebración»). Cae como una viñeta pegada de golpe y se menea.
    enter.set(withDelay(BADGE_DELAY_MS, withSpring(1, springs.pop)));
    if (!reducedMotion) {
      wiggle.set(
        withDelay(
          BADGE_DELAY_MS + WIGGLE_DELAY_MS,
          withSequence(
            withTiming(1, { duration: WIGGLE_MS }),
            withTiming(-1, { duration: WIGGLE_MS * 2 }),
            withTiming(0.5, { duration: WIGGLE_MS * 2 }),
            withTiming(0, { duration: WIGGLE_MS }),
          ),
        ),
      );
    }

    // Se asoma para anunciar el modo y, pasados unos segundos, se va hacia
    // arriba y se desmonta para no estorbar (se sigue saliendo agitando).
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
      cancelAnimation(wiggle);
    };
  }, [enter, wiggle, reducedMotion]);

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, enter.get() * 2),
    transform: [
      { translateY: interpolate(enter.get(), [0, 1], [-120, 0]) },
      {
        rotate: `${interpolate(enter.get(), [0, 1], [12, -2]) + 5 * wiggle.get()}deg`,
      },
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
        hitSlop={6}
      >
        <ComicPanel innerStyle={styles.badge} radius={radii.lg}>
          <ComicStar size={54} spikes={10} seed={2}>
            <CarismochitoMascot size={36} dance={1} />
          </ComicStar>
          <View style={styles.badgeText}>
            <Text style={styles.badgeKicker}>¡Activado!</Text>
            <Text style={styles.badgeTitle}>Modo Carismochito</Text>
            <Text style={styles.badgeSubtitle}>Toca para saber más</Text>
          </View>
        </ComicPanel>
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
    // Sombra dura de cómic que sigue la silueta, solo en web. En iOS la sombra
    // de capa sobre un dibujo con transparencia se pinta fuera de pantalla y,
    // con la vista girando y creciendo, el Carismochito salía difuminado.
    ...Platform.select({
      ios: {},
      android: {},
      default: {
        // @ts-ignore - web only
        filter: `drop-shadow(4px 4px 0px ${INK})`,
      },
    }),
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
    gap: 8,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 16,
  },
  badgeText: {
    paddingRight: 2,
  },
  badgeKicker: {
    color: CarismoColors.light,
    ...typography.footnote,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
  },
  badgeTitle: {
    color: INK,
    ...typography.title,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  badgeSubtitle: {
    color: INK,
    ...typography.caption,
    fontWeight: '600',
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  caption: {
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 2,
  },
  captionKicker: {
    color: INK,
    ...typography.subhead,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  starBox: {
    width: STAR_SIZE,
    height: STAR_SIZE,
    marginTop: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberBox: {
    position: 'absolute',
    right: -18,
    bottom: -6,
  },
  subtle: {
    color: INK,
    ...typography.subhead,
    fontWeight: '800',
    marginTop: 30,
    marginBottom: 18,
    textAlign: 'center',
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 34,
  },
  cancelText: {
    color: INK,
    ...typography.body,
    fontWeight: '900',
    fontStyle: 'italic',
    textTransform: 'uppercase',
  },
});
