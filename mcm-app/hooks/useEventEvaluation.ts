import { useCallback, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router/react-navigation';

import {
  EventConfig,
  getEventCacheKey,
  getEventFirebasePath,
} from '@/constants/events';
import {
  EvaluationConfig,
  evaluationDoneKey,
  eventEvaluationPlacement,
  getEventEvaluationDefault,
  hasEventEvaluation,
  mergeEvaluationConfig,
} from '@/constants/evaluation';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import { useEventSubscriptions } from '@/contexts/EventSubscriptionsContext';
import { useAuth } from '@/contexts/AuthContext';
import { checkEventEvaluationSubmitted } from '@/utils/eventEvaluation';

/**
 * Comprobaciones en Firebase ya hechas en esta sesión de la app (clave:
 * `<scope>|<uid>`). La Home gana el foco muchas veces: sin esto se preguntaría
 * a Firebase en cada vuelta. Un «no» se queda en memoria hasta reiniciar; un
 * «sí» se guarda además en local y ya no se vuelve a mirar.
 */
const remoteChecked = new Set<string>();

export interface EventEvaluationState {
  /** Config efectiva (Firebase sobre el código). */
  config: EvaluationConfig;
  /** Ya la ha hecho (local o según Firebase). */
  done: boolean;
  /** Pedirla en la pantalla principal. */
  showOnHome: boolean;
  /** Qué pintar en la página del evento: el aviso, «ya la has hecho» o nada. */
  eventCard: 'cta' | 'done' | null;
}

/**
 * Estado de la evaluación de UN evento, para la Home y para su hub. Junta la
 * config (Firebase con fallback al código), la campanita del evento y si ya se
 * hizo. La decisión es `eventEvaluationPlacement` (pura y testeada).
 *
 * «Hecha» se lee del flag local que pone el wizard al enviar y, si no está, se
 * pregunta UNA vez por sesión a Firebase (otra instalación, otro móvil con la
 * misma cuenta): así deja de pedirse a quien ya la hizo y el hub lo marca.
 */
export function useEventEvaluation(event: EventConfig): EventEvaluationState {
  const path = getEventFirebasePath(event, 'evaluacion');
  const { data: remote, hidden } = useFirebaseData<Partial<EvaluationConfig>>(
    path,
    getEventCacheKey(event, 'evaluacion'),
  );
  const config = useMemo(
    () => mergeEvaluationConfig(getEventEvaluationDefault(event.id), remote),
    [event.id, remote],
  );
  const exists = hasEventEvaluation(event.id, remote);
  const isDraft = config.status === 'draft';

  const { isSubscribed } = useEventSubscriptions();
  const { user } = useAuth();
  // Fuera de los callbacks a propósito (React Compiler, ver EvaluacionScreen).
  const uid = user?.uid ?? null;
  const doneKey = evaluationDoneKey(event.id);

  const [done, setDone] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!exists || isDraft) return;
      (async () => {
        let local = false;
        try {
          local = (await AsyncStorage.getItem(doneKey)) === '1';
        } catch {
          local = false;
        }
        if (local) {
          if (active) setDone(true);
          return;
        }
        if (active) setDone(false);
        const key = `${doneKey}|${uid ?? ''}`;
        if (remoteChecked.has(key)) return;
        remoteChecked.add(key);
        if (await checkEventEvaluationSubmitted(path, doneKey, uid)) {
          AsyncStorage.setItem(doneKey, '1').catch(() => {});
          if (active) setDone(true);
        }
      })();
      return () => {
        active = false;
      };
    }, [exists, isDraft, doneKey, path, uid]),
  );

  const placement = eventEvaluationPlacement({
    exists,
    config,
    done,
    subscribed: isSubscribed(event.id),
    nodeHidden: hidden,
  });

  return {
    config,
    done,
    showOnHome: placement.home,
    eventCard: placement.event,
  };
}

/** Solo para tests: olvida las comprobaciones en Firebase de esta sesión. */
export function __resetEventEvaluationChecks(): void {
  remoteChecked.clear();
}
