// hooks/comunica/useFirstAnswers.ts
//
// «¿Ha contestado ya todo lo que puede empujar?»
//
// Una portada sale de varias consultas. Si cada bloque aparece cuando llega la
// suya, los de debajo bajan justo cuando se van a tocar. Con esto la pantalla
// enseña su esqueleto hasta que todas contestan —o fallan— y, una vez pintada,
// ya no vuelve a él (al refrescar se queda lo que había).

import { useState } from 'react';
import { useIsRestoring } from '@tanstack/react-query';
import { useWorkingDelegation } from '@/hooks/comunica/useAreaQuery';

interface Loading {
  /** Pidiéndose por primera vez (ni apagada, ni en pausa por falta de red). */
  isLoading: boolean;
}

export function useFirstAnswers(...queries: Loading[]): boolean {
  // Por delegación: al cambiar, las consultas son otras y vuelven a contestar.
  const delegation = useWorkingDelegation();
  const [doneFor, setDoneFor] = useState<{ delegation: unknown } | null>(null);
  const done = !!doneFor && doneFor.delegation === delegation;
  // Mientras se recupera lo guardado no hay nada pedido (`isLoading` es falso)
  // y tampoco nada que enseñar.
  const restoring = useIsRestoring();
  const now = !restoring && queries.every((q) => !q.isLoading);
  if (now && !done) setDoneFor({ delegation });
  return done || now;
}
