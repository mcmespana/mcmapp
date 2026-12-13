import {
  DEFAULT_TIMER_CONFIG,
  addPrayerMinutes,
  extendSession,
  formatClock,
  liveWindow,
  isResumable,
  minutesToRecord,
  normalizeTimerConfig,
  parseSession,
  pauseSession,
  pendingBells,
  resumeSession,
  sessionEndsAt,
  sessionView,
  startSession,
  stepTimerMinutes,
  timerBells,
  type PrayerTimerConfig,
} from '@/utils/prayerTimer';

const cfg = (over: Partial<PrayerTimerConfig> = {}): PrayerTimerConfig => ({
  ...DEFAULT_TIMER_CONFIG,
  ...over,
});

const T0 = 1_700_000_000_000;

describe('normalizeTimerConfig', () => {
  it('sin nada guardado da la configuración por defecto', () => {
    expect(normalizeTimerConfig(null)).toEqual(DEFAULT_TIMER_CONFIG);
    expect(normalizeTimerConfig('basura')).toEqual(DEFAULT_TIMER_CONFIG);
  });

  it('respeta lo válido y corrige lo roto', () => {
    expect(
      normalizeTimerConfig({
        minutes: 500,
        prepSeconds: 7,
        intervalMinutes: 5,
        sound: 'gong',
        ambient: 'tormenta',
        keepAwake: false,
      }),
    ).toEqual({
      minutes: 120,
      prepSeconds: DEFAULT_TIMER_CONFIG.prepSeconds,
      intervalMinutes: 5,
      sound: 'gong',
      ambient: 'silencio',
      keepAwake: false,
      volume: 'medio',
    });
  });

  it('quien tenía «lluvia» (retirada) pasa a «naturaleza»', () => {
    expect(normalizeTimerConfig({ ambient: 'lluvia' }).ambient).toBe(
      'naturaleza',
    );
  });

  it('volumen: de serie medio, y respeta suave/fuerte', () => {
    expect(DEFAULT_TIMER_CONFIG.volume).toBe('medio');
    expect(normalizeTimerConfig({ volume: 'suave' }).volume).toBe('suave');
    expect(normalizeTimerConfig({ volume: 'atronador' }).volume).toBe('medio');
  });

  it('acepta «solo vibración»', () => {
    expect(normalizeTimerConfig({ sound: 'vibracion' }).sound).toBe(
      'vibracion',
    );
  });
});

describe('stepTimerMinutes', () => {
  it('de uno en uno hasta 10 y de cinco en cinco después', () => {
    expect(stepTimerMinutes(3, 1)).toBe(4);
    expect(stepTimerMinutes(9, 1)).toBe(10);
    expect(stepTimerMinutes(10, 1)).toBe(15);
    expect(stepTimerMinutes(12, 1)).toBe(15);
    expect(stepTimerMinutes(15, -1)).toBe(10);
    expect(stepTimerMinutes(12, -1)).toBe(10);
    expect(stepTimerMinutes(10, -1)).toBe(9);
  });

  it('no sale de los topes', () => {
    expect(stepTimerMinutes(1, -1)).toBe(1);
    expect(stepTimerMinutes(120, 1)).toBe(120);
  });
});

describe('timerBells', () => {
  it('campana al empezar (tras la preparación) y al final', () => {
    expect(timerBells(cfg({ minutes: 10, prepSeconds: 10 }))).toEqual([
      { at: 10, kind: 'start' },
      { at: 610, kind: 'end' },
    ]);
  });

  it('las de intervalo no repiten la del final', () => {
    const bells = timerBells(
      cfg({ minutes: 15, prepSeconds: 0, intervalMinutes: 5 }),
    );
    expect(bells).toEqual([
      { at: 0, kind: 'start' },
      { at: 300, kind: 'interval' },
      { at: 600, kind: 'interval' },
      { at: 900, kind: 'end' },
    ]);
  });
});

