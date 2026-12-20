/**
 * La hoja inferior de la app: la usan casi 50 pantallas (calendarios,
 * multimedia, sugerir canción, acciones de playlist, Comunica…).
 *
 * Desde la 2.7.0 es la hoja NATIVA del sistema —el sheet de iOS, el bottom
 * sheet de Android— a través del `BottomSheet` de heroui-native 1.1, que va
 * sobre `@lodev09/react-native-true-sheet`. En web, TrueSheet pinta un cajón
 * accesible (Radix). Antes era una hoja hecha a mano: un `Modal` transparente
 * de RN con `Animated`, `PanResponder` y el teclado a mano, y arrastró una
 * colección de fallos (Reanimated no anima dentro de un `Modal` transparente,
 * el `Modal` que se quedaba invisible comiéndose los toques, el cierre que no
 * avisaba en Expo 58…). Todo eso —arrastre, teclado, zona segura, ancho en
 * pantalla ancha, apilar hojas— lo hace ahora el sistema.
 *
 * La interfaz NO cambia: `visible` + `onClose`, como siempre. Por dentro se
 * traduce a `present()` / `dismiss()`.
 *
 * Si el contenido scrollea, usa `SheetScrollView` (de este fichero) en vez de
 * `ScrollView`: es el mismo componente, pero se registra como el
 * `scrollableRef` de la hoja, que es lo que necesita TrueSheet para coordinar
 * el scroll con el arrastre, ajustarse al teclado y medir la altura `auto`.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';
import { BottomSheet as HeroSheet, type BottomSheetRef } from 'heroui-native';
import { sheetMaxWidth } from '@/constants/breakpoints';
import { Colors } from '@/constants/colors';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { logger } from '@/utils/logger';
import { presentWithRetry } from '@/utils/presentWithRetry';

/**
 * Si el aviso de fin de cierre del sistema no llega (`onDidDismiss` ni la
 * promesa de `dismiss()`), se da por cerrada pasado este tiempo. Es la misma
 * red de seguridad que tenía la hoja antigua: sin ella, la acción diferida
 * (`onCloseComplete`: abrir otra hoja, compartir…) se perdería sin ruido.
 */
export const CLOSE_FALLBACK_MS = 700;

/**
 * Hueco arriba para el tirador. En Android TrueSheet lo pinta ENCIMA del
 * contenido, y heroui reserva ahí 32 px (20 en el resto).
 */
const GRABBER_SPACE = Platform.OS === 'android' ? 32 : 20;

/**
 * Detents de la hoja: a la medida del contenido (`auto`) o, si la pantalla
 * pide una altura fija, esa altura como fracción del alto disponible.
 */
export function sheetDetentsFor(
  height: number | undefined,
  screenHeight: number,
): ('auto' | number)[] {
  if (height === undefined || screenHeight <= 0) return ['auto'];
  return [Math.min(1, Math.max(0.1, height / screenHeight))];
}

type RegisterScroll = (node: ScrollViewInstance | null) => void;
const SheetScrollContext = createContext<RegisterScroll | null>(null);

/**
 * `ScrollView` para el contenido de una hoja. Fuera de una hoja se comporta
 * como un `ScrollView` normal.
 */
export function SheetScrollView(props: ScrollViewProps) {
  const register = useContext(SheetScrollContext);
  return <ScrollView ref={register ?? undefined} {...props} />;
}

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Altura fija; sin ella la hoja se ajusta al contenido. */
  height?: number;
  title?: string;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  /**
   * Se llama UNA vez cuando la hoja ha terminado de cerrarse del todo. Úsalo
   * para presentar otro modal o llamar a `Share.share()`: iOS no presenta
   * nada encima de algo que aún se está yendo.
   */
  onCloseComplete?: () => void;
  paddingHorizontal?: number;
  /**
   * Reservar el safe-area inferior (barra de gestos / botón home) dentro de la
   * hoja. Por defecto SÍ. Ponlo a `false` solo si la hoja ya se come el inset
   * por su cuenta (p. ej. en el `contentContainerStyle` de su propia lista).
   */
  safeAreaBottom?: boolean;
}

