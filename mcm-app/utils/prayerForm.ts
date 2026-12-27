import { feelingsFromRecord } from '@/utils/emotionWheel';

/** Duraciones que tienen botón propio; cualquier otra es "personalizada". */
export const PRESET_MINUTES = [1, 3, 8, 13, 16];

/**
 * Cómo debe arrancar el formulario para lo que ya hubiera guardado ese día.
 * Se usa tanto al montar la pantalla como al cambiar de día, para que las dos
 * situaciones no puedan separarse.
 */
export function prayerFormFor(
  rec:
    | {
        prayerEmotion?: string;
        prayerFeelings?: string[];
        prayerDone?: boolean;
        prayerDurationMinutes?: number;
      }
    | null
    | undefined,
): {
  feelings: string[];
  duration: number | null;
  isCustom: boolean;
} {
  const minutes =
    rec?.prayerDone && rec?.prayerDurationMinutes
      ? rec.prayerDurationMinutes
      : null;
  return {
    feelings: feelingsFromRecord(rec),
    duration: minutes,
    isCustom: minutes !== null && !PRESET_MINUTES.includes(minutes),
  };
}
