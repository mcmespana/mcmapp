// services/prayerTimer/notice.ts
//
// El aviso de «se acabó tu rato» cuando la app NO está delante: si bloqueas el
// móvil o te vas a otra app, el sistema duerme el audio y la campana final no
// sonaría. Al irse la app al fondo se programa un aviso local para la hora del
// final, y al volver se quita (dentro de la app ya suena la campana).
//
// En la 2.6 suena con el sonido normal de los avisos; la rama nativa 2.7 le
// pone el gong (`sound`) y además mantiene vivo el audio en segundo plano.
// En web no hay nada de esto: `notice.web.ts`.

import * as Notifications from 'expo-notifications';
import { CONTIGO_REMINDERS_CHANNEL_ID } from '@/constants/notificationChannels';
import { readNoticePermission } from '@/services/comunica/localNotices';
import { PRAYER_TIMER_ROUTE } from '@/utils/contigoReminders';
import { logger } from '@/utils/logger';

/** Identificador fijo: hay como mucho uno. No empieza por `contigo-rem-`,
 *  así la resincronización de los recordatorios no lo borra. */
export const PRAYER_END_NOTICE_ID = 'contigo-oracion-fin';

export const prayerEndNoticeAvailable = true;

export async function schedulePrayerEndNotice(
  at: number,
  minutes: number,
): Promise<void> {
  try {
    if (at <= Date.now() + 1000) return;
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
      },
      trigger: {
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
