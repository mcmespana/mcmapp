/**
 * La «campana» del modo Vibración del temporizador de oración.
 *
 * Antes era un toque háptico (`h.tap`), tan suave que con el móvil en la mesa
 * o en el bolsillo no se notaba. Ahora es la vibración del sistema
 * (`Vibration` de React Native, sin paquete nativo): una al empezar y a mitad,
 * tres al terminar. Solo funciona con la app delante (pantalla encendida):
 * con el móvil bloqueado, el sistema duerme la app.
 *
 * iOS no admite patrones (cada `vibrate()` es una vibración fija de ~0,4 s),
 * así que las tres del final se encadenan con pausas.
 */
import { Platform, Vibration } from 'react-native';
import type { BellKind } from '@/utils/prayerTimer';

/** Pausa entre las vibraciones del final (ms). */
const END_GAP_MS = 1100;
const END_PULSES = 3;

export function vibrateBell(kind: BellKind): void {
  if (Platform.OS === 'web') return;
  if (kind !== 'end') {
    Vibration.vibrate(Platform.OS === 'android' ? 450 : undefined);
    return;
  }
  if (Platform.OS === 'android') {
    Vibration.vibrate([0, 500, 600, 500, 600, 500]);
    return;
  }
  for (let i = 0; i < END_PULSES; i++) {
    setTimeout(() => Vibration.vibrate(), i * END_GAP_MS);
  }
}