describe('sesión', () => {
  const s0 = startSession(
    cfg({ minutes: 10, prepSeconds: 10 }),
    '2026-11-30',
    T0,
  );

  it('pasa por preparación, oración y final', () => {
    expect(sessionView(s0, T0 + 5_000).phase).toBe('prep');
    expect(sessionView(s0, T0 + 5_000).prepLeftMs).toBe(5_000);
    const mid = sessionView(s0, T0 + 10_000 + 300_000);
    expect(mid.phase).toBe('praying');
    expect(mid.progress).toBeCloseTo(0.5);
    expect(mid.remainingMs).toBe(300_000);
    expect(sessionView(s0, T0 + 700_000).phase).toBe('done');
    expect(sessionView(s0, T0 + 700_000).prayedMs).toBe(600_000);
  });

  it('las pausas no cuentan', () => {
    const paused = pauseSession(s0, T0 + 70_000); // 1 min rezado
    expect(sessionView(paused, T0 + 999_000).prayedMs).toBe(60_000);
    expect(sessionView(paused, T0 + 999_000).paused).toBe(true);
    expect(sessionEndsAt(paused, T0 + 999_000)).toBeNull();
    const resumed = resumeSession(paused, T0 + 1_000_000);
    expect(sessionView(resumed, T0 + 1_060_000).prayedMs).toBe(120_000);
    expect(sessionEndsAt(resumed, T0 + 1_000_000)).toBe(
      T0 + 1_000_000 + 540_000,
    );
  });

  it('pausar dos veces o reanudar sin pausa no hace nada', () => {
    const p = pauseSession(s0, T0 + 1000);
    expect(pauseSession(p, T0 + 5000)).toBe(p);
    expect(resumeSession(s0, T0 + 5000)).toBe(s0);
  });

  it('solo programa las campanas que faltan', () => {
    const bells = pendingBells(s0, T0 + 20_000);
    expect(bells).toEqual([{ at: 610, kind: 'end', inSeconds: 590 }]);
    expect(pendingBells(s0, T0)[0]).toEqual({
      at: 10,
      kind: 'start',
      inSeconds: 10,
    });
  });

  it('se guarda y se lee', () => {
    const back = parseSession(JSON.parse(JSON.stringify(s0)));
    expect(back).toEqual(s0);
    expect(parseSession({ id: 1 })).toBeNull();
  });

  it('solo se retoma la de hoy y sin abandonar', () => {
    expect(isResumable(s0, '2026-11-30', T0)).toBe(true);
    expect(isResumable(s0, '2026-12-01', T0)).toBe(false);
    const p = pauseSession(s0, T0);
    expect(isResumable(p, '2026-11-30', T0 + 4 * 3600_000)).toBe(false);
    expect(isResumable(null, '2026-11-30', T0)).toBe(false);
  });
});

describe('minutos que se apuntan', () => {
  it('redondea y no apunta un rato de nada', () => {
    expect(minutesToRecord(10_000)).toBe(0);
    expect(minutesToRecord(40_000)).toBe(1);
    expect(minutesToRecord(9.6 * 60_000)).toBe(10);
  });

  it('se suma a lo que ya hubiera hoy', () => {
    expect(addPrayerMinutes(undefined, 10)).toBe(10);
    expect(addPrayerMinutes(5, 10)).toBe(15);
  });
});

describe('formatClock', () => {
  it('mm:ss y h:mm:ss, redondeando hacia arriba', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(600_000)).toBe('10:00');
    expect(formatClock(3_661_000)).toBe('1:01:01');
  });
});

describe('liveWindow (cuenta atrás de la pantalla de bloqueo)', () => {
  const s = startSession(
    { ...DEFAULT_TIMER_CONFIG, minutes: 10, prepSeconds: 10 },
    '2026-11-30',
    T0,
  );

  it('corriendo: termina cuando suena la campana final', () => {
    const w = liveWindow(s, T0 + 70_000);
    expect(w.endMs).toBe(T0 + 610_000);
    expect(w.startMs).toBe(T0 + 10_000);
    expect(w.pausedAtMs).toBe(0);
  });

  it('en pausa: el reloj congelado marca lo que queda', () => {
    const p = pauseSession(s, T0 + 70_000); // quedan 9 min
    const w = liveWindow(p, T0 + 999_000);
    expect(w.pausedAtMs).toBe(T0 + 70_000);
    expect(w.endMs - w.pausedAtMs).toBe(540_000);
    expect(w.endMs - w.startMs).toBe(600_000);
  });
});

describe('extendSession (+1′)', () => {
  it('alarga el rato y mueve el final', () => {
    const s = startSession(
      { ...DEFAULT_TIMER_CONFIG, minutes: 10, prepSeconds: 0 },
      '2026-11-30',
      T0,
    );
    const e = extendSession(s);
    expect(e.config.minutes).toBe(11);
    expect(sessionEndsAt(e, T0)).toBe(T0 + 660_000);
    expect(
      extendSession({ ...s, config: { ...s.config, minutes: 120 } }).config
        .minutes,
    ).toBe(120);
  });
});
