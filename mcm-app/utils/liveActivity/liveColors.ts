/**
 * Colores de una Live Activity con el color del evento o de la sección de
 * fondo. Se calculan en la app y viajan como `props`: el layout (`'widget'`)
 * no puede importar nada.
 *
 *   - `bg`: el color de marca, de RELLENO (`activityBackgroundTint`).
 *   - `ink`: el texto sobre ese relleno, por contraste real (`onColor`).
 *   - `accentOnDark`: el mismo color, legible sobre el negro de la Dynamic
 *     Island (`readableOn`, 4,5:1). El azul MCM sobre negro no se ve.
 */
import { expandHex, onColor, readableOn } from '@/utils/colorUtils';

export interface LiveColors {
  bg: string;
  ink: string;
  accentOnDark: string;
}

export function liveColors(tint: string): LiveColors {
  const bg = expandHex(tint).slice(0, 7).toUpperCase();
  return {
    bg,
    ink: onColor(bg),
    accentOnDark: readableOn(bg, '#000000', 4.5),
  };
}
