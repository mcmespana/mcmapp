/**
 * El temporizador de oración de Contigo de punta a punta (`usePrayerTimer`),
 * con el audio, los avisos y la pantalla de bloqueo simulados.
 *
 * Qué se rompe para la persona si algo de aquí falla: reza con el móvil
 * bloqueado y al volver el rato no se apunta (o se apunta dos veces), el gong
 * suena a otra hora, o le llega «tu rato ha terminado» de un rato que ya cerró.
 *
 * El aviso de fin se comprueba por lo que QUEDA programado en el móvil
 * (`mockAviso`), no por cuántas veces se llamó a cada función.
 */
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  PRAYER_TIMER_PREFS_KEY,
  PRAYER_TIMER_SESSION_KEY,
} from '@/constants/contigoStorage';
import { usePrayerTimer } from '@/hooks/usePrayerTimer';
import type { DayRecord } from '@/hooks/useContigoHabits';

const MIN = 60_000;
/** Un miércoles cualquiera, a las 20:00. */
const T0 = new Date(2026, 10, 4, 20, 0, 0).getTime();
const HOY = '2026-11-04';

// ── El móvil de mentira ──

/** El aviso de fin que el sistema tiene programado ahora mismo. */
let mockAviso: { at: number; minutes: number } | null = null;
/** Campanas programadas en el reloj del audio (segundos desde ahora). */
let mockCampanas: { kind: string; inSeconds: number }[] = [];
let mockFondo: string | null = null;
let mockAudioCorre = true;
let mockAudioRetraso = 0;
let mockVolumen = 1;

