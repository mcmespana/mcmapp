/**
 * Descarga de OTA con la app cerrada (expo-background-task).
 *
 * El sistema despierta la app de vez en cuando (iOS: BGTaskScheduler, a su
 * criterio; Android: WorkManager, mínimo ~15 min) y aquí solo se COMPRUEBA y
 * se DESCARGA la actualización. Nunca se aplica: al abrir la app, el arranque
 * ya usa la OTA descargada. Mejor esfuerzo: no hay garantía de hora, y no corre
 * si el usuario cierra la app a la fuerza o hay ahorro de batería.
 *
 * Requiere build nativo (permisos de segundo plano en el binario). Estado y
 * motivo: TODO.md → «Descargar OTA con la app cerrada».
 *
 * `defineTask` debe ejecutarse al cargar el bundle (fuera de cualquier
 * componente): por eso este módulo se importa en `app/_layout.tsx`.
 */
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { logger } from '@/utils/logger';

export const BACKGROUND_OTA_TASK = 'mcm-background-ota';
/** Pedimos cada 6 h (en minutos); el sistema lo respeta como mínimo, no como promesa. */
export const BACKGROUND_OTA_INTERVAL_MIN = 6 * 60;

/** Solo tiene sentido en un binario con OTA activa y fuera de web / desarrollo. */
export function canRunBackgroundOta(): boolean {
  return Platform.OS !== 'web' && !__DEV__ && Updates.isEnabled;
}

/** Comprueba y descarga sin aplicar. Devuelve si ha bajado algo nuevo. */
export async function fetchOtaInBackground(): Promise<boolean> {
  if (!canRunBackgroundOta()) return false;
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return false;
  const fetched = await Updates.fetchUpdateAsync();
  return fetched.isNew;
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(BACKGROUND_OTA_TASK, async () => {
    try {
      const isNew = await fetchOtaInBackground();
      logger.info('OTA en segundo plano', { isNew });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (err) {
      logger.warn('OTA en segundo plano falló', err);
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** Registra la tarea periódica (idempotente). Llamar una vez al arrancar. */
export async function registerBackgroundOta(): Promise<void> {
  if (!canRunBackgroundOta()) return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_OTA_TASK)) return;
    await BackgroundTask.registerTaskAsync(BACKGROUND_OTA_TASK, {
      minimumInterval: BACKGROUND_OTA_INTERVAL_MIN,
    });
  } catch (err) {
    logger.warn('No se pudo registrar la OTA en segundo plano', err);
  }
}
