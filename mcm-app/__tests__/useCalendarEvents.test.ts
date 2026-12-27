/**
 * Tests de `hooks/useCalendarEvents.ts`: aritmética de expansión multi-día
 * (Plan 003) y parseo del ICS (fechas/horas, incluida la normalización de
 * UTC → local cuando el feed emite `Z`), y descarga en paralelo + ventana
 * de frescura del hook (Plan 008).
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useCalendarEvents, {
  addDaysISO,
  parseICS,
  MAX_EVENT_DAYS,
  __resetCalendarCacheForTests,
} from '@/hooks/useCalendarEvents';
import type { CalendarConfig } from '@/hooks/useCalendarConfigs';

describe('addDaysISO', () => {
  it('suma días dentro del mismo mes', () => {
    expect(addDaysISO('2026-07-01', 1)).toBe('2026-07-02');
  });

  it('cruza fin de mes', () => {
    expect(addDaysISO('2026-01-31', 1)).toBe('2026-02-01');
  });

  it('cruza fin de año', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('resta días (usado para el ajuste de DTEND exclusivo)', () => {
    expect(addDaysISO('2026-04-17', -1)).toBe('2026-04-16');
  });
});

describe('expansión de rango multi-día (aritmética de calendario pura)', () => {
  function expandRange(startDate: string, endDate: string): string[] {
    const dates: string[] = [];
    for (let cur = startDate; cur <= endDate; cur = addDaysISO(cur, 1)) {
      dates.push(cur);
    }
    return dates;
  }

  it('rango normal sin DST: 3 días exactos', () => {
    expect(expandRange('2026-07-01', '2026-07-03')).toEqual([
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
    ]);
  });

  it('cambio de hora de primavera (28 mar → 2 abr): sin duplicados ni huecos', () => {
    expect(expandRange('2026-03-28', '2026-04-02')).toEqual([
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
      '2026-04-01',
      '2026-04-02',
    ]);
  });

  it('cambio de hora de otoño (24 oct → 27 oct): sin duplicados ni huecos', () => {
    expect(expandRange('2026-10-24', '2026-10-27')).toEqual([
      '2026-10-24',
      '2026-10-25',
      '2026-10-26',
      '2026-10-27',
    ]);
  });
});

describe('parseICS', () => {
  it('evento de un día (VALUE=DATE) sin endDate → isSingleDay', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Evento suelto',
      'DTSTART;VALUE=DATE:20260417',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const [ev] = parseICS(ics);
    expect(ev.startDate).toBe('2026-04-17');
    expect(ev.isAllDay).toBe(true);
    expect(ev.isSingleDay).toBe(true);
    expect(ev.endDate).toBeUndefined();
  });

  it('evento de día completo multi-día: DTEND exclusivo se ajusta un día atrás', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Retiro',
      'DTSTART;VALUE=DATE:20260328',
      'DTEND;VALUE=DATE:20260402',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const [ev] = parseICS(ics);
    expect(ev.startDate).toBe('2026-03-28');
    expect(ev.endDate).toBe('2026-04-01');
    expect(ev.isSingleDay).toBe(false);
  });

  it('DTSTART con hora en UTC (Z) se normaliza a fecha/hora local', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Con hora UTC',
      'DTSTART:20260315T220000Z',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const [ev] = parseICS(ics);
    // 22:00 UTC del 15 de marzo → hora local (getters locales del entorno de test)
    const expectedLocal = new Date(Date.UTC(2026, 2, 15, 22, 0));
    const expectedDate = `${expectedLocal.getFullYear()}-${String(expectedLocal.getMonth() + 1).padStart(2, '0')}-${String(expectedLocal.getDate()).padStart(2, '0')}`;
    const expectedTime = `${String(expectedLocal.getHours()).padStart(2, '0')}:${String(expectedLocal.getMinutes()).padStart(2, '0')}`;
    expect(ev.startDate).toBe(expectedDate);
    expect(ev.startTime).toBe(expectedTime);
    expect(ev.isAllDay).toBeFalsy();
  });

  it('DTSTART flotante (sin Z, sin TZID) no se convierte', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Hora flotante',
      'DTSTART:20260315T220000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const [ev] = parseICS(ics);
    expect(ev.startDate).toBe('2026-03-15');
    expect(ev.startTime).toBe('22:00');
  });
});

// ── useCalendarEvents: descarga en paralelo + ventana de frescura (Plan 008) ──

const icsWith = (summary: string, date: string) =>
  [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    `SUMMARY:${summary}`,
    `DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\n');

const cal = (name: string, url: string): CalendarConfig => ({
  id: name,
  name,
  url,
  color: '#000',
});

const okResponse = (text: string) =>
  Promise.resolve({ ok: true, text: () => Promise.resolve(text) } as Response);

describe('useCalendarEvents — descarga en paralelo (Plan 008)', () => {
  const originalEnv = process.env.EXPO_PUBLIC_CORS_PROXY_URL;

  beforeEach(async () => {
    delete process.env.EXPO_PUBLIC_CORS_PROXY_URL;
    __resetCalendarCacheForTests();
    await AsyncStorage.clear();
    (global as any).fetch = jest.fn();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_CORS_PROXY_URL = originalEnv;
  });

  it('los dos fetch se inician en paralelo (ninguno espera al otro)', async () => {
    const started: string[] = [];
    let resolveA!: (r: Response) => void;
    let resolveB!: (r: Response) => void;

    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      started.push(url);
      return new Promise<Response>((resolve) => {
        if (url === 'https://a.example/cal.ics') resolveA = resolve;
        else resolveB = resolve;
      });
    });

    const calendars = [
      cal('A', 'https://a.example/cal.ics'),
      cal('B', 'https://b.example/cal.ics'),
    ];
    renderHook(() => useCalendarEvents(calendars));

    // Ambos fetch deben haberse lanzado ANTES de que ninguno resuelva —
    // si fuera serie, "B" no se llamaría hasta que "A" resolviera.
    await waitFor(() => {
      expect(started).toEqual([
        'https://a.example/cal.ics',
        'https://b.example/cal.ics',
      ]);
    });

    resolveA({ ok: true, text: () => Promise.resolve('') } as Response);
    resolveB({ ok: true, text: () => Promise.resolve('') } as Response);
  });

  it('falla el calendario 0, funciona el 1 → calendarIndex se mantiene posicional', async () => {
    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url === 'https://a.example/cal.ics') {
        return Promise.reject(new Error('fuente caída'));
      }
      return okResponse(icsWith('Evento B', '2026-05-10'));
    });

    const calendars = [
      cal('A', 'https://a.example/cal.ics'),
      cal('B', 'https://b.example/cal.ics'),
    ];
    const { result } = await renderHook(() => useCalendarEvents(calendars));

    await waitFor(() => expect(result.current.loading).toBe(false));

    const events = result.current.eventsByDate['2026-05-10'];
    expect(events).toHaveLength(1);
    expect(events[0].calendarIndex).toBe(1);
  });

  it('descarga completa → un segundo montaje dentro de la ventana NO relanza fetch', async () => {
    (global.fetch as jest.Mock).mockImplementation(() =>
      okResponse(icsWith('Evento', '2026-05-10')),
    );
    const calendars = [cal('A', 'https://a.example/cal.ics')];

    const first = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    const callsAfterFirst = (global.fetch as jest.Mock).mock.calls.length;
    expect(callsAfterFirst).toBeGreaterThan(0);

    const second = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(second.result.current.loading).toBe(false));
    expect((global.fetch as jest.Mock).mock.calls.length).toBe(callsAfterFirst);

    // Tras reiniciar la ventana, un tercer montaje sí relanza.
    __resetCalendarCacheForTests();
    const third = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(third.result.current.loading).toBe(false));
    expect((global.fetch as jest.Mock).mock.calls.length).toBeGreaterThan(
      callsAfterFirst,
    );
  });

  it('descarga parcial → NO registra frescura (el siguiente montaje relanza)', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('caída'));
    const calendars = [cal('A', 'https://a.example/cal.ics')];

    const first = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    const callsAfterFirst = (global.fetch as jest.Mock).mock.calls.length;

    const second = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(second.result.current.loading).toBe(false));

    // No hubo descarga completa → la ventana de frescura no aplica: relanza.
    expect((global.fetch as jest.Mock).mock.calls.length).toBeGreaterThan(
      callsAfterFirst,
    );
  });
});

describe('useCalendarEvents — respuestas de error y listas distintas', () => {
  const originalEnv = process.env.EXPO_PUBLIC_CORS_PROXY_URL;

  beforeEach(async () => {
    await new Promise((r) => setTimeout(r, 20));
    delete process.env.EXPO_PUBLIC_CORS_PROXY_URL;
    __resetCalendarCacheForTests();
    await AsyncStorage.clear();
    (global as any).fetch = jest.fn();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_CORS_PROXY_URL = originalEnv;
  });

  it.each([
    ['un 500 de Google (página HTML)', false, 500],
    ['un 200 que no es un calendario (portal de una wifi)', true, 200],
  ])('%s no vacía el calendario que ya se veía', async (_n, ok, status) => {
    const calendars = [cal('A', 'https://a.example/err.ics')];
    const cached = {
      '2026-05-10': [
        { startDate: '2026-05-10', title: 'Convivencia', calendarIndex: 0 },
      ],
    };
    await AsyncStorage.setItem('calendar_events', JSON.stringify(cached));
    (global.fetch as jest.Mock).mockResolvedValue({
      ok,
      status,
      text: () => Promise.resolve('<html>Error</html>'),
    } as Response);

    const { result } = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(result.current.eventsByDate['2026-05-10']).toHaveLength(1);
    expect(
      JSON.parse((await AsyncStorage.getItem('calendar_events')) as string),
    ).toEqual(cached);
  });

  it('cambiar de delegación y volver no deja la agenda de la otra lista', async () => {
    const A = cal('A', 'https://a.example/vuelta.ics');
    const B = cal('B', 'https://b.example/vuelta.ics');
    (global.fetch as jest.Mock).mockImplementation((url: string) =>
      okResponse(
        url === A.url
          ? icsWith('Evento A', '2026-05-10')
          : icsWith('Evento B', '2026-05-11'),
      ),
    );
    const mountAndRead = async (calendars: CalendarConfig[]) => {
      const { result, unmount } = await renderHook(() =>
        useCalendarEvents(calendars),
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });
      const events = Object.values(result.current.eventsByDate).flat();
      await unmount();
      return events.map((e) => `${e.title}:${e.calendarIndex}`).sort();
    };

    expect(await mountAndRead([A, B])).toEqual(['Evento A:0', 'Evento B:1']);
    expect(await mountAndRead([B])).toEqual(['Evento B:0']);
    // Dentro de los 5 min de frescura de la primera lista.
    expect(await mountAndRead([A, B])).toEqual(['Evento A:0', 'Evento B:1']);
  });

  it('sin red, la agenda guardada conserva el color de cada calendario al cambiar el orden', async () => {
    await AsyncStorage.setItem(
      'calendar_events',
      JSON.stringify({
        '2026-05-10': [
          { startDate: '2026-05-10', title: 'De A', calendarIndex: 0 },
          { startDate: '2026-05-10', title: 'De B', calendarIndex: 1 },
        ],
      }),
    );
    await AsyncStorage.setItem(
      'calendar_events_meta',
      JSON.stringify({ nodeUpdatedAt: null, calendarIds: ['A', 'B'] }),
    );
    (global.fetch as jest.Mock).mockRejectedValue(new Error('sin red'));
    const calendars = [
      cal('B', 'https://b.example/orden.ics'),
      cal('A', 'https://a.example/orden.ics'),
    ];
    const { result } = await renderHook(() => useCalendarEvents(calendars));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const byTitle = Object.fromEntries(
      result.current.eventsByDate['2026-05-10'].map((e) => [
        e.title,
        e.calendarIndex,
      ]),
    );
    expect(byTitle).toEqual({ 'De A': 1, 'De B': 0 });
  });
});

describe('expansión multi-día acotada', () => {
  it('un DTEND corrupto no expande medio milenio de fechas', async () => {
    // Sin tope, un rango 2026 → 3000 metía el mismo evento en ~355.000 claves,
    // colgando el parseo del ICS entero.
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'SUMMARY:Evento con DTEND roto',
      'DTSTART;VALUE=DATE:20260101',
      'DTEND;VALUE=DATE:30000101',
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .map((l) => `${l}\r`)
      .join('\n');

    const [ev] = parseICS(ics);
    expect(ev.startDate).toBe('2026-01-01');

    __resetCalendarCacheForTests();
    const calendars: CalendarConfig[] = [
      {
        id: 'roto',
        name: 'roto',
        url: 'https://example.test/roto.ics',
        color: '#000000',
      },
    ];
    const originalFetch = global.fetch;
    global.fetch = jest.fn(() =>
      Promise.resolve({ ok: true, text: () => Promise.resolve(ics) }),
    ) as unknown as typeof fetch;

    try {
      const { result } = await renderHook(() => useCalendarEvents(calendars));
      await waitFor(() => expect(result.current.loading).toBe(false));
      await waitFor(() =>
        expect(Object.keys(result.current.eventsByDate).length).toBeGreaterThan(
          0,
        ),
      );
      expect(Object.keys(result.current.eventsByDate).length).toBe(
        MAX_EVENT_DAYS,
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
