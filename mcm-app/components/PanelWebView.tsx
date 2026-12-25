// Una web de gestión a pantalla completa dentro de «Más» (SinergiaCRM y MCM
// Panel): sin cabecera, con cookies persistentes. En web, un `iframe`.

import React, { useState, useCallback, useMemo } from 'react';
import {
  Platform,
  View,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useToast } from '@/contexts/AppToastContext';
import { Colors as ThemeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useWebViewBackHandler } from '@/hooks/useWebViewBackHandler';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';

// CSS module reutilizado del iframe (solo aplica en web)
/* eslint-disable @typescript-eslint/no-require-imports */
const iframeStyles =
  Platform.OS === 'web' ? require('../styles/comunica.module.css') : null;
/* eslint-enable @typescript-eslint/no-require-imports */

interface Props {
  url: string;
  /** Nombre de la web, para el `iframe` del navegador. */
  title: string;
  /**
   * Color fijo de la zona del notch. Fijo porque detectar el de la cabecera
   * de la web no es fiable: muchas veces devuelve blanco y deja ilegible la
   * barra de estado (hora, batería…).
   */
  notchColor: string;
  /** Fondo de la pantalla y del hueco de la barra de pestañas (nativo). */
  background?: string;
  injectedJavaScript?: string;
}

export default function PanelWebView({
  url,
  title,
  notchColor,
  background,
  injectedJavaScript,
}: Props) {
  const scheme = useColorScheme() ?? 'light';
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarClearance();
  const bg = background ? { backgroundColor: background } : undefined;
  const tintColor = ThemeColors[scheme].tint;
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  // Android: el atrás navega primero por el historial de la web.
  const { webViewRef, onNavigationStateChange } = useWebViewBackHandler();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        loadingContainer: {
          ...StyleSheet.absoluteFill,
          justifyContent: 'center' as const,
          alignItems: 'center' as const,
          backgroundColor:
            scheme === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.85)',
        },
      }),
    [scheme],
  );

  const onLoadEnd = useCallback(() => setIsLoading(false), []);
  const onError = useCallback(() => {
    toast.show({
      variant: 'danger',
      label: 'No se ha podido cargar. Revisa tu conexión.',
      actionLabel: 'Cerrar',
      onActionPress: ({ hide }) => hide(),
    });
    setIsLoading(false);
  }, [toast]);

  // ── Web: iframe ──────────────────────────────────────────────────────────
  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <iframe
          src={url}
          title={title}
          className={iframeStyles?.iframe}
          style={{ flex: 1, width: '100%', height: '100%', border: 'none' }}
          onLoad={onLoadEnd}
        />
        {isLoading && (
          <View style={dynamicStyles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
          </View>
        )}
      </View>
    );
  }

  // ── iOS / Android: WebView nativo con barra de color en el notch ────────
  return (
    <View style={[styles.container, bg]}>
      <StatusBar barStyle="light-content" />
      {insets.top > 0 && (
        <View
          style={[
            styles.notchBar,
            { backgroundColor: notchColor, height: insets.top },
          ]}
        />
      )}
      <WebView
        ref={webViewRef}
        source={{ uri: url }}
        onNavigationStateChange={onNavigationStateChange}
        style={[styles.webview, bg]}
        // Rendimiento y persistencia
        javaScriptEnabled={true}
        domStorageEnabled={true}
        sharedCookiesEnabled={true}
        thirdPartyCookiesEnabled={true}
        injectedJavaScript={injectedJavaScript}
        // Pantalla completa en iOS (contenido detrás del tab bar translúcido)
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        // Loader
        renderLoading={() => (
          <View style={dynamicStyles.loadingContainer}>
            <ActivityIndicator size="large" color={tintColor} />
          </View>
        )}
        onLoadEnd={onLoadEnd}
        onError={onError}
        onHttpError={onError}
      />
      {/* Hueco de la barra de pestañas, que flota: el WebView termina justo
          encima, así se llega hasta el final de la página y la web no se
          transparenta por el cristal. */}
      <View style={[{ height: tabBarSpace }, bg]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  notchBar: {
    width: '100%',
  },
  webview: {
    flex: 1,
  },
});
