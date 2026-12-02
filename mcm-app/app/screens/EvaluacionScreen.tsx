import React, { useCallback } from 'react';
import { Platform } from 'react-native';

import EvaluationWizard, {
  EvaluationAnswers,
} from '@/components/EvaluationWizard';
import { useCurrentEvent } from '@/hooks/useCurrentEvent';
import { getEventCacheKey, getEventFirebasePath } from '@/constants/events';
import {
  EvaluationConfig,
  evaluationDoneKey,
  getEventEvaluationDefault,
  mergeEvaluationConfig,
} from '@/constants/evaluation';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { setWithRetry } from '@/services/firebaseWrites';
import { getDeviceId } from '@/services/pushNotificationService';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';
import { useAuth } from '@/contexts/AuthContext';
import { buildIdentityFields, markUserAnswered } from '@/utils/surveyIdentity';
import { checkEventEvaluationSubmitted } from '@/utils/eventEvaluation';

/**
 * Evaluación del evento activo, tipo onboarding (una fase por pregunta).
 * Config desde Firebase (fallback a código). Las respuestas se guardan en
 * `<evento>/evaluacion/respuestas/<deviceId>` — una por dispositivo. Si el
 * usuario ha iniciado sesión, además se ata su `userId` y se deduplica entre
 * dispositivos (marcador en `users/<uid>`).
 */
export default function EvaluacionScreen() {
  const event = useCurrentEvent();
  const { profile } = useUserProfile();
  const resolved = useResolvedProfileConfig();
  const { user } = useAuth();

  const path = getEventFirebasePath(event, 'evaluacion');
  const cacheKey = getEventCacheKey(event, 'evaluacion');
  const scope = evaluationDoneKey(event.id);

  // Config (preguntas, título, estado abierto/cerrado) desde Firebase con
  // fallback al set en código. Así el panel edita la encuesta sin OTA.
  const { data: remoteConfig } = useFirebaseData<Partial<EvaluationConfig>>(
    path,
    cacheKey,
  );
  const config = mergeEvaluationConfig(
    getEventEvaluationDefault(event.id),
    remoteConfig,
  );

  // El uid se saca a una variable ANTES de los callbacks a propósito: si se
  // usa `user?.uid` dentro, el React Compiler infiere `user` entero como
  // dependencia, no coincide con la lista declarada y se salta el componente
  // entero (regla `preserve-manual-memoization`).
  const uid = user?.uid;

  const handleSubmit = useCallback(
    async (answers: EvaluationAnswers) => {
      const deviceId = await getDeviceId();
      await setWithRetry(`${path}/respuestas/${deviceId}`, {
        answers,
        deviceId,
        timestamp: Date.now(),
        reportedAt: new Date().toISOString(),
        platform: Platform.OS,
        eventId: event.id,
        ...buildIdentityFields({
          authUid: uid,
          name: profile.name,
          profileType: profile.profileType,
          delegationLabel: resolved.delegationLabel,
        }),
      });
      await setWithRetry(`${path}/updatedAt`, Date.now().toString());
      if (uid) await markUserAnswered(uid, scope);
    },
    [
      path,
      event.id,
      scope,
      uid,
      profile.name,
      profile.profileType,
      resolved.delegationLabel,
    ],
  );

  const checkSubmitted = useCallback(
    () => checkEventEvaluationSubmitted(path, scope, uid),
    [path, scope, uid],
  );

  return (
    <EvaluationWizard
      config={config}
      accentColor={config.accentColor || event.tintColor}
      doneKey={evaluationDoneKey(event.id)}
      onSubmit={handleSubmit}
      checkSubmitted={checkSubmitted}
      underTabBar
    />
  );
}
