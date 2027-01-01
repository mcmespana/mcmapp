// El esqueleto de una pieza CON la propia pieza: se monta la de verdad, vacía
// e invisible, y encima el gris. Ocupa exactamente lo mismo (también con letra
// grande), sin copiar su alto a mano ni acordarse de cambiarlo en dos sitios.

import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';

export default function SkeletonOf({
  children,
  radius,
  style,
}: {
  /** La pieza con texto de relleno: solo se usa su tamaño. */
  children: React.ReactNode;
  radius: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={style}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.ghost}>{children}</View>
      <Skeleton style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
    </View>
  );
}

const styles = StyleSheet.create({ ghost: { opacity: 0 } });