jest.mock('@/services/prayerTimer/audio', () => ({
  createPrayerAudio: jest.fn(() =>
    Promise.resolve({
      preview: jest.fn(),
      schedule: (bells: { kind: string; inSeconds: number }[]) => {
        mockCampanas = bells;
        mockAudioRetraso = 0;
      },
      cancel: () => {
        mockCampanas = [];
      },
      isRunning: () => mockAudioCorre,
      lag: () => mockAudioRetraso,
      volume: () => mockVolumen,
      wake: jest.fn(),
      startAmbient: (id: string) => {
        mockFondo = id;
      },
      stopAmbient: () => {
        mockFondo = null;
      },
      close: jest.fn(),
    }),
  ),
}));
jest.mock('@/services/prayerTimer/notice', () => ({
  schedulePrayerEndNotice: jest.fn(async (at: number, minutes: number) => {
    mockAviso = { at, minutes };
  }),
  cancelPrayerEndNotice: jest.fn(async () => {
    mockAviso = null;
  }),
}));
jest.mock('@/services/liveActivity/prayerLive', () => ({
  startPrayerLive: jest.fn(),
  updatePrayerLive: jest.fn(),
  endPrayerLive: jest.fn(),
  listenPrayerLive: jest.fn(() => () => {}),
}));
jest.mock('@/utils/screenAwake', () => ({
  keepScreenAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/utils/prayerVibration', () => ({ vibrateBell: jest.fn() }));
jest.mock('expo-updates', () => ({ runtimeVersion: '2.7.0' }));

// Los hábitos de Contigo: un mapa que se comporta como el de verdad.
let mockRegistros: Record<string, Partial<DayRecord>> = {};
let mockApuntes = 0;
let mockHoy = '2026-11-04';
jest.mock('@/hooks/useContigoHabits', () => ({
  useContigoHabits: () => ({
    todayStr: mockHoy,
    getRecord: (d: string) => mockRegistros[d] ?? null,
    setPrayerDone: async (
      date: string,
      duration: string,
      emotion: string | null,
      minutes?: number,
      feelings?: readonly string[] | null,
    ) => {
      mockApuntes += 1;
      mockRegistros[date] = {
        ...mockRegistros[date],
        prayerDone: true,
        prayerDuration: duration as DayRecord['prayerDuration'],
        prayerDurationMinutes: minutes,
        prayerEmotion: (emotion ?? undefined) as DayRecord['prayerEmotion'],
        prayerFeelings: feelings ? [...feelings] : undefined,
      };
    },
  }),
}));

let cambiaEstado: (s: AppStateStatus) => void = () => {};

/** Deja correr las promesas pendientes sin mover el reloj. */
const asienta = () =>
  act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });

const monta = async () => {
  const r = await renderHook(() => usePrayerTimer());
  await asienta();
  return r;
};

/** Pasa el tiempo con la app viva (los tics corren). */
const pasa = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

/** Pasa el tiempo con la app DORMIDA: el reloj avanza, ningún tic corre. */
const duerme = (ms: number) => jest.setSystemTime(Date.now() + ms);

const app = (s: AppStateStatus) =>
  act(async () => {
    cambiaEstado(s);
  });

type Montado = Awaited<ReturnType<typeof monta>>;
const empieza = async (
  r: Montado,
  c: Parameters<Montado['result']['current']['setConfig']>[0],
) => {
  await act(async () => r.result.current.setConfig(c));
  await act(async () => {
    await r.result.current.start();
  });
};

const guardada = async () =>
  JSON.parse(
    (await AsyncStorage.getItem(PRAYER_TIMER_SESSION_KEY)) ?? 'null',
  ) as { pausedAt: number | null } | null;

beforeEach(async () => {
  jest.useFakeTimers({ now: T0 });
  mockAviso = null;
  mockCampanas = [];
  mockFondo = null;
  mockAudioCorre = true;
  mockAudioRetraso = 0;
  mockVolumen = 1;
  mockRegistros = {};
  mockApuntes = 0;
  mockHoy = HOY;
  await AsyncStorage.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, cb) => {
    cambiaEstado = cb as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('un rato entero con la app delante', () => {
  it('al acabar apunta los minutos en el día y no deja nada a medias', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 10 });
    expect(mockCampanas.at(-1)).toMatchObject({ kind: 'end', inSeconds: 310 });

    await pasa(5 * MIN); // aún quedan los 10 s de la preparación
    expect(r.result.current.result).toBeNull();
    await pasa(10_000);

    expect(r.result.current.result).toMatchObject({
      date: HOY,
      minutes: 5,
      completed: true,
    });
    expect(mockRegistros[HOY].prayerDurationMinutes).toBe(5);
    expect(r.result.current.session).toBeNull();
    expect(await guardada()).toBeNull();

    // Y por mucho que siga abierta la pantalla, no se vuelve a apuntar.
    await pasa(2 * MIN);
    expect(mockApuntes).toBe(1);
  });

  it('se suma a lo ya rezado hoy y no borra lo que se sintió', async () => {
    mockRegistros[HOY] = {
      prayerDone: true,
      prayerDurationMinutes: 10,
      prayerEmotion: 'joy' as DayRecord['prayerEmotion'],
      prayerFeelings: ['agradecido'],
    };
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await pasa(5 * MIN);

    expect(r.result.current.result).toMatchObject({
      minutes: 5,
      totalToday: 15,
    });
    expect(mockRegistros[HOY]).toMatchObject({
      prayerDurationMinutes: 15,
      prayerEmotion: 'joy',
      prayerFeelings: ['agradecido'],
    });
  });

  it('un rato que cruza la medianoche cuenta para el día en que se empezó', async () => {
    jest.setSystemTime(new Date(2026, 10, 4, 23, 58));
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    mockHoy = '2026-11-05';
    await pasa(5 * MIN);
    expect(mockRegistros[HOY]?.prayerDurationMinutes).toBe(5);
    expect(mockRegistros['2026-11-05']).toBeUndefined();
  });
});

describe('cortar, salir y pausar', () => {
  it('terminar antes apunta solo lo rezado, sin la preparación', async () => {
    const r = await monta();
    await empieza(r, { minutes: 20, prepSeconds: 30 });
    await pasa(30_000 + 7 * MIN);
    await act(async () => r.result.current.finish());
    expect(r.result.current.result).toMatchObject({
      minutes: 7,
      completed: false,
    });
    expect(mockRegistros[HOY].prayerDurationMinutes).toBe(7);
    // Quien corta el rato no quiere oír el gong 13 minutos después.
    expect(mockCampanas).toEqual([]);
  });

  it('un rato de nada no marca el día como rezado', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await pasa(20_000);
    await act(async () => r.result.current.finish());
    expect(mockApuntes).toBe(0);
    expect(r.result.current.result?.minutes).toBe(0);
  });

  it('salir sin apuntar: ni minutos, ni campanas, ni fondo, ni rato guardado', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0, ambient: 'naturaleza' });
    expect(mockFondo).toBe('naturaleza');
    await pasa(2 * MIN);
    await act(async () => r.result.current.discard());
    expect(mockCampanas).toEqual([]);
    expect(mockFondo).toBeNull();
    expect(await guardada()).toBeNull();
    await pasa(10 * MIN);
    expect(mockApuntes).toBe(0);
    expect(r.result.current.result).toBeNull();
  });

  it('en pausa no corre el tiempo ni suena nada; al seguir, el final se mueve', async () => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 0 });
    await pasa(4 * MIN);
    await act(async () => r.result.current.pause());
    expect(mockCampanas).toEqual([]);
    expect((await guardada())?.pausedAt).toBe(T0 + 4 * MIN);

    await pasa(30 * MIN);
    expect(r.result.current.result).toBeNull();
    expect(r.result.current.view?.remainingMs).toBe(6 * MIN);

    await act(async () => r.result.current.resume());
    expect(mockCampanas.at(-1)).toMatchObject({ kind: 'end', inSeconds: 360 });
    await pasa(6 * MIN);
    expect(mockRegistros[HOY].prayerDurationMinutes).toBe(10);
  });

  it('«+1′» mueve la campana final y no cambia la duración de la próxima vez', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await pasa(4 * MIN);
    await act(async () => r.result.current.addMinute());
    expect(mockCampanas).toEqual([
      expect.objectContaining({ kind: 'end', inSeconds: 120 }),
    ]);
    await pasa(1 * MIN);
    expect(r.result.current.result).toBeNull();
    await pasa(1 * MIN);
    expect(mockRegistros[HOY].prayerDurationMinutes).toBe(6);
    expect(r.result.current.config.minutes).toBe(5);
  });
});

