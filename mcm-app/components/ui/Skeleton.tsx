// El gris de «esto está llegando». Es el `Skeleton` de heroui con su fondo y su
// recorte puestos aquí: los suyos vienen de una clase CSS que no siempre llega
// (en la exportación web no está) y sin ella el hueco no se ve: la pantalla
// parece vacía y el brillo se sale por los lados.

import React from 'react';
import { StyleSheet } from 'react-native';
import { Skeleton as HeroSkeleton } from 'heroui-native';
import { themeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { hexAlpha } from '@/utils/colorUtils';

type Props = React.ComponentProps<typeof HeroSkeleton>;

export function Skeleton({ style, ...rest }: Props) {
  const roles = themeColors(useColorScheme() === 'dark');
  return (
    <HeroSkeleton
      {...rest}
      style={[
        styles.clip,
        { backgroundColor: hexAlpha(roles.textMuted, '33') },
        style as never,
      ]}
    />
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
