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

import ChoirSessionBanner from '@/components/playlist/ChoirSessionBanner';

jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));
jest.mock('@/components/playlist/ShareQrModal', () => () => null);
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
let mockMode: 'off' | 'master' | 'slave' = 'master';
jest.mock('@/contexts/ChoirSessionContext', () => ({
  useChoirSession: () => ({
    mode: mockMode,
    code: 'coro-prueba',
    session: { current: { transpose: 0 } },
    overrideTranspose: null,
    setOverrideTranspose: jest.fn(),
    leave: jest.fn(),
  }),
}));

async function render(el: React.ReactElement) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(el);
  });
  return tree;
}

/** La caja del banner: la primera View con fondo (el azul del coro). */
function bannerBox(tree: ReactTestRenderer) {
  return tree.root.findAll(
    (n) =>
      n.type === View &&
      !!StyleSheet.flatten(n.props.style)?.backgroundColor &&
      n.props.style !== undefined,
  )[0];
}

beforeEach(() => {
  mockMode = 'master';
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
