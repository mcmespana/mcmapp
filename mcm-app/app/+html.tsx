import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from 'expo-router/html';
import { Asset } from 'expo-asset';
import { focusRing } from '@/constants/uiStyles';
import { APP_TITLE } from '@/utils/documentTitle';

// Web-only HTML root. Configura el shell HTML emitido en el export estático.
// Mantener sincronizado con `public/manifest.json`, que es el ÚNICO manifiesto:
// con `web.output: "static"` Expo no usa `web.meta` ni `web.manifest` de
// app.json (eran de webpack), así que ya no están.
//
// Expo 58: el export ya NO inyecta los <script> ni las hojas de estilo en el
// HTML por su cuenta: los entrega como `headNodes` y `bodyNodes` y la plantilla
// tiene que pintarlos (igual que la plantilla por defecto de expo-router). Sin
// ellos la web exportada era una página en blanco. Lo vigila
// `__tests__/htmlTemplateAssets.test.ts`.

/**
 * Las dos fuentes de iconos, precargadas desde el HTML para que bajen EN
 * PARALELO al JS en vez de detrás de él (ver `iconFontsReady` en
 * `components/ui/icons.web.ts`: la app las espera antes de pintar). La URL
 * lleva el hash del fichero; se saca del propio asset para no copiarla.
 */
const ICON_FONT_MODULES = [
  require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialIcons.ttf'),
  require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'),
];

function assetHref(mod: unknown): string | null {
  try {
    return Asset.fromModule(mod as number).uri || null;
  } catch {
    return null;
  }
}

export default function Root({ children }: { children: React.ReactNode }) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } =
    useServerDocumentContext();
  return (
    <html lang="es" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />

        {/* Viewport — viewport-fit=cover habilita env(safe-area-inset-*) en
            iOS. SIN `user-scalable=no`: el zoom con pellizco es de quien lee
            (WCAG 1.4.4), y iOS Safari ya lo ignoraba.
            `interactive-widget=resizes-content`: en Chrome de Android el
            teclado ENCOGE la página, así un campo abajo (la búsqueda, una
            hoja) queda por encima del teclado en vez de debajo. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-content"
        />

        {/* Título inicial de la pestaña. Luego lo pone la app por pantalla
            (`hooks/useDocumentTitle.ts`): «Cantoral · MCM», la canción… */}
        <title>{APP_TITLE}</title>

        {/* SEO */}
        <meta
          name="description"
          content="MCM España — cantoral, eventos, calendario, materiales y mucho más."
        />
        <meta name="color-scheme" content="light dark" />
        <meta name="referrer" content="strict-origin-when-cross-origin" />

        {/* PWA — generic */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="MCM España" />

        {/* iOS Safari standalone PWA */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="MCM España" />

        {/* Prevent automatic phone-number detection */}
        <meta name="format-detection" content="telephone=no" />

        {/* Theme Colors — separate light/dark for browser chrome */}
        {/* Claro: blanco, como la cabecera de Inicio (antes azul MCM: la
            barra del navegador salía azul encima de una cabecera blanca).
            Luego cada sección pone la suya (`hooks/useStatusBarTheme.ts`). */}
        <meta
          name="theme-color"
          content="#ffffff"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#0F0D0A"
          media="(prefers-color-scheme: dark)"
        />

        {/* Open Graph / Twitter — para compartir en redes.
            NOTA: og:image/twitter:image deberían ser URL absolutas (los
            scrapers de redes no resuelven rutas relativas) y falta
            og:url/canonical — pendiente de fijar el dominio público
            definitivo del deploy web (EAS Hosting). */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="MCM España" />
        <meta property="og:locale" content="es_ES" />
        <meta property="og:title" content="MCM España" />
        <meta
          property="og:description"
          content="Aplicación de MCM España: cantoral, eventos, calendario, materiales y mucho más."
        />
        <meta property="og:image" content="/icons/icon-512.png" />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content="MCM España" />
        <meta
          name="twitter:description"
          content="Aplicación de MCM España: cantoral, eventos, calendario, materiales y mucho más."
        />
        <meta name="twitter:image" content="/icons/icon-512.png" />

        {/* Apple Touch Icons — varios tamaños para distintos dispositivos */}
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/icons/icon-180.png"
        />
        <link
          rel="apple-touch-icon"
          sizes="167x167"
          href="/icons/icon-167.png"
        />
        <link
          rel="apple-touch-icon"
          sizes="152x152"
          href="/icons/icon-152.png"
        />
        <link
          rel="apple-touch-icon"
          sizes="120x120"
          href="/icons/icon-120.png"
        />
        {/* Default fallback */}
        <link rel="apple-touch-icon" href="/icons/icon-180.png" />

        {/* Favicons */}
        <link rel="icon" type="image/png" href="/icons/favicon.png" />
        <link
          rel="icon"
          type="image/png"
          sizes="192x192"
          href="/icons/icon-192.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="512x512"
          href="/icons/icon-512.png"
        />
        <link rel="shortcut icon" href="/icons/favicon.png" />

        {ICON_FONT_MODULES.map(assetHref).map((href) =>
          href ? (
            <link
              key={href}
              rel="preload"
              as="font"
              type="font/ttf"
              href={href}
              crossOrigin=""
            />
          ) : null,
        )}

        {/* Manifest PWA */}
        <link rel="manifest" href="/manifest.json" />

        <ScrollViewStyleReset />

        {/* Estilos globales mínimos para PWA standalone:
            - Fondo del body para que coincida con la app cuando hay overscroll
            - Reset del color de la barra de estado en iOS standalone */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
            html, body { background-color: #ffffff; }
            @media (prefers-color-scheme: dark) {
              html, body { background-color: #0F0D0A; }
            }
            /* Evita el pull-to-refresh y el rebote de la página entera: en
               el elemento RAÍZ, que es el que manda (en \`body\` solo, Chrome
               no lo aplica al viewport). Sin el destello gris al tocar y sin
               que el texto engorde al girar el móvil. */
            html, body {
              overscroll-behavior-y: none;
              -webkit-tap-highlight-color: transparent;
              -webkit-text-size-adjust: 100%;
              text-size-adjust: 100%;
            }
            /* \`touch-action: manipulation\`: sin el doble toque que hace zoom
               (ni su espera de 300 ms; el pellizco sigue funcionando). Va en
               los CONTROLES y no en \`body\`: \`touch-action\` no se hereda y
               casi todo vive dentro de un ScrollView, que corta la cadena. */
            a, button, input, select, textarea, label,
            [role="button"], [role="link"], [role="tab"], [role="switch"],
            [role="checkbox"], [role="radio"], [role="menuitem"] {
              touch-action: manipulation;
            }
            /* Mantener el dedo sobre un botón no selecciona su texto ni saca
               el menú de copiar: un control no es contenido. La letra de una
               canción, los avisos o una dirección SÍ se pueden seleccionar. */
            [role="button"], [role="tab"], [role="switch"], [role="checkbox"],
            [role="radio"], [role="menuitem"] {
              -webkit-user-select: none;
              user-select: none;
              -webkit-touch-callout: none;
            }
            /* Anillo de foco de teclado (design.md §5): el token \`focusRing\`
               para toda la web, no el contorno de cada navegador, que se pierde
               sobre los fondos de color. Solo con teclado (:focus-visible). */
            :focus-visible {
              outline: ${focusRing.borderWidth}px solid ${focusRing.borderColor};
              outline-offset: 2px;
            }
            /* Contenedores que reciben el foco por código, no por teclado. */
            [tabindex="-1"]:focus-visible { outline: none; }
          `,
          }}
        />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
