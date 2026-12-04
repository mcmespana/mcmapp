/**
 * Banner del modo Coro. En iOS la cabecera del cantoral es TRANSPARENTE y la
 * letra empieza en y=0: metido en el flujo arriba del todo, el banner se
 * pintaba encima de la hora y la batería (y empujaba la letra, dejando un
 * hueco en blanco). Aquí se fija que el banner flotante se coloca donde se le
 * dice, que avisa de su alto y que la pantalla de la letra lo usa así.
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { StyleSheet, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import ChoirSessionBanner, {
  choirBannerName,
} from '@/components/playlist/ChoirSessionBanner';
import { confirmAsync } from '@/utils/confirmDialog';

jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));
jest.mock('heroui-native', () => {
  const { Pressable } = jest.requireActual('react-native');
  return { PressableFeedback: Pressable };
});
jest.mock('@/utils/confirmDialog', () => ({
  confirmAsync: jest.fn(() => Promise.resolve(false)),
}));
let mockMode: 'off' | 'master' | 'slave' = 'master';
const mockLeave = jest.fn();
jest.mock('@/contexts/ChoirSessionContext', () => ({
  useChoirSession: () => ({
    mode: mockMode,
    code: 'coro-prueba-1a2b',
    session: {
      choirName: 'Coro Consolación Castellón',
      master: { name: 'Juan' },
      current: { transpose: 0 },
    },
    overrideTranspose: null,
    setOverrideTranspose: jest.fn(),
    leave: mockLeave,
  }),
}));

async function render(el: React.ReactElement) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(el);
  });
  return tree;
}

function bannerBox(tree: ReactTestRenderer) {
  return tree.root.find(
    (n) => n.type === View && n.props.testID === 'choir-session-banner',
  );
}

const texts = (tree: ReactTestRenderer) =>
  tree.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

beforeEach(() => {
  mockMode = 'master';
  jest.clearAllMocks();
});

it('flotando, se coloca bajo la cabecera (topOffset), no en y=0', async () => {
  const tree = await render(<ChoirSessionBanner floating topOffset={103} />);
  const style = StyleSheet.flatten(bannerBox(tree).props.style);
  expect(style.position).toBe('absolute');
  expect(style.top).toBe(103);
});

it('avisa de su alto para que la letra le deje hueco', async () => {
  const onHeight = jest.fn();
  const tree = await render(
    <ChoirSessionBanner floating topOffset={0} onHeightChange={onHeight} />,
  );
  await act(async () => {
    bannerBox(tree).props.onLayout({
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 52 } },
    });
  });
  expect(onHeight).toHaveBeenCalledWith(52);
});

it('enseña el NOMBRE del coro, no su id con sufijo', async () => {
  const tree = await render(<ChoirSessionBanner />);
  const all = texts(tree).join(' | ');
  expect(all).toContain('Dirigiendo');
  expect(all).toContain('Coro Consolación Castellón · Tono original');
  expect(all).not.toContain('coro-prueba-1a2b');
});

it('quien sigue ve a quién sigue', async () => {
  mockMode = 'slave';
  const tree = await render(<ChoirSessionBanner />);
  expect(texts(tree)).toContain('Siguiendo a Juan');
});

it('quien dirige confirma antes de cerrar el coro para todos', async () => {
  const tree = await render(<ChoirSessionBanner />);
  const close = tree.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityLabel === 'Cerrar el coro en vivo',
  );
  await act(async () => {
    await close.props.onPress();
  });
  expect(confirmAsync).toHaveBeenCalled();
  expect(mockLeave).not.toHaveBeenCalled();
});

it('quien sigue sale sin preguntar (puede volver a entrar desde su coro)', async () => {
  mockMode = 'slave';
  const tree = await render(<ChoirSessionBanner />);
  const close = tree.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityLabel === 'Dejar de seguir al coro',
  );
  await act(async () => {
    await close.props.onPress();
  });
  expect(confirmAsync).not.toHaveBeenCalled();
  expect(mockLeave).toHaveBeenCalled();
});

it('nombre de una sesión suelta por código', () => {
  expect(choirBannerName(undefined, '1234')).toBe('Código 1234');
  expect(choirBannerName('  ', 'algo-raro-1a2b')).toBe('Coro en vivo');
});

it('sin coro no pinta nada', async () => {
  mockMode = 'off';
  const tree = await render(<ChoirSessionBanner />);
  expect(tree.toJSON()).toBeNull();
});

it('la pantalla de la letra lo hace flotar bajo la cabecera y suma su alto', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'app', 'screens', 'SongDetailScreen.tsx'),
    'utf8',
  );
  expect(src).toMatch(/topOffset=\{headerInset\}/);
  expect(src).toMatch(/onHeightChange=\{setChoirBannerHeight\}/);
  expect(src).toMatch(/topInset=\{songTopInset\}/);
});
