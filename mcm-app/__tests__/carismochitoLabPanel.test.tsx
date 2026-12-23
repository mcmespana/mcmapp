/**
 * Panel de la caza en el Laboratorio Alpha (10/12/2026): «Completar la
 * colección» con la contraseña fija «coco» y «Empezar de cero» con un segundo
 * toque en el mismo botón (el `Alert` de antes no salía desde el `Modal`).
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { CarismochitoLabPanel } from '@/components/preview-channel/CarismochitoLabPanel';
import {
  CARISMOCHITO_VARIANTS,
  type CarismochitoCollection,
} from '@/utils/carismochitoCollection';

jest.mock('heroui-native', () => {
  const { Pressable } = jest.requireActual('react-native');
  const PressableFeedback = Object.assign(
    ({ isDisabled, ...p }: any) => <Pressable {...p} disabled={isDisabled} />,
    { Highlight: () => null },
  );
  return { PressableFeedback };
});
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/components/CarismochitoMascot', () => () => null);
jest.mock('@/contexts/CarismochitoContext', () => ({
  useCarismochito: () => ({ isActive: true }),
}));
jest.mock('@/contexts/PreviewChannelContext', () => ({
  usePreviewChannel: () => ({ closeSecretMenu: jest.fn() }),
}));
jest.mock('@/utils/haptics', () => ({
  h: new Proxy({}, { get: () => jest.fn() }),
}));

const mockHunt: {
  collection: CarismochitoCollection;
  resetCollection: jest.Mock;
  completeCollection: jest.Mock;
  summon: jest.Mock;
} = {
  collection: {},
  resetCollection: jest.fn(),
  completeCollection: jest.fn(),
  summon: jest.fn(),
};
jest.mock('@/contexts/CarismochitoHuntContext', () => ({
  useCarismochitoHunt: () => mockHunt,
}));

const all = () =>
  Object.fromEntries(
    CARISMOCHITO_VARIANTS.map((v) => [v.id, { count: 1, firstAt: 1 }]),
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockHunt.collection = { rojo: { count: 2, firstAt: 1 } };
});

describe('completar la colección', () => {
  it('solo con «coco»: lo demás no completa nada', async () => {
    await render(<CarismochitoLabPanel />);
    await fireEvent.press(screen.getByLabelText('Completar la colección'));
    const input = screen.getByLabelText(
      'Contraseña para completar la colección',
    );
    await fireEvent.changeText(input, 'coc');
    await fireEvent.changeText(input, 'cacao');
    expect(mockHunt.completeCollection).not.toHaveBeenCalled();
    await fireEvent.changeText(input, 'coco');
    expect(mockHunt.completeCollection).toHaveBeenCalledTimes(1);
    // Al acertar se cierra la caja y vuelve el botón.
    expect(
      screen.queryByLabelText('Contraseña para completar la colección'),
    ).toBeNull();
  });

  it('da igual mayúsculas y espacios', async () => {
    await render(<CarismochitoLabPanel />);
    await fireEvent.press(screen.getByLabelText('Completar la colección'));
    await fireEvent.changeText(
      screen.getByLabelText('Contraseña para completar la colección'),
      ' CoCo ',
    );
    expect(mockHunt.completeCollection).toHaveBeenCalledTimes(1);
  });

  it('con la colección ya completa, el botón está apagado', async () => {
    mockHunt.collection = all();
    await render(<CarismochitoLabPanel />);
    expect(screen.getByText(`19 de 19 encontrados · 19 capturas`)).toBeTruthy();
    expect(
      screen.getByLabelText('Completar la colección').props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });
});

describe('empezar de cero', () => {
  it('el primer toque solo pregunta; el segundo borra', async () => {
    await render(<CarismochitoLabPanel />);
    await fireEvent.press(screen.getByLabelText('Empezar de cero'));
    expect(mockHunt.resetCollection).not.toHaveBeenCalled();
    await fireEvent.press(
      screen.getByLabelText('¿Seguro? Toca otra vez para borrarla'),
    );
    expect(mockHunt.resetCollection).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Empezar de cero')).toBeTruthy();
  });

  it('si no se toca otra vez en 4 s, se desarma', async () => {
    jest.useFakeTimers();
    try {
      await render(<CarismochitoLabPanel />);
      await fireEvent.press(screen.getByLabelText('Empezar de cero'));
      await act(async () => {
        jest.advanceTimersByTime(4100);
      });
      await fireEvent.press(screen.getByLabelText('Empezar de cero'));
      expect(mockHunt.resetCollection).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('sin capturas no hay nada que borrar', async () => {
    mockHunt.collection = {};
    await render(<CarismochitoLabPanel />);
    expect(
      screen.getByLabelText('Empezar de cero').props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });
});
