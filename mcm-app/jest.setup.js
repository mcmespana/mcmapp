/**
 * Mocks de módulos NATIVOS, para toda la suite.
 *
 * Un módulo de Expo con parte nativa llama a `requireNativeModule()` al
 * cargarse, y bajo Jest no hay TurboModule que devolver: la suite entera muere
 * en el `import`, antes de ejecutar una línea de test. Da igual que el test no
 * use esa función — basta con que algo del árbol la importe de rebote.
 *
 * Hasta ahora eso no molestaba porque los tests eran de lógica pura. Al montar
 * pantallas de verdad (`__tests__/screenSmoke.test.tsx`) el árbol arrastra la
 * torre de providers completa, y con ella media docena de módulos nativos.
 * Están aquí y no en el test para que el siguiente test de render no tenga que
 * volver a descubrirlos uno a uno — que es exactamente el muro que hace que
 * "añadir un test de pantalla" parezca caro y no se haga.
 *
 * Cada mock imita lo que la app espera de vuelta, no más. Un test que necesite
 * otro comportamiento lo sobrescribe con `jest.mock(...)` en su propio
 * fichero, que gana sobre esto.
 */

// El icono alternativo de Carismochito (`utils/appIcon.ts`).
jest.mock('expo-alternate-app-icons', () => ({
  getAppIconName: jest.fn(() => 'DEFAULT'),
  setAlternateAppIcon: jest.fn(() => Promise.resolve()),
  supportsAlternateIcons: false,
}));

// Hápticas: se llaman desde cualquier pulsación.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
  // `utils/haptics.ts` lee el enum al llamar; en Android es lo que manda.
  AndroidHaptics: {
    Confirm: 'confirm',
    Reject: 'reject',
    Gesture_End: 'gesture-end',
    Clock_Tick: 'clock-tick',
    Context_Click: 'context-click',
    Long_Press: 'long-press',
    Virtual_Key: 'virtual-key',
    Segment_Tick: 'segment-tick',
  },
}));

// Notificaciones push: el provider pide permisos y se suscribe al montar.
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'undetermined' }),
  ),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'denied' })),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'mock-token' })),
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({
    remove: jest.fn(),
  })),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getNotificationChannelsAsync: jest.fn(() => Promise.resolve([])),
  setBadgeCountAsync: jest.fn(() => Promise.resolve()),
  dismissNotificationAsync: jest.fn(() => Promise.resolve()),
  getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1 },
  AndroidNotificationVisibility: { PUBLIC: 1, PRIVATE: 0, SECRET: -1 },
}));

// Sesión del navegador (login con Google en web) y Apple Authentication.
jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
  maybeCompleteAuthSession: jest.fn(),
}));

jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

// Detector de sacudidas de Carismochito (acelerómetro).
jest.mock('expo-sensors', () => ({
  Accelerometer: {
    isAvailableAsync: jest.fn(() => Promise.resolve(false)),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    setUpdateInterval: jest.fn(),
  },
}));

// El módulo local del menú "Subrayar" (`modules/highlight-menu`), que es
// nativo puro y no tiene shim.
jest.mock('@/modules/highlight-menu', () => ({
  __esModule: true,
  isHighlightMenuAvailable: false,
  setHighlightMenuEnabled: jest.fn(),
  addHighlightRequestListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// Analítica (Aptabase) y Sentry: se importan desde utils y arrancan al cargar.
jest.mock('@aptabase/react-native', () => ({
  init: jest.fn(),
  trackEvent: jest.fn(),
}));

// Expo Observe: módulo nativo que arranca al cargar (`utils/observe.ts`).
jest.mock('expo-observe', () => ({
  Observe: { configure: jest.fn(), markInteractive: jest.fn() },
  ObserveRoot: { wrap: (c) => c },
  ObserveInteractiveMarker: () => null,
}));

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  wrap: (c) => c,
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  reactNavigationIntegration: jest.fn(() => ({})),
  mobileReplayIntegration: jest.fn(() => ({})),
}));

// BottomSheet de heroui-native ≥ 1.1: es TrueSheet, un módulo nativo que no
// existe bajo Jest. heroui lo carga con un `require` opcional y, sin él, la
// hoja revienta al montar («BottomSheet requires @lodev09/react-native-true-sheet»).
// Se usan los mocks oficiales de la librería (pinta el contenido tal cual y
// `present`/`dismiss` son `jest.fn`).
jest.mock('@lodev09/react-native-true-sheet', () =>
  require('@lodev09/react-native-true-sheet/mock'),
);
jest.mock('@lodev09/react-native-true-sheet/reanimated', () =>
  require('@lodev09/react-native-true-sheet/reanimated/mock'),
);

// Registro de assets: `expo-asset` lee `AssetRegistry` de 'react-native', que en
// RN 0.88 sale de `src/private/assets/AssetRegistry`; el mock de `jest-expo`
// apunta a `react-native/asset-registry`, otro módulo. Con el registro real
// vacío, cualquier icono de `@expo/vector-icons` que se monte revienta al
// cargar su fuente (`Module "1" is missing from the asset registry`).
jest.mock('react-native/src/private/assets/AssetRegistry', () => ({
  AssetRegistry: {
    registerAsset: jest.fn(() => 1),
    getAssetByID: jest.fn(() => ({
      fileSystemLocation: '/full/path/to/directory',
      httpServerLocation: '/assets/full/path/to/directory',
      scales: [1],
      fileHashes: ['md5'],
      name: 'name',
      exists: true,
      type: 'type',
      hash: 'md5',
      uri: 'uri',
      width: 1,
      height: 1,
    })),
  },
}));

// Worklets: bajo Jest no hay runtime nativo. El resolver de Reanimated carga la
// versión web, que lanza en cuanto algo pide el runtime de UI
// (`getUIRuntimeHolder is not supported on web`); el mock oficial lo evita.
jest.mock('react-native-worklets', () =>
  require('react-native-worklets/lib/module/mock'),
);

// Ningún test sale a internet: el cantoral de la web del editor
// (`utils/webCatalog.ts`) no contesta salvo que el test ponga su `fetch`.
global.fetch = () => Promise.reject(new TypeError('sin red en los tests'));
