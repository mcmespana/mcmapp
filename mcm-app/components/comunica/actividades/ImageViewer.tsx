// Las imágenes de un evento a pantalla completa (plan 13): fondo negro, la imagen entera y un botón para cerrar (44 pt). Si hay varias, se pasan
// deslizando o con las flechas, y abajo dice por cuál vas. Es una lista paginada del sistema: sin gestos propios ni paquetes nativos.

import React, { useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { PressableFeedback } from 'heroui-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export interface ViewerImage {
  key: string;
  label: string;
  source: {
    uri: string;
    headers?: Record<string, string>;
    cacheKey?: string;
  };
}

/** Lo que tarda en asentarse una página: otro toque antes de eso cuenta desde la página a la que se iba. */
const SETTLE_MS = 500;

export default function ImageViewer({
  images,
  openKey,
  onClose,
}: {
  images: readonly ViewerImage[];
  /** La imagen que se ha tocado; `null`, cerrado. */
  openKey: string | null;
  onClose: () => void;
}) {
  const start = images.findIndex((i) => i.key === openKey);
  return (
    <Modal
      visible={start >= 0}
      transparent={false}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.wrap}>
        {start >= 0 ? (
          <Pages key={openKey} images={images} start={start} />
        ) : null}
        <PressableFeedback
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar la imagen"
          style={[styles.round, styles.close]}
        >
          <IconSymbol name="xmark" size={22} color="#fff" />
        </PressableFeedback>
      </View>
    </Modal>
  );
}

function Pages({
  images,
  start,
}: {
  images: readonly ViewerImage[];
  start: number;
}) {
  // La caja de verdad, medida: en Android la ventana puede no contar la barra de estado. Hasta que se mide, la de la ventana.
  const window = useWindowDimensions();
  const [box, setBox] = useState<{ width: number; height: number } | null>(
    null,
  );
  const { width, height } = box ?? window;
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(start);
  const list = useRef<FlatList<ViewerImage>>(null);
  const jump = useRef({ to: start, at: 0 });
  const last = images.length - 1;

  const go = (step: 1 | -1) => {
    const now = Date.now();
    const from = now - jump.current.at < SETTLE_MS ? jump.current.to : index;
    const to = Math.min(last, Math.max(0, from + step));
    if (to === from) return;
    jump.current = { to, at: now };
    h.tap();
    list.current?.scrollToIndex({ index: to, animated: !reduced });
  };

  return (
    <View
      style={styles.list}
      onLayout={(e) => {
        const { width: w, height: hh } = e.nativeEvent.layout;
        if (w > 0 && hh > 0) setBox({ width: w, height: hh });
      }}
    >
      <FlatList
        // Al girar el móvil cambia el ancho de página: se monta otra vez en la misma imagen.
        key={width}
        ref={list}
        testID="visor-imagenes"
        style={styles.list}
        data={images}
        keyExtractor={(i) => i.key}
        renderItem={({ item }) => (
          <Image
            source={item.source}
            contentFit="contain"
            style={{ width, height }}
            accessibilityLabel={item.label}
          />
        )}
        horizontal
        pagingEnabled
        scrollEnabled={last > 0}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={index}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        initialNumToRender={1}
        windowSize={3}
        scrollEventThrottle={16}
        onScroll={(e) => {
          const page = Math.round(e.nativeEvent.contentOffset.x / width);
          setIndex(Math.min(last, Math.max(0, page)));
        }}
      />
      {last > 0 ? (
        <>
          {index > 0 ? (
            <Arrow side="left" label="Imagen anterior" onPress={() => go(-1)} />
          ) : null}
          {index < last ? (
            <Arrow
              side="right"
              label="Imagen siguiente"
              onPress={() => go(1)}
            />
          ) : null}
          <View
            pointerEvents="none"
            style={[styles.counter, { bottom: insets.bottom + 16 }]}
          >
            <Text
              accessibilityLabel={`Imagen ${index + 1} de ${images.length}`}
              accessibilityLiveRegion="polite"
              style={styles.counterText}
            >
              {index + 1} de {images.length}
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

function Arrow({
  side,
  label,
  onPress,
}: {
  side: 'left' | 'right';
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.round, styles.arrow, { [side]: 12 }]}
    >
      <IconSymbol name={`chevron.${side}`} size={26} color="#fff" />
    </PressableFeedback>
  );
}

// Gris oscuro casi opaco: el icono blanco se lee igual sobre el negro que encima de un cartel claro.
const SCRIM = 'rgba(50,50,50,0.75)';

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000' },
  list: { flex: 1 },
  round: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: SCRIM,
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: { top: 56, right: 16 },
  arrow: { top: '50%', marginTop: -22 },
  counter: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: SCRIM,
  },
  counterText: {
    ...typography.caption,
    color: '#fff',
    fontVariant: ['tabular-nums'],
  },
});
