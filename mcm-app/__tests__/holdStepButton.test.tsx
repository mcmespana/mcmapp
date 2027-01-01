/**
 * `HoldStepButton` (− / + de tono, cejilla y tamaño de letra).
 *
 * El fallo que vigila: con toques rápidos, `Pressable` retrasa el
 * `onPressOut` hasta 130 ms y lo CANCELA si llega otro toque antes. Llegan
 * varios `onPressIn` seguidos y un solo `onPressOut`. Si cada toque no para
 * el temporizador del anterior, queda uno suelto que nadie puede parar y el
 * valor cambia solo sin fin (recorría los 12 tonos).
 */
import React, { useState } from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { HoldStepButton, sheetPalette } from '@/components/song-sheet/sheetKit';

jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

/** Como la cejilla: cada paso sale del valor del último render. */
function Counter() {
  const [n, setN] = useState(0);
  return (
    <>
      <HoldStepButton
        palette={sheetPalette(false)}
        onStep={() => setN(n + 1)}
        accessibilityLabel="Subir"
      >
        <Text>+</Text>
      </HoldStepButton>
      <Text testID="valor">{n}</Text>
    </>
  );
}

function setup() {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<Counter />);
  });
  const button = () =>
    tree.root.findAll((x) => typeof x.props.onPressIn === 'function')[0];
  const fire = (name: 'onPressIn' | 'onPressOut') =>
    act(() => button().props[name]());
  const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
  const value = () =>
    tree.root.findAll((x) => x.props.testID === 'valor')[0].props.children;
  return { fire, wait, value };
}

describe('HoldStepButton', () => {
  it('tres toques rápidos son tres pasos y luego se queda quieto', () => {
    const { fire, wait, value } = setup();
    fire('onPressIn');
    wait(100);
    fire('onPressIn');
    wait(100);
    fire('onPressIn');
    wait(130);
    fire('onPressOut');
    expect(value()).toBe(3);
    wait(5000);
    expect(value()).toBe(3);
  });

  it('mantener pulsado avanza desde el valor de ahora y para al soltar', () => {
    const { fire, wait, value } = setup();
    fire('onPressIn');
    wait(380);
    wait(130);
    wait(130);
    expect(value()).toBe(3);
    fire('onPressOut');
    wait(5000);
    expect(value()).toBe(3);
  });
});
