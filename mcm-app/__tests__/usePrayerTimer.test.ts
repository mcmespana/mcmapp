/**
 * `usePrayerTimer`: el pegamento entre el rato, el audio y el aviso de fin.
 * La lógica del tiempo está en `prayerTimer.test.ts`; aquí, lo que pasa con el
 * móvil bloqueado, cuando el rato se maneja desde la pantalla de bloqueo.
 */
import { AppState } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePrayerTimer } from '@/hooks/usePrayerTimer';
import {
  cancelPrayerEndNotice,
  schedulePrayerEndNotice,
} from '@/services/prayerTimer/notice';
import { listenPrayerLive } from '@/services/liveActivity/prayerLive';

jest.mock('@/hooks/useContigoHabits', () => ({
  useContigoHabits: () => ({
    todayStr: '2026-12-25',
    getRecord: () => null,
    setPrayerDone: jest.fn(() => Promise.resolve()),
  }),
}));
jest.mock('@/services/prayerTimer/audio', () => ({
  createPrayerAudio: jest.fn(() => Promise.reject(new Error('sin audio'))),
}));
jest.mock('@/services/prayerTimer/notice', () => ({
  schedulePrayerEndNotice: jest.fn(() => Promise.resolve()),
  cancelPrayerEndNotice: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/services/liveActivity/prayerLive', () => ({
  startPrayerLive: jest.fn(),
  updatePrayerLive: jest.fn(),
  endPrayerLive: jest.fn(),
  listenPrayerLive: jest.fn(() => () => {}),
}));
jest.mock('@/utils/screenAwake', () => ({ keepScreenAwake: jest.fn() }));

const programar = schedulePrayerEndNotice as jest.Mock;
const cancelar = cancelPrayerEndNotice as jest.Mock;

let oyentes: ((s: string) => void)[] = [];
let estadoOriginal: PropertyDescriptor | undefined;

/** Cambia el estado de la app como lo haría el sistema. */
function irA(estado: 'active' | 'background') {
  Object.defineProperty(AppState, 'currentState', {
    configurable: true,
    value: estado,
  });
  oyentes.forEach((fn) => fn(estado));
}

/** Los botones de la pantalla de bloqueo, tal como los registra el hook. */
const bloqueo = () => {
  const calls = (listenPrayerLive as jest.Mock).mock.calls;
  return calls[calls.length - 1][0] as {
    onPause: () => void;
    onResume: () => void;
  };
};

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  oyentes = [];
  estadoOriginal = Object.getOwnPropertyDescriptor(AppState, 'currentState');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, fn) => {
    oyentes.push(fn as (s: string) => void);
    return {
      remove: () => {
        oyentes = oyentes.filter((o) => o !== fn);
      },
    } as never;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  if (estadoOriginal)
    Object.defineProperty(AppState, 'currentState', estadoOriginal);
});

describe('pausar desde la pantalla de bloqueo', () => {
  async function ratoEnElFondo() {
    const { result } = await renderHook(() => usePrayerTimer());
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(async () => {
      await result.current.start();
    });
    await act(async () => irA('background'));
    expect(programar).toHaveBeenCalledTimes(1);
    cancelar.mockClear();
    return result;
  }

  it('en pausa no llega el aviso de que el rato ha terminado', async () => {
    const result = await ratoEnElFondo();
    await act(async () => bloqueo().onPause());
    expect(result.current.session?.pausedAt).not.toBeNull();
    expect(cancelar).toHaveBeenCalledTimes(1);
  });

  it('al seguir, el aviso se vuelve a poner para la hora nueva', async () => {
    await ratoEnElFondo();
    const antes = programar.mock.calls[0][0] as number;
    await act(async () => bloqueo().onPause());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    await act(async () => bloqueo().onResume());
    expect(programar).toHaveBeenCalledTimes(2);
    expect(programar.mock.calls[1][0]).toBeGreaterThanOrEqual(antes + 50);
  });

  it('con la app delante, pausar y seguir no programa ningún aviso', async () => {
    const { result } = await renderHook(() => usePrayerTimer());
    await waitFor(() => expect(result.current.loaded).toBe(true));
    await act(async () => irA('active'));
    await act(async () => {
      await result.current.start();
    });
    await act(async () => result.current.pause());
    await act(async () => result.current.resume());
    expect(programar).not.toHaveBeenCalled();
  });
});
