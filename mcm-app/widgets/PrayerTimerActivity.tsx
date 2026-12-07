/**
 * Live Activity del rato de oración (iOS): la cuenta atrás en la pantalla de
 * bloqueo y en la Dynamic Island mientras dura el temporizador de Contigo.
 *
 * ⚠️ Esta función NO es un componente de React normal. Lleva la directiva
 * `'widget'`: el empaquetador la compila aparte y corre en la extensión de
 * widgets, aislada. Por eso:
 *   - nada de hooks, ni estado, ni nada asíncrono;
 *   - NO puede usar nada declarado fuera de la función (ni constantes de este
 *     fichero, ni tokens de `constants/`): los colores van escritos dentro;
 *   - todo lo que necesita llega por `props` (ver `PrayerActivityProps`).
 * Lo vigila `__tests__/prayerTimerActivity.test.ts`.
 *
 * La cuenta atrás no necesita que la app la actualice: `Text` con
 * `timerInterval` y `ProgressView` con `timerInterval` avanzan solos. La app
 * solo actualiza al pausar, seguir o terminar (`services/liveActivity`).
 *
 * Colores: el dorado y la noche del rato de oración (`PRAYER_NIGHT` de
 * `components/contigo/theme.ts`), copiados aquí a mano porque no se pueden
 * importar. Si cambian allí, cámbialos aquí.
 */
import {
  HStack,
  Image,
  ProgressView,
  Spacer,
  Text,
  VStack,
} from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  frame,
  italic,
  kerning,
  lineLimit,
  monospacedDigit,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export interface PrayerActivityProps {
  /** Inicio (ms) del tramo que cuenta: `endMs - minutos`. */
  startMs: number;
  /** Cuándo suena la campana final (ms). */
  endMs: number;
  /** Si está en pausa, el instante (ms) en que se paró; si no, 0. */
  pausedAtMs: number;
  /** Minutos del rato. */
  minutes: number;
  /** La frase del día (corta), o cadena vacía. */
  phrase: string;
  /** El rato ha terminado. */
  done: boolean;
}

const PrayerTimerActivity = (
  props: PrayerActivityProps,
  environment: LiveActivityEnvironment,
) => {
  'widget';
  // La noche del rato de oración (`PRAYER_NIGHT`): fondo, crema, gris cálido
  // y el dorado de la vela.
  const night = '#14110D';
  const text = '#F5EFE3';
  const soft = '#B7AD9C';
  const gold = environment.isLuminanceReduced ? '#C9A24A' : '#E8B44A';
  const ember = '#F2CF86';
  const paused = props.pausedAtMs > 0 && !props.done;
  const interval = {
    lower: new Date(props.startMs),
    upper: new Date(props.endMs),
  };
  const pauseTime = paused ? new Date(props.pausedAtMs) : undefined;
  // En pausa, la barra se queda donde iba (con `timerInterval` seguiría).
  const span = Math.max(1, props.endMs - props.startMs);
  const pausedValue = paused
    ? Math.min(1, Math.max(0, (props.pausedAtMs - props.startMs) / span))
    : 0;
  const status = props.done
    ? 'Rato terminado'
    : paused
      ? 'En pausa'
      : 'Oración';
  const icon = props.done ? 'checkmark' : paused ? 'pause.fill' : 'flame.fill';
  // El reloj con un degradado de vela: crema arriba, dorado abajo.
  const glow = {
    type: 'linearGradient' as const,
    colors: [text, ember],
    startPoint: { x: 0.5, y: 0 },
    endPoint: { x: 0.5, y: 1 },
  };

  const clock = (size: number) => (
    <Text
      timerInterval={interval}
      countsDown
      pauseTime={pauseTime}
      modifiers={[
        font({ size, weight: 'light', design: 'rounded' }),
        monospacedDigit(),
        foregroundStyle(glow),
      ]}
    />
  );

  const bar = paused ? (
    <ProgressView value={pausedValue} modifiers={[tint(gold)]} />
  ) : (
    <ProgressView
      timerInterval={interval}
      countsDown={false}
      modifiers={[tint(gold)]}
    />
  );

  // El anillo de la Dynamic Island: se llena solo, sin que la app lo mueva.
  const ring = (size: number) =>
    props.done || paused ? (
      <Image systemName={icon} color={gold} size={size - 4} />
    ) : (
      <ProgressView
        timerInterval={interval}
        countsDown={false}
        modifiers={[
          progressViewStyle('circular'),
          tint(gold),
          frame({ width: size, height: size }),
        ]}
      />
    );

  const header = (
    <HStack spacing={6}>
      <Image systemName={icon} color={gold} size={12} />
      <Text
        modifiers={[
          font({ size: 11, weight: 'semibold' }),
          kerning(1.4),
          foregroundStyle(gold),
        ]}
      >
        {status.toUpperCase()}
      </Text>
      <Spacer />
      <Text
        modifiers={[
          font({ size: 12, design: 'rounded' }),
          foregroundStyle(soft),
        ]}
      >
        {`${props.minutes} min`}
      </Text>
    </HStack>
  );

  const phrase =
    props.phrase !== '' ? (
      <Text
        modifiers={[
          font({ size: 13, design: 'serif' }),
          italic(),
          foregroundStyle(soft),
          lineLimit(2),
        ]}
      >
        {`«${props.phrase}»`}
      </Text>
    ) : null;

  return {
    banner: props.done ? (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ all: 18 }), activityBackgroundTint(night)]}
      >
        {header}
        <Text
          modifiers={[
            font({ size: 26, weight: 'light', design: 'rounded' }),
            foregroundStyle(glow),
          ]}
        >
          {`${props.minutes} minutos contigo`}
        </Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(soft)]}>
          Apuntado en tu oración de hoy. Vuelve con calma.
        </Text>
      </VStack>
    ) : (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ all: 16 }), activityBackgroundTint(night)]}
      >
        {header}
        {clock(40)}
        {bar}
        {phrase}
      </VStack>
    ),
    compactLeading: <Image systemName="flame.fill" color={gold} size={14} />,
    compactTrailing: ring(18),
    minimal: ring(18),
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 8, top: 4 })]}>
        <Image systemName={icon} color={gold} size={14} />
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(gold),
          ]}
        >
          {status}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack modifiers={[padding({ trailing: 8, top: 4 })]}>
        {props.done ? (
          <Text
            modifiers={[
              font({ size: 20, weight: 'light', design: 'rounded' }),
              foregroundStyle(glow),
            ]}
          >
            {`${props.minutes}′`}
          </Text>
        ) : (
          clock(24)
        )}
      </HStack>
    ),
    expandedBottom: props.done ? (
      <Text
        modifiers={[
          font({ size: 13 }),
          foregroundStyle(soft),
          padding({ horizontal: 8, bottom: 8 }),
        ]}
      >
        {`${props.minutes} minutos contigo. Apuntado en tu oración de hoy.`}
      </Text>
    ) : (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ horizontal: 8, bottom: 8 })]}
      >
        {bar}
        {props.phrase !== '' ? (
          <Text
            modifiers={[
              font({ size: 13, design: 'serif' }),
              italic(),
              foregroundStyle(soft),
              lineLimit(1),
            ]}
          >
            {`«${props.phrase}»`}
          </Text>
        ) : null}
      </VStack>
    ),
  };
};

export default createLiveActivity<PrayerActivityProps>(
  'PrayerTimerActivity',
  PrayerTimerActivity,
);
