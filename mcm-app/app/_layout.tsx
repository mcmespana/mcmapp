// app/_layout.tsx

// Sentry el PRIMERO de todos los imports: se arranca como efecto de cargar el
// módulo, así que cuanto antes se importe, más crashes de arranque captura.
// Sin `EXPO_PUBLIC_SENTRY_DSN` no hace absolutamente nada.
// Con `inlineRequires` un import con nombre no se ejecuta hasta que se usa, así
// que lo que corre al arrancar va en `@/utils/arranque`, sin nombre.
import '@/utils/arranque';
import { wrapRoot } from '@/utils/sentry';
import { Observe, ObserveRoot } from 'expo-observe';

import { registerBackgroundOta } from '@/services/backgroundOta';
import usePushNotifications from '../notifications/usePushNotifications'; // Hook para notificaciones push

import React, { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { View, StyleSheet, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  ThemeProvider as NavThemeProvider,
  DarkTheme,
  DefaultTheme,
} from 'expo-router/react-navigation';
import { usePathname, useSegments, router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useStatusBarTheme } from '@/hooks/useStatusBarTheme';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import {
  useIncomingPlaylist,
  type IncomingSong,
} from '@/hooks/useIncomingPlaylist';
import { useRegisterServiceWorker } from '@/hooks/useRegisterServiceWorker';
import { useScreenTracking } from '@/hooks/useScreenTracking';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { trackEvent } from '@/utils/analytics';
import { tramoTamano } from '@/constants/analyticsEvents';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';
import { HelloWave } from '@/components/HelloWave';
import AddToHomeBanner from '@/components/AddToHomeBanner';
import CommandPalette from '@/components/CommandPalette';
import ErrorBoundary from '@/components/ErrorBoundary';
import MaintenanceScreen from '@/components/MaintenanceScreen';
import UpdateRequiredScreen from '@/components/UpdateRequiredScreen';
import { useToast } from '@/contexts/AppToastContext';
import { PreviewChannelModal } from '@/components/PreviewChannelModal';
import { useAuth } from '@/contexts/AuthContext';
import { updateUserMCMData } from '@/utils/authHelpers';
import FirebaseConfigErrorScreen from '@/components/FirebaseConfigErrorScreen';
import CarismochitoOverlay from '@/components/CarismochitoOverlay';
import { useVersionGate } from '@/contexts/VersionGateContext';
// Importar iconos para asegurar que se incluyan en el build
import '@/constants/iconAssets';
import colors from '@/constants/colors';
import AppProviders from '@/components/AppProviders';
import ComunicaBackground from '@/components/comunica/ComunicaBackground';
import ContigoRemindersBackground from '@/components/contigo/ContigoRemindersBackground';
import CatalogBackground from '@/components/CatalogBackground';
import LiveSurfacesBackground from '@/components/LiveSurfacesBackground';
import { holdSplash, releaseSplash } from '@/utils/splashGate';
import { iconFontsReady } from '@/components/ui/icons';

/**
 * Lo más que se espera a las fuentes de iconos en web antes de pintar la app.
 * Con la precarga de `+html.tsx` llegan a la vez que el JS; si una red rara
 * las retrasa, se pinta igual (con el salto de siempre) antes que dejar la
 * pantalla en blanco.
 */
const ICON_FONTS_MAX_WAIT_MS = 1500;

function waitAtMost(p: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    p.finally(() => {
      clearTimeout(t);
      resolve();
    });
  });
}

// El splash nativo se queda hasta que el layout sabe qué pintar (ver
// `utils/splashGate.ts`, que además lo suelta solo si algo se cuelga).
holdSplash();

