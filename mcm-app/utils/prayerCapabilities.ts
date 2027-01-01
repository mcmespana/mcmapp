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

/** Retraso del reloj del audio (s) a partir del cual hay que reprogramar. */
export const AUDIO_LAG_REARM_S = 1;

/**
 * Volumen multimedia (0 a 1) por debajo del cual la campana no se oye desde el
 * otro lado de la habitación. Son tres toques del botón en un iPhone.
 */
export const MIN_AUDIBLE_VOLUME = 0.2;

/**
 * En cada tic del rato: ¿va a sonar la campana a su hora?
 *
 * - `'silent'`: el sonido es Vibración, el audio no pinta nada.
 * - `'wake'`: el audio está parado (otra app, una llamada, Siri): hay que
 *   intentar reanudarlo, y la campana NO está garantizada.
 * - `'rearm'`: el audio corre pero estuvo parado un rato; las campanas
 *   programadas sonarían tarde: hay que volver a programarlas.
 * - `'quiet'`: suena, pero con el volumen multimedia tan bajo que no se oye.
 *   El aviso va con el volumen del timbre, que es otro: se deja.
 * - `'ok'`: sonará a su hora. Solo entonces se puede quitar el aviso de fin
 *   (que trae el mismo gong): si no, el aviso es lo único que va a sonar.
 */
export type BellAudioState = 'silent' | 'wake' | 'rearm' | 'quiet' | 'ok';

export function bellAudioState(
  sound: string,
  audio: { running: boolean; lag: number; volume: number | null } | null,
): BellAudioState {
  if (sound === 'vibracion') return 'silent';
  if (!audio || !audio.running) return 'wake';
  if (audio.lag > AUDIO_LAG_REARM_S) return 'rearm';
  if (audio.volume !== null && audio.volume < MIN_AUDIBLE_VOLUME)
    return 'quiet';
  return 'ok';
}
