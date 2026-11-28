/**
 * Pantalla "puente" del deep link de playlists. Dos variantes:
 *
 *  - `https://mcm.expo.app/playlist?p=1234` → playlist "en la nube": persiste el
 *    código de 4 dígitos para que SelectedSongs lo descargue de Firebase.
 *  - `https://mcm.expo.app/playlist?coro=<id>` → **la última playlist de ese
 *    coro**. Es el enlace que se comparte una vez y sirve para siempre: quien
 *    lo abra se trae la lista de hoy sin que nadie tenga que pasar un código
 *    nuevo cada domingo.
 *  - `mcmapp://playlist?d=<payload>` → playlist **offline**: el payload lleva la
 *    playlist entera embebida (categoría + número + tono/cejilla). Se persiste
 *    tal cual y se resuelve sin conexión en SelectedSongs contra el catálogo
 *    cacheado.
 *
 * Va DIRECTA a «Tu selección» con el parámetro (`?p=`, `?coro=` o `?d=`),
 * sobre las categorías del cantoral (`withAnchor`), igual que `app/cancion.tsx`.
 * Antes dejaba un «pendiente» y saltaba a la portada del cantoral para que
 * `CategoriesScreen` lo recogiera, pero eso solo pasaba al MONTARSE: si ya se
 * había entrado al cantoral en esa sesión, se llegaba sin importar nada. `t`
 * hace que el mismo enlace dos veces vuelva a importar (ver el pestillo de
 * `SelectedSongsScreen`).
 */
import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { cantoralHref } from '@/utils/eventRoutes';
import { isValidCode } from '@/utils/playlistCodes';
import { isChoirId } from '@/utils/choirIds';

export default function PlaylistDeepLink() {
  const params = useLocalSearchParams<{
    p?: string;
    code?: string;
    d?: string;
    coro?: string;
  }>();
  const code =
    typeof params.p === 'string'
      ? params.p
      : typeof params.code === 'string'
        ? params.code
        : undefined;
  const offline = typeof params.d === 'string' ? params.d : undefined;
  const choirId = typeof params.coro === 'string' ? params.coro : undefined;

  useEffect(() => {
    const t = String(Date.now());
    const target = offline
      ? cantoralHref('SelectedSongs', { d: offline, t })
      : choirId && isChoirId(choirId)
        ? cantoralHref('SelectedSongs', { coro: choirId, t })
        : code && isValidCode(code)
          ? cantoralHref('SelectedSongs', { p: code, t })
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
  }, [code, offline, choirId]);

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
