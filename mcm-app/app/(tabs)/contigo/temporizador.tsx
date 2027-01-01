import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import TimerSetup from '@/components/contigo/prayer-timer/TimerSetup';
import TimerRunning from '@/components/contigo/prayer-timer/TimerRunning';
import TimerResult from '@/components/contigo/prayer-timer/TimerResult';
import { PRAYER_NIGHT, warm } from '@/components/contigo/theme';
import {
  contigoHeaderChrome,
  useContigoHeaderInset,
} from '@/components/contigo/headerChrome';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useContigoHabits } from '@/hooks/useContigoHabits';
import { useDailyPhrase } from '@/hooks/useDailyPhrase';
import { usePrayerTimer } from '@/hooks/usePrayerTimer';
import { feelingsFromRecord } from '@/utils/emotionWheel';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import { useSuppressCarismochito } from '@/hooks/useSuppressCarismochito';
import { durations } from '@/constants/animations';
import spacing from '@/constants/spacing';

/**
 * El rato de oración con temporizador (Contigo). Tres momentos:
 *
 *  1. **Preparar** (territorio Contigo, claro u oscuro): cuánto, qué campana,
 *     qué fondo.
 *  2. **El rato** (siempre de noche): el halo que respira, el anillo que se
 *     llena y la frase del día. Sin cabecera, sin gesto de «atrás».
 *  3. **Final**: ya apuntado en la oración de hoy, y «¿cómo ha ido?».
 *
 * La lógica vive en `hooks/usePrayerTimer.ts`. Detalle y decisiones en
 * `docs/funcionalidades/TEMPORIZADOR_ORACION.md`.
 */
export default function PrayerTimerScreen() {
  useSuppressCarismochito();
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';
  const W = warm(isDark);
  const insets = useSafeAreaInsets();
  const headerInset = useContigoHeaderInset();
  const tabBarPadding = useTabBarPaddingBottom(spacing.lg);
  const { todayStr, getStreak, getRecord } = useContigoHabits();
  const phrase = useDailyPhrase(todayStr);
  const timer = usePrayerTimer();

  const immersive = !!timer.session || !!timer.result;
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/contigo');
  };

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: immersive ? PRAYER_NIGHT.bg : W.bg },
      ]}
    >
      <Stack.Screen
        options={{
          headerShown: !immersive,
          headerTitle: 'Rato de oración',
          headerTransparent: true,
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerTintColor: W.text,
          headerTitleStyle: { color: W.text, fontWeight: '700' },
          // Durante el rato no se sale con un gesto sin querer: se sale con
          // «Terminar», que apunta lo rezado.
          gestureEnabled: !immersive,
          ...contigoHeaderChrome(isDark),
        }}
      />

      {immersive ? (
        <Animated.View
          entering={FadeIn.duration(durations.hero)}
          style={StyleSheet.absoluteFill}
        >
          <StatusBar style="light" />
          <LinearGradient
            colors={PRAYER_NIGHT.bgGradient}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          />
          {timer.session && timer.view ? (
            <TimerRunning
              view={timer.view}
              config={timer.session.config}
              phrase={phrase}
              lowVolume={timer.lowVolume}
              topInset={insets.top}
              bottomInset={tabBarPadding}
              onPause={timer.pause}
              onResume={timer.resume}
              onFinish={timer.finish}
              onDiscard={timer.discard}
              onAddMinute={timer.addMinute}
            />
          ) : timer.result ? (
            <TimerResult
              result={timer.result}
              topInset={insets.top}
              bottomInset={tabBarPadding}
              initialFeelings={feelingsFromRecord(getRecord(timer.result.date))}
              onFeelings={(f) => void timer.setFeelings(f)}
              onDone={close}
              onAgain={timer.resetResult}
              streak={getStreak('prayer')}
            />
          ) : null}
        </Animated.View>
      ) : (
        <>
          <LinearGradient
            colors={W.bgGradient}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            pointerEvents="none"
          />
          {timer.loaded ? (
            <TimerSetup
              config={timer.config}
              onChange={timer.setConfig}
              onPreview={(s, v) => void timer.preview(s, v)}
              ringsWhenLocked={timer.ringsWhenLocked}
              onStart={() => void timer.start(phrase?.text ?? '')}
              isDark={isDark}
              topInset={headerInset + spacing.sm}
              // «Empezar» pegado a la barra de pestañas: con el respiro que
              // ya trae su hueco basta (con más, se quedaba muy arriba).
              bottomInset={tabBarPadding - spacing.sm}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
