/**
 * Los recordatorios de Contigo tal como se tocan desde su pantalla
 * (`hooks/useContigoReminders.ts`), con el sistema de avisos simulado: lo que
 * queda PROGRAMADO en el móvil después de cada cambio. Si esto falla, suena un
 * aviso que se había quitado, o no suena el que se puso.
 *
 * Al final, el cambio de hora: el móvil está en Madrid y el aviso de las ocho
 * sigue siendo a las ocho del reloj.
 */
import { runInThisContext } from 'node:vm';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, type AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { CONTIGO_REMINDERS_KEY } from '@/constants/contigoStorage';
import { useContigoReminders } from '@/hooks/useContigoReminders';
import {
  ALL_DAYS,
  CUSTOM_TEXT,
  MAX_TIMES,
  defaultReminderConfig,
  planReminders,
  slotDays,
  type HabitReminder,
} from '@/utils/contigoReminders';

const mockScheduled = new Map<string, { date: Date; body: string }>();

jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: jest.fn(
    async (n: {
      identifier: string;
      content: { body: string };
      trigger: { date: Date };
    }) => {
      mockScheduled.set(n.identifier, {
        date: n.trigger.date,
        body: n.content.body,
      });
      return n.identifier;
    },
  ),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockScheduled.delete(id);
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () =>
    [...mockScheduled.keys()].map((identifier) => ({ identifier })),
  ),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const permission = Notifications.getPermissionsAsync as jest.Mock;
const askPermission = Notifications.requestPermissionsAsync as jest.Mock;
const GRANTED = { granted: true, status: 'granted', canAskAgain: true };
const UNDECIDED = {
  granted: false,
  status: 'undetermined',
  canAskAgain: true,
};
const DENIED = { granted: false, status: 'denied', canAskAgain: false };

