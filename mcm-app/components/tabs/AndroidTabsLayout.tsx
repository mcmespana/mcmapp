// Layout de pestañas para ANDROID.
//
// Se mantiene el navegador `Tabs` de expo-router pero con la barra OCULTA
// (`tabBar={() => null}`), y encima se dibuja `CompactTabBar` como overlay.
//
// ¿Por qué no `NativeTabs` como en iOS? Porque en Android los headers salen de
// las `options` de cada `Tabs.Screen` (title, headerColor, headerShown de
// TABS_CONFIG). Con `NativeTabs` habría que reconstruirlos pantalla a pantalla
// sin ganar nada: la barra visible ya no es la del navegador, sino la nuestra.

import { routeNameForTab } from '@/utils/tabRoutes';
import { View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import {
  ThemeProvider,
  DarkTheme,
  DefaultTheme,
} from 'expo-router/react-navigation';

import { TABS_CONFIG } from '@/constants/tabsCatalog';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useVisibleTabs } from '@/hooks/useVisibleTabs';
import CompactTabBar from '@/components/tabs/CompactTabBar';
import type { TabConfig } from '@/constants/tabsCatalog';

interface AndroidTabsLayoutProps {
  /** Tabs que van en la barra flotante (ya recortados por splitTabsForBar). */
  barTabs: TabConfig[];
}

export default function AndroidTabsLayout({ barTabs }: AndroidTabsLayoutProps) {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const visibleTabs = useVisibleTabs();

  return (
    <ThemeProvider value={theme}>
      {/* `collapsable={false}`: la vista de la barra mide justo la cápsula
          (`compactTabBarFrame`) y la sombra de la cápsula se sale de ella.
          Sin esto Fabric puede aplanar este View (solo lleva `flex: 1`) y el
          padre real de la barra pasar a ser una `Screen` de
          react-native-screens, que recorta a sus hijos como cualquier
          `ViewGroup`. Un View de React Native no recorta: la sombra se ve
          entera. */}
      <View style={styles.container} collapsable={false}>
        <Tabs
          // La barra del navegador desaparece: la que se ve es CompactTabBar.
          // Sigue siendo `Tabs` para conservar headers y el estado por pestaña.
          tabBar={() => null}
          screenOptions={{
            headerShown: true,
            headerTintColor: '#fff',
            headerTitleStyle: {
              fontWeight: 'bold',
              fontSize: 18,
            },
            headerTitleAlign: 'center',
            // Sin barra en flujo, el navegador no debe reservar nada abajo:
            // el hueco lo ponen las pantallas con useTabBarClearance().
            sceneStyle: { paddingBottom: 0 },
            animation: 'shift',
            // Sin `freezeOnBlur`: en expo-router 58 no tiene efecto (los
            // navegadores lo fijan a `false`), así que una pestaña ya
            // visitada sigue re-renderizando en segundo plano. Ver la entrada
            // del CHANGELOG del 2026-10-31 (Expo 58, Cantoral).
          }}
        >
          {/* Sin `null` entre los hijos: expo-router avisa («Layout children must
              be of type Screen») por cada hijo que no sea una `Screen`. */}
          {TABS_CONFIG.filter((tab) => visibleTabs.has(tab.name)).map((tab) => {
            return (
              <Tabs.Screen
                key={tab.name}
                name={routeNameForTab(tab.name)}
                options={{
                  title: tab.label,
                  headerShown: tab.headerShown ?? true,
                  ...(tab.headerColor && {
                    headerStyle: { backgroundColor: tab.headerColor },
                    headerTransparent: false,
                  }),
                }}
              />
            );
          })}
        </Tabs>

        <CompactTabBar tabs={barTabs} />
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
