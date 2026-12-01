import fs from 'fs';
import path from 'path';
import {
  LAST_NOW_MS,
  dayHint,
  flattenHorario,
  horarioIsLive,
  horarioLiveUpdate,
  horarioWindow,
  itemTime,
} from '@/utils/liveActivity/horarioNowNext';

// El horario de verdad del Jubileo 2025 (seed), con sus «??» y todo.
const JUBILEO = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      '..',
      'firebase-seed',
      'eventos',
      'jubileo-2025',
      'jubileo-horario.json',
    ),
    'utf8',
  ),
);

const at = (fecha: string, hora: string) => itemTime(fecha, hora)!;

const MINI = [
  {
    fecha: '2026-12-05',
    titulo: 'Sábado',
    eventos: [
      { hora: '09:00', nombre: 'Desayuno', lugar: 'Comedor' },
      { hora: '10:30', nombre: 'Oración' },
      { hora: '??', nombre: 'Sorpresa' },
      { hora: '20:00', nombre: 'Velada' },
    ],
  },
  {
    fecha: '2026-12-06',
    titulo: 'Domingo',
    eventos: [{ hora: '11:00', nombre: 'Eucaristía' }],
  },
];

describe('itemTime', () => {
  it('entiende «HH:MM» y «H.MM», y rechaza lo demás', () => {
    expect(new Date(at('2026-12-05', '9.05')).getHours()).toBe(9);
    expect(itemTime('2026-12-05', '??')).toBeNull();
    expect(itemTime('2026-12-05', '25:00')).toBeNull();
    expect(itemTime('ayer', '10:00')).toBeNull();
  });
});

describe('horarioWindow', () => {
  it('a media mañana: ahora, siguiente y lo de después', () => {
    const w = horarioWindow(MINI, at('2026-12-05', '10:00'));
    expect(w.now?.nombre).toBe('Desayuno');
    expect(w.next?.nombre).toBe('Oración');
    expect(w.later.map((i) => i.nombre)).toEqual(['Velada', 'Eucaristía']);
    expect(w.over).toBe(false);
  });

  it('las horas que no se entienden no cuentan (ni rompen)', () => {
    const all = flattenHorario(MINI).map((i) => i.nombre);
    expect(all).not.toContain('Sorpresa');
  });

  it('antes de empezar: sin «ahora», lo siguiente es lo primero', () => {
    const w = horarioWindow(MINI, at('2026-12-04', '20:00'));
    expect(w.now).toBeNull();
    expect(w.next?.nombre).toBe('Desayuno');
  });

  it('de noche, tras lo último del día: ni «ahora» viejo ni nada inventado', () => {
    const late = at('2026-12-05', '20:00') + LAST_NOW_MS + 60_000;
    const w = horarioWindow(MINI, late);
    expect(w.now).toBeNull();
    expect(w.next?.nombre).toBe('Eucaristía');
    expect(dayHint(w.next!, late)).toBe('mañana');
  });

  it('justo después de lo último del día, sigue siendo «ahora» un rato', () => {
    const w = horarioWindow(MINI, at('2026-12-05', '20:30'));
    expect(w.now?.nombre).toBe('Velada');
  });

  it('acabado: over', () => {
    const w = horarioWindow(MINI, at('2026-12-07', '12:00'));
    expect(w.over).toBe(true);
    expect(horarioIsLive(MINI, at('2026-12-07', '12:00'))).toBe(false);
  });

  it('con el seed del Jubileo, a mitad del primer día', () => {
    const w = horarioWindow(JUBILEO, at('2025-07-29', '15:00'));
    expect(w.now?.nombre).toBe('Comida de bienvenida');
    expect(w.next?.nombre).toBe('Actividades de bienvenida');
    expect(w.next?.hora).toBe('16:00');
  });

  it('nombres largos se recortan', () => {
    const w = horarioWindow(
      [
        {
          fecha: '2026-12-05',
          eventos: [{ hora: '10:00', nombre: 'x'.repeat(200) }],
        },
      ],
      at('2026-12-05', '09:00'),
    );
    expect(w.next!.nombre.length).toBeLessThanOrEqual(48);
  });

  it('nada que leer: over', () => {
    expect(horarioWindow(null, 0).over).toBe(true);
    expect(horarioWindow([{ nada: 1 }], 0).over).toBe(true);
  });
});

it('dayHint: hoy, mañana o la fecha', () => {
  const now = at('2026-12-05', '08:00');
  expect(dayHint({ at: at('2026-12-05', '10:00') } as never, now)).toBe('hoy');
  expect(dayHint({ at: at('2026-12-08', '10:00') } as never, now)).toBe(
    'el 8/12',
  );
});

describe('horarioLiveUpdate', () => {
  const input = {
    event: 'Encuentro',
    bg: '#A3BD31',
    ink: '#1C1C1E',
    accentOnDark: '#A3BD31',
  };

  it('ahora, siguiente, caducidad y texto de Android', () => {
    const now = at('2026-12-05', '10:00');
    const u = horarioLiveUpdate(input, MINI, now)!;
    expect(u.props.nowName).toBe('Desayuno');
    expect(u.props.nextName).toBe('Oración');
    expect(u.props.nextDay).toBe('hoy');
    expect(u.staleAt).toBe(at('2026-12-05', '10:30'));
    expect(u.android).toEqual({
      title: 'Encuentro · Ahora: Desayuno',
      body: 'Después: 10:30 Oración',
    });
    // Todo es serializable y sin `undefined` (viaja como JSON a la extensión).
    expect(JSON.parse(JSON.stringify(u.props))).toEqual(u.props);
  });

  it('lo siguiente de otro día lo dice', () => {
    const late = at('2026-12-05', '20:00') + LAST_NOW_MS + 60_000;
    expect(horarioLiveUpdate(input, MINI, late)!.android.body).toBe(
      'Después: 11:00 Eucaristía (mañana)',
    );
  });

  it('acabado: null (hay que quitarla)', () => {
    expect(
      horarioLiveUpdate(input, MINI, at('2026-12-08', '12:00')),
    ).toBeNull();
  });
});
