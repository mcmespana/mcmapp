import React from 'react';
import {
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SheetScrollView } from '@/components/BottomSheet';

/** Lo que ocupa la hoja alrededor del contenido: asa, título y márgenes. */
const SHEET_CHROME = 96;

/**
 * El contenido de una hoja que puede no caber (pantalla baja, letra del
 * sistema grande): si cabe se ve igual y, si no, se desplaza. Misma interfaz
 * que en MCM Cantoral, para que las hojas compartidas sean el mismo fichero.
 */
export default function SheetScroll({
  contentContainerStyle,
  children,
}: {
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <SheetScrollView
      style={{
        maxHeight: Math.max(
          160,
          height - insets.top - insets.bottom - SHEET_CHROME,
        ),
      }}
      contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </SheetScrollView>
  );
}
