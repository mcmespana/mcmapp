/**
 * ¿Suenan las campanas del rato de oración con el móvil BLOQUEADO?
 *
 * Desde el binario 2.7 sí: lleva el modo de audio en segundo plano (iOS) y el
 * servicio en primer plano (Android), así que no hace falta pedir que la
 * pantalla se quede encendida. En la 2.6 no: con la pantalla apagada el
 * sistema duerme el audio y solo queda el aviso de fin.
 *
 * Se mira la `runtimeVersion` del binario (la que viaja con cada OTA): es lo
 * que dice qué código nativo hay debajo. Lógica pura para poder probarla.
 */
import { isAppVersionSupported } from '@/utils/resolveProfileConfig';

/** Primera versión del binario con audio en segundo plano. */
export const BACKGROUND_AUDIO_SINCE = '2.7.0';

export function bellsRingWhenLocked(
  runtimeVersion: string | null | undefined,
  platform: string,
): boolean {
  if (platform === 'web' || !runtimeVersion) return false;
  return isAppVersionSupported(runtimeVersion, BACKGROUND_AUDIO_SINCE);
}

/**
 * ¿Tiene sentido ofrecer «pantalla encendida»? Siempre que las campanas no
 * suenen con el móvil bloqueado, y también en modo Vibración (la vibración
 * necesita la app delante en cualquier binario).
 */
export function offerKeepAwake(
  ringsWhenLocked: boolean,
  sound: string,
): boolean {
  return !ringsWhenLocked || sound === 'vibracion';
}
