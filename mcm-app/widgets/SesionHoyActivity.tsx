/**
 * Live Activity de la sesión del sábado (monitores, iOS): «sin leer» hasta
 * que la lean y, desde las 15:45, en qué punto está la tarde: lo de ahora, lo
 * siguiente con su cuenta atrás y una barra por tramos que se llena sola. Con
 * el violeta de Comunica de fondo.
 *
 * ⚠️ Directiva `'widget'`: se compila aparte y corre aislada en la extensión.
 * Nada de hooks ni de nada declarado fuera de la función; todo llega por
 * `props` (`SesionActivityProps` en `utils/liveActivity/sesionLive.ts`). Lo
 * vigila `__tests__/liveActivityLayouts.test.ts`.
 *
 * Nunca miente aunque la app no se abra: horas en absoluto, la cuenta atrás y
 * cada tramo de la barra los lleva iOS (`timerInterval`) y, pasada la hora de
 * lo siguiente (`staleDate`), `environment.isStale`: deja de decir «ahora» y
 * enseña el horario con sus horas.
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
  background,
  font,
  foregroundStyle,
  frame,
  kerning,
  labelsHidden,
  lineLimit,
  monospacedDigit,
  opacity,
  padding,
  shapes,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export interface SesionHoyProps {
  mode: 'pending' | 'live';
  kicker: string;
  title: string;
  bg: string;
  ink: string;
  accentOnDark: string;
  nowClock: string;
  nowLabel: string;
  nextAt: number;
  nextClock: string;
  nextLabel: string;
  today: boolean;
  marks: number[];
  lines: string[];
  updatedAt: number;
}

const SesionHoyActivity = (
  props: SesionHoyProps,
  environment: LiveActivityEnvironment,
) => {
  'widget';
  const stale = !!environment.isStale;
  const ink = props.ink;
  const bg = props.bg;
  const island = props.accentOnDark;
  const live = props.mode === 'live';
  const hasNext = props.nextLabel !== '';
  const showCountdown = !stale && props.today && hasNext;
  const countdown = {
    lower: new Date(props.updatedAt),
    upper: new Date(props.nextAt),
  };
  const icon = live ? 'person.3.fill' : 'book.closed.fill';

  /** Una pastilla con la tinta de fondo y el violeta de letra. */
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

  const pillText = (text: string) =>
    pill(
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy' }),
          kerning(1),
          foregroundStyle(bg),
        ]}
      >
        {text}
      </Text>,
    );

  const timer = (size: number, color: string) => (
    <Text
      timerInterval={countdown}
      countsDown
      modifiers={[
        font({ size, weight: 'bold', design: 'rounded' }),
        monospacedDigit(),
        foregroundStyle(color),
      ]}
    />
  );

  const countdownPill = pill(
    <HStack spacing={3}>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(bg)]}>en</Text>
      {timer(12, bg)}
    </HStack>,
  );

  /** La barra: un tramo por momento, cada uno se llena solo en su intervalo. */
  const bar = (color: string) => (
    <HStack spacing={3}>
      {props.marks.slice(0, -1).map((from, i) => (
        <ProgressView
          key={String(from)}
          timerInterval={{
            lower: new Date(from),
            upper: new Date(props.marks[i + 1] ?? from),
          }}
          countsDown={false}
          modifiers={[labelsHidden(), tint(color), frame({ maxWidth: 4000 })]}
        />
      ))}
    </HStack>
  );

  const header = (
    <HStack spacing={6}>
      <Image systemName={icon} color={ink} size={11} />
      <Text
        modifiers={[
          font({ size: 11, weight: 'semibold' }),
          kerning(1.2),
          foregroundStyle(ink),
          opacity(0.8),
          lineLimit(1),
        ]}
      >
        {props.kicker}
      </Text>
      <Spacer />
      {!live && !stale
        ? pillText('SIN LEER')
        : showCountdown
          ? countdownPill
          : null}
    </HStack>
  );

  const titleText = (size: number, color: string) => (
    <Text
      modifiers={[
        font({ size, weight: 'bold' }),
        foregroundStyle(color),
        lineLimit(2),
      ]}
    >
      {props.title}
    </Text>
  );

  // Caducada: el horario con sus horas, que no miente.
  const schedule = (
    <VStack alignment="leading" spacing={8}>
      {header}
      {titleText(17, ink)}
      <VStack alignment="leading" spacing={2}>
        {props.lines.slice(0, 6).map((l) => (
          <Text
            key={l}
            modifiers={[
              font({ size: 13, design: 'rounded' }),
              foregroundStyle(ink),
              opacity(0.85),
              lineLimit(1),
            ]}
          >
            {l}
          </Text>
        ))}
      </VStack>
    </VStack>
  );

  const pending = (
    <VStack alignment="leading" spacing={8}>
      {header}
      {titleText(20, ink)}
      <HStack spacing={6}>
        <Text
          modifiers={[
            font({ size: 14, weight: 'semibold', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle(ink),
          ]}
        >
          {props.nextClock}
        </Text>
        <Text
          modifiers={[
            font({ size: 14 }),
            foregroundStyle(ink),
            opacity(0.85),
            lineLimit(1),
          ]}
        >
          {props.nextLabel}
        </Text>
        <Spacer />
        {showCountdown ? countdownPill : null}
      </HStack>
      <HStack spacing={4}>
        <Image systemName="hand.tap.fill" color={ink} size={11} />
        <Text
          modifiers={[font({ size: 12 }), foregroundStyle(ink), opacity(0.8)]}
        >
          Tócala para leerla
        </Text>
      </HStack>
    </VStack>
  );

  const liveNow =
    props.nowLabel !== '' ? (
      <HStack spacing={8}>
        {pillText('AHORA')}
        <Text
          modifiers={[
            font({ size: 20, weight: 'bold' }),
            foregroundStyle(ink),
            lineLimit(1),
          ]}
        >
          {props.nowLabel}
        </Text>
      </HStack>
    ) : (
      <HStack spacing={8}>
        {pillText('YA CASI')}
        {titleText(18, ink)}
      </HStack>
    );

  const nextLine = (size: number, color: string) =>
    hasNext ? (
      <HStack spacing={8}>
        <Text
          modifiers={[
            font({ size, weight: 'bold', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle(color),
          ]}
        >
          {props.nextClock}
        </Text>
        <Text
          modifiers={[
            font({ size, weight: 'semibold' }),
            foregroundStyle(color),
            lineLimit(1),
          ]}
        >
          {props.nextLabel}
        </Text>
      </HStack>
    ) : (
      <Text modifiers={[font({ size }), foregroundStyle(color), opacity(0.85)]}>
        Último momento de la tarde
      </Text>
    );

  const liveBody = (
    <VStack alignment="leading" spacing={8}>
      {header}
      {liveNow}
      {nextLine(15, ink)}
      {bar(ink)}
    </VStack>
  );

  return {
    banner: (
      <VStack
        alignment="leading"
        modifiers={[padding({ all: 16 }), activityBackgroundTint(bg)]}
      >
        {stale ? schedule : live ? liveBody : pending}
      </VStack>
    ),
    compactLeading: <Image systemName={icon} color={island} size={14} />,
    compactTrailing: showCountdown ? (
      timer(14, island)
    ) : (
      <Text
        modifiers={[
          font({ size: 14, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(island),
        ]}
      >
        {live || stale ? props.nextClock : 'Sin leer'}
      </Text>
    ),
    minimal: <Image systemName={icon} color={island} size={14} />,
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 8, top: 4 })]}>
        <Image systemName={icon} color={island} size={14} />
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(island),
            lineLimit(1),
          ]}
        >
          {live ? 'Sesión' : 'Sin leer'}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack modifiers={[padding({ trailing: 8, top: 4 })]}>
        {showCountdown ? (
          timer(14, '#FFFFFF')
        ) : (
          <Text
            modifiers={[
              font({ size: 14, weight: 'semibold', design: 'rounded' }),
              monospacedDigit(),
              foregroundStyle('#FFFFFF'),
            ]}
          >
            {props.nextClock}
          </Text>
        )}
      </HStack>
    ),
    expandedBottom: (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ horizontal: 8, bottom: 8 })]}
      >
        {live && !stale && props.nowLabel !== '' ? (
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
              {props.nowLabel}
            </Text>
          </HStack>
        ) : (
          titleText(15, '#FFFFFF')
        )}
        {live && !stale ? (
          <VStack alignment="leading" spacing={6}>
            {nextLine(14, '#D1D1D6')}
            {bar(island)}
          </VStack>
        ) : (
          <Text
            modifiers={[
              font({ size: 13 }),
              foregroundStyle('#D1D1D6'),
              lineLimit(1),
            ]}
          >
            {stale ? props.lines.slice(0, 2).join(' · ') : 'Tócala para leerla'}
          </Text>
        )}
      </VStack>
    ),
  };
};

export default createLiveActivity<SesionHoyProps>(
  'SesionHoyActivity',
  SesionHoyActivity,
);
