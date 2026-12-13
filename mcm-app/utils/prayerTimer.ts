/**
 * Lógica pura del temporizador de oración de Contigo: configuración, fases,
 * pausas, cuándo suena cada campana y cuántos minutos se apuntan.
 *
 * El tiempo se cuenta con el RELOJ DE PARED (`Date.now()`), no con un
 * contador que suma ticks: si el móvil se bloquea o la app se va al fondo, al
 * volver el rato sigue donde tiene que estar. Por eso la sesión guarda
 * instantes (`startedAt`, `pausedAt`) y no segundos transcurridos.
 *
 * Sin React ni audio: se prueba en `__tests__/prayerTimer.test.ts`. La
 * pantalla es `app/(tabs)/contigo/temporizador.tsx`; el sonido,
 * `services/prayerTimer/audio.ts`.
 */
import {
  PRAYER_AMBIENT_IDS,
  RETIRED_AMBIENTS,
  PRAYER_SOUND_IDS,
  type PrayerAmbientId,
  type PrayerSoundId,
} from '@/utils/prayerSounds';

/** `vibracion` = sin sonido: solo un toque en la mano. */
export type PrayerBellSound = PrayerSoundId | 'vibracion';

export interface PrayerTimerConfig {
  /** Minutos de oración (sin contar la preparación). */
  minutes: number;
  /** Segundos para acomodarse antes de la primera campana. */
  prepSeconds: number;
  /** Cada cuántos minutos suena una campana suave. 0 = nunca. */
  intervalMinutes: number;
  sound: PrayerBellSound;
  ambient: PrayerAmbientId;
  /** Que la pantalla no se apague mientras dura el rato. */
  keepAwake: boolean;
  /** Volumen de las campanas (sobre el del móvil). */
  volume: PrayerVolume;
}

/** Tres niveles: que la campana no dé un susto en mitad del silencio. */
export type PrayerVolume = 'suave' | 'medio' | 'fuerte';
export const VOLUME_OPTIONS: readonly PrayerVolume[] = [
  'suave',
  'medio',
  'fuerte',
];
/** Multiplicador de cada nivel sobre la ganancia de las campanas. */
export const VOLUME_GAIN: Record<PrayerVolume, number> = {
  suave: 0.3,
  medio: 0.55,
  fuerte: 1,
};

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 120;
/** Las duraciones con botón propio. */
export const MINUTE_PRESETS: readonly number[] = [5, 10, 15, 20, 30];
export const PREP_OPTIONS: readonly number[] = [0, 10, 30];
export const INTERVAL_OPTIONS: readonly number[] = [0, 5, 10, 15];

export const DEFAULT_TIMER_CONFIG: PrayerTimerConfig = {
  minutes: 10,
  prepSeconds: 10,
  intervalMinutes: 0,
  sound: 'cuenco',
  ambient: 'silencio',
  keepAwake: true,
  volume: 'medio',
};

/** Las campanadas del final, y cuánto se separan (s). */
export const END_STRIKES = 3;
export const END_STRIKE_GAP_S = 4.5;

const BELL_SOUNDS: readonly string[] = [...PRAYER_SOUND_IDS, 'vibracion'];

function pick<T extends number>(
  raw: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return typeof raw === 'number' && options.includes(raw as T)
    ? (raw as T)
    : fallback;
}

/** Lo guardado puede venir viejo, a medias o roto: siempre sale algo válido. */
export function normalizeTimerConfig(raw: unknown): PrayerTimerConfig {
  const o =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_TIMER_CONFIG;
  const minutes =
    typeof o.minutes === 'number' && Number.isFinite(o.minutes)
      ? clampMinutes(o.minutes)
      : d.minutes;
  return {
    minutes,
    prepSeconds: pick(o.prepSeconds, PREP_OPTIONS, d.prepSeconds),
    intervalMinutes: pick(
      o.intervalMinutes,
      INTERVAL_OPTIONS,
      d.intervalMinutes,
    ),
    sound:
      typeof o.sound === 'string' && BELL_SOUNDS.includes(o.sound)
        ? (o.sound as PrayerBellSound)
        : d.sound,
    ambient:
      typeof o.ambient === 'string' &&
      (PRAYER_AMBIENT_IDS as readonly string[]).includes(o.ambient)
        ? (o.ambient as PrayerAmbientId)
        : typeof o.ambient === 'string' && o.ambient in RETIRED_AMBIENTS
          ? RETIRED_AMBIENTS[o.ambient]
          : d.ambient,
    keepAwake: typeof o.keepAwake === 'boolean' ? o.keepAwake : d.keepAwake,
    volume:
      typeof o.volume === 'string' &&
      (VOLUME_OPTIONS as readonly string[]).includes(o.volume)
        ? (o.volume as PrayerVolume)
        : d.volume,
  };
}

