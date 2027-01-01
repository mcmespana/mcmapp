import React, { Suspense } from 'react';
import {
  Linking,
  useWindowDimensions,
  TouchableOpacity,
  Text,
} from 'react-native';
import { router } from 'expo-router';
import colors, { themeColors, Colors } from '@/constants/colors';
import { formatBBCodeToHtml } from '@/utils/formatText';
import { useColorScheme } from '@/hooks/useColorScheme';
import useFontScale from '@/hooks/useFontScale';
import { radii } from '@/constants/uiStyles';
import { internalPathFromAppUrl } from '@/utils/appLinks';
import { logger } from '@/utils/logger';

/**
 * `react-native-render-html` se carga A DEMANDA. Con sus dependencias (ramda,
 * entities, htmlparser2, urijs, el motor de CSS…) son unos 450 KB del bundle
 * web, y solo lo usan Profundiza y Materiales: con un import estático entraba
 * en el bundle inicial aunque nadie abriera nunca esas pantallas. Con
 * `React.lazy`, en web Metro lo saca a un trozo aparte que se descarga la
 * primera vez que se pinta un `FormattedContent`; en nativo el módulo va en
 * el binario igual, pero no se evalúa al arrancar.
 */
type Renderer = (typeof import('react-native-render-html'))['default'];
let ready: Renderer | null = null;
const loadRenderer = () =>
  import('react-native-render-html').then((m) => {
    ready = m.default;
    return m;
  });
const LazyRenderHTML = React.lazy(loadRenderer);

/**
 * Pide el trozo ya, a la vez que los datos de la pantalla: así el texto sale
 * con formato a la primera.
 */
export function preloadFormattedContent() {
  loadRenderer().catch((e) => logger.warn('render-html no ha cargado', e));
}

/** El mismo texto sin formato, para ocupar su sitio mientras tanto. */
const plainText = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();

/**
 * Un `[url=…]` o `[btn-primary=…]` a la propia app
 * (`https://mcm.expo.app/playlist?p=3751`) se abre DENTRO, por su ruta; el
 * resto, en el navegador como siempre (ver utils/appLinks.ts).
 */
const renderersProps = {
  a: {
    onPress: (_event: unknown, href: string) => {
      const appPath = internalPathFromAppUrl(href);
      if (appPath) {
        router.push(appPath as never, { withAnchor: true });
        return;
      }
      Linking.openURL(href).catch((e) => logger.error(e));
    },
  },
};

interface FormattedContentProps {
  text: string;
  scale?: number; // Opcional, usa el hook por defecto si no se pasa
}

