// El cartel de un evento, entero y con SU forma: uno de imprenta (vertical) y una cabecera apaisada no caben en la misma caja.
// La forma se sabe al cargar la imagen y se recuerda mientras la app está abierta, para que al volver no salte nada.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { PressableFeedback } from 'heroui-native';
import { radii } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';
import { useComunicaTheme } from '../comun/useComunicaTheme';

/** La de un cartel (A3, A4…), mientras no se sabe la de verdad. */
const POSTER = 3 / 4;
const known = new Map<string, number>();

export default function EventCover({
  source,
  name,
  onPress,
}: {
  source: ImageSource & { uri: string };
  name: string;
  onPress: () => void;
}) {
  const t = useComunicaTheme();
  const id = source.cacheKey ?? source.uri;
  const [ratio, setRatio] = useState(() => known.get(id) ?? POSTER);
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      accessibilityRole="imagebutton"
      accessibilityLabel={`Cartel de ${name}. Ver a pantalla completa`}
    >
      <Image
        source={source}
        contentFit="contain"
        accessibilityLabel={`Cartel de ${name}`}
        onLoad={(e) => {
          const { width, height } = e.source;
          if (!width || !height) return;
          // Uno muy alargado no se come la pantalla: a partir de aquí se ve entero dentro de la caja.
          const real = Math.max(width / height, 2 / 3);
          known.set(id, real);
          setRatio(real);
        }}
        style={[
          styles.cover,
          { aspectRatio: ratio, backgroundColor: t.backgroundSunken },
        ]}
      />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', borderRadius: radii.lg },
});