export default function BottomSheet({
  visible,
  onClose,
  children,
  height,
  title,
  headerLeft,
  headerRight,
  onCloseComplete,
  paddingHorizontal = 16,
  safeAreaBottom = true,
}: BottomSheetProps) {
  const scheme = useColorScheme();
  const theme = Colors[scheme ?? 'light'];
  const { height: screenHeight } = useResponsiveLayout();

  const sheetRef = useRef<BottomSheetRef>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const registerScroll = useCallback<RegisterScroll>((node) => {
    scrollRef.current = node;
  }, []);

  // Los avisos del sistema llegan cuando quieren: siempre con la versión más
  // reciente de las props, sin meterlas en las dependencias de los efectos.
  const onCloseRef = useRef(onClose);
  const onCloseCompleteRef = useRef(onCloseComplete);
  const visibleRef = useRef(visible);
  useEffect(() => {
    onCloseRef.current = onClose;
    onCloseCompleteRef.current = onCloseComplete;
    visibleRef.current = visible;
  });

  // ¿Está presentada (o presentándose)? Lo enciende `present()` y lo apaga el
  // fin del cierre. Es el pestillo que hace que `onCloseComplete` salga una
  // sola vez por cierre y nunca si la hoja no llegó a abrirse.
  const presentedRef = useRef(false);
  // ¿El cierre lo pidió la pantalla (`visible` a false)? Entonces NO se llama
  // a `onClose`: ya sabe que se cierra. Si lo hizo el usuario (arrastrar,
  // tocar fuera, Escape en web), sí.
  const closingByPropRef = useRef(false);
  const fallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // El contenido solo está montado mientras la hoja se ve o se está yendo,
  // como con la hoja antigua (el `Modal` se desmontaba). Hay casi 50 hojas por
  // la app: montadas todas a la vez, con sus listas y sus efectos, sería
  // trabajo tirado. Derivado de `visible` en el mismo render en que se abre,
  // para que esté ahí cuando `present()` lo pida.
  const [closing, setClosing] = useState(false);
  const contentMounted = visible || closing;

  const clearFallback = () => {
    if (fallbackRef.current) {
      clearTimeout(fallbackRef.current);
      fallbackRef.current = null;
    }
  };

  // Cancela el reintento de `present()` pendiente (si lo hay).
  const cancelRetryRef = useRef<(() => void) | null>(null);

  const present = useCallback(() => {
    presentedRef.current = true;
    cancelRetryRef.current?.();
    // iOS a veces aún no tiene quién la presente («No presenting view
    // controller found», MCMAPP-48): se reintenta una vez y, si tampoco, se da
    // por cerrada para que la pantalla no la crea abierta sin verse.
    cancelRetryRef.current = presentWithRetry({
      present: () => sheetRef.current?.present() ?? Promise.resolve(),
      wanted: () => visibleRef.current,
      onDropped: () => {
        presentedRef.current = false;
      },
      onGiveUp: (e) => {
        presentedRef.current = false;
        logger.warn('BottomSheet: no se pudo abrir', e);
        if (visibleRef.current) onCloseRef.current();
      },
    });
  }, []);

  const handleDismissed = useCallback(() => {
    clearFallback();
    if (!presentedRef.current) return;
    presentedRef.current = false;
    setClosing(false);
    const byProp = closingByPropRef.current;
    closingByPropRef.current = false;
    if (!byProp) onCloseRef.current();
    onCloseCompleteRef.current?.();
    // La pantalla volvió a pedirla mientras se iba: se abre otra vez.
    if (byProp && visibleRef.current) present();
  }, [present]);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    // Cerrada antes de que llegue el reintento de abrir: ya no se abre.
    if (!visible) cancelRetryRef.current?.();
    if (visible && !presentedRef.current) {
      present();
    } else if (!visible && presentedRef.current && !closingByPropRef.current) {
      closingByPropRef.current = true;
      setClosing(true);
      clearFallback();
      fallbackRef.current = setTimeout(handleDismissed, CLOSE_FALLBACK_MS);
      sheet
        .dismiss()
        .then(handleDismissed)
        .catch(() => handleDismissed());
    }
  }, [visible, present, handleDismissed]);

  // Al desmontar, ni temporizador vivo ni callback a destiempo.
  useEffect(
    () => () => {
      clearFallback();
      cancelRetryRef.current?.();
    },
    [],
  );

  const hasHeader =
    title !== undefined ||
    headerLeft !== undefined ||
    headerRight !== undefined;

  return (
    <HeroSheet
      ref={sheetRef}
      detents={sheetDetentsFor(height, screenHeight)}
      backgroundColor={theme.background}
      cornerRadius={radii.xl}
      maxContentWidth={sheetMaxWidth}
      insetAdjustment={safeAreaBottom ? 'automatic' : 'never'}
      scrollableRef={scrollRef}
      onDidDismiss={handleDismissed}
    >
      {/* El padding de `HeroSheet.Content` es una clase de Uniwind que en web
          no se aplica: se anula y se pone aquí, igual en todas partes. */}
      <HeroSheet.Content
        style={[
          styles.content,
          { paddingTop: GRABBER_SPACE },
          height !== undefined && styles.fill,
        ]}
      >
        <SheetScrollContext.Provider value={registerScroll}>
          {contentMounted && hasHeader && (
            <View style={styles.headerContainer}>
              {headerLeft && (
                <View style={styles.headerLeft}>{headerLeft}</View>
              )}
              {title && (
                <Text
                  style={[styles.titleText, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
              )}
              {headerRight && (
                <View style={styles.headerRight}>{headerRight}</View>
              )}
            </View>
          )}
          <View
            style={[
              { paddingHorizontal },
              styles.body,
              height !== undefined && styles.fill,
            ]}
          >
            {contentMounted && children}
          </View>
        </SheetScrollContext.Provider>
      </HeroSheet.Content>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  content: { padding: 0 },
  fill: { flex: 1 },
  body: { paddingBottom: 8 },
  headerContainer: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 54, // que el título no pise los botones absolutos
    position: 'relative',
  },
  headerLeft: {
    position: 'absolute',
    left: 16,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  headerRight: {
    position: 'absolute',
    right: 16,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  titleText: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
});
