/** Próximos eventos de Inicio: qué es «Hoy» y qué es «Mañana». */
import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import type { CalendarEvent } from '@/hooks/useCalendarEvents';
import { useToday } from '@/hooks/useToday';
import { getUpcomingEventsByWeek } from '@/utils/upcomingEvents';

const event = (title: string, startDate: string) =>
  ({ title, startDate, calendarIndex: 0 }) as CalendarEvent;
const labels = (today: string, dates: string[]) =>
  getUpcomingEventsByWeek(
    Object.fromEntries(dates.map((d) => [d, [event(d, d)]])),
    8,
    [true],
    today,
  ).map((g) => [g.label, g.events.map((e) => e.startDate)]);

describe('getUpcomingEventsByWeek', () => {
  it('lo de ayer se va y lo de mañana pasa a hoy al cambiar el día', () => {
    const dates = ['2026-12-25', '2026-12-26'];
    expect(labels('2026-12-25', dates)).toEqual([
      ['Hoy', ['2026-12-25']],
      ['Mañana', ['2026-12-26']],
    ]);
    expect(labels('2026-12-26', dates)).toEqual([['Hoy', ['2026-12-26']]]);
  });

  it('el día del cambio de hora (23 h), lo de mañana no sale como «Hoy»', () => {
    // La prueba no depende de la zona de la máquina: medianoche local a 23 h.
    const RealDate = Date;
    const spy = jest
      .spyOn(RealDate.prototype, 'getTime')
      .mockImplementation(function (this: Date) {
        const days = RealDate.UTC(
          this.getFullYear(),
          this.getMonth(),
          this.getDate(),
        );
        // Desde el 29/03/2027 el reloj va una hora adelantado.
        return days - (days >= RealDate.UTC(2027, 2, 29) ? 3_600_000 : 0);
      });
    try {
      expect(labels('2027-03-28', ['2027-03-29', '2027-03-30'])).toEqual([
        ['Mañana', ['2027-03-29']],
        ['Esta semana', ['2027-03-30']],
      ]);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('useToday', () => {
  afterEach(() => jest.useRealTimers());

  it('cambia al pasar la medianoche con la app abierta', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 25, 23, 59, 0) });
    const { result } = await renderHook(() => useToday());
    expect(result.current).toBe('2026-12-25');
    await act(async () => {
      jest.advanceTimersByTime(2 * 60 * 1000);
    });
    expect(result.current).toBe('2026-12-26');
  });

  it('y al volver a primer plano otro día', async () => {
    const add = jest.spyOn(AppState, 'addEventListener');
    jest.useFakeTimers({ now: new Date(2026, 11, 25, 20, 0, 0) });
    const { result } = await renderHook(() => useToday());
    const onChange = add.mock.calls.at(-1)![1] as (s: string) => void;
    jest.setSystemTime(new Date(2026, 11, 26, 8, 0, 0));
    await act(async () => onChange('active'));
    expect(result.current).toBe('2026-12-26');
    add.mockRestore();
  });
});
