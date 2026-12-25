// Lo que se ve en una ficha (un documento, un pago, el alta) cuando no se puede
// pintar: ya no está (403 o 404, sin decir nunca «no es tuyo»), no hay
// conexión, ha fallado o aún carga.

import React from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { isComunicaApiError } from '@/services/comunica/client';
import AreaScreen from '../AreaScreen';
import { AreaSkeleton, isNetwork } from '../AreaState';
import { useComunicaTheme } from '../useComunicaTheme';

/** Ya no está, o no es de este perfil: para la persona, lo mismo. */
export const isGone = (e: unknown) =>
  isComunicaApiError(e) && ['forbidden', 'not_found'].includes(e.code);

export default function RecordFallback({
  query,
  gone,
  needsConnection,
  profileBar,
}: {
  query: { error: unknown; refetch: () => Promise<unknown> };
  gone: {
    title: string;
    subtitle?: string;
    actionLabel: string;
    onAction: () => void;
  };
  /** «Necesitas conexión para…». */
  needsConnection: string;
  profileBar?: React.ComponentProps<typeof AreaScreen>['profileBar'];
}) {
  const t = useComunicaTheme();
  const colors = {
    accentColor: t.accentText,
    titleColor: t.text,
    subtitleColor: t.textSecondary,
  };
  const { error, refetch } = query;
  if (isGone(error)) {
    return (
      <AreaScreen>
        <EmptyState icon="lock" {...gone} {...colors} />
      </AreaScreen>
    );
  }
  return (
    <AreaScreen profileBar={profileBar} onRefresh={() => refetch()}>
      {error ? (
        <EmptyState
          icon={isNetwork(error) ? 'wifi-off' : 'error-outline'}
          title={isNetwork(error) ? needsConnection : 'No se ha podido cargar'}
          actionLabel="Reintentar"
          onAction={() => void refetch()}
          {...colors}
        />
      ) : (
        <AreaSkeleton kind="cards" />
      )}
    </AreaScreen>
  );
}
