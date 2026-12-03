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
  monospacedDigit,
  multilineTextAlignment,
  padding,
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
  const gold = environment.isLuminanceReduced ? '#C9A24A' : '#E8B44A';
  const text = '#F5EFE3';
  const soft = '#B7AD9C';
  // Fondo fijo de noche: con el móvil en claro, el fondo por defecto de la
  // pantalla de bloqueo es claro y el texto crema no se leería.
  const night = '#14110D';
  const interval = {
    lower: new Date(props.startMs),
    upper: new Date(props.endMs),
  };
  const pauseTime =
    props.pausedAtMs > 0 ? new Date(props.pausedAtMs) : undefined;
  const status = props.done
    ? 'Rato terminado'
    : props.pausedAtMs > 0
      ? 'En pausa'
      : 'Rato de oración';

  const clock = (size: number) =>
    props.done ? (
      <Text
        modifiers={[font({ size, weight: 'semibold' }), foregroundStyle(gold)]}
      >
        {`${props.minutes}′`}
      </Text>
    ) : (
      <Text
        timerInterval={interval}
        countsDown
        pauseTime={pauseTime}
        modifiers={[
          font({ size, weight: 'light' }),
          monospacedDigit(),
          foregroundStyle(text),
        ]}
      />
    );

  return {
    banner: (
      <VStack
        spacing={10}
        modifiers={[padding({ all: 16 }), activityBackgroundTint(night)]}
      >
        <HStack spacing={10}>
          <Image systemName="sparkles" color={gold} size={18} />
          <Text
            modifiers={[
              font({ size: 15, weight: 'semibold' }),
              foregroundStyle(gold),
            ]}
          >
            {status}
          </Text>
          <Spacer />
          {clock(30)}
        </HStack>
        {props.done ? (
          <Text modifiers={[font({ size: 14 }), foregroundStyle(soft)]}>
            {`${props.minutes} minutos contigo. Apuntado en tu oración de hoy.`}
          </Text>
        ) : (
          <ProgressView
            timerInterval={interval}
            countsDown={false}
            modifiers={[tint(gold)]}
          />
        )}
        {props.phrase && !props.done ? (
          <Text
            modifiers={[
              font({ size: 14, design: 'serif' }),
              foregroundStyle(soft),
              multilineTextAlignment('leading'),
            ]}
          >
            {props.phrase}
          </Text>
        ) : null}
      </VStack>
    ),
    compactLeading: <Image systemName="sparkles" color={gold} size={14} />,
    compactTrailing: clock(14),
    minimal: <Image systemName="sparkles" color={gold} size={14} />,
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 6 })]}>
        <Image systemName="sparkles" color={gold} size={16} />
        <Text
          modifiers={[
            font({ size: 14, weight: 'semibold' }),
            foregroundStyle(gold),
          ]}
        >
          {status}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack modifiers={[padding({ trailing: 6 })]}>{clock(22)}</HStack>
    ),
    expandedBottom: props.done ? (
      <Text modifiers={[font({ size: 13 }), foregroundStyle(soft)]}>
        Apuntado en tu oración de hoy.
      </Text>
    ) : (
      <VStack spacing={6} modifiers={[padding({ horizontal: 6, bottom: 6 })]}>
        <ProgressView
          timerInterval={interval}
          countsDown={false}
          modifiers={[tint(gold)]}
        />
        {props.phrase ? (
          <Text
            modifiers={[
              font({ size: 13, design: 'serif' }),
              foregroundStyle(soft),
            ]}
          >
            {props.phrase}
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
