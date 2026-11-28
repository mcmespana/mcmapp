/**
 * Pantalla "puente" del deep link `https://mcm.expo.app/coro?c=1234`.
 *
 * Toma el código `?c=` (o el coro `?coro=`) de la URL y va DIRECTA a «Tu
 * selección» con `?c=`, que se une a la sesión. Mismo motivo que
 * `app/playlist.tsx`: el «pendiente» que recogía `CategoriesScreen` solo se
 * leía al montarse el cantoral.
 */
import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { cantoralHref } from '@/utils/eventRoutes';
import { isSessionKey } from '@/services/choirSessionService';

export default function ChoirDeepLink() {
  const params = useLocalSearchParams<{
    c?: string;
    code?: string;
    coro?: string;
  }>();
  // `?coro=<id>` es la forma nueva (la sesión cuelga del coro); `?c=` sigue
  // valiendo para los dos: id de coro o código suelto de 4 dígitos.
  const code =
    typeof params.coro === 'string'
      ? params.coro
      : typeof params.c === 'string'
        ? params.c
        : typeof params.code === 'string'
          ? params.code
          : undefined;

  useEffect(() => {
    const target =
      code && isSessionKey(code)
        ? cantoralHref('SelectedSongs', { c: code, t: String(Date.now()) })
        : cantoralHref('Categories');
    // En web, también limpiamos el query string para que no se quede en la URL.
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.history.replaceState({}, document.title, '/');
      } catch {
        // ignore
      }
    }
    router.replace(target as never, { withAnchor: true });
  }, [code]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
