/**
 * La sesión de audio de `react-native-audio-api` es UNA para toda la app:
 * metrónomo, afinador y temporizador de oración comparten motor. Apagarla al
 * cerrar uno apagaba también a los demás (el temporizador la suelta 26 s
 * después de cerrarse, con otro rato o el metrónomo ya en marcha).
 *
 * Cada uno la pide al empezar y la suelta al acabar; solo se apaga cuando no
 * la usa nadie.
 */
import { Platform } from 'react-native';
import { AudioManager } from 'react-native-audio-api';

let holders = 0;

/** Devuelve cómo soltarla (soltarla dos veces no cuenta doble). */
export function holdAudioSession(): () => Promise<void> {
  holders += 1;
  let released = false;
  return async () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0 && Platform.OS !== 'web') {
      await AudioManager.setAudioSessionActivity(false);
    }
  };
}
