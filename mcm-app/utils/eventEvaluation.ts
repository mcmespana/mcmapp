// utils/eventEvaluation.ts
//
// ¿Esta persona ya hizo la evaluación de este evento? Lo comparten la pantalla
// de la evaluación (para no dejar enviarla dos veces) y los avisos de la Home y
// del hub (para dejar de pedirla y marcar «ya la has hecho»).

import { getDatabase, get, ref } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { getDeviceId } from '@/services/pushNotificationService';
import { hasUserAnswered } from '@/utils/surveyIdentity';

/**
 * Mira en Firebase si ya hay respuesta: con sesión, el marcador de la cuenta
 * (vale entre móviles); si no, la respuesta de este dispositivo. Sin red o con
 * cualquier error devuelve `false` (no bloquea nada).
 *
 * @param path  nodo de la evaluación (`activities/<evento>/evaluacion`).
 * @param scope clave del marcador (`evaluationDoneKey(evento)`).
 */
export async function checkEventEvaluationSubmitted(
  path: string,
  scope: string,
  uid?: string | null,
): Promise<boolean> {
  try {
    if (uid && (await hasUserAnswered(uid, scope))) return true;
    const deviceId = await getDeviceId();
    const db = getDatabase(getFirebaseApp());
    const snap = await get(ref(db, `${path}/respuestas/${deviceId}`));
    return snap.exists();
  } catch {
    return false;
  }
}
