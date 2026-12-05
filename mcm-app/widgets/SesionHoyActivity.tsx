/**
 * Live Activity de la sesión del sábado (monitores, iOS): «sin leer» hasta
 * que la lean y, desde las 15:45, en qué punto está la tarde: lo de ahora, lo
 * siguiente con lo que queda y una barra por tramos que se llena sola. Con
 * el violeta de Comunica de fondo.
 *
 * ⚠️ Directiva `'widget'`: se compila aparte y corre aislada en la extensión.
 * Nada de hooks ni de nada declarado fuera de la función; todo llega por
 * `props` (`SesionActivityProps` en `utils/liveActivity/sesionLive.ts`). Lo
 * vigila `__tests__/liveActivityLayouts.test.ts`.
 *
 * Nunca miente aunque la app no se abra: horas en absoluto, la cuenta atrás y
 * cada tramo de la barra los lleva iOS y, a la hora de lo siguiente
 * (`staleDate`), `environment.isStale` la convierte en la «campanita»: el
 * icono pasa a una campana (con su animación de símbolo) y dice «Es la hora»
 * y qué toca, con lo que queda detrás y sus horas.
 *
 * El reloj es `Text` con `dateStyle: 'timer'`: enseña las horas solo si
 * quedan («2:27:57», «27:57»; nunca «0:27:57»). Lleva un ANCHO FIJO: sin él
 * SwiftUI le da al reloj todo el ancho que encuentra (la isla salía estirada
 * con un hueco enorme y la pastilla de la pantalla de bloqueo, con un trozo
 * en blanco). Como la cuenta atrás termina justo cuando caduca, nunca llega
 * a pasarse de cero.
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
  lines: string[];
  updatedAt: number;
  ringKicker: string;
  ringClock: string;
  ringLabel: string;
  ringAfter: string;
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
  const over = live && !hasNext;
  // «¡Ya es la hora!»: ha llegado lo siguiente y la app aún no ha repintado.
  const ringing = stale && live;
  const showCountdown = !stale && props.today && hasNext;
  // Ancho del reloj en «ems» según cuántas cifras tenga al empezar
  // («27:57», «2:27:57», «12:27:57»), con margen: mejor un pelo de aire que
  // «27:5…». Si baja de la hora sin repintar, sobra un poco a la izquierda.
  const remaining = props.nextAt - props.updatedAt;
  const timerEms =
    remaining >= 36000000 ? 4.9 : remaining >= 3600000 ? 4.2 : 3.2;
  const icon = ringing
    ? over
      ? 'checkmark.circle.fill'
      : 'bell.fill'
    : stale
      ? 'bell.fill'
      : live
        ? 'person.3.fill'
        : 'book.closed.fill';
  const kicker = stale ? props.ringKicker : props.kicker;
  // El icono no salta: se transforma (libro → campana) con un efecto de
  // símbolo cuando cambia.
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
  const timer = (size: number, color: string) => (
    <Text
      date={new Date(props.nextAt)}
      dateStyle="timer"
      modifiers={[
        font({ size, weight: 'bold', design: 'rounded' }),
        monospacedDigit(),
        foregroundStyle(color),
        multilineTextAlignment('trailing'),
        minimumScaleFactor(0.8),
        frame({ width: Math.ceil(size * timerEms), alignment: 'trailing' }),
      ]}
    />
  );

  /** «empieza en / 2:27:57» a la derecha de la tarjeta. */
  const countdown = (caption: string) => (
    <VStack alignment="trailing" spacing={0}>
      <Text
        modifiers={[
          font({ size: 11, weight: 'semibold' }),
          foregroundStyle(ink),
          opacity(0.75),
        ]}
      >
        {caption}
      </Text>
      {timer(26, ink)}
    </VStack>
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
      {!live ? pillText('SIN LEER') : null}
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

  /** «16:00 Llegada de monitores» (con un «Luego» delante si toca). */
  const clockLine = (
    lead: string,
    clock: string,
    label: string,
    size: number,
    color: string,
  ) => (
    <HStack spacing={6}>
      {lead !== '' ? (
        <Text
          modifiers={[font({ size }), foregroundStyle(color), opacity(0.75)]}
        >
          {lead}
        </Text>
      ) : null}
      {clock !== '' ? (
        <Text
          modifiers={[
            font({ size, weight: 'bold', design: 'rounded' }),
            monospacedDigit(),
            foregroundStyle(color),
          ]}
        >
          {clock}
        </Text>
      ) : null}
      <Text
        modifiers={[
          font({ size, weight: 'semibold' }),
          foregroundStyle(color),
          lineLimit(1),
        ]}
      >
        {label}
      </Text>
    </HStack>
  );

  const tapHint = (
    <HStack spacing={4}>
      <Image systemName="hand.tap.fill" color={ink} size={11} />
      <Text
        modifiers={[font({ size: 12 }), foregroundStyle(ink), opacity(0.8)]}
      >
        Tócala para leerla
      </Text>
    </HStack>
  );

  // Sin leer: el título y cuándo empieza; la cuenta atrás grande a la derecha.
  const pending = (
    <VStack alignment="leading" spacing={8}>
      {header}
      <HStack alignment="lastTextBaseline" spacing={12}>
        <VStack alignment="leading" spacing={4}>
          {titleText(20, ink)}
          {clockLine('', props.nextClock, props.nextLabel, 14, ink)}
        </VStack>
        <Spacer />
        {showCountdown ? countdown('empieza en') : null}
      </HStack>
      {tapHint}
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
      clockLine('Luego', props.nextClock, props.nextLabel, size, color)
    ) : (
      <Text modifiers={[font({ size }), foregroundStyle(color), opacity(0.85)]}>
        Último momento de la tarde
      </Text>
    );

  // En directo: lo de ahora y lo de luego; lo que queda, grande a la derecha.
  const liveBody = (
    <VStack alignment="leading" spacing={8}>
      {header}
      <HStack alignment="lastTextBaseline" spacing={12}>
        <VStack alignment="leading" spacing={4}>
          {liveNow}
          {nextLine(14, ink)}
        </VStack>
        <Spacer />
        {showCountdown ? countdown('quedan') : null}
      </HStack>
      {bar(ink)}
    </VStack>
  );

  /** «Luego: 17:25 Momento de grupos · 17:45 Fin…», o nada. */
  const ringAfterText = (size: number, color: string) =>
    props.ringAfter !== '' ? (
      <Text
        modifiers={[
          font({ size }),
          foregroundStyle(color),
          opacity(0.85),
          lineLimit(2),
        ]}
      >
        {`Luego: ${props.ringAfter}`}
      </Text>
    ) : null;

  // La campanita: «Es la hora» y lo que toca, con lo que queda y la barra.
  const ring = (
    <VStack alignment="leading" spacing={8}>
      {header}
      {clockLine('', props.ringClock, props.ringLabel, 20, ink)}
      {ringAfterText(13, ink)}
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
        {ringing ? ring : live ? liveBody : pending}
      </VStack>
    ),
    compactLeading: (
      <Image systemName={icon} color={island} size={14} modifiers={[swap]} />
    ),
    compactTrailing: showCountdown
      ? timer(13, island)
      : islandText(
          ringing
            ? over
              ? 'Fin'
              : '¡Ya!'
            : live
              ? hasNext
                ? props.nextClock
                : 'Último'
              : stale
                ? props.nextClock
                : 'Sin leer',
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
          {ringing
            ? over
              ? 'Terminada'
              : '¡Es la hora!'
            : live
              ? 'Sesión'
              : 'Sin leer'}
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
            {ringing ? props.ringClock : props.nextClock}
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
        {ringing ? (
          <VStack alignment="leading" spacing={6}>
            <Text
              modifiers={[
                font({ size: 16, weight: 'bold' }),
                foregroundStyle('#FFFFFF'),
                lineLimit(1),
              ]}
            >
              {props.ringLabel}
            </Text>
            {ringAfterText(13, '#D1D1D6')}
            {bar(island)}
          </VStack>
        ) : live ? (
          <VStack alignment="leading" spacing={6}>
            {props.nowLabel !== '' ? (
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
            {nextLine(14, '#D1D1D6')}
            {bar(island)}
          </VStack>
        ) : (
          <VStack alignment="leading" spacing={6}>
            {titleText(15, '#FFFFFF')}
            <Text
              modifiers={[
                font({ size: 13 }),
                foregroundStyle('#D1D1D6'),
                lineLimit(1),
              ]}
            >
              {stale
                ? `Empieza a las ${props.nextClock} · tócala para leerla`
                : 'Tócala para leerla'}
            </Text>
          </VStack>
        )}
      </VStack>
    ),
  };
};

export default createLiveActivity<SesionHoyProps>(
  'SesionHoyActivity',
  SesionHoyActivity,
);
