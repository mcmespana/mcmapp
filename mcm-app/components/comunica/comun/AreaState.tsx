// Los cinco estados de toda pantalla del área (plan 01 §5): cargando
// (esqueleto, nunca una rueda sola), vacío, error con «Reintentar», sin
// conexión con datos (aviso + datos) y sin conexión sin datos.
//
// Uso: <AreaState query={q} skeleton="cards" empty={…}>{(data) => …}</AreaState>

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import EmptyState from '@/components/ui/EmptyState';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { radii } from '@/constants/uiStyles';
import typography from '@/constants/typography';
import { isComunicaApiError } from '@/services/comunica/client';
import AreaScreen, { AreaNoticeContext } from './AreaScreen';
import AreaSkeleton, {
  type SkeletonKind,
  type SkeletonShape,
} from './AreaSkeleton';
import { useComunicaTheme } from './useComunicaTheme';

export { AreaSkeleton };

interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  isPending: boolean;
  refetch: () => unknown;
}

interface Props<T> {
  query: QueryLike<T>;
  children: (data: T) => React.ReactNode;
  /** Qué forma tiene lo que va a llegar (`AreaSkeleton`). */
  skeleton?: SkeletonKind | SkeletonShape;
  /**
   * Esto ES la pantalla: `children` trae su propia `AreaScreen`. Entonces la
   * carga, el vacío y los errores se pintan también dentro de una. Sueltos
   * salían pegados al borde, con otro fondo y, en iOS, bajo la cabecera
   * transparente; al llegar los datos todo se movía.
   */
  screen?: boolean;
  /** Si se da y `isEmpty(data)`, se pinta el vacío. */
  empty?: { title: string; subtitle?: string; isEmpty: (data: T) => boolean };
  /** El 403 con sus palabras («Esta pantalla es de coordinación.»). */
  forbidden?: { title: string; subtitle?: string };
}

/** ¿El fallo es de red (o el CRM no contesta)? Para la persona, lo mismo. */
export const isNetwork = (e: unknown) =>
  isComunicaApiError(e) &&
  (e.code === 'network' || e.code === 'crm_unavailable');

/**
 * ¿El que falla es el servidor (no contesta o tarda demasiado), no la
 * cobertura? Entonces no se dice «sin conexión»: la persona miraría su wifi y
 * le daría a «Reintentar» sin parar (caída del 6/11/2026).
 */
export const isServerTrouble = (e: unknown) =>
  isComunicaApiError(e) &&
  (e.code === 'crm_unavailable' ||
    (e.code === 'network' && e.reason === 'timeout'));

export default function AreaState<T>({ screen = false, ...props }: Props<T>) {
  const { data, error, refetch } = props.query;
  if (!screen) return <States {...props} />;
  if (data !== undefined && !props.empty?.isEmpty(data)) {
    return (
      <AreaNoticeContext.Provider
        value={
          error && isNetwork(error) ? <OfflineNotice error={error} /> : null
        }
      >
        {props.children(data)}
      </AreaNoticeContext.Provider>
    );
  }
  return (
    <AreaScreen onRefresh={async () => refetch()}>
      <States {...props} />
    </AreaScreen>
  );
}

function States<T>({
  query,
  children,
  skeleton = 'cards',
  empty,
  forbidden,
}: Omit<Props<T>, 'screen'>) {
  const t = useComunicaTheme();
  const { data, error, isPending, refetch } = query;

  if (data !== undefined) {
    return (
      <>
        {error && isNetwork(error) ? <OfflineNotice error={error} /> : null}
        {empty?.isEmpty(data) ? (
          <EmptyState
            icon="inbox"
            title={empty.title}
            subtitle={empty.subtitle}
            titleColor={t.text}
            subtitleColor={t.textSecondary}
          />
        ) : (
          children(data)
        )}
      </>
    );
  }

  if (isPending && !error) {
    return (
      <AreaSkeleton
        {...(typeof skeleton === 'string' ? { kind: skeleton } : skeleton)}
      />
    );
  }

  if (isComunicaApiError(error) && error.code === 'forbidden') {
    return (
      <EmptyState
        icon="lock"
        title={forbidden?.title ?? 'No tienes acceso a esto'}
        subtitle={forbidden?.subtitle}
        titleColor={t.text}
        subtitleColor={t.textSecondary}
      />
    );
  }

  if (isServerTrouble(error)) {
    return (
      <EmptyState
        icon="cloud-off"
        title="Comunica no responde ahora mismo"
        subtitle="No es tu conexión. Vuelve a probar en un rato."
        actionLabel="Reintentar"
        onAction={() => refetch()}
        accentColor={t.accentText}
        titleColor={t.text}
        subtitleColor={t.textSecondary}
      />
    );
  }

  if (isNetwork(error)) {
    return (
      <EmptyState
        icon="wifi-off"
        title="Necesitas conexión la primera vez"
        subtitle="Cuando se haya cargado una vez, podrás verlo sin cobertura."
        actionLabel="Reintentar"
        onAction={() => refetch()}
        accentColor={t.accentText}
        titleColor={t.text}
        subtitleColor={t.textSecondary}
      />
    );
  }

  return (
    <EmptyState
      icon="error-outline"
      title="No se ha podido cargar"
      subtitle="Puede ser un fallo puntual."
      actionLabel="Reintentar"
      onAction={() => refetch()}
      accentColor={t.accentText}
      titleColor={t.text}
      subtitleColor={t.textSecondary}
    />
  );
}

/**
 * «Sin conexión: estás viendo lo guardado en el móvil». Con el `error`, si el
 * que falla es el servidor, lo dice así y no culpa a la cobertura.
 */
export function OfflineNotice({ error }: { error?: unknown } = {}) {
  const t = useComunicaTheme();
  const server = isServerTrouble(error);
  return (
    <View
      style={[styles.notice, { backgroundColor: t.card }]}
      accessibilityRole="alert"
    >
      <IconSymbol
        name={server ? 'xmark.icloud' : 'wifi.slash'}
        size={16}
        color={t.textSecondary}
      />
      <Text style={[styles.noticeText, { color: t.text }]}>
        {server
          ? 'Comunica no responde ahora mismo: estás viendo lo guardado en el móvil.'
          : 'Sin conexión: estás viendo lo guardado en el móvil.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radii.md,
    marginBottom: 16,
  },
  noticeText: { ...typography.caption, flex: 1 },
});
