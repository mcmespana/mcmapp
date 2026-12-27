// La persona que ha entrado: papeles, alcance y si puede ver la salud. Toda
// pantalla decide qué enseña con esto, y ADEMÁS el servidor lo vuelve a
// comprobar: la app nunca es la barrera de seguridad.

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getComunicaApi } from '@/services/comunica';
import { syncPrivacyTag } from '@/services/comunica/privacyTag';
import { updateMe } from '@/services/comunica/session';
import { TEAM_ROLES } from '@/services/comunica/contract';
import { STALE, useAreaQuery, useWorkingDelegation } from './useAreaQuery';

export function useMe() {
  const qc = useQueryClient();
  const delegation = useWorkingDelegation();
  const q = useAreaQuery({
    key: ['me'],
    route: 'me',
    fetch: () => getComunicaApi().getMe(),
    staleTime: STALE.identity,
  });
  const me = q.data?.me ?? null;
  // Lo guardado de la sesión se pone al día con lo que diga el servidor.
  useEffect(() => {
    if (me) void updateMe(me);
  }, [me]);
  // Si la delegación ha cambiado quién ve qué, lo guardado de antes se tira.
  const personId = me?.personId;
  const tag = me?.privacyTag;
  useEffect(() => {
    if (personId) void syncPrivacyTag(qc, personId, delegation, tag);
  }, [qc, personId, delegation, tag]);
  return {
    ...q,
    me,
    isTeam: !!me?.roles.some((r) => TEAM_ROLES.includes(r)),
    isCoordination: !!me?.roles.includes('coordination'),
  };
}
