// components/calendar/SwipeableMonthCalendar.tsx
import React, { useCallback, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Calendar, CalendarProps } from 'react-native-calendars';
import './calendarLocale';
import colors, { SystemGray, themeColors } from '@/constants/colors';
import { h } from '@/utils/haptics';
import { radii } from '@/constants/uiStyles';
import { durations, motionEasings, springs } from '@/constants/animations';
import { rubberBand, shouldCommitGesture } from '@/utils/gesturePhysics';

interface SwipeableMonthCalendarProps {
  /** Mes visible, en formato `YYYY-MM-DD` (normalmente el día 1). */
  visibleMonth: string;
  markedDates: CalendarProps['markedDates'];
  onDayPress: (dateString: string) => void;
  /** `delta` = +1 (mes siguiente) o -1 (mes anterior). */
  onChangeMonth: (delta: number) => void;
  isDark: boolean;
  /**
   * Cómo se marcan los días: barras de periodo (la pestaña Calendario, por
   * defecto) o puntitos (el calendario de familias del área, plan 16).
   */
  markingType?: CalendarProps['markingType'];
  /** Sin días de otros meses (el área, C6 del plan 16). */
  hideExtraDays?: boolean;
  /** Color de lo elegido, hoy y las flechas. Por defecto el celeste de marca. */
  accentColor?: string;
}

// Las semanas miden siempre lo mismo. La librería da a cada marca su alto, así
// que al llegar los eventos la semana crecía 6 px y bajaba todo el mes. Ahora
// cada día guarda el sitio de una marca; la segunda y la tercera bajan al hueco
// que ya hay entre semanas.
const MARK = 6;
const FIXED_ROWS = {
  'stylesheet.marking': {
    periods: { alignSelf: 'stretch', height: MARK },
    dots: { flexDirection: 'row', height: MARK },
  },
} as object;

// Cuánto se desplaza la rejilla al confirmar el cambio de mes (fracción del
// ancho). Suficiente para leer la dirección sin que el hueco cante.
const EXIT_RATIO = 0.55;
// Umbrales para dar por bueno el gesto: o has arrastrado lo suficiente, o has
// soltado con velocidad (flick corto y rápido).
const DRAG_THRESHOLD = 52;
const VELOCITY_THRESHOLD = 620;

/**
 * Calendario mensual que se desliza de verdad: el mes sigue al dedo y, al
 * soltar, sale por un lado mientras el nuevo entra por el otro.
 *
 * `react-native-calendars` trata `current` como valor INICIAL, no reactivo:
 * por eso la `key` incluye el mes visible, para que cada mes sea un montaje
 * nuevo posicionado donde toca. Antes el swipe cambiaba los eventos de abajo
 * pero la rejilla se quedaba clavada en el mes anterior.
 */
