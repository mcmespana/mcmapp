/**
 * El editor web del cantoral (repo `mcmapp-cantoral`, carpeta `editor/`),
 * abierto en una canción concreta. Es la segunda puerta de los
 * administradores; el editor de la app sigue siendo la primera.
 *
 * Se abre en el navegador del sistema dentro de la app (Safari View Controller
 * en iOS, Custom Tabs en Android) y NUNCA en un `WebView`: Google no deja
 * iniciar sesión dentro de uno. Además la sesión se recuerda y trae su botón
 * para pasar a Safari o Chrome. En web es otra pestaña.
 */
import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

export const WEB_EDITOR_URL = 'https://cantoraladmin.movimientoconsolacion.com';

/**
 * `category` es la clave del catálogo (`entrada`), no el nombre de la carpeta
 * («A. Entrada»): la app no lo conoce. El editor web traduce la una al otro y
 * busca por el fichero si la canción se ha movido.
 */
export function webEditorSongUrl(category: string, filename: string): string {
  return `${WEB_EDITOR_URL}/#/abrir/${encodeURIComponent(category)}/${encodeURIComponent(filename)}`;
}

/** Falla (promesa rechazada) si el aparato no puede abrir ningún navegador. */
export async function openSongInWebEditor(
  category: string,
  filename: string,
): Promise<void> {
  const url = webEditorSongUrl(category, filename);
  if (Platform.OS === 'web') {
    await Linking.openURL(url);
    return;
  }
  await WebBrowser.openBrowserAsync(url, {
    // Android: que siga en «recientes» si a media canción se mira otra app.
    showInRecents: true,
    // iOS: ocupa toda la pantalla, también en el iPad.
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
  });
}
