/**
 * `SliderInput` (la edad de las encuestas): sin tocar no hay valor, los
 * botones − / + afinan de uno en uno sin salirse del rango, y las acciones de
 * accesibilidad «adjustable» hacen lo mismo. El arrastre es gesto nativo.
 */
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import SliderInput from '@/components/evaluation/SliderInput';
import { Colors } from '@/constants/colors';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const setup = async (value: number | null) => {
  const onChange = jest.fn();
  const screen = await render(
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <HeroUINativeProvider>
          <SliderInput
            min={12}
            max={60}
            unit="años"
            value={value}
            onChange={onChange}
            accent="#F07C2B"
            theme={Colors.light}
          />
        </HeroUINativeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
  return { screen, onChange };
};

describe('SliderInput', () => {
  it('sin valor invita a deslizar', async () => {
    const { screen } = await setup(null);
    expect(screen.getByText('Desliza para elegir')).toBeTruthy();
  });

  it('con valor enseña la cifra y la unidad', async () => {
    const { screen } = await setup(17);
    expect(screen.getAllByText('17').length).toBeGreaterThan(0);
    expect(screen.getByText('años')).toBeTruthy();
  });

  it('+ y − mueven de uno en uno', async () => {
    const { screen, onChange } = await setup(17);
    await fireEvent.press(screen.getByLabelText('Uno más'));
    expect(onChange).toHaveBeenLastCalledWith(18);
    await fireEvent.press(screen.getByLabelText('Uno menos'));
    expect(onChange).toHaveBeenLastCalledWith(16);
  });

  it('el primer toque a − / + sin valor elige el centro', async () => {
    const { screen, onChange } = await setup(null);
    await fireEvent.press(screen.getByLabelText('Uno más'));
    expect(onChange).toHaveBeenLastCalledWith(36);
  });

  it('acciones de accesibilidad', async () => {
    const { screen, onChange } = await setup(60);
    const slider = screen.getByLabelText('Elige tus años');
    await fireEvent(slider, 'accessibilityAction', {
      nativeEvent: { actionName: 'decrement' },
    });
    expect(onChange).toHaveBeenLastCalledWith(59);
  });
});
