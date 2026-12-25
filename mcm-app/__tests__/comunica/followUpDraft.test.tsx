/**
 * Escribir un seguimiento con la hoja abierta: si mientras se escribe falla la
 * relectura (volver a la app sin cobertura), lo escrito sigue ahí.
 */
/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';

jest.mock('@expo/vector-icons', () => {
  const stub = () => null;
  return { MaterialIcons: stub, Ionicons: stub };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('@/hooks/useColorScheme', () => ({ useColorScheme: () => 'light' }));
jest.mock('@/components/BottomSheet', () => {
  const { ScrollView } = require('react-native');
  return {
    __esModule: true,
    default: (p: { visible: boolean; children: React.ReactNode }) =>
      p.visible ? p.children : null,
    SheetScrollView: ScrollView,
  };
});
jest.mock('@/components/comunica/comun/DateTimeField', () => () => null);
let mockQuery: { data?: unknown; error: unknown };
const mockCreate = jest.fn().mockResolvedValue('c1');
const mockMeeting = jest.fn();
jest.mock('@/hooks/comunica/coordination', () => ({
  useFollowUps: () => mockQuery,
  useCoordinationWrites: () => ({
    createFollowUp: mockCreate,
    createMeeting: mockMeeting,
  }),
}));
jest.mock('@/hooks/comunica/useOutbox', () => ({
  useOutbox: () => ({ pending: [], outbox: null }),
}));

import FollowUps from '@/components/comunica/coordinacion/FollowUps';
import NewMeetingSheet from '@/components/comunica/coordinacion/NewMeetingSheet';

const METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const ui = () => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <HeroUINativeProvider>
      <FollowUps monitorId="m1" only={['incident']} />
    </HeroUINativeProvider>
  </SafeAreaProvider>
);
const field = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    (n) =>
      n.props.accessibilityLabel === 'Qué pasó' &&
      typeof n.props.onChangeText === 'function',
  )[0];
const plain = (n: unknown): string =>
  typeof n === 'string'
    ? n
    : ((n as { children?: unknown[] }).children ?? []).map(plain).join('');
const press = async (tree: ReactTestRenderer, text: string) => {
  const b = tree.root.findAll(
    (n) => typeof n.props.onPress === 'function' && plain(n) === text,
  )[0]!;
  await act(async () => {
    b.props.onPress();
  });
};

it('un fallo al releer no se lleva lo que se está escribiendo', async () => {
  const data = { items: [], readable: ['incident'], writable: ['incident'] };
  mockQuery = { data, error: null };
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(ui());
  });
  await press(tree, 'Escribir un seguimiento');
  await act(async () => {
    field(tree)!.props.onChangeText('Una nota larga');
  });
  // Vuelve a la app sin cobertura: la relectura falla, con lo de antes en memoria.
  mockQuery = { data, error: new Error('sin red') };
  await act(async () => {
    tree.update(ui());
  });
  expect(field(tree)?.props.value).toBe('Una nota larga');
  await press(tree, 'Guardar el seguimiento');
  expect(mockCreate).toHaveBeenCalledWith(
    'm1',
    expect.objectContaining({ type: 'incident', text: 'Una nota larga' }),
  );
  await act(async () => tree.unmount());
});

describe('dos toques seguidos en guardar, con el móvil aún escribiendo', () => {
  /** Los dos toques llegan antes de que acabe de guardarse el primero. */
  const pressTwice = async (
    tree: ReactTestRenderer,
    text: string,
    save: jest.Mock,
  ) => {
    let done: (id: string) => void = () => {};
    save.mockReset();
    save.mockImplementation(() => new Promise((r) => (done = r)));
    await press(tree, text);
    await press(tree, text);
    await act(async () => done('c1'));
  };

  it('dejan un seguimiento, no dos', async () => {
    const data = { items: [], readable: ['incident'], writable: ['incident'] };
    mockQuery = { data, error: null };
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(ui());
    });
    await press(tree, 'Escribir un seguimiento');
    await act(async () => {
      field(tree)!.props.onChangeText('Una nota');
    });
    await pressTwice(tree, 'Guardar el seguimiento', mockCreate);
    expect(mockCreate).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });

  it('crean una reunión, no dos', async () => {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <SafeAreaProvider initialMetrics={METRICS}>
          <HeroUINativeProvider>
            <NewMeetingSheet visible onClose={() => {}} />
          </HeroUINativeProvider>
        </SafeAreaProvider>,
      );
    });
    const name = tree.root.findAll(
      (n) =>
        n.props.accessibilityLabel === 'Nombre' &&
        typeof n.props.onChangeText === 'function',
    )[0]!;
    await act(async () => {
      name.props.onChangeText('Reunión de equipo');
    });
    await pressTwice(tree, 'Crear la reunión', mockMeeting);
    expect(mockMeeting).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });
});