function RootLayout() {
  useEffect(() => {
    void registerBackgroundOta();
  }, []);
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          {/* La torre de providers vive en `components/AppProviders.tsx`:
              el orden importa y hace falta montarla igual en los tests de
              humo de pantallas. Ver el docblock de ese fichero. */}
          <AppProviders>
            <InnerLayout />
          </AppProviders>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

/**
 * - `checking`: aún no se sabe si toca la bienvenida; se pinta `null` y el
 *   splash nativo sigue encima.
 * - `show`: primer arranque de la vida de la app → HelloWave 600 ms.
 * - `done`: la app.
 */
type WelcomePhase = 'checking' | 'show' | 'done';

function InnerLayout() {
  const [welcome, setWelcome] = useState<WelcomePhase>('checking');
  const showAnimation = welcome !== 'done';
  const scheme = useColorScheme();
  const pathname = usePathname();
  const segments = useSegments();
  const { profile, loading: profileLoading } = useUserProfile();
  const { user: authUser, configError: firebaseConfigError } = useAuth();
  const resolved = useResolvedProfileConfig();
  const {
    updateRequired,
    updateSkipped,
    canSkip,
    skipsLeft,
    skipUpdate,
    currentVersion: appVersion,
    minAppVersion,
  } = useVersionGate();

  // Sync MCM profile data to RTDB whenever user is logged in and profile changes
  useEffect(() => {
    if (!authUser) return;
    updateUserMCMData(authUser.uid, {
      profileType: profile.profileType,
      delegationId: profile.delegationId,
      onboardingCompleted: profile.onboardingCompleted,
    });
  }, [
    authUser,
    profile.profileType,
    profile.delegationId,
    profile.onboardingCompleted,
  ]);
  const { addSong } = useSelectedSongs();
  const { toast } = useToast();

  // Handle incoming .mcm files (opened from WhatsApp, Files, etc.)
  const handleIncomingPlaylist = useCallback(
    (songs: IncomingSong[]) => {
      songs.forEach(({ filename, ...opts }) => addSong(filename, opts));
      trackEvent('playlist_usada', {
        accion: 'importada',
        tamano: tramoTamano(songs.length),
      });
      toast.show({
        label: `Playlist importada (${songs.length} ${songs.length === 1 ? 'canción' : 'canciones'})`,
        actionLabel: 'OK',
        onActionPress: ({ hide }) => hide(),
      });
    },
    [addSong, toast],
  );
  useIncomingPlaylist(handleIncomingPlaylist);

  useStatusBarTheme(pathname);
  // Analítica: arranca Aptabase y registra cada cambio de pantalla. Sin
  // EXPO_PUBLIC_APTABASE_KEY no hace nada.
  useScreenTracking();
  // Web: título de la pestaña del navegador según la pantalla.
  useDocumentTitle();

  const navigationTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const showWelcome = () => {
      setWelcome('show');
      timer = setTimeout(() => setWelcome('done'), 600);
    };
    // En web, además, las fuentes de iconos (ver `iconFontsReady`): que
    // los iconos nazcan con su tamaño y no empujen la página al llegar.
    Promise.all([
      AsyncStorage.getItem('seenWelcomeOnce'),
      waitAtMost(iconFontsReady(), ICON_FONTS_MAX_WAIT_MS),
    ])
      .then(([seen]) => {
        if (seen) {
          setWelcome('done');
          return;
        }
        AsyncStorage.setItem('seenWelcomeOnce', '1').catch(() => {});
        showWelcome();
      })
      .catch(showWelcome);
    return () => clearTimeout(timer);
  }, []);

  // En cuanto hay algo que pintar (la bienvenida o la app), fuera el splash.
  useEffect(() => {
    if (welcome !== 'checking') releaseSplash();
  }, [welcome]);

  // Expo Observe: la app ya se puede usar (solo cuenta la primera llamada).
  useEffect(() => {
    if (welcome === 'done' && !profileLoading) Observe.markInteractive();
  }, [welcome, profileLoading]);

  // Redirigir al onboarding si:
  //   - la config global pide onboarding (`showOnboarding`)
  //   - el usuario no lo ha completado ni lo ha saltado (`profileType === null`)
  // El banner de la Home se ocupará del caso "saltado" (profileType definido pero `onboardingCompleted === false`).
  useEffect(() => {
    if (showAnimation) return;
    if (profileLoading) return;
    if (Platform.OS === 'web') return; // Omitir onboarding inicial en plataforma web
    if (!resolved.showOnboarding) return;
    if (profile.profileType !== null) return;
    // Evitar redirigir si ya estamos en la pantalla de onboarding.
    // (segments[0] está tipado por expo-router con las rutas conocidas; la
    //  ruta `onboarding` es un Stack.Screen registrado más abajo, no se
    //  detecta automáticamente — comparación con cast.)
    if ((segments[0] as string) === 'onboarding') return;
    router.replace('/onboarding');
  }, [
    showAnimation,
    profileLoading,
    resolved.showOnboarding,
    profile.profileType,
    segments,
  ]);

  // El navegador solo existe cuando se pinta el `<Stack>` de abajo: hasta
  // entonces, una notificación tocada espera (si no, abría solo Inicio).
  usePushNotifications(
    !showAnimation &&
      !profileLoading &&
      !firebaseConfigError &&
      !resolved.maintenanceMode &&
      !(updateRequired && !updateSkipped),
  );

  // Registra el service worker en web (PWA)
  useRegisterServiceWorker();

  if (welcome === 'checking') return null;

  if (welcome === 'show') {
    return (
      <View
        style={[
          styles.animationContainer,
          scheme === 'dark' && styles.animationContainerDark,
        ]}
      >
        <HelloWave />
      </View>
    );
  }

  // Firebase mal configurado — pantalla de diagnóstico para el desarrollador
  if (firebaseConfigError) {
    return <FirebaseConfigErrorScreen error={firebaseConfigError} />;
  }

  // Kill switches remotos: mantenimiento + versión mínima
  if (resolved.maintenanceMode) {
    return <MaintenanceScreen message={resolved.maintenanceMessage} />;
  }
  if (updateRequired && !updateSkipped) {
    return (
      <UpdateRequiredScreen
        minVersion={minAppVersion}
        currentVersion={appVersion}
        skipsLeft={skipsLeft}
        onSkip={canSkip ? skipUpdate : undefined}
      />
    );
  }

  return (
    <NavThemeProvider value={navigationTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding"
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
            contentStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="wordle"
          options={{
            headerShown: true,
            title: 'Wordle Jubileo',
          }}
        />
        <Stack.Screen name="evaluacion-app" options={{ headerShown: false }} />
        <Stack.Screen name="encuesta/[id]" options={{ headerShown: false }} />
        {/* Solo se llega desde el Laboratorio Alpha (ver app/carismochito.tsx). */}
        <Stack.Screen
          name="carismochito"
          options={{ headerShown: true, title: 'Colección' }}
        />
        {/* Solo se llega desde el Laboratorio Alpha (ver app/panuelo.tsx). */}
        <Stack.Screen
          name="panuelo"
          // Sin el gesto de «atrás» de iOS: girar el pañuelo o arrastrar una
          // pieza desde el borde se llevaba la pantalla. Se sale con la flecha.
          // En iOS la cabecera va transparente y la pantalla reserva su alto
          // (`useHeaderHeight` en app/panuelo.tsx): así se sabe siempre dónde
          // empieza el contenido, sin medirlo.
          options={{
            headerShown: true,
            title: 'Tu pañuelo',
            gestureEnabled: false,
            headerTransparent: Platform.OS === 'ios',
            headerBackButtonDisplayMode: 'minimal',
          }}
        />
        <Stack.Screen
          name="playlist"
          options={{
            headerShown: false,
          }}
        />
        {/* Enlace a una canción (`/cancion?f=…`): puente al cantoral. */}
        <Stack.Screen name="cancion" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AddToHomeBanner />
      <CommandPalette />
      <PreviewChannelModal />
      <CarismochitoOverlay />
      {/* Avisos del área de Comunica: registro del móvil y aviso local (plan 08). */}
      <ComunicaBackground />
      <ContigoRemindersBackground />
      {/* Horario y coro en vivo en la pantalla de bloqueo (Android ya; iOS, 2.7). */}
      <LiveSurfacesBackground />
      <CatalogBackground />
    </NavThemeProvider>
  );
}

const styles = StyleSheet.create({
  animationContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  animationContainerDark: {
    backgroundColor: '#2C2C2E',
  },
});

// `wrapRoot` es la identidad cuando Sentry está apagado (sin DSN), así que el
// árbol de componentes no cambia en absoluto en ese caso.
// `ObserveRoot` mide el primer pintado (ver `utils/observe.ts`).
export default ObserveRoot.wrap(wrapRoot(RootLayout));
