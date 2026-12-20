import { useEffect } from 'react';
import { Platform } from 'react-native';
import { TabHeaderColors, themeColors } from '@/constants/colors';

interface StatusBarConfig {
  themeColor: string;
  statusBarStyle: 'default' | 'black' | 'black-translucent';
}

interface PageThemeConfig {
  [key: string]: StatusBarConfig;
}

// Color de la barra del navegador por sección: el de la CABECERA de esa
// pestaña (`TabHeaderColors`), para que la barra y la cabecera sean una sola
// franja, como en la app instalada. Antes estaban escritos a mano y se habían
// desincronizado (el Cantoral salía en rojo con la cabecera amarilla, Fotos
// en morado con la cabecera roja).
const PAGE_THEMES: PageThemeConfig = {
  '/': {
    themeColor: themeColors(false).background,
    statusBarStyle: 'default',
  },
  '/jubileo': {
    themeColor: '#A3BD31', // Verde COM (color del header de jubileo)
    statusBarStyle: 'black-translucent',
  },
  '/calendario': {
    themeColor: TabHeaderColors.calendario,
    statusBarStyle: 'black-translucent',
  },
  '/cancionero': {
    themeColor: TabHeaderColors.cancionero,
    statusBarStyle: 'black-translucent',
  },
  '/fotos': {
    themeColor: TabHeaderColors.fotos,
    statusBarStyle: 'black-translucent',
  },
  '/comunica': {
    themeColor: '#253883', // Azul primario
    statusBarStyle: 'black-translucent',
  },
};

/**
 * La configuración de una ruta por su PRIMER tramo: `/cancionero/categoria`
 * lleva la cabecera amarilla igual que `/cancionero`, y antes caía en la de
 * Inicio (blanca).
 */
function configFor(pathname: string): StatusBarConfig {
  const first = '/' + (pathname.split('/').filter(Boolean)[0] ?? '');
  return PAGE_THEMES[pathname] ?? PAGE_THEMES[first] ?? PAGE_THEMES['/'];
}

/**
 * Hook para configurar dinámicamente el color de la barra de estado en iOS
 * según la página actual
 */
export function useStatusBarTheme(pathname: string) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    // En todos los navegadores, no solo en iOS: Chrome de Android también
    // tiñe su barra con `theme-color` (y no se adivina el sistema por el
    // user agent: la etiqueta la lee quien la entienda).
    const config = configFor(pathname);
    const isHome = config === PAGE_THEMES['/'];

    // `+html.tsx` trae DOS `theme-color` (claro y oscuro, por `media`). Una
    // cabecera de color es la misma en los dos modos; la de Inicio no.
    const existing =
      typeof document.querySelectorAll === 'function'
        ? Array.from(
            document.querySelectorAll<HTMLMetaElement>(
              'meta[name="theme-color"]',
            ),
          )
        : [
            document.querySelector(
              'meta[name="theme-color"]',
            ) as HTMLMetaElement | null,
          ].filter((m): m is HTMLMetaElement => !!m);
    if (existing.length === 0) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
      existing.push(meta);
    }
    for (const meta of existing) {
      const dark = !!meta.media && meta.media.includes('dark');
      meta.content =
        isHome && dark ? themeColors(true).background : config.themeColor;
    }

    // Actualizar apple-mobile-web-app-status-bar-style
    let statusBarMeta = document.querySelector(
      'meta[name="apple-mobile-web-app-status-bar-style"]',
    ) as HTMLMetaElement;
    if (!statusBarMeta) {
      statusBarMeta = document.createElement('meta');
      statusBarMeta.name = 'apple-mobile-web-app-status-bar-style';
      document.head.appendChild(statusBarMeta);
    }
    statusBarMeta.content = config.statusBarStyle;

    // También actualizar msapplication-navbutton-color para otros navegadores
    let navButtonMeta = document.querySelector(
      'meta[name="msapplication-navbutton-color"]',
    ) as HTMLMetaElement;
    if (!navButtonMeta) {
      navButtonMeta = document.createElement('meta');
      navButtonMeta.name = 'msapplication-navbutton-color';
      document.head.appendChild(navButtonMeta);
    }
    navButtonMeta.content = config.themeColor;
  }, [pathname]);
}

/**
 * Función para obtener el color del tema de una página específica
 */
export function getPageThemeColor(pathname: string): string {
  return configFor(pathname).themeColor;
}

/**
 * Función para actualizar manualmente el theme color
 */
export function updateThemeColor(
  color: string,
  statusBarStyle:
    | 'default'
    | 'black'
    | 'black-translucent' = 'black-translucent',
) {
  if (Platform.OS !== 'web') return;

  // Actualizar theme-color
  const themeColorMeta = document.querySelector(
    'meta[name="theme-color"]',
  ) as HTMLMetaElement;
  if (themeColorMeta) {
    themeColorMeta.content = color;
  }

  // Actualizar status bar style
  const statusBarMeta = document.querySelector(
    'meta[name="apple-mobile-web-app-status-bar-style"]',
  ) as HTMLMetaElement;
  if (statusBarMeta) {
    statusBarMeta.content = statusBarStyle;
  }

  // Actualizar nav button color
  const navButtonMeta = document.querySelector(
    'meta[name="msapplication-navbutton-color"]',
  ) as HTMLMetaElement;
  if (navButtonMeta) {
    navButtonMeta.content = color;
  }
}

export default useStatusBarTheme;
