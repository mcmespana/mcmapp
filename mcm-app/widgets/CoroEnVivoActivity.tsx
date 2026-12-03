/**
 * Live Activity del coro en vivo (iOS): la canción que va sonando, en qué
 * punto de la lista estamos y cuál viene después, con el amarillo del
 * cantoral de fondo. Se actualiza cada vez que el líder cambia de canción
 * (`components/LiveSurfacesBackground.tsx`).
 *
 * ⚠️ Directiva `'widget'`: se compila aparte y corre aislada. Nada de hooks
 * ni de nada declarado fuera de la función; todo llega por `props`. Lo vigila
 * `__tests__/liveActivityLayouts.test.ts`.
 */
import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  background,
  font,
  foregroundStyle,
  kerning,
  lineLimit,
  monospacedDigit,
  opacity,
  padding,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export interface CoroActivityProps {
  choir: string;
  title: string;
  author: string;
  keyLine: string;
  position: number;
  total: number;
  nextTitle: string;
  leading: boolean;
  hasSong: boolean;
  bg: string;
  ink: string;
  accentOnDark: string;
}

const CoroEnVivoActivity = (
  props: CoroActivityProps,
  environment: LiveActivityEnvironment,
) => {
  'widget';
  const ink = props.ink;
  const bg = props.bg;
  const island = props.accentOnDark;
  const pos = props.position > 0 ? `${props.position}/${props.total}` : '';
  const sub = [props.author, props.keyLine].filter((s) => s !== '').join(' · ');
  const quiet = !!environment.isStale;

  return {
    banner: (
      <VStack
        alignment="leading"
        spacing={6}
        modifiers={[padding({ all: 16 }), activityBackgroundTint(bg)]}
      >
        <HStack spacing={6}>
          <Image systemName="music.note.list" color={ink} size={11} />
          <Text
            modifiers={[
              font({ size: 11, weight: 'semibold' }),
              kerning(1.2),
              foregroundStyle(ink),
              opacity(0.8),
              lineLimit(1),
            ]}
          >
            {props.choir.toUpperCase()}
          </Text>
          {props.leading ? (
            <Text
              modifiers={[
                font({ size: 11, weight: 'medium' }),
                foregroundStyle(ink),
                opacity(0.65),
              ]}
            >
              · diriges tú
            </Text>
          ) : null}
          <Spacer />
          {pos !== '' ? (
            <Text
              modifiers={[
                font({ size: 12, weight: 'bold', design: 'rounded' }),
                monospacedDigit(),
                foregroundStyle(bg),
                padding({ horizontal: 8, vertical: 3 }),
                background(ink, shapes.capsule()),
              ]}
            >
              {pos}
            </Text>
          ) : null}
        </HStack>
        <Text
          modifiers={[
            font({ size: 22, weight: 'bold' }),
            foregroundStyle(ink),
            opacity(props.hasSong && !quiet ? 1 : 0.75),
            lineLimit(1),
          ]}
        >
          {props.title}
        </Text>
        {sub !== '' ? (
          <Text
            modifiers={[
              font({ size: 13 }),
              foregroundStyle(ink),
              opacity(0.8),
              lineLimit(1),
            ]}
          >
            {sub}
          </Text>
        ) : null}
        {props.nextTitle !== '' ? (
          <HStack spacing={6} modifiers={[padding({ top: 2 })]}>
            <Image systemName="forward.end.fill" color={ink} size={10} />
            <Text
              modifiers={[
                font({ size: 12, weight: 'semibold' }),
                foregroundStyle(ink),
                opacity(0.7),
              ]}
            >
              Después
            </Text>
            <Text
              modifiers={[
                font({ size: 13 }),
                foregroundStyle(ink),
                opacity(0.9),
                lineLimit(1),
              ]}
            >
              {props.nextTitle}
            </Text>
          </HStack>
        ) : null}
      </VStack>
    ),
    compactLeading: <Image systemName="music.note" color={island} size={14} />,
    compactTrailing: (
      <Text
        modifiers={[
          font({ size: 13, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle(island),
        ]}
      >
        {pos !== '' ? pos : '♪'}
      </Text>
    ),
    minimal: <Image systemName="music.note" color={island} size={14} />,
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 8, top: 4 })]}>
        <Image systemName="music.note.list" color={island} size={14} />
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(island),
            lineLimit(1),
          ]}
        >
          {props.choir}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <Text
        modifiers={[
          font({ size: 13, weight: 'semibold', design: 'rounded' }),
          monospacedDigit(),
          foregroundStyle('#FFFFFF'),
          padding({ trailing: 8, top: 4 }),
        ]}
      >
        {pos}
      </Text>
    ),
    expandedBottom: (
      <VStack
        alignment="leading"
        spacing={4}
        modifiers={[padding({ horizontal: 8, bottom: 8 })]}
      >
        <Text
          modifiers={[
            font({ size: 18, weight: 'bold' }),
            foregroundStyle('#FFFFFF'),
            lineLimit(1),
          ]}
        >
          {props.title}
        </Text>
        {props.nextTitle !== '' ? (
          <Text
            modifiers={[
              font({ size: 13 }),
              foregroundStyle('#D1D1D6'),
              lineLimit(1),
            ]}
          >
            {`Después: ${props.nextTitle}`}
          </Text>
        ) : null}
      </VStack>
    ),
  };
};

export default createLiveActivity<CoroActivityProps>(
  'CoroEnVivoActivity',
  CoroEnVivoActivity,
);
