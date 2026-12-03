/**
 * Live Activity del horario de un evento (iOS): qué toca ahora y qué viene
 * después, en la pantalla de bloqueo y en la Dynamic Island, con el color del
 * evento de fondo.
 *
 * ⚠️ Directiva `'widget'`: se compila aparte y corre aislada en la extensión.
 * Nada de hooks ni de nada declarado fuera de la función; todo llega por
 * `props` (ver `HorarioActivityProps`). Lo vigila
 * `__tests__/liveActivityLayouts.test.ts`.
 *
 * Nunca miente aunque la app no se abra: horas en absoluto, cuenta atrás que
 * lleva iOS (`Text` con `timerInterval`) y, pasada la hora de lo siguiente
 * (`staleDate`), `environment.isStale` y deja de decir «ahora»: solo la lista
 * con horas. Ver `utils/liveActivity/horarioNowNext.ts`.
 */
import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  monospacedDigit,
  opacity,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export interface HorarioActivityProps {
  /** Nombre del evento. */
  event: string;
  /** Color del evento (relleno) y su tinta; `accentOnDark` para la isla. */
  bg: string;
  ink: string;
  accentOnDark: string;
  /** Lo que está pasando, o vacío. */
  nowName: string;
  nowPlace: string;
  /** Lo siguiente. `nextAt` en ms; `nextDay`: «hoy», «mañana», «el 3/8». */
  nextAt: number;
  nextHora: string;
  nextName: string;
  nextPlace: string;
  nextDay: string;
  /** Después de lo siguiente: «19:00 Cena». */
  later: string[];
  /** Cuándo se calculó (ms): inicio de la cuenta atrás. */
  updatedAt: number;
}

const HorarioEventoActivity = (
  props: HorarioActivityProps,
  environment: LiveActivityEnvironment,
) => {
  'widget';
  const stale = !!environment.isStale;
  const ink = props.ink;
  const today = props.nextDay === 'hoy';
  const countdown = {
    lower: new Date(props.updatedAt),
    upper: new Date(props.nextAt),
  };
  const showNow = !stale && props.nowName !== '';

  const nextLine = (size: number) => (
    <HStack spacing={8}>
      <Text
        modifiers={[
          font({ size, weight: 'bold' }),
          monospacedDigit(),
          foregroundStyle(ink),
        ]}
      >
        {props.nextHora}
      </Text>
      <Text
        modifiers={[font({ size, weight: 'semibold' }), foregroundStyle(ink)]}
      >
        {props.nextName}
      </Text>
      <Spacer />
    </HStack>
  );

  return {
    banner: (
      <VStack
        spacing={8}
        modifiers={[padding({ all: 16 }), activityBackgroundTint(props.bg)]}
      >
        <HStack spacing={8}>
          <Image systemName="calendar" color={ink} size={14} />
          <Text
            modifiers={[
              font({ size: 13, weight: 'semibold' }),
              foregroundStyle(ink),
              opacity(0.8),
            ]}
          >
            {props.event}
          </Text>
          <Spacer />
          {!stale && today ? (
            <HStack spacing={4}>
              <Text
                modifiers={[
                  font({ size: 13 }),
                  foregroundStyle(ink),
                  opacity(0.8),
                ]}
              >
                en
              </Text>
              <Text
                timerInterval={countdown}
                countsDown
                modifiers={[
                  font({ size: 13, weight: 'semibold' }),
                  monospacedDigit(),
                  foregroundStyle(ink),
                ]}
              />
            </HStack>
          ) : (
            <Text
              modifiers={[
                font({ size: 13 }),
                foregroundStyle(ink),
                opacity(0.8),
              ]}
            >
              {stale ? 'Próximo' : props.nextDay}
            </Text>
          )}
        </HStack>
        {showNow ? (
          <VStack spacing={2}>
            <Text
              modifiers={[
                font({ size: 11, weight: 'bold' }),
                foregroundStyle(ink),
                opacity(0.7),
              ]}
            >
              AHORA
            </Text>
            <Text
              modifiers={[
                font({ size: 20, weight: 'bold' }),
                foregroundStyle(ink),
              ]}
            >
              {props.nowName}
            </Text>
            {props.nowPlace !== '' ? (
              <Text
                modifiers={[
                  font({ size: 13 }),
                  foregroundStyle(ink),
                  opacity(0.8),
                ]}
              >
                {props.nowPlace}
              </Text>
            ) : null}
          </VStack>
        ) : null}
        {nextLine(showNow ? 15 : 18)}
        {stale || !showNow
          ? props.later.slice(0, 2).map((l) => (
              <Text
                key={l}
                modifiers={[
                  font({ size: 13 }),
                  foregroundStyle(ink),
                  opacity(0.75),
                ]}
              >
                {l}
              </Text>
            ))
          : null}
      </VStack>
    ),
    compactLeading: (
      <Image systemName="calendar" color={props.accentOnDark} size={14} />
    ),
    compactTrailing: (
      <Text
        modifiers={[
          font({ size: 14, weight: 'semibold' }),
          monospacedDigit(),
          foregroundStyle(props.accentOnDark),
        ]}
      >
        {props.nextHora}
      </Text>
    ),
    minimal: (
      <Image systemName="calendar" color={props.accentOnDark} size={14} />
    ),
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 6 })]}>
        <Image systemName="calendar" color={props.accentOnDark} size={16} />
        <Text
          modifiers={[
            font({ size: 14, weight: 'semibold' }),
            foregroundStyle(props.accentOnDark),
          ]}
        >
          {props.event}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <Text
        modifiers={[
          font({ size: 14, weight: 'semibold' }),
          monospacedDigit(),
          foregroundStyle('#FFFFFF'),
          padding({ trailing: 6 }),
        ]}
      >
        {props.nextHora}
      </Text>
    ),
    expandedBottom: (
      <VStack spacing={4} modifiers={[padding({ horizontal: 6, bottom: 6 })]}>
        {showNow ? (
          <Text
            modifiers={[
              font({ size: 16, weight: 'bold' }),
              foregroundStyle('#FFFFFF'),
            ]}
          >
            {`Ahora: ${props.nowName}`}
          </Text>
        ) : null}
        <Text modifiers={[font({ size: 14 }), foregroundStyle('#D1D1D6')]}>
          {`${props.nextHora} ${props.nextName}`}
        </Text>
      </VStack>
    ),
  };
};

export default createLiveActivity<HorarioActivityProps>(
  'HorarioEventoActivity',
  HorarioEventoActivity,
);