export default function FormattedContent({
  text,
  scale,
}: FormattedContentProps) {
  const html = React.useMemo(() => formatBBCodeToHtml(text), [text]);
  const { width } = useWindowDimensions();
  const scheme = useColorScheme();
  const defaultScale = useFontScale(1.2);
  const theme = Colors[scheme ?? 'light'];

  // Usar la escala pasada o la del hook por defecto
  const fontScale = scale ?? defaultScale;

  // Estilos que respetan tema y escala
  const dynamicTagsStyles = React.useMemo(
    () => ({
      body: {
        fontSize: 16 * fontScale,
        color: theme.text,
        lineHeight: 24 * fontScale,
      },
      p: {
        fontSize: 16 * fontScale,
        color: theme.text,
        lineHeight: 24 * fontScale,
        marginBottom: 8 * fontScale,
      },
      h1: {
        fontSize: 24 * fontScale,
        fontWeight: 'bold' as const,
        marginBottom: 12 * fontScale,
        color: theme.text,
      },
      h2: {
        fontSize: 22 * fontScale,
        fontWeight: 'bold' as const,
        marginBottom: 8 * fontScale,
        color: theme.text,
      },
      h3: {
        fontSize: 20 * fontScale,
        fontWeight: 'bold' as const,
        marginBottom: 6 * fontScale,
        color: theme.text,
      },
      ul: {
        marginVertical: 8 * fontScale,
        paddingLeft: 20 * fontScale,
      },
      li: {
        marginBottom: 4 * fontScale,
        fontSize: 16 * fontScale,
        color: theme.text,
        lineHeight: 22 * fontScale,
      },
      blockquote: {
        paddingLeft: 12 * fontScale,
        paddingRight: 12 * fontScale,
        marginVertical: 12 * fontScale,
        backgroundColor:
          scheme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
        paddingVertical: 8 * fontScale,
        borderRadius: radii.sm,
        // Sombra sutil para el blockquote
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
      },
      strong: {
        fontWeight: 'bold' as const,
        color: theme.text,
      },
      em: {
        fontStyle: 'italic' as const,
        color: theme.text,
      },
      a: {
        color: scheme === 'dark' ? colors.info : colors.primary,
        textDecorationLine: 'underline' as const,
      },
    }),
    [theme, fontScale, scheme],
  );

  const dynamicClassesStyles = React.useMemo(
    () => ({
      'btn-primary': {
        backgroundColor: colors.primary,
        color: colors.white,
        paddingVertical: 12 * fontScale,
        paddingHorizontal: 20 * fontScale,
        borderRadius: radii.sm,
        textAlign: 'center' as const,
        marginVertical: 8 * fontScale,
        marginHorizontal: 4 * fontScale,
        display: 'inline-block' as const,
        fontSize: 16 * fontScale,
        fontWeight: '600' as const,
        minWidth: 120 * fontScale,
        // Sombra para efecto de botón
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
        // Borde sutil para definir mejor el botón
        borderWidth: 1,
        borderColor: colors.primary,
        // Mejor espaciado interno
        lineHeight: 20 * fontScale,
      },
      'btn-secondary': {
        backgroundColor: colors.accent,
        color: colors.white,
        paddingVertical: 12 * fontScale,
        paddingHorizontal: 20 * fontScale,
        borderRadius: radii.sm,
        textAlign: 'center' as const,
        marginVertical: 8 * fontScale,
        marginHorizontal: 4 * fontScale,
        display: 'inline-block' as const,
        fontSize: 16 * fontScale,
        fontWeight: '600' as const,
        minWidth: 120 * fontScale,
        // Sombra para efecto de botón
        shadowColor: colors.accent,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
        // Borde sutil para definir mejor el botón
        borderWidth: 1,
        borderColor: colors.accent,
        // Mejor espaciado interno
        lineHeight: 20 * fontScale,
      },
      // El azul de marca sobre fondo oscuro es 1,3:1, y este color lo elige
      // quien escribe el contenido desde el panel: se adapta por modo.
      'color-primary': { color: themeColors(scheme === 'dark').link },
      'color-accent': { color: colors.accent },
      'color-info': { color: colors.info },
      'color-success': { color: colors.green },
      // Estilos adicionales para mejor presentación
      'btn-outline-primary': {
        backgroundColor: 'transparent',
        color: themeColors(scheme === 'dark').link,
        paddingVertical: 12 * fontScale,
        paddingHorizontal: 20 * fontScale,
        borderRadius: radii.sm,
        textAlign: 'center' as const,
        marginVertical: 8 * fontScale,
        marginHorizontal: 4 * fontScale,
        display: 'inline-block' as const,
        fontSize: 16 * fontScale,
        fontWeight: '600' as const,
        minWidth: 120 * fontScale,
        borderWidth: 2,
        borderColor: colors.primary,
        lineHeight: 20 * fontScale,
      },
      'btn-outline-secondary': {
        backgroundColor: 'transparent',
        color: colors.accent,
        paddingVertical: 12 * fontScale,
        paddingHorizontal: 20 * fontScale,
        borderRadius: radii.sm,
        textAlign: 'center' as const,
        marginVertical: 8 * fontScale,
        marginHorizontal: 4 * fontScale,
        display: 'inline-block' as const,
        fontSize: 16 * fontScale,
        fontWeight: '600' as const,
        minWidth: 120 * fontScale,
        borderWidth: 2,
        borderColor: colors.accent,
        lineHeight: 20 * fontScale,
      },
      badge: {
        backgroundColor: colors.info,
        color: colors.white,
        paddingVertical: 4 * fontScale,
        paddingHorizontal: 8 * fontScale,
        borderRadius: radii.md,
        fontSize: 12 * fontScale,
        fontWeight: '600' as const,
        display: 'inline-block' as const,
        marginHorizontal: 2 * fontScale,
      },
      alert: {
        backgroundColor:
          scheme === 'dark' ? 'rgba(255,193,7,0.2)' : 'rgba(255,193,7,0.1)',
        paddingVertical: 12 * fontScale,
        paddingHorizontal: 16 * fontScale,
        borderRadius: radii.sm,
        marginVertical: 8 * fontScale,
      },
    }),
    [fontScale, scheme],
  );

  const renderButton = (color: string, tnode: any) => (
    <TouchableOpacity
      style={{
        backgroundColor: color,
        borderColor: color,
        borderWidth: 1,
        paddingVertical: 12 * fontScale,
        paddingHorizontal: 20 * fontScale,
        borderRadius: radii.sm,
        marginVertical: 8 * fontScale,
        marginHorizontal: 4 * fontScale,
        minWidth: 120 * fontScale,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        shadowColor: color,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
      }}
      activeOpacity={0.8}
    >
      <Text
        style={{
          color: colors.white,
          fontSize: 16 * fontScale,
          fontWeight: '600' as const,
          textAlign: 'center' as const,
          lineHeight: 20 * fontScale,
        }}
      >
        {tnode.children?.[0]?.data || 'Botón'}
      </Text>
    </TouchableOpacity>
  );

  // Ya cargado se usa directamente: `lazy` pinta siempre una vez el relleno, y
  // ese fotograma movía lo de debajo.
  const RenderHTML = ready ?? LazyRenderHTML;

  return (
    <Suspense
      fallback={
        // Era un spinner de 20 px: al llegar el texto, todo lo de debajo
        // (los desplegables de Profundiza) bajaba más de 500.
        <Text style={dynamicTagsStyles.body}>{plainText(html)}</Text>
      }
    >
      <RenderHTML
        contentWidth={width}
        source={{ html }}
        defaultTextProps={{ selectable: true }}
        tagsStyles={dynamicTagsStyles}
        classesStyles={dynamicClassesStyles as any}
        renderersProps={renderersProps}
        renderers={{
          span: ({ tnode }: { tnode: any }) => {
            const className = tnode.attributes?.class;
            if (className === 'btn-primary')
              return renderButton(colors.primary, tnode);
            if (className === 'btn-secondary')
              return renderButton(colors.accent, tnode);
            return undefined;
          },
        }}
      />
    </Suspense>
  );
}
