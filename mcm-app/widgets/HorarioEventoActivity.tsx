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
 * lleva iOS (`Text` con `dateStyle: 'timer'`) y, pasada la hora de lo siguiente
 * (`staleDate`), `environment.isStale` y deja de decir «ahora»: solo la lista
 * con horas. Ver `utils/liveActivity/horarioNowNext.ts`.
 */
import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  background,
  font,
  foregroundStyle,
  frame,
  kerning,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  opacity,
  padding,
  shapes,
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
  const bg = props.bg;
  const today = props.nextDay === 'hoy';
  // La cuenta atrás: `dateStyle: 'timer'` enseña las horas solo si quedan
  // («27:57», nunca «0:27:57») y termina cuando caduca (`staleAt` = la hora
  // de lo siguiente), así que no se pasa de cero. Ancho fijo: sin él SwiftUI
  // le da al reloj todo el ancho que encuentra y la pastilla salía con un
  // trozo en blanco.
  // Ancho en «ems» según cuántas cifras tenga al empezar («27:57»,
  // «2:27:57», «12:27:57»), con margen: mejor un pelo de aire que «27:5…».
  const remaining = props.nextAt - props.updatedAt;
  const timerEms =
    remaining >= 36000000 ? 4.9 : remaining >= 3600000 ? 4.2 : 3.2;
  const timer = (size: number, weight: 'bold' | 'semibold', color: string) => (
    <Text
      date={new Date(props.nextAt)}
      dateStyle="timer"
      modifiers={[
        font({ size, weight, design: 'rounded' }),
        monospacedDigit(),
        foregroundStyle(color),
        multilineTextAlignment('trailing'),
        minimumScaleFactor(0.8),
        frame({ width: Math.ceil(size * timerEms), alignment: 'trailing' }),
      ]}
    />
  );
  const showNow = !stale && props.nowName !== '';
  const island = props.accentOnDark;

  /** Una pastilla con la tinta de fondo y el color del evento de letra. */
  const pill = (content: React.JSX.Element) => (
    <HStack
      spacing={4}
      modifiers={[
        padding({ horizontal: 8, vertical: 3 }),
        background(ink, shapes.capsule()),
      ]}
    >
      {content}
    </HStack>
  );

  const when =
    !stale && today ? (
      pill(
        <HStack spacing={3}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(bg)]}>en</Text>
          {timer(12, 'bold', bg)}
        </HStack>,
      )
    ) : (
      <Text
        modifiers={[
          font({ size: 12, weight: 'semibold' }),
          foregroundStyle(ink),
          opacity(0.8),
        ]}
      >
        {stale ? 'Próximo' : props.nextDay}
      </Text>
    );

  const nextRow = (size: number) => (
    <HStack spacing={10}>
      <Text
        modifiers={[
          font({ size, weight: 'bold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(ink),
        ]}
      >
        {props.nextHora}
      </Text>
      <Text
        modifiers={[
          font({ size, weight: 'semibold' }),
          foregroundStyle(ink),
          lineLimit(1),
        ]}
      >
        {props.nextName}
      </Text>
      <Spacer />
      {props.nextPlace !== '' && !showNow ? (
        <Text
          modifiers={[
            font({ size: 12 }),
            foregroundStyle(ink),
            opacity(0.75),
            lineLimit(1),
          ]}
        >
          {props.nextPlace}
        </Text>
      ) : null}
    </HStack>
  );

  return {
    banner: (
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ all: 16 }), activityBackgroundTint(bg)]}
      >
        <HStack spacing={6}>
          <Image systemName="calendar" color={ink} size={11} />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              kerning(1.2),
              foregroundStyle(ink),
              opacity(0.8),
              lineLimit(1),
            ]}
          >
            {props.event.toUpperCase()}
          </Text>
          <Spacer />
          {when}
        </HStack>
        {showNow ? (
          <VStack alignment="leading" spacing={2}>
            <HStack spacing={8}>
              {pill(
                <Text
                  modifiers={[
                    font({ size: 10, weight: 'heavy' }),
                    kerning(1),
                    foregroundStyle(bg),
                  ]}
                >
                  AHORA
                </Text>,
              )}
              <Text
                modifiers={[
                  font({ size: 20, weight: 'bold' }),
                  foregroundStyle(ink),
                  lineLimit(1),
                ]}
              >
                {props.nowName}
              </Text>
            </HStack>
            {props.nowPlace !== '' ? (
              <HStack spacing={4}>
                <Image systemName="mappin" color={ink} size={10} />
                <Text
                  modifiers={[
                    font({ size: 12 }),
                    foregroundStyle(ink),
                    opacity(0.8),
                    lineLimit(1),
                  ]}
                >
                  {props.nowPlace}
                </Text>
              </HStack>
            ) : null}
          </VStack>
        ) : null}
        {nextRow(showNow ? 15 : 18)}
        {stale || !showNow
          ? props.later.slice(0, 2).map((l) => (
              <Text
                key={l}
                modifiers={[
                  font({ size: 13, design: 'rounded' }),
                  foregroundStyle(ink),
                  opacity(0.75),
                  lineLimit(1),
                ]}
              >
                {l}
              </Text>
            ))
          : null}
      </VStack>
    ),
    compactLeading: <Image systemName="calendar" color={island} size={14} />,
    compactTrailing: (
      <Text
        modifiers={[
          font({ size: 14, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(island),
        ]}
      >
        {props.nextHora}
      </Text>
    ),
    minimal: <Image systemName="calendar" color={island} size={14} />,
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 8, top: 4 })]}>
        <Image systemName="calendar" color={island} size={14} />
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(island),
            lineLimit(1),
          ]}
        >
          {props.event}
        </Text>
      </HStack>
    ),
    expandedTrailing:
      !stale && today ? (
        <HStack modifiers={[padding({ trailing: 8, top: 4 })]}>
          {timer(14, 'semibold', '#FFFFFF')}
        </HStack>
      ) : (
        <Text
          modifiers={[
            font({ size: 14, weight: 'semibold', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle('#FFFFFF'),
            padding({ trailing: 8, top: 4 }),
          ]}
        >
          {props.nextHora}
        </Text>
      ),
    expandedBottom: (
      <VStack
        alignment="leading"
        spacing={4}
        modifiers={[padding({ horizontal: 8, bottom: 8 })]}
      >
        {showNow ? (
          <HStack spacing={6}>
            <Text
              modifiers={[
                font({ size: 11, weight: 'heavy' }),
                kerning(1),
                foregroundStyle(island),
              ]}
            >
              AHORA
            </Text>
            <Text
              modifiers={[
                font({ size: 16, weight: 'bold' }),
                foregroundStyle('#FFFFFF'),
                lineLimit(1),
              ]}
            >
              {props.nowName}
            </Text>
          </HStack>
        ) : null}
        <HStack spacing={6}>
          <Text
            modifiers={[
              font({ size: 14, weight: 'semibold', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle('#D1D1D6'),
            ]}
          >
            {props.nextHora}
          </Text>
          <Text
            modifiers={[
              font({ size: 14 }),
              foregroundStyle('#D1D1D6'),
              lineLimit(1),
            ]}
          >
            {props.nextName}
          </Text>
        </HStack>
      </VStack>
    ),
  };
};

export default createLiveActivity<HorarioActivityProps>(
  'HorarioEventoActivity',
  HorarioEventoActivity,
);