/** Horas del reloj a las que sonará algo, sin repetir. */
const clockTimes = () => [
  ...new Set(
    [...mockScheduled.values()].map(
      ({ date }) =>
        `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
    ),
  ),
];

const reminder = (patch: Partial<HabitReminder>): HabitReminder => ({
  ...defaultReminderConfig().oracion,
  enabled: true,
  times: ['21:00'],
  days: [...ALL_DAYS],
  ...patch,
});

/** Abre la pantalla con el recordatorio de la oración guardado así. */
async function open(oracion: Partial<HabitReminder>) {
  await AsyncStorage.setItem(
    CONTIGO_REMINDERS_KEY,
    JSON.stringify({ ...defaultReminderConfig(), oracion: reminder(oracion) }),
  );
  const view = await renderHook(() => useContigoReminders());
  await waitFor(() => expect(view.result.current.loaded).toBe(true));
  return view.result;
}

/** Hace un cambio y espera a que el móvil termine de reprogramar. */
async function change(fn: () => unknown) {
  await act(async () => {
    await fn();
    await jest.advanceTimersByTimeAsync(0);
  });
}

const appStateListeners = new Set<(s: AppStateStatus) => void>();

beforeEach(async () => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, cb) => {
    if (event === 'change') appStateListeners.add(cb);
    return {
      remove: () => appStateListeners.delete(cb),
    } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  jest.useFakeTimers({ now: new Date(2026, 10, 5, 10, 0) });
  mockScheduled.clear();
  await AsyncStorage.clear();
  permission.mockResolvedValue(GRANTED);
  askPermission.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('encender y apagar', () => {
  it('apagarlo quita del móvil todos sus avisos', async () => {
    const r = await open({ enabled: false });
    await change(() => r.current.setEnabled('oracion', true));
    expect(clockTimes()).toEqual(['21:00']);
    await change(() => r.current.setEnabled('oracion', false));
    expect(mockScheduled.size).toBe(0);
  });

  it('lo elegido sigue ahí al volver a abrir la pantalla', async () => {
    const first = await open({ enabled: false });
    await change(() => first.current.setEnabled('oracion', true));
    await change(() => first.current.setTime('oracion', 0, '07:15'));
    const again = await renderHook(() => useContigoReminders());
    await waitFor(() => expect(again.result.current.loaded).toBe(true));
    expect(again.result.current.config.oracion).toMatchObject({
      enabled: true,
      times: ['07:15'],
    });
  });

  it('al encender el primero se pide permiso y, si se da, queda programado', async () => {
    permission.mockResolvedValue(UNDECIDED);
    // La persona tarda unos segundos en contestar al sistema.
    askPermission.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      permission.mockResolvedValue(GRANTED);
      return GRANTED;
    });
    const r = await open({ enabled: false });
    await change(async () => {
      const asking = r.current.setEnabled('oracion', true);
      await jest.advanceTimersByTimeAsync(5000);
      await asking;
    });
    expect(askPermission).toHaveBeenCalledTimes(1);
    expect(r.current.permission).toBe('granted');
    expect(clockTimes()).toEqual(['21:00']);
  });

  it('si ya se negó, no se insiste: se enseña que está negado', async () => {
    permission.mockResolvedValue(DENIED);
    const r = await open({ enabled: false });
    await change(() => r.current.setEnabled('oracion', true));
    expect(askPermission).not.toHaveBeenCalled();
    expect(r.current.permission).toBe('denied');
    expect(mockScheduled.size).toBe(0);
  });

  it('apagar no pide permiso', async () => {
    permission.mockResolvedValue(UNDECIDED);
    const r = await open({});
    await change(() => r.current.setEnabled('oracion', false));
    expect(askPermission).not.toHaveBeenCalled();
  });

  it('al volver de los ajustes del sistema se relee el permiso', async () => {
    permission.mockResolvedValue(DENIED);
    const r = await open({});
    expect(r.current.permission).toBe('denied');
    permission.mockResolvedValue(GRANTED);
    await change(() => appStateListeners.forEach((cb) => cb('active')));
    expect(r.current.permission).toBe('granted');
  });
});

describe('horas y días', () => {
  it('cambiar la hora deja de sonar a la de antes', async () => {
    const r = await open({});
    await change(() => r.current.setTime('oracion', 0, '08:30'));
    expect(clockTimes()).toEqual(['08:30']);
  });

  it('la hora cambiada conserva sus días', async () => {
    const r = await open({
      times: ['08:00', '21:00'],
      timeDays: { '08:00': [1, 2], '21:00': [6, 7] },
    });
    await change(() => r.current.setTime('oracion', 0, '09:00'));
    const { oracion } = r.current.config;
    expect(slotDays(oracion, '09:00')).toEqual([1, 2]);
    expect(slotDays(oracion, '21:00')).toEqual([6, 7]);
  });

  it('poner una hora que ya existía las junta, sin sonar dos veces ni perder días', async () => {
    const r = await open({
      times: ['08:00', '21:00'],
      timeDays: { '08:00': [1, 2], '21:00': [2, 7] },
    });
    await change(() => r.current.setTime('oracion', 0, '21:00'));
    const { oracion } = r.current.config;
    expect(oracion.times).toEqual(['21:00']);
    expect(slotDays(oracion, '21:00')).toEqual([1, 2, 7]);
    const instants = [...mockScheduled.values()].map((n) => n.date.getTime());
    expect(new Set(instants).size).toBe(instants.length);
  });

  it('quitar una hora la calla; la última no se puede quitar', async () => {
    const r = await open({ times: ['08:00', '21:00'] });
    await change(() => r.current.removeTime('oracion', 0));
    expect(clockTimes()).toEqual(['21:00']);
    await change(() => r.current.removeTime('oracion', 0));
    expect(r.current.config.oracion.times).toEqual(['21:00']);
    expect(clockTimes()).toEqual(['21:00']);
  });

  it('añadir horas llega hasta el máximo y ninguna se repite', async () => {
    const r = await open({ times: ['08:00'] });
    for (let i = 0; i < MAX_TIMES + 2; i++) {
      await change(() => r.current.addTime('oracion'));
    }
    const { times } = r.current.config.oracion;
    expect(times).toHaveLength(MAX_TIMES);
    expect(new Set(times).size).toBe(MAX_TIMES);
    expect(times[0]).toBe('08:00');
  });

  it('apagar un día solo toca esa hora, y nunca la deja sin días', async () => {
    const r = await open({
      times: ['08:00', '21:00'],
      timeDays: { '08:00': [1, 2], '21:00': [1, 2] },
    });
    await change(() => r.current.toggleDay('oracion', 0, 1));
    await change(() => r.current.toggleDay('oracion', 0, 2));
    const { oracion } = r.current.config;
    expect(slotDays(oracion, '08:00')).toEqual([2]);
    expect(slotDays(oracion, '21:00')).toEqual([1, 2]);
    // El lunes ya solo suena la de la noche.
    const mondays = [...mockScheduled.values()].filter(
      (n) => n.date.getDay() === 1,
    );
    expect(mondays.map((n) => n.date.getHours())).toEqual([21]);
  });

  it('dos cambios en el mismo instante quedan los dos', async () => {
    const r = await open({ times: ['08:00', '21:00'] });
    await change(() => {
      r.current.setTime('oracion', 0, '07:00');
      r.current.setTime('oracion', 1, '22:00');
    });
    expect(r.current.config.oracion.times).toEqual(['07:00', '22:00']);
    expect(clockTimes().sort()).toEqual(['07:00', '22:00']);
  });

  it('el texto propio es el que suena, y tocar otra cosa no lo borra', async () => {
    const r = await open({});
    await change(() =>
      r.current.setText('oracion', CUSTOM_TEXT, 'Ratito con Él'),
    );
    await change(() => r.current.setTime('oracion', 0, '20:00'));
    const bodies = new Set([...mockScheduled.values()].map((n) => n.body));
    expect([...bodies]).toEqual(['Ratito con Él']);
  });
});

describe('cambio de hora (móvil en Madrid)', () => {
  // `process.env` dentro de Jest es una copia: la zona horaria solo cambia
  // tocando el del proceso de verdad.
  const setTZ = (tz: string | undefined) =>
    runInThisContext(
      tz === undefined
        ? 'delete process.env.TZ'
        : `process.env.TZ = ${JSON.stringify(tz)}`,
    );
  const before = process.env.TZ;
  beforeAll(() => setTZ('Europe/Madrid'));
  afterAll(() => setTZ(before));

  it.each([
    // [desde cuándo se programa, cambio, antes, después] en UTC.
    ['al de verano', '2027-03-25T09:00:00Z', '07:00', '06:00', '2027-03-28'],
    ['al de invierno', '2026-10-22T09:00:00Z', '06:00', '07:00', '2026-10-25'],
  ])(
    'en el cambio %s suena una vez al día y a las 8 del reloj',
    (_nombre, now, antes, despues, diaDelCambio) => {
      const plan = planReminders(
        {
          ...defaultReminderConfig(),
          evangelio: { ...reminder({}), enabled: false },
          oracion: reminder({ times: ['08:00'] }),
          revision: { ...reminder({}), enabled: false },
        },
        {},
        new Date(now),
      );
      const utc = plan.map((p) => p.at.toISOString());
      const days = utc.map((s) => s.slice(0, 10));
      expect(new Set(days).size).toBe(days.length);
      expect(days).toContain(diaDelCambio);
      for (const s of utc) {
        const expected = s.slice(0, 10) < diaDelCambio ? antes : despues;
        expect(s.slice(11, 16)).toBe(expected);
      }
    },
  );
});
