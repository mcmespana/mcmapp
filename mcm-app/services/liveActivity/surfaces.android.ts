// services/liveActivity/surfaces.android.ts
//
// Horario del evento y coro en vivo en Android: una notificación FIJA y
// silenciosa (canal «En la pantalla de bloqueo», importancia baja) que se
// reescribe cada vez que cambia algo. Ver la forma común en `surfaces.ts`.

import * as Notifications from 'expo-notifications';
import { LIVE_SURFACE_CHANNEL_ID } from '@/constants/notificationChannels';
import { readNoticePermission } from '@/services/comunica/localNotices';
import { logger } from '@/utils/logger';
import {
  liveSurfaceData,
  liveSurfaceNoticeId,
  type LiveSurfaceKind,
} from '@/utils/liveActivity/surfaces';
import type { LiveSurfaceUpdate } from './surfaces';

export type { LiveSurfaceUpdate } from './surfaces';

const shown = new Set<LiveSurfaceKind>();

export function liveSurfacesAvailable(): boolean {
  return true;
}

export function showLiveSurface(
  kind: LiveSurfaceKind,
  u: LiveSurfaceUpdate,
): void {
  void (async () => {
    try {
      if ((await readNoticePermission()) !== 'granted') return;
      await Notifications.scheduleNotificationAsync({
        identifier: liveSurfaceNoticeId(kind),
        content: {
          title: u.android.title,
          body: u.android.body,
          data: { ...liveSurfaceData(kind) },
          sticky: true,
          autoDismiss: false,
          priority: Notifications.AndroidNotificationPriority.LOW,
        },
        trigger: { channelId: LIVE_SURFACE_CHANNEL_ID },
      });
      shown.add(kind);
    } catch (e) {
      logger.warn('[pantalla de bloqueo] notificación fija', e);
    }
  })();
}

export function endLiveSurface(kind: LiveSurfaceKind): void {
  const id = liveSurfaceNoticeId(kind);
  shown.delete(kind);
  Notifications.dismissNotificationAsync(id).catch(() => {});
  Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}
