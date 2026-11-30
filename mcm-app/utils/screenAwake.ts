/**
 * Mantener la pantalla encendida (temporizador de oración).
 *
 * Usa el módulo nativo de `expo-keep-awake` SI está en el binario. Ese paquete
 * no está en nuestro `package.json`: viene dentro de `expo` (sus herramientas
 * de desarrollo lo usan), pero nada garantiza que el binario de tienda lo
 * enlace. Importar `expo-keep-awake` directamente revienta al cargar si falta;
 * así que se pregunta con `requireOptionalNativeModule` y, si no está, no se
 * hace nada (la pantalla se apagará como siempre y el rato sigue contando).
 *
 * En web existe la Screen Wake Lock API; se usa si el navegador la tiene.
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { logger } from '@/utils/logger';

type KeepAwakeModule = {
  activate?: (tag: string) => Promise<void>;
  deactivate?: (tag: string) => Promise<void>;
};

const TAG = 'mcm-oracion';

let webLock: { release: () => Promise<void> } | null = null;

function nativeModule(): KeepAwakeModule | null {
  if (Platform.OS === 'web') return null;
  try {
    return requireOptionalNativeModule<KeepAwakeModule>('ExpoKeepAwake');
  } catch {
    return null;
  }
}

export async function keepScreenAwake(on: boolean): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      const nav = (globalThis as { navigator?: any }).navigator;
      if (on && !webLock && nav?.wakeLock?.request) {
        webLock = await nav.wakeLock.request('screen');
      } else if (!on && webLock) {
        await webLock.release();
        webLock = null;
      }
      return;
    }
    const mod = nativeModule();
    if (on) await mod?.activate?.(TAG);
    else await mod?.deactivate?.(TAG);
  } catch (e) {
    logger.warn('[oración] no se ha podido cambiar el bloqueo de pantalla', e);
  }
}
