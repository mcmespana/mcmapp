// Estado de la pantalla de recordatorios de Contigo: la configuración guardada,
// el permiso de notificaciones y los cambios (cada uno se guarda y reprograma
// los avisos). La lógica de qué se programa está en `utils/contigoReminders.ts`.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  loadReminderConfig,
  readNoticePermission,
  requestNoticePermission,
  saveReminderConfig,
  syncContigoReminders,
  type NoticePermission,
} from '@/services/contigoReminders';
import {
  MAX_TIMES,
  CUSTOM_TEXT_MAX,
  cleanDays,
  cleanTimes,
  daysForNewTime,
  defaultReminderConfig,
  slotDays,
  withSlotDays,
  type HabitReminder,
  type ReminderConfig,
  type ReminderHabit,
} from '@/utils/contigoReminders';

/** Los días de cada hora tal y como están ahora (copia que se puede tocar). */
const currentTimeDays = (r: HabitReminder): Record<string, number[]> =>
  Object.fromEntries(r.times.map((t) => [t, [...slotDays(r, t)]]));

export function useContigoReminders() {
  const [config, setConfig] = useState<ReminderConfig>(defaultReminderConfig);
  const [loaded, setLoaded] = useState(false);
  const [permission, setPermission] =
    useState<NoticePermission>('undetermined');
  // Siempre el último valor: dos cambios seguidos parten cada uno del anterior.
  const ref = useRef(config);

  const refreshPermission = useCallback(async () => {
    setPermission(await readNoticePermission());
  }, []);

  useEffect(() => {
    let alive = true;
    loadReminderConfig().then((c) => {
      if (!alive) return;
      ref.current = c;
      setConfig(c);
      setLoaded(true);
    });
    readNoticePermission().then((p) => {
      if (alive) setPermission(p);
    });
    // Al volver de los ajustes del sistema, el permiso puede haber cambiado.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshPermission();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [refreshPermission]);

  const commit = useCallback((next: ReminderConfig) => {
    ref.current = next;
    setConfig(next);
    saveReminderConfig(next).then(() => syncContigoReminders());
  }, []);

  const patch = useCallback(
    (habit: ReminderHabit, change: Partial<HabitReminder>) =>
      commit({ ...ref.current, [habit]: { ...ref.current[habit], ...change } }),
    [commit],
  );

  const setEnabled = useCallback(
    async (habit: ReminderHabit, enabled: boolean) => {
      patch(habit, { enabled });
      // Al encender el primero se pide el permiso (una sola vez; si ya se
      // negó, la pantalla enseña cómo activarlo en los ajustes).
      if (enabled) {
        const current = await readNoticePermission();
        if (current === 'undetermined') {
          setPermission(await requestNoticePermission());
          syncContigoReminders();
        } else {
          setPermission(current);
        }
      }
    },
    [patch],
  );

  /** Guarda horas y días por hora juntos (siempre coherentes). */
  const patchSlots = useCallback(
    (
      habit: ReminderHabit,
      times: string[],
      timeDays: Record<string, number[]>,
    ) => {
      const clean = cleanTimes(times);
      if (clean.length === 0) return;
      patch(habit, {
        times: clean,
        ...withSlotDays(clean, timeDays, ref.current[habit].days),
      });
    },
    [patch],
  );

  const setTime = useCallback(
    (habit: ReminderHabit, index: number, value: string) => {
      const r = ref.current[habit];
      const old = r.times[index];
      if (old === undefined || old === value) return;
      const timeDays = currentTimeDays(r);
      const moving = timeDays[old];
      delete timeDays[old];
      // Si la hora nueva ya existía, se juntan: suena la unión de sus días.
      timeDays[value] = cleanDays([...(timeDays[value] ?? []), ...moving]);
      const times = [...r.times];
      times[index] = value;
      patchSlots(habit, times, timeDays);
    },
    [patchSlots],
  );

  const addTime = useCallback(
    (habit: ReminderHabit) => {
      const r = ref.current[habit];
      const times = r.times;
      if (times.length >= MAX_TIMES) return;
      // Una hora más tarde que la última; si esa ya está (cerca de medianoche
      // se da la vuelta y las horas van ordenadas), la siguiente libre.
      const [h, m] = times[times.length - 1].split(':').map(Number);
      const next = Array.from(
        { length: 23 },
        (_, i) =>
          `${String((h + 1 + i) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      ).find((t) => !times.includes(t));
      if (!next) return;
      patchSlots(habit, [...times, next], {
        ...currentTimeDays(r),
        [next]: daysForNewTime(r),
      });
    },
    [patchSlots],
  );

  const removeTime = useCallback(
    (habit: ReminderHabit, index: number) => {
      const r = ref.current[habit];
      const times = r.times.filter((_, i) => i !== index);
      if (times.length === 0) return;
      patchSlots(habit, times, currentTimeDays(r));
    },
    [patchSlots],
  );

  /** Enciende o apaga un día de UNA hora (la `index`). */
  const toggleDay = useCallback(
    (habit: ReminderHabit, index: number, day: number) => {
      const r = ref.current[habit];
      const time = r.times[index];
      if (time === undefined) return;
      const days = slotDays(r, time);
      const next = days.includes(day)
        ? days.filter((d) => d !== day)
        : [...days, day];
      // Siempre al menos un día: sin ninguno, el aviso no serviría (para
      // quitarlo está la ×).
      if (next.length === 0) return;
      patchSlots(habit, r.times, {
        ...currentTimeDays(r),
        [time]: cleanDays(next),
      });
    },
    [patchSlots],
  );

  const setText = useCallback(
    (habit: ReminderHabit, textIndex: number, customText?: string) =>
      patch(habit, {
        textIndex,
        ...(customText !== undefined
          ? { customText: customText.slice(0, CUSTOM_TEXT_MAX) }
          : {}),
      }),
    [patch],
  );

  return {
    config,
    loaded,
    permission,
    setEnabled,
    setTime,
    addTime,
    removeTime,
    toggleDay,
    setText,
  };
}
