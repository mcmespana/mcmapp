/**
 * «Tu selección» con el router de verdad: lo que se le pide por la ruta cuando
 * YA está abierta (volver de los cantos del domingo) o al llegar por un enlace.
 */
/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import fs from 'fs';
import path from 'path';
import React from 'react';
import {
  act,
  fireEvent,
  renderRouter,
  screen,
  waitFor,
} from 'expo-router/testing-library';

// El catálogo del test es el de Firebase (mock), no el que va en la app.
jest.mock('@/utils/catalogSeed', () => ({ catalogSeedFor: () => null }));
jest.mock('@expo/vector-icons', () => {
  const Local = require('react');
  const stub = (name: string) => {
    const C = (props: Record<string, unknown>) =>
      Local.createElement(name, props);
    C.displayName = name;
    return C;
  };
  return {
    MaterialIcons: stub('MaterialIcons'),
    Ionicons: stub('Ionicons'),
    MaterialCommunityIcons: stub('MaterialCommunityIcons'),
    FontAwesome: stub('FontAwesome'),
    Feather: stub('Feather'),
  };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const Local = require('react');
  const C = (props: Record<string, unknown>) =>
    Local.createElement('MaterialIcons', props);
  C.displayName = 'MaterialIcons';
  return { __esModule: true, default: C };
});
// Las filas deslizables de gesture-handler 3 no arrancan con el mock de
// worklets de Jest (`sharedValue.addListener is not a function` en su
// `useJSResponderHandler`). Aquí se prueba la navegación, no el gesto: la
// fila se pinta tal cual, sin deslizar.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const Local = require('react');
  const { View } = require('react-native');
  const Row = Local.forwardRef(
    ({ children }: { children: unknown }, _ref: unknown) =>
      Local.createElement(View, null, children),
  );
  return { __esModule: true, default: Row, SwipeDirection: {} };
});
// La hoja de la canción es un WebView: aquí basta con que monte y acepte el
// `injectJavaScript` con el que se le cambian tono y estilos.
jest.mock('react-native-webview', () => {
  const Local = require('react');
  const WebView = Local.forwardRef(
    (props: Record<string, unknown>, ref: unknown) => {
      Local.useImperativeHandle(ref, () => ({
        injectJavaScript: () => {},
        postMessage: () => {},
        reload: () => {},
      }));
      return Local.createElement('WebView', props);
    },
  );
  return { __esModule: true, WebView, default: WebView };
});

import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { router, Slot, Stack } from 'expo-router';
import {
  __resetMockDb,
  __setMockNode,
  __setMockSnapshot,
} from '@/__mocks__/firebase';
import AppProviders from '@/components/AppProviders';

const DIR = path.join(__dirname, '..', '..', 'app', '(tabs)', 'cancionero');

function rutasCantoral(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const file of fs.readdirSync(DIR)) {
    if (!file.endsWith('.tsx')) continue;
    // El módulo entero, no solo `default`: el `_layout` lleva
    // `unstable_settings.anchor`, que es lo que pone las categorías debajo de
    // una canción abierta en frío.
    out[`(tabs)/cancionero/${file.replace(/\.tsx$/, '')}`] = require(
      path.join(DIR, file),
    );
  }
  return out;
}

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const raiz = () => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider initialMetrics={METRICS}>
      <AppProviders>
        <Slot />
      </AppProviders>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);

// La lista que se reordena arrastrando no monta en Jest; aquí no se arrastra.
jest.mock('react-native-reorderable-list', () => ({
  __esModule: true,
  default: () => null,
  useReorderableDrag: () => () => {},
}));
// Los avisos se anotan en vez de animarse.
const mockToast = jest.fn();
jest.mock('@/contexts/AppToastContext', () => ({
  ...jest.requireActual('@/contexts/AppToastContext'),
  useToast: () => ({ toast: { show: mockToast } }),
}));
// La hoja del coro: aquí solo importa si se abre y por qué paso.
const mockSheet = jest.fn();
jest.mock('@/components/playlist/ChoirSheet', () => ({
  __esModule: true,
  default: (p: { visible: boolean; initialStep: string }) => {
    mockSheet(p.visible ? p.initialStep : null);
    return null;
  },
}));

const SONGS = {
  entrada: {
    categoryTitle: 'D. Cantos de entrada',
    songs: [
      {
        title: '1. Alzad las manos',
        filename: 'alzad.cho',
        content: '{title: Alzad las manos}\n[G]Alzad las manos',
      },
    ],
  },
};
const CHOIR = { id: 'coro-pruebas-4f2a', name: 'Coro de pruebas' };

const abrir = (initialUrl: string) =>
  renderRouter(
    {
      _layout: raiz,
      '(tabs)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      ...rutasCantoral(),
    } as never,
    { initialUrl },
  );

beforeEach(async () => {
  mockSheet.mockClear();
  mockToast.mockClear();
  await AsyncStorage.clear();
  __resetMockDb();
  __setMockSnapshot(null);
  __setMockNode('songs', { updatedAt: 1, data: SONGS });
  await AsyncStorage.setItem(
    '@mcm_song_settings',
    JSON.stringify({ cantoralOnboarding: 999 }),
  );
  await AsyncStorage.setItem('@mcm_my_choir_v1', JSON.stringify(CHOIR));
});

it('«Subir a mi coro» desde los cantos del domingo abre el paso de guardar', async () => {
  await abrir('/cancionero/seleccion');
  await act(async () => router.push('/cancionero/domingo' as never));
  const subir = await screen.findByLabelText(`Subir a ${CHOIR.name}`);
  expect(mockSheet).not.toHaveBeenCalledWith('save');
  await act(async () => {
    fireEvent.press(subir);
  });
  await waitFor(() => expect(screen).toHavePathname('/cancionero/seleccion'));
  await act(async () => {});
  expect(mockSheet).toHaveBeenLastCalledWith('save');
}, 30_000);

it('un enlace a un directo que ya no está abierto lo dice', async () => {
  await abrir('/cancionero/seleccion?c=1234&t=1');
  await waitFor(() =>
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'No hay ninguna sesión de coro abierta ahí',
      }),
    ),
  );
}, 30_000);
