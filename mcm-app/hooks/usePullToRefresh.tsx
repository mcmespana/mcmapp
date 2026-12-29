/**
 * Deslizar una lista del cantoral hacia abajo para ponerla al día, sin salir y
 * volver a entrar. ZONA ESPEJO: el mismo fichero en MCM App y en MCM Cantoral.
 * Si no hay nada nuevo no se baja nada. En la web no hay gesto: `undefined`.
 */
import { useCallback, useState } from 'react';
import { Platform, RefreshControl } from 'react-native';
import { h } from '@/utils/haptics';

export function usePullToRefresh(refresh: () => Promise<void>, tint: string) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
      h.tap();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);
  const refreshControl =
    Platform.OS === 'web' ? undefined : (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        tintColor={tint}
      />
    );
  return { onRefresh, refreshControl };
}