export function clampMinutes(m: number): number {
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(m)));
}

/**
 * Un paso del «más/menos»: de uno en uno hasta 10 (donde cada minuto cuenta)
 * y de cinco en cinco a partir de ahí, cayendo siempre en múltiplos de cinco.
 */
export function stepTimerMinutes(current: number, direction: 1 | -1): number {
  const m = clampMinutes(current);
  if (direction === 1) {
    if (m < 10) return m + 1;
    return clampMinutes(Math.floor(m / 5) * 5 + 5);
  }
  if (m <= 10) return clampMinutes(m - 1);
  return clampMinutes(Math.ceil(m / 5) * 5 - 5);
}

// ── Campanas ──────────────────────────────────────────────────────────────────

export type BellKind = 'start' | 'interval' | 'end';

export interface BellEvent {
  /** Segundos desde que se pulsa «Empezar» (la preparación cuenta). */
  at: number;
  kind: BellKind;
}

/**
 * Todas las campanas de un rato: una al empezar (tras la preparación), las de
 * intervalo y la del final. Una de intervalo que caería en el final no se
 * pone: ya suena la del final.
 */
export function timerBells(config: PrayerTimerConfig): BellEvent[] {
  const start = config.prepSeconds;
  const end = start + config.minutes * 60;
  const out: BellEvent[] = [{ at: start, kind: 'start' }];
  if (config.intervalMinutes > 0) {
    for (
      let t = start + config.intervalMinutes * 60;
      t < end;
      t += config.intervalMinutes * 60
    ) {
      out.push({ at: t, kind: 'interval' });
    }
  }
  out.push({ at: end, kind: 'end' });
  return out;
}

// ── Sesión ────────────────────────────────────────────────────────────────────

export interface PrayerSession {
  id: string;
  config: PrayerTimerConfig;
  /** Fecha local (`YYYY-MM-DD`) en la que se apunta el rato. */
  date: string;
  /** Instante (ms) en que se pulsó «Empezar». */
  startedAt: number;
  /** Instante (ms) en que se pausó, o `null` si corre. */
  pausedAt: number | null;
  /** Total pausado hasta ahora (ms), sin contar la pausa en curso. */
  pausedMs: number;
}

export function startSession(
  config: PrayerTimerConfig,
  date: string,
  now: number,
): PrayerSession {
  return {
    id: `${now.toString(36)}`,
    config,
    date,
    startedAt: now,
    pausedAt: null,
    pausedMs: 0,
  };
}

export function pauseSession(s: PrayerSession, now: number): PrayerSession {
  return s.pausedAt !== null ? s : { ...s, pausedAt: now };
}

export function resumeSession(s: PrayerSession, now: number): PrayerSession {
  if (s.pausedAt === null) return s;
  return {
    ...s,
    pausedAt: null,
    pausedMs: s.pausedMs + Math.max(0, now - s.pausedAt),
  };
}

/**
 * Alarga el rato en marcha (el «+1′» de la pantalla). Cambia la duración de la
 * sesión, no la configuración guardada para la próxima vez.
 */
export function extendSession(s: PrayerSession, minutes = 1): PrayerSession {
  return {
    ...s,
    config: { ...s.config, minutes: clampMinutes(s.config.minutes + minutes) },
  };
}

/** Tiempo corrido desde «Empezar», sin las pausas (ms). */
export function sessionElapsedMs(s: PrayerSession, now: number): number {
  const until = s.pausedAt ?? now;
  return Math.max(0, until - s.startedAt - s.pausedMs);
}

export type PrayerPhase = 'prep' | 'praying' | 'done';

export interface SessionView {
  phase: PrayerPhase;
  paused: boolean;
  /** Lo que queda de preparación (ms); 0 fuera de ella. */
  prepLeftMs: number;
  /** Tiempo rezado (ms), sin la preparación; tope en la duración. */
  prayedMs: number;
  /** Lo que queda de oración (ms). */
  remainingMs: number;
  /** De 0 a 1, sobre la oración (no sobre la preparación). */
  progress: number;
}

export function sessionView(s: PrayerSession, now: number): SessionView {
  const elapsed = sessionElapsedMs(s, now);
  const prepMs = s.config.prepSeconds * 1000;
  const totalMs = s.config.minutes * 60_000;
  const prayedMs = Math.min(totalMs, Math.max(0, elapsed - prepMs));
  const phase: PrayerPhase =
    elapsed < prepMs ? 'prep' : prayedMs >= totalMs ? 'done' : 'praying';
  return {
    phase,
    paused: s.pausedAt !== null,
    prepLeftMs: Math.max(0, prepMs - elapsed),
    prayedMs,
    remainingMs: totalMs - prayedMs,
    progress: totalMs > 0 ? prayedMs / totalMs : 1,
  };
}

