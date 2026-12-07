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
 * Medidas de la cápsula de Android, copiadas de `targetSurfaceGeometry` en
 * `expo-native-compact-tabs/android/.../ExpoNativeCompactTabsView.kt` (las
 * vigila `__tests__/tabBarAndroidModals.test.ts` contra ese fichero).
 */
export const ANDROID_PILL = {
  /** Alto de la cápsula expandida (la compacta mide 44 y va 6 más arriba). */
  height: 58,
  /** Separación mínima del borde de abajo cuando no hay barra de navegación. */
  minBottom: 12,
  /** `expandedHorizontalInset` por defecto. */
  sideInset: 12,
  /** Recorte «óptico» de la cápsula expandida por cada lado. */
  opticalInset: 18,
} as const;

/**
 * `expandedHorizontalInset` que se le pasa a la barra en Android. Como la
 * vista ya viene recortada `sideInset + opticalInset` por cada lado (ver
 * `compactTabBarFrame`), un margen negativo de `opticalInset` hace que la
 * cápsula expandida ocupe la vista de lado a lado, con el mismo ancho y en el
 * mismo sitio que antes. La compacta también sale igual:
 * `min(352, ancho de la vista + 36) − 42`, centrada.
 */
export const ANDROID_EXPANDED_HORIZONTAL_INSET = -ANDROID_PILL.opticalInset;

/**
 * Dónde se coloca la vista de la barra flotante.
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
 * ~48dp más arriba de la cuenta y tapaba los botones de abajo de la pantalla
 * (el «Empezar» del rato de oración).
 *
 * Y en Android la vista mide JUSTO lo que la cápsula, sin franja transparente
 * encima ni márgenes a los lados. Ahí el `pointerEvents="box-none"` no hace
 * nada: la vista nativa de Expo no implementa `ReactPointerEventsView`, así
 * que React Native la toma por destino de TODO toque que caiga en su
 * rectángulo. Con la vista a lo ancho de la pantalla, la franja de ~20dp que
 * quedaba encima de la cápsula y los ~30dp de cada lado se tragaban los
 * toques: lo que asomaba justo encima de la barra (una fila de una lista, un
 * botón) parecía pulsable y no respondía. En iOS el `box-none` sí funciona y
 * la vista sigue a lo ancho.
 */
export function compactTabBarFrame(
  os: string,
  insetBottom: number,
  barHeight: number,
): { bottom: number; left: number; right: number; height: number } {
  if (os !== 'android') {
    return { bottom: 0, left: 0, right: 0, height: barHeight };
  }
  const side = ANDROID_PILL.sideInset + ANDROID_PILL.opticalInset;
  return {
    bottom: 0,
    left: side,
    right: side,
    height: ANDROID_PILL.height + Math.max(insetBottom, ANDROID_PILL.minBottom),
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
