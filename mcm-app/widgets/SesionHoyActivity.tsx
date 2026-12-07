/**
 * Live Activity de la sesión del sábado (monitores, iOS): «sin leer» hasta
 * que la lean y, desde las 15:45, en qué fase está la tarde y cuánto queda
 * para la siguiente, EN GRANDE, con una barra por tramos que se llena sola.
 * Nunca el horario entero: se lo saben (propietario, 6/12). Con el violeta
 * de Comunica de fondo.
 *
 * ⚠️ Directiva `'widget'`: se compila aparte y corre aislada en la extensión.
 * Nada de hooks ni de nada declarado fuera de la función; todo llega por
 * `props` (`SesionActivityProps` en `utils/liveActivity/sesionLive.ts`). Lo
 * vigila `__tests__/liveActivityLayouts.test.ts`.
 *
 * Sin la app abierta nadie la repinta: lleva la fase de ahora y la
 * siguiente (`then*`). A la hora de lo siguiente (`staleDate`),
 * `environment.isStale` pasa sola a la segunda, con el mismo aspecto.
 *
 * El reloj es `Text` con `dateStyle: 'timer'`: enseña las horas solo si
 * quedan («27:57», «2:27:57»; nunca «0:27:57», por eso no `timerInterval`).
 * Lleva ANCHO FIJO: sin él SwiftUI le da al reloj todo el ancho que
 * encuentra (la isla salía estirada con un hueco enorme). La cuenta atrás de
 * cada fase termina justo cuando caduca; solo si nadie abre la app en DOS
 * fases seguidas la segunda pasa de cero (y cuenta hacia arriba): sin
 * pushes del servidor no hay más fotos que dos.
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
  contentTransition,
  font,
  foregroundStyle,
  frame,
  kerning,
  labelsHidden,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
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
  updatedAt: number;
  thenNowLabel: string;
  thenNextClock: string;
  thenNextLabel: string;
  thenNextAt: number;
  thenFrom: number;
  thenOver: boolean;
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
  // Lo que se pinta: la fase de ahora o, caducada, la siguiente (`then*`).
  const pending = !stale && props.mode === 'pending';
  const over = stale && props.thenOver;
  const nowLabel = stale ? props.thenNowLabel : props.nowLabel;
  const nextClock = stale ? props.thenNextClock : props.nextClock;
  const nextLabel = stale ? props.thenNextLabel : props.nextLabel;
  const hasNext = nextLabel !== '';
  const from = stale ? props.thenFrom : props.updatedAt;
  const to = stale ? props.thenNextAt : props.nextAt;
  const showCountdown = !over && hasNext && (stale || props.today);
  // Ancho del reloj en «ems» según cuántas cifras tenga al empezar
  // («27:57», «2:27:57», «12:27:57»), con margen: mejor un pelo de aire que
  // «27:5…».
  const remaining = to - from;
  const timerEms =
    remaining >= 36000000 ? 4.9 : remaining >= 3600000 ? 4.2 : 3.2;
  const icon = over
    ? 'checkmark.circle.fill'
    : pending
      ? 'book.closed.fill'
      : 'person.3.fill';
  const kicker = over ? 'SESIÓN TERMINADA' : props.kicker;
  // El icono no salta: se transforma con un efecto de símbolo cuando cambia.
  const swap = contentTransition('symbolEffect', {
    symbolEffect: { effect: 'replace', direction: 'downUp' },
  });

  /** Una pastilla con la tinta de fondo y el violeta de letra. */
  const pillText = (text: string) => (
    <HStack
      modifiers={[
        padding({ horizontal: 8, vertical: 3 }),
        background(ink, shapes.capsule()),
      ]}
    >
      <Text
        modifiers={[
          font({ size: 10, weight: 'heavy' }),
          kerning(1),
          foregroundStyle(bg),
        ]}
      >
        {text}
      </Text>
    </HStack>
  );

  /** La cuenta atrás hasta lo siguiente, con su ancho justo. */
  const timer = (size: number, color: string) => {
    const look = [
      font({ size, weight: 'bold', design: 'rounded' }),
      monospacedDigit(),
      foregroundStyle(color),
      multilineTextAlignment('trailing'),
      minimumScaleFactor(0.7),
      frame({ width: Math.ceil(size * timerEms), alignment: 'trailing' }),
    ];
    return <Text date={new Date(to)} dateStyle="timer" modifiers={look} />;
  };

  /** «quedan / 12:34» a la derecha de la tarjeta, en grande. */
  const countdown = (caption: string) => (
    <VStack alignment="trailing" spacing={0}>
      <Text
        modifiers={[
          font({ size: 12, weight: 'semibold' }),
          foregroundStyle(ink),
          opacity(0.8),
        ]}
      >
        {caption}
      </Text>
      {timer(34, ink)}
    </VStack>
  );

  /** La barra: un tramo por momento, cada uno se llena solo en su intervalo. */
  const bar = (color: string) => (
    <HStack spacing={3}>
      {props.marks.slice(0, -1).map((start, i) => (
        <ProgressView
          key={String(start)}
          timerInterval={{
            lower: new Date(start),
            upper: new Date(props.marks[i + 1] ?? start),
          }}
          countsDown={false}
          modifiers={[labelsHidden(), tint(color), frame({ maxWidth: 4000 })]}
        />
      ))}
    </HStack>
  );

  const header = (
    <HStack spacing={6}>
      <Image systemName={icon} color={ink} size={12} modifiers={[swap]} />
      <Text
        modifiers={[
          font({ size: 11, weight: 'semibold' }),
          kerning(1.2),
          foregroundStyle(ink),
          opacity(0.8),
          lineLimit(1),
        ]}
      >
        {kicker}
      </Text>
      <Spacer />
      {pending ? pillText('SIN LEER') : null}
    </HStack>
  );

  /** Lo grande de la izquierda: el nombre de la fase (o el título). */
  const bigText = (text: string, size: number, color: string) => (
    <Text
      modifiers={[
        font({ size, weight: 'bold' }),
        foregroundStyle(color),
        lineLimit(1),
        minimumScaleFactor(0.7),
      ]}
    >
      {text}
    </Text>
  );

  /** «para Apertura de puertas · 16:25», o que es lo último. */
  const nextLine = (size: number, color: string) => (
    <Text
      modifiers={[
        font({ size, weight: 'semibold' }),
        foregroundStyle(color),
        opacity(0.85),
        lineLimit(1),
      ]}
    >
      {hasNext
        ? `para ${nextLabel} · ${nextClock}`
        : 'Último momento de la tarde'}
    </Text>
  );

  // Sin leer: el título y cuándo empieza; la cuenta atrás grande a la derecha.
  const pendingBody = (
    <VStack alignment="leading" spacing={8}>
      {header}
      <HStack alignment="bottom" spacing={12}>
        <VStack alignment="leading" spacing={4}>
          {bigText(props.title, 22, ink)}
          <Text
            modifiers={[
              font({ size: 14, weight: 'semibold' }),
              foregroundStyle(ink),
              opacity(0.85),
              lineLimit(1),
            ]}
          >
            {`${nextClock} ${nextLabel}`}
          </Text>
        </VStack>
        <Spacer />
        {showCountdown ? countdown('empieza en') : null}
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

  // En directo: la fase en grande, lo que queda en grande y la barra.
  const liveBody = (
    <VStack alignment="leading" spacing={8}>
      {header}
      <HStack alignment="bottom" spacing={12}>
        <VStack alignment="leading" spacing={4}>
          {pillText(nowLabel !== '' ? 'AHORA' : 'YA CASI')}
          {bigText(nowLabel !== '' ? nowLabel : props.title, 24, ink)}
        </VStack>
        <Spacer />
        {showCountdown
          ? countdown(nowLabel !== '' ? 'quedan' : 'empieza en')
          : null}
      </HStack>
      {nextLine(14, ink)}
      {bar(ink)}
    </VStack>
  );

  // Terminada: el título y la barra llena.
  const overBody = (
    <VStack alignment="leading" spacing={8}>
      {header}
      {bigText(props.title, 22, ink)}
      {bar(ink)}
    </VStack>
  );

  /** El texto de la derecha de la isla compacta, si no hay cuenta atrás. */
  const islandText = (text: string) => (
    <Text
      modifiers={[
        font({ size: 13, weight: 'semibold', design: 'rounded' }),
        monospacedDigit(),
        foregroundStyle(island),
      ]}
    >
      {text}
    </Text>
  );

  return {
    banner: (
      <VStack
        alignment="leading"
        modifiers={[padding({ all: 16 }), activityBackgroundTint(bg)]}
      >
        {over ? overBody : pending ? pendingBody : liveBody}
      </VStack>
    ),
    compactLeading: (
      <Image systemName={icon} color={island} size={14} modifiers={[swap]} />
    ),
    compactTrailing: showCountdown
      ? timer(13, island)
      : islandText(
          over ? 'Fin' : pending ? 'Sin leer' : hasNext ? nextClock : 'Último',
        ),
    minimal: (
      <Image systemName={icon} color={island} size={14} modifiers={[swap]} />
    ),
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 8, top: 4 })]}>
        <Image systemName={icon} color={island} size={14} modifiers={[swap]} />
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(island),
            lineLimit(1),
          ]}
        >
          {over
            ? 'Terminada'
            : pending
              ? 'Sin leer'
              : nowLabel !== ''
                ? 'Ahora'
                : 'Ya casi'}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack modifiers={[padding({ trailing: 8, top: 4 })]}>
        {showCountdown ? timer(18, '#FFFFFF') : null}
      </HStack>
    ),
    expandedBottom: (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ horizontal: 8, bottom: 8 })]}
      >
        {bigText(
          over || pending || nowLabel === '' ? props.title : nowLabel,
          18,
          '#FFFFFF',
        )}
        {over ? null : pending ? (
          <Text
            modifiers={[
              font({ size: 13 }),
              foregroundStyle('#D1D1D6'),
              lineLimit(1),
            ]}
          >
            Tócala para leerla
          </Text>
        ) : (
          nextLine(14, '#D1D1D6')
        )}
        {pending ? null : bar(island)}
      </VStack>
    ),
  };
};

export default createLiveActivity<SesionHoyProps>(
  'SesionHoyActivity',
  SesionHoyActivity,
);
