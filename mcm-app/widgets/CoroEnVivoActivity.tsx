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
  font,
  foregroundStyle,
  monospacedDigit,
  opacity,
  padding,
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
  const pos = props.position > 0 ? `${props.position}/${props.total}` : '';
  const sub = [props.author, props.keyLine].filter((s) => s !== '').join(' · ');
  const quiet = !!environment.isStale;

  return {
    banner: (
      <VStack
        spacing={6}
        modifiers={[padding({ all: 16 }), activityBackgroundTint(props.bg)]}
      >
        <HStack spacing={8}>
          <Image systemName="music.note.list" color={ink} size={14} />
          <Text
            modifiers={[
              font({ size: 13, weight: 'semibold' }),
              foregroundStyle(ink),
              opacity(0.8),
            ]}
          >
            {props.leading ? `${props.choir} · diriges tú` : props.choir}
          </Text>
          <Spacer />
          {pos !== '' ? (
            <Text
              modifiers={[
                font({ size: 13, weight: 'bold' }),
                monospacedDigit(),
                foregroundStyle(ink),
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
          ]}
        >
          {props.title}
        </Text>
        {sub !== '' ? (
          <Text
            modifiers={[font({ size: 13 }), foregroundStyle(ink), opacity(0.8)]}
          >
            {sub}
          </Text>
        ) : null}
        {props.nextTitle !== '' ? (
          <HStack spacing={6}>
            <Image systemName="forward.end" color={ink} size={11} />
            <Text
              modifiers={[
                font({ size: 13 }),
                foregroundStyle(ink),
                opacity(0.8),
              ]}
            >
              {`Después: ${props.nextTitle}`}
            </Text>
          </HStack>
        ) : null}
      </VStack>
    ),
    compactLeading: (
      <Image systemName="music.note" color={props.accentOnDark} size={14} />
    ),
    compactTrailing: (
      <Text
        modifiers={[
          font({ size: 13, weight: 'semibold' }),
          monospacedDigit(),
          foregroundStyle(props.accentOnDark),
        ]}
      >
        {pos !== '' ? pos : '♪'}
      </Text>
    ),
    minimal: (
      <Image systemName="music.note" color={props.accentOnDark} size={14} />
    ),
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 6 })]}>
        <Image
          systemName="music.note.list"
          color={props.accentOnDark}
          size={16}
        />
        <Text
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle(props.accentOnDark),
          ]}
        >
          {props.choir}
        </Text>
      </HStack>
    ),
    expandedTrailing: (
      <Text
        modifiers={[
          font({ size: 13, weight: 'semibold' }),
          monospacedDigit(),
          foregroundStyle('#FFFFFF'),
          padding({ trailing: 6 }),
        ]}
      >
        {pos}
      </Text>
    ),
    expandedBottom: (
      <VStack spacing={4} modifiers={[padding({ horizontal: 6, bottom: 6 })]}>
        <Text
          modifiers={[
            font({ size: 18, weight: 'bold' }),
            foregroundStyle('#FFFFFF'),
          ]}
        >
          {props.title}
        </Text>
        {props.nextTitle !== '' ? (
          <Text modifiers={[font({ size: 13 }), foregroundStyle('#D1D1D6')]}>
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