/**
 * Las campanas que aún no han sonado, con los segundos que faltan para cada
 * una desde `now`. Es lo que se programa en el reloj del audio al empezar o al
 * reanudar (así un tirón de la interfaz no mueve una campana).
 */
export function pendingBells(
  s: PrayerSession,
  now: number,
): (BellEvent & { inSeconds: number })[] {
  const elapsedS = sessionElapsedMs(s, now) / 1000;
  return timerBells(s.config)
    .filter((b) => b.at >= elapsedS - 0.05)
    .map((b) => ({ ...b, inSeconds: Math.max(0, b.at - elapsedS) }));
}

/** Instante (ms) en que suena la campana final, o `null` si está en pausa. */
export function sessionEndsAt(s: PrayerSession, now: number): number | null {
  if (s.pausedAt !== null) return null;
  const totalS = s.config.prepSeconds + s.config.minutes * 60;
  return now + (totalS * 1000 - sessionElapsedMs(s, now));
}

/**
 * Minutos que se apuntan en Contigo. Si el rato se termina antes, cuenta lo
 * rezado redondeado; menos de medio minuto no se apunta (0).
 */
export function minutesToRecord(prayedMs: number): number {
  if (prayedMs < 30_000) return 0;
  return Math.max(1, Math.round(prayedMs / 60_000));
}

/**
 * Lo que queda apuntado al sumar un rato al de hoy: si ya había minutos
 * apuntados ese día, se suman (un rato por la mañana y otro por la noche).
 */
export function addPrayerMinutes(
  existing: number | undefined,
  add: number,
): number {
  return Math.max(0, existing ?? 0) + Math.max(0, add);
}

/** `mm:ss`, o `h:mm:ss` a partir de una hora. Redondea hacia arriba. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return `${String(m).padStart(2, '0')}:${ss}`;
}

/** «1 minuto», «15 minutos». */
export function minutesLabel(m: number): string {
  return `${m} ${m === 1 ? 'minuto' : 'minutos'}`;
}

/** ¿Una sesión guardada sigue siendo de hoy y tiene sentido retomarla? */
export function isResumable(
  s: PrayerSession | null,
  today: string,
  now: number,
): s is PrayerSession {
  if (!s || s.date !== today) return false;
  // Una pausa de más de tres horas es un rato abandonado.
  if (s.pausedAt !== null && now - s.pausedAt > 3 * 3600_000) return false;
  return true;
}

/** Valida una sesión leída del almacenamiento. */
export function parseSession(raw: unknown): PrayerSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (
    typeof o.id !== 'string' ||
    typeof o.date !== 'string' ||
    typeof o.startedAt !== 'number' ||
    typeof o.pausedMs !== 'number' ||
    !(o.pausedAt === null || typeof o.pausedAt === 'number')
  ) {
    return null;
  }
  return {
    id: o.id,
    date: o.date,
    startedAt: o.startedAt,
    pausedAt: o.pausedAt as number | null,
    pausedMs: o.pausedMs,
    config: normalizeTimerConfig(o.config),
  };
}

// ── Pantalla de bloqueo (Live Activity / notificación de Android) ───────────

export interface LiveWindow {
  /** Inicio (ms) del tramo de oración: `endMs - minutos`. */
  startMs: number;
  /** Cuándo suena la campana final (ms), contando desde `now`. */
  endMs: number;
  /** Instante (ms) de la pausa, o 0 si corre. */
  pausedAtMs: number;
}

/**
 * La ventana que pinta la cuenta atrás del sistema (`Text(timerInterval:)` de
 * SwiftUI): de `startMs` a `endMs`, parada en `pausedAtMs` si está en pausa.
 * En pausa se calcula como si siguiera desde el instante de la pausa, así el
 * reloj congelado marca justo lo que queda.
 */
export function liveWindow(s: PrayerSession, now: number): LiveWindow {
  const at = s.pausedAt ?? now;
  const totalMs = s.config.minutes * 60_000;
  const leftMs =
    (s.config.prepSeconds + s.config.minutes * 60) * 1000 -
    sessionElapsedMs(s, at);
  const endMs = at + Math.max(0, leftMs);
  return { startMs: endMs - totalMs, endMs, pausedAtMs: s.pausedAt ?? 0 };
}