describe('móvil bloqueado o app en el fondo', () => {
  it('programa el aviso para el instante exacto de la campana final', async () => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 30 });
    await pasa(3 * MIN);
    await app('background');
    expect(mockAviso).toEqual({ at: T0 + 30_000 + 10 * MIN, minutes: 10 });
  });

  it('el aviso cuenta las pausas y el minuto añadido', async () => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 0 });
    await pasa(2 * MIN);
    await act(async () => r.result.current.pause());
    await pasa(5 * MIN);
    await act(async () => r.result.current.resume());
    await act(async () => r.result.current.addMinute());
    await app('background');
    expect(mockAviso?.at).toBe(T0 + 16 * MIN);
  });

  it('volver a mitad quita el aviso y reprograma solo las campanas que faltan', async () => {
    const r = await monta();
    await empieza(r, { minutes: 20, prepSeconds: 0, intervalMinutes: 5 });
    await app('background');
    duerme(12 * MIN);
    await app('active');
    await asienta();
    expect(mockAviso).toBeNull();
    expect(mockCampanas.map((b) => [b.kind, b.inSeconds])).toEqual([
      ['interval', 180],
      ['end', 480],
    ]);
    expect(r.result.current.view?.remainingMs).toBe(8 * MIN);
  });

  it('si el rato acabó con la app dormida, al volver se apunta entero y UNA vez', async () => {
    const r = await monta();
    await empieza(r, { minutes: 15, prepSeconds: 10 });
    await app('background');
    duerme(45 * MIN);
    await app('active');
    await pasa(1000);
    expect(r.result.current.result).toMatchObject({
      minutes: 15,
      completed: true,
    });
    expect(mockApuntes).toBe(1);
    expect(mockRegistros[HOY].prayerDurationMinutes).toBe(15);
    expect(mockAviso).toBeNull();
  });

  it('irse al fondo en pausa no programa ningún «ha terminado»', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await pasa(1 * MIN);
    await act(async () => r.result.current.pause());
    await app('background');
    expect(mockAviso).toBeNull();
  });

  it('con el audio vivo en el fondo, quita el aviso justo antes: un solo gong', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await app('background');
    await pasa(5 * MIN - 5000);
    expect(mockAviso).not.toBeNull();
    await pasa(3000);
    expect(mockAviso).toBeNull();
    expect(mockCampanas.some((b) => b.kind === 'end')).toBe(true);
  });

  it('si otra app le quitó el audio, el aviso se queda: es lo único que sonará', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await app('background');
    mockAudioCorre = false;
    await pasa(5 * MIN - 1000);
    expect(mockAviso?.at).toBe(T0 + 5 * MIN);
  });

  it('sin audio, llegar al final con la app viva no mata el aviso antes de que salga', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await app('background');
    mockAudioCorre = false;
    await pasa(5 * MIN + 1000);
    expect(r.result.current.result).toMatchObject({ completed: true });
    expect(mockAviso?.at).toBe(T0 + 5 * MIN);
  });

  it('si la campana falla con el aviso ya quitado, el aviso se da en el momento', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await app('background');
    await pasa(5 * MIN - 2000);
    expect(mockAviso).toBeNull();
    mockAudioCorre = false; // entra una llamada a dos segundos del final
    await pasa(2000);
    expect(mockAviso?.at).toBe(T0 + 5 * MIN);
  });

  it('con el volumen del móvil a cero el aviso se queda, y se dice en pantalla', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await pasa(1000);
    expect(r.result.current.lowVolume).toBe(false);
    mockVolumen = 0;
    await pasa(1000);
    expect(r.result.current.lowVolume).toBe(true);
    await app('background');
    await pasa(5 * MIN);
    expect(mockAviso?.at).toBe(T0 + 5 * MIN);
    expect(r.result.current.lowVolume).toBe(false);
  });

  it('en «solo vibración» el aviso también se queda (el audio no va a sonar)', async () => {
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0, sound: 'vibracion' });
    await app('background');
    await pasa(5 * MIN - 1000);
    expect(mockAviso).not.toBeNull();
  });

  it('si el audio se quedó atrás, las campanas se reprograman a su hora', async () => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 0 });
    await pasa(6 * MIN);
    mockAudioRetraso = 90; // una llamada lo tuvo parado
    await pasa(250);
    await asienta();
    expect(mockCampanas).toEqual([
      expect.objectContaining({ kind: 'end', inSeconds: 4 * 60 - 0.25 }),
    ]);
  });
});

