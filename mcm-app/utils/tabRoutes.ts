// Helpers puros de la barra de pestañas flotante: de tab a ruta y de ruta a
// tab seleccionado.
//
// Viven aparte del componente (`components/tabs/CompactTabBar.tsx`) a
// propósito: no dependen de React ni de expo-router, así que se pueden testear
// sin montar nada.

import type { TabConfig } from '@/constants/tabsCatalog';
import { CANTORAL_SLUGS } from '@/utils/eventRoutes';

/**
 * Nombre de la RUTA de expo-router que hay detrás de un tab (`Tabs.Screen`,
 * `NativeTabs.Trigger`, `jumpTo`). Casi siempre es el propio nombre del tab; la
 * excepción es Inicio: su id sigue siendo `index` (perfiles, catálogo, enlaces)
 * pero su pantalla vive en el grupo `(inicio)`, que le da pila propia sin
 * cambiar la URL (`/`).
 */
export function routeNameForTab(name: string): string {
  return name === 'index' ? '(inicio)' : name;
}

/**
 * Dónde se coloca la vista de la barra flotante (`bottom` y `height`).
 *
 * En las DOS plataformas la vista nativa ya aparta ella sola la cápsula de lo
 * que hay abajo del sistema, así que la vista va pegada al borde de abajo:
 *
 *   - iOS: la `UITabBar` reserva el home indicator por dentro.
 *   - Android: `expo-native-compact-tabs` coloca la cápsula a
 *     `max(barra de navegación, 12dp)` del borde inferior de SU vista
 *     (`stableInsetBottom` en `targetSurfaceGeometry`).
 *
 * En Android la vista se subía además `insets.bottom`, y la barra de
 * navegación se contaba DOS veces: con los tres botones la cápsula flotaba
 * ~48dp más arriba de la cuenta, tapaba los botones de abajo de la pantalla
 * (el «Empezar» del rato de oración) y su parte de arriba se salía de la
 * vista, así que ahí ni se podía pulsar. En Android la vista crece lo que
 * ocupa la barra de navegación para que quepa la cápsula entera.
 */
export function compactTabBarFrame(
  os: string,
  insetBottom: number,
  barHeight: number,
): { bottom: number; height: number } {
  return {
    bottom: 0,
    height: os === 'android' ? barHeight + insetBottom : barHeight,
  };
}

/**
 * Rutas de una pestaña que se presentan como modal u hoja
 * (`presentation: 'fullScreenModal' | 'formSheet'` en su `_layout.tsx`).
 *
 * En iOS el modal nativo tapa la barra; en Android NO: la barra es una capa
 * por encima del navegador (`AndroidTabsLayout`) y el modal se pinta debajo.
 * Se quedaba encima de los botones de abajo del editor de canciones, del de
 * ordenar, del afinador y de las hojas de Comunica. Así que en Android estas
 * rutas van sin barra, como en iOS.
 *
 * Un modal nuevo dentro de una pestaña tiene que entrar aquí: lo vigila
 * `__tests__/tabBarAndroidModals.test.ts`. `[param]` vale cualquier segmento.
 */
export const ANDROID_TABLESS_ROUTES: readonly string[] = [
  `cancionero/${CANTORAL_SLUGS.SongFullscreen}`,
  `cancionero/${CANTORAL_SLUGS.Tuner}`,
  `cancionero/${CANTORAL_SLUGS.SongEditor}`,
  `cancionero/${CANTORAL_SLUGS.SongReorder}`,
  'comunica/documentos/subir',
  'comunica/calendario/sesion/[id]',
];

const TABLESS_RES = ANDROID_TABLESS_ROUTES.map(
  (r) => new RegExp(`/${r.replace(/\[[^\]]+\]/g, '[^/]+')}$`),
);

/** ¿La barra flotante se quita en Android en esta ruta? */
export function hidesTabBarOnAndroid(pathname: string): boolean {
  const clean = pathname.split(/[?#]/)[0].replace(/\/+$/, '');
  return TABLESS_RES.some((re) => re.test(clean));
}

/** Ruta de expo-router de un tab. `index` es la raíz del grupo. */
export function hrefForTab(name: string): string {
  return name === 'index' ? '/' : `/${name}`;
}

/**
 * Índice del tab activo según el pathname. Se compara por prefijo para que las
 * rutas anidadas (`/cancionero/detalle`, `/contigo/evangelio`) sigan marcando
 * su tab. Si la ruta actual no está en la barra —un tab en overflow, al que se
 * llega desde Más— se marca "Más", que es de donde cuelga.
 */
export function selectedIndexFor(tabs: TabConfig[], pathname: string): number {
  const exact = tabs.findIndex((tab) => hrefForTab(tab.name) === pathname);
  if (exact >= 0) return exact;

  const nested = tabs.findIndex(
    (tab) => tab.name !== 'index' && pathname.startsWith(`/${tab.name}/`),
  );
  if (nested >= 0) return nested;

  const mas = tabs.findIndex((tab) => tab.name === 'mas');
  return mas >= 0 ? mas : 0;
}
