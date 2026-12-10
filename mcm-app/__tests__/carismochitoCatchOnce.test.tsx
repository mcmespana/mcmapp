/**
 * Al atrapar un Carismochito, la viñeta de la captura (y su estrella) sale UNA
 * vez. Se montaba dos: al acabar el salto la asomada desaparece y, si el aviso
 * cambiaba de sitio en el árbol, React lo volvía a montar (arreglado el
 * 10/12/2026 en `SidePeekMascot`, «una sola forma de árbol»).
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

const mockMounts = { card: 0, pow: 0 };
jest.mock('@/components/CarismochitoCatchCard', () => {
  const { useEffect: useEff } = jest.requireActual('react');
  return {
    CatchCard: () => {
      useEff(() => {
        mockMounts.card += 1;
      }, []);
      return null;
    },
    CatchPow: () => {
      useEff(() => {
        mockMounts.pow += 1;
      }, []);
      return null;
    },
  };
});
jest.mock('heroui-native', () => {
  const { Pressable } = jest.requireActual('react-native');
  const PressableFeedback = Object.assign((p: any) => <Pressable {...p} />, {
    Highlight: () => null,
  });
  return { PressableFeedback };
});
jest.mock('@/components/CarismochitoMascot', () => () => null);
// Las chispas se acaban solas al segundo, como las de verdad.
jest.mock('@/components/CarismochitoFx', () => {
  const { useEffect: useEff } = jest.requireActual('react');
  return {
    CarismoBurst: ({ onDone }: { onDone: () => void }) => {
      useEff(() => {
        const t = setTimeout(onDone, 1000);
        return () => clearTimeout(t);
      }, [onDone]);
      return null;
    },
  };
});
jest.mock('@/components/CarismochitoDialogs', () => ({
  CarismochitoOnboarding: () => null,
  CarismochitoExitConfirm: () => null,
  CarismochitoIconAsk: () => null,
}));
jest.mock('@/hooks/useShakeDetector', () => ({ useShakeDetector: () => {} }));
jest.mock('@/utils/haptics', () => ({
  h: new Proxy({}, { get: () => jest.fn() }),
}));
jest.mock('@/contexts/CarismochitoContext', () => ({
  useCarismochito: () => ({
    state: 'active',
    freshlyActivated: false,
    countdown: 0,
    countdownSeconds: 0,
    chargeCount: 0,
    shakesNeeded: 5,
    toggleByShake: () => {},
    cancelCountdown: () => {},
    onboardingVisible: false,
    openOnboarding: () => {},
    dismissOnboarding: () => {},
    requestExit: () => {},
    exitConfirmVisible: false,
    confirmExit: () => {},
    cancelExit: () => {},
    iconAskVisible: false,
    chooseAppIcon: () => {},
    openIconAsk: () => {},
    appIconOn: false,
    canChangeIcon: false,
  }),
}));
const mockCatch = jest.fn((id: string) => ({
  variant: { id, name: id, rarity: 'comun', weight: 1, hint: '' },
  count: 1,
  isNew: true,
}));
jest.mock('@/contexts/CarismochitoHuntContext', () => ({
  useCarismochitoHunt: () => ({
    huntEnabled: true,
    suppressed: false,
    summonToken: 1,
    catchCarismochito: mockCatch,
  }),
}));

// eslint-disable-next-line import/first
import CarismochitoOverlay from '@/components/CarismochitoOverlay';

const Probe = () => <CarismochitoOverlay />;

describe('captura de un Carismochito', () => {
  beforeEach(() => {
    // Las chispas y la viñeta llevan de `key` el mismo `Date.now()` y React
    // avisa de claves repetidas entre hermanos. Pendiente de arreglar (avisado
    // el 10/12/2026); aquí solo se calla ese aviso, no los demás.
    const realError = console.error;
    jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      if (String(args[0]).includes('two children with the same key')) return;
      realError(...args);
    });
    jest.useFakeTimers();
    mockMounts.card = 0;
    mockMounts.pow = 0;
    mockCatch.mockClear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('la viñeta y la estrella salen una sola vez, también al acabar el salto', async () => {
    await render(<Probe />);
    // «Que aparezca ya» (summonToken) lo asoma al montar.
    const mascot = await screen.findByLabelText(
      '¡Un Carismochito! Tócalo para atraparlo',
    );
    await fireEvent.press(mascot);
    expect(mockCatch).toHaveBeenCalledTimes(1);
    // Que acabe la animación de captura: la asomada se va del árbol.
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(
      screen.queryByLabelText('¡Un Carismochito! Tócalo para atraparlo'),
    ).toBeNull();
    expect(mockMounts.card).toBe(1);
    expect(mockMounts.pow).toBe(1);
  });

  it('un segundo toque mientras salta no cuenta otra captura', async () => {
    await render(<Probe />);
    const mascot = await screen.findByLabelText(
      '¡Un Carismochito! Tócalo para atraparlo',
    );
    await fireEvent.press(mascot);
    await fireEvent.press(mascot);
    expect(mockCatch).toHaveBeenCalledTimes(1);
  });
});