describe('la app se cierra a mitad del rato', () => {
  const cierraA = async (ms: number, c = {}) => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 0, ...c });
    await pasa(ms);
    await r.unmount();
    mockCampanas = [];
  };

  it('al abrirla sigue por donde iba, con las campanas que faltan', async () => {
    await cierraA(3 * MIN);
    duerme(2 * MIN);
    const r = await monta();
    expect(r.result.current.view).toMatchObject({
      phase: 'praying',
      remainingMs: 5 * MIN,
    });
    expect(mockCampanas).toEqual([
      expect.objectContaining({ kind: 'end', inSeconds: 300 }),
    ]);
    await pasa(5 * MIN);
    expect(mockRegistros[HOY].prayerDurationMinutes).toBe(10);
  });

  it('si ya había terminado, se apunta al abrir y no vuelve a salir', async () => {
    await cierraA(3 * MIN);
    duerme(60 * MIN);
    const r = await monta();
    await pasa(500);
    expect(r.result.current.result).toMatchObject({ minutes: 10 });
    await r.unmount();

    const otra = await monta();
    await pasa(500);
    expect(otra.result.current.session).toBeNull();
    expect(mockApuntes).toBe(1);
  });

  it('un rato en pausa vuelve en pausa y en silencio', async () => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 0 });
    await pasa(4 * MIN);
    await act(async () => r.result.current.pause());
    await r.unmount();
    duerme(20 * MIN);
    const otra = await monta();
    await pasa(MIN);
    expect(otra.result.current.view).toMatchObject({
      paused: true,
      remainingMs: 6 * MIN,
    });
    expect(mockCampanas).toEqual([]);
  });

  it('una pausa olvidada durante horas no resucita', async () => {
    const r = await monta();
    await empieza(r, { minutes: 10, prepSeconds: 0 });
    await act(async () => r.result.current.pause());
    await r.unmount();
    duerme(4 * 60 * MIN);
    const otra = await monta();
    expect(otra.result.current.session).toBeNull();
    expect(await guardada()).toBeNull();
  });
});

describe('preferencias', () => {
  it('se recuerdan de un rato a otro', async () => {
    const r = await monta();
    await act(async () =>
      r.result.current.setConfig({ minutes: 25, sound: 'vibracion' }),
    );
    await r.unmount();
    const otra = await monta();
    expect(otra.result.current.config).toMatchObject({
      minutes: 25,
      sound: 'vibracion',
    });
  });

  it('unas preferencias rotas en el disco no dejan la pantalla cargando', async () => {
    await AsyncStorage.setItem(PRAYER_TIMER_PREFS_KEY, '{roto');
    const r = await monta();
    expect(r.result.current.loaded).toBe(true);
    await empieza(r, { minutes: 1, prepSeconds: 0 });
    await pasa(MIN);
    expect(mockApuntes).toBe(1);
  });
});

describe('lo que se lleva del rato', () => {
  it('las palabras se guardan sin tocar los minutos del día', async () => {
    mockRegistros[HOY] = { prayerDone: true, prayerDurationMinutes: 10 };
    const r = await monta();
    await empieza(r, { minutes: 5, prepSeconds: 0 });
    await pasa(5 * MIN);
    await act(async () => {
      await r.result.current.setFeelings(['paz']);
    });
    expect(mockRegistros[HOY]).toMatchObject({
      prayerDurationMinutes: 15,
      prayerFeelings: ['paz'],
    });
  });
});
