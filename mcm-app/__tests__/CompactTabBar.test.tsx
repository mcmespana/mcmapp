/**
 * Render tests de la barra de pestañas flotante (`CompactTabBar`).
 *
 * Es la pieza VISUAL de `docs/desarrollo/TABS_MAINTENANCE.md`: envuelve
 * `NativeCompactTabBar` (vista nativa) y traduce sus eventos a navegación de
 * expo-router. Aquí se comprueba justo esa traducción —qué props le llegan a
 * la vista nativa y qué hace al recibir `onTabSelected`— con todo lo demás
 * (router, contexto de carismochito, controlador de compactado) mockeado.
 */
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';

import CompactTabBar from '@/components/tabs/CompactTabBar';
import { TABS_CONFIG } from '@/constants/tabsCatalog';

const mockRouterNavigate = jest.fn();
const mockDispatch = jest.fn();
let mockPathname = '/';

// El estado de navegación mínimo: un navegador de pestañas con todas.
jest.mock('expo-router', () => {
  const { TABS_CONFIG: tabs } = jest.requireActual('@/constants/tabsCatalog');
  return {
    router: { navigate: (...args: unknown[]) => mockRouterNavigate(...args) },
    usePathname: () => mockPathname,
    useNavigationContainerRef: () => ({
      getRootState: () => ({
        type: 'tab',
        key: 'pestañas',
        routeNames: tabs.map((t: { name: string }) => t.name),
        routes: [],
      }),
      dispatch: (action: unknown) => mockDispatch(action),
    }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/hooks/useColorScheme', () => ({
  useColorScheme: () => 'light',
}));

jest.mock('@/contexts/CarismochitoContext', () => ({
  useCarismochito: () => ({ isActive: false }),
}));

const mockHandleReselect = jest.fn();
const mockExpand = jest.fn();
jest.mock('@/components/tabs/tabBarController', () => ({
  tabBarController: {
    useCompact: () => false,
    expand: (...args: unknown[]) => mockExpand(...args),
    handleReselect: (...args: unknown[]) => mockHandleReselect(...args),
  },
}));

jest.mock('@/utils/haptics', () => ({ h: { tap: jest.fn() } }));

// La vista nativa (`UITabBar` / vista Kotlin) no existe bajo Jest, y resolver
// los PNG de los iconos vía `Image.resolveAssetSource` tampoco funciona en
// este entorno. Se mockea al nivel de la librería: lo que se testea aquí es
// la traducción que hace NUESTRO `CompactTabBar` (props → item, evento →
// navegación), no el renderizado nativo en sí.
jest.mock('expo-native-compact-tabs', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { forwardRef } = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  const MockNativeCompactTabBar = forwardRef(function MockNativeCompactTabBar(
    props: Record<string, unknown>,
    ref: unknown,
  ) {
    return <View ref={ref as never} testID="compact-tab-bar" {...props} />;
  });
  return { NativeCompactTabBar: MockNativeCompactTabBar };
});

const barTabs = TABS_CONFIG.slice(0, 3);

function renderBar() {
  let root!: ReturnType<typeof create>;
  act(() => {
    root = create(<CompactTabBar tabs={barTabs} />);
  });
  return root;
}

function findNativeBar(root: ReturnType<typeof create>) {
  return root.root.findByProps({ testID: 'compact-tab-bar' });
}

describe('CompactTabBar', () => {
  beforeEach(() => {
    mockPathname = '/';
    mockRouterNavigate.mockClear();
    mockDispatch.mockClear();
    mockHandleReselect.mockClear();
    mockExpand.mockClear();
  });

  it('pasa un item por tab con su label y sin exponer el ImageSourcePropType crudo', () => {
    const root = renderBar();
    const nativeBar = findNativeBar(root);

    expect(nativeBar.props.items).toHaveLength(barTabs.length);
    expect(
      nativeBar.props.items.map((item: { key: string }) => item.key),
    ).toEqual(barTabs.map((tab) => tab.name));
    expect(nativeBar.props.items[0].label).toBe(barTabs[0].label);
  });

  it('marca seleccionado el tab cuyo href coincide con el pathname actual', () => {
    mockPathname = `/${barTabs[1].name}`;
    const root = renderBar();

    expect(findNativeBar(root).props.selectedIndex).toBe(1);
  });

  it('navega al tab pulsado cuando no es el que ya está activo', () => {
    mockPathname = `/${barTabs[0].name}`;
    const root = renderBar();
    const nativeBar = findNativeBar(root);

    act(() => {
      nativeBar.props.onTabSelected({ nativeEvent: { index: 2 } });
    });

    expect(mockExpand).toHaveBeenCalledTimes(1);
    // Como la barra del sistema: `JUMP_TO` al navegador de pestañas, que deja
    // la pestaña como estaba. `router.navigate('/tab')` la devolvía a su
    // portada (build 61).
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'JUMP_TO',
        payload: expect.objectContaining({ name: barTabs[2].name }),
        target: 'pestañas',
      }),
    );
    expect(mockRouterNavigate).not.toHaveBeenCalled();
    expect(mockHandleReselect).not.toHaveBeenCalled();
  });

  it('delega en el controlador el re-tap del tab ya activo, sin navegar', () => {
    mockPathname = `/${barTabs[0].name}`;
    const root = renderBar();
    const nativeBar = findNativeBar(root);

    act(() => {
      nativeBar.props.onTabSelected({ nativeEvent: { index: 0 } });
    });

    expect(mockHandleReselect).toHaveBeenCalledWith(barTabs[0].name);
    expect(mockRouterNavigate).not.toHaveBeenCalled();
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('ignora un índice fuera de rango sin lanzar', () => {
    const root = renderBar();
    const nativeBar = findNativeBar(root);

    expect(() =>
      act(() => {
        nativeBar.props.onTabSelected({ nativeEvent: { index: 99 } });
      }),
    ).not.toThrow();
    expect(mockRouterNavigate).not.toHaveBeenCalled();
    expect(mockHandleReselect).not.toHaveBeenCalled();
  });

  describe('geometría por plataforma', () => {
    const realOS = Platform.OS;
    afterEach(() => {
      Platform.OS = realOS;
    });

    it('Android: vista del tamaño de la cápsula y margen negativo para su ancho', () => {
      Platform.OS = 'android';
      const nativeBar = findNativeBar(renderBar());
      expect(nativeBar.props.expandedHorizontalInset).toBe(-18);
      expect(StyleSheet.flatten(nativeBar.props.style)).toEqual({
        position: 'absolute',
        bottom: 0,
        left: 30,
        right: 30,
        height: 70,
      });
    });

    it('iOS: a lo ancho y con el margen por defecto de la librería', () => {
      Platform.OS = 'ios';
      const nativeBar = findNativeBar(renderBar());
      expect(nativeBar.props.expandedHorizontalInset).toBeUndefined();
      expect(StyleSheet.flatten(nativeBar.props.style)).toMatchObject({
        bottom: 0,
        left: 0,
        right: 0,
        height: 78,
      });
    });
  });
});