export default function SwipeableMonthCalendar({
  visibleMonth,
  markedDates,
  onDayPress,
  onChangeMonth,
  isDark,
  markingType = 'multi-period',
  hideExtraDays = false,
  accentColor = colors.info,
}: SwipeableMonthCalendarProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || windowWidth;

  const dx = useSharedValue(0);

  // Cambia de mes y hace entrar la rejilla nueva desde el lado contrario.
  // Con un muelle de token que hereda la velocidad del dedo: si el mes se fue
  // de un flick rápido, el nuevo llega igual de rápido. El muelle de antes
  // (stiffness 170, damping 20, mass 0,7) era un literal sin velocidad.
  const commitMonth = useCallback(
    (dir: number, velocity = 0) => {
      onChangeMonth(dir);
      dx.set(dir * width * EXIT_RATIO);
      dx.set(withSpring(0, { ...springs.snap, velocity }));
    },
    [onChangeMonth, dx, width],
  );

  // Salida animada + cambio de mes. La usan tanto el swipe como las flechas
  // del header, así que las dos vías se sienten igual.
  const animateChange = useCallback(
    (dir: number) => {
      h.select();
      dx.set(
        withTiming(
          -dir * width * EXIT_RATIO,
          { duration: durations.quick, easing: motionEasings.out },
          (finished) => {
            'worklet';
            if (finished) scheduleOnRN(commitMonth, dir, 0);
          },
        ),
      );
    },
    [dx, width, commitMonth],
  );

  const pan = Gesture.Pan()
    // Sólo se activa con intención horizontal clara, y se rinde ante un
    // arrastre vertical: así el ScrollView de la pantalla sigue mandando.
    .activeOffsetX([-14, 14])
    .failOffsetY([-14, 14])
    // Fase de SEGUIR: 1:1 con el dedo hasta casi el ancho, luego cede
    // (elástico) en vez de pararse en seco contra un tope invisible.
    .onUpdate((e) => {
      dx.set(rubberBand(e.translationX, width * 0.9));
    })
    // Fase de SOLTAR: distancia o velocidad (y no si se suelta volviendo).
    .onEnd((e) => {
      const commit = shouldCommitGesture(
        e.translationX,
        e.velocityX,
        DRAG_THRESHOLD,
        VELOCITY_THRESHOLD,
      );
      if (commit) {
        const dir = e.translationX < 0 ? 1 : -1;
        // La háptica, en el instante en que el gesto se compromete, no al
        // acabar la salida.
        scheduleOnRN(h.select);
        // La rejilla sale con un muelle sembrado con la velocidad del dedo
        // (sin pasarse: fuera de cuadro no hay nada contra lo que rebotar), y
        // el mes nuevo entra heredándola.
        const velocity = e.velocityX;
        dx.set(
          withSpring(
            -dir * width * EXIT_RATIO,
            { ...springs.snap, velocity, overshootClamping: true },
            (finished) => {
              if (finished) scheduleOnRN(commitMonth, dir, velocity);
            },
          ),
        );
      } else {
        // Vuelta a su sitio tras un arrastre corto: muelle de token con la
        // velocidad del dedo. El `{ damping: 18, stiffness: 200 }` de antes,
        // sin `mass`, cogía la de Reanimated 4 (4) y rebotaba (ζ≈0,32).
        dx.set(withSpring(0, { ...springs.snap, velocity: e.velocityX }));
      }
    });

  const gridStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.get() }],
    opacity: interpolate(
      Math.abs(dx.get()),
      [0, width * EXIT_RATIO],
      [1, 0.3],
      'clamp',
    ),
  }));

  return (
    <View
      style={styles.clip}
      onLayout={(e) => setMeasuredWidth(e.nativeEvent.layout.width)}
    >
      <GestureDetector gesture={pan}>
        <Animated.View style={gridStyle}>
          <Calendar
            key={visibleMonth.slice(0, 7)}
            current={visibleMonth}
            onDayPress={(day) => onDayPress(day.dateString)}
            // Las flechas nativas del header no deben mover el mes por su
            // cuenta: lo hace nuestro estado (con la misma animación).
            onPressArrowLeft={() => animateChange(-1)}
            onPressArrowRight={() => animateChange(1)}
            markedDates={markedDates}
            markingType={markingType}
            hideExtraDays={hideExtraDays}
            firstDay={1}
            enableSwipeMonths={false}
            style={styles.calendar}
            theme={{
              calendarBackground: themeColors(isDark).background,
              dayTextColor: themeColors(isDark).text,
              // Días de otros meses: atenuados en los dos modos (la librería trae un
              // gris claro fijo que en oscuro destacaba más que los del mes).
              textDisabledColor: isDark
                ? SystemGray.dark.gray2
                : SystemGray.light.gray3,
              monthTextColor: themeColors(isDark).text,
              textSectionTitleColor: '#8E8E93',
              selectedDayBackgroundColor: accentColor,
              selectedDayTextColor: colors.white,
              arrowColor: accentColor,
              todayTextColor: accentColor,
              textDayFontWeight: '500',
              textMonthFontWeight: '700',
              textDayHeaderFontWeight: '600',
              textMonthFontSize: 18,
              ...FIXED_ROWS,
            }}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  // Recorta la rejilla que sale de cuadro mientras se desliza.
  clip: {
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  calendar: {
    borderRadius: radii.lg,
    // Para las marcas de la última semana.
    paddingBottom: MARK,
  },
});
