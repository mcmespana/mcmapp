// services/prayerTimer/notice.ts
//
// El aviso de «se acabó tu rato» cuando la app NO está delante: si bloqueas el
// móvil o te vas a otra app, el sistema duerme el audio y la campana final no
// sonaría. Al irse la app al fondo se programa un aviso local para la hora del
// final, y al volver se quita (dentro de la app ya suena la campana).
//
// Desde la 2.7 suena con el gong elegido (iOS) y, como la app mantiene el
// audio vivo en segundo plano, normalmente ni hace falta: `usePrayerTimer` lo
// quita justo antes del final si la app sigue despierta.
// En web no hay nada de esto: `notice.web.ts`.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { CONTIGO_REMINDERS_CHANNEL_ID } from '@/constants/notificationChannels';
import { readNoticePermission } from '@/services/comunica/localNotices';
import { PRAYER_TIMER_ROUTE } from '@/utils/contigoReminders';
import { logger } from '@/utils/logger';
import type { PrayerBellSound } from '@/utils/prayerTimer';

/** Identificador fijo: hay como mucho uno. No empieza por `contigo-rem-`,
 *  así la resincronización de los recordatorios no lo borra. */
export const PRAYER_END_NOTICE_ID = 'contigo-oracion-fin';

export const prayerEndNoticeAvailable = true;

export async function schedulePrayerEndNotice(
  at: number,
  minutes: number,
  sound: PrayerBellSound,
): Promise<void> {
  try {
    if ((await readNoticePermission()) !== 'granted') return;
    await Notifications.scheduleNotificationAsync({
      identifier: PRAYER_END_NOTICE_ID,
      content: {
        title: 'Tu rato de oración ha terminado',
        body: `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} contigo. Vuelve con calma.`,
        data: {
          contigoReminder: true,
          habit: 'oracion',
          internalRoute: PRAYER_TIMER_ROUTE,
        },
        // En iOS, el gong que eligió (los `.wav` van en el binario 2.7,
        // `assets/sounds/`, plugin de `expo-notifications`). En Android el
        // sonido lo pone el canal: el de los recordatorios.
        ...(Platform.OS === 'ios'
          ? { sound: sound === 'vibracion' ? false : `oracion_${sound}.wav` }
          : {}),
      },
      // Si la hora ya ha llegado (la campana falló en el último momento), ya.
      trigger:
        at <= Date.now() + 1000
          ? { channelId: CONTIGO_REMINDERS_CHANNEL_ID }
          : {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(at),
              channelId: CONTIGO_REMINDERS_CHANNEL_ID,
            },
    });
  } catch (e) {
    logger.warn('[oración] no se ha podido programar el aviso de fin', e);
  }
}

export async function cancelPrayerEndNotice(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(PRAYER_END_NOTICE_ID);
  } catch {
    // No había ninguno.
  }
}
