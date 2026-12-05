// metro.config.js
// `getSentryExpoConfig` = el `getDefaultConfig` de Expo + un debug ID en cada
// bundle. Con él, Sentry casa cada error con el source map de SU bundle (el
// de la build o el de cada OTA) y no con el de la release, que en una OTA es
// el de otro código: por eso salían títulos como «anonymous» o funciones de
// librerías que no tenían nada que ver. Ver `docs/desarrollo/SENTRY.md`.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withUniwindConfig } = require('uniwind/metro');

// metro.config.js
module.exports = (() => {
  const config = getSentryExpoConfig(__dirname);

  // Añadimos 'cho' al listado de asset extensions
  config.resolver.assetExts.push('cho');

  // Interceptar jspdf y html2canvas para que resuelvan a nuestro mock y no rompan Expo
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'jspdf' || moduleName === 'html2canvas') {
      return {
        type: 'sourceFile',
        filePath: require('path').resolve(__dirname, 'mock-jspdf.js'),
      };
    }
    // Opcionalmente hacer que context maneje la lógica por defecto si no es jsPDF
    return context.resolveRequest(context, moduleName, platform);
  };

  return withUniwindConfig(config, {
    cssEntryFile: './global.css',
  });
})();
