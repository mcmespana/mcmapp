// Contenedor de cada pantalla del área (plan 01 §5): scroll enganchado a la
// barra de pestañas flotante, deslizar para refrescar del sistema, ancho
// máximo en iPad y web, y hueco abajo para la barra flotante (y para la
// `BottomActionBar` si la hay).

import React, { createContext, useCallback, useContext, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import PageContainer from '@/components/ui/PageContainer';
import { useTabScroll } from '@/components/tabs/useTabScroll';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';
import {
  BOTTOM_ACTION_BAR_SPACE,
  BottomActionBarHeightContext,
} from './BottomActionBar';
import ActiveProfileBar from '../perfiles/ActiveProfileBar';
import type { FamilySection, ProfileScope } from '@/utils/comunica/profiles';
import { useComunicaTheme } from './useComunicaTheme';

/** Lo que `AreaState screen` pone arriba del todo: «Sin conexión…». */
export const AreaNoticeContext = createContext<React.ReactNode>(null);

interface Props {
  children: React.ReactNode;
  /** Deslizar para refrescar. Si no se da, no hay gesto. */
  onRefresh?: () => Promise<unknown>;
  /** Lo que va fuera del scroll (la `BottomActionBar`). */
  footer?: React.ReactNode;
  /** Fondo hundido (listas agrupadas) o el normal. */
  sunken?: boolean;
  /**
   * «Viendo a · Lucía ▾», FIJO arriba (fuera del scroll) para que, aunque se
   * baje, se sepa a quién se está viendo. Solo sale si hay hijos.
   */
  profileBar?: { scope: ProfileScope; section?: FamilySection | null };
}

export default function AreaScreen({
  children,
  onRefresh,
  footer,
  sunken = true,
  profileBar,
}: Props) {
  const t = useComunicaTheme();
  const notice = useContext(AreaNoticeContext);
  // La `BottomActionBar` mide lo que ocupa (con el hueco de la barra de
  // pestañas dentro); aquí se reserva eso, y nunca menos del mínimo.
  const [footerHeight, setFooterHeight] = useState<number | null>(null);
  const tabBar = useTabBarClearance();
  const footerExtra = footer
    ? Math.max(BOTTOM_ACTION_BAR_SPACE, (footerHeight ?? 0) - tabBar)
    : 0;
  const { scrollRef, onScroll, contentPaddingBottom } = useTabScroll(
    'comunica',
    footerExtra,
  );
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh]);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: sunken ? t.backgroundSunken : t.background },
      ]}
    >
      {profileBar ? (
        <View style={styles.pinned}>
          <ActiveProfileBar
            scope={profileBar.scope}
            section={profileBar.section ?? null}
          />
        </View>
      ) : null}
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: contentPaddingBottom + 16 }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={t.textSecondary}
            />
          ) : undefined
        }
      >
        <PageContainer>
          <View style={styles.content}>
            {notice}
            {children}
          </View>
        </PageContainer>
      </Animated.ScrollView>
      <BottomActionBarHeightContext.Provider value={setFooterHeight}>
        {footer}
      </BottomActionBarHeightContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pinned: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 24 },
});
