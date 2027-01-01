/**
 * El sonido del temporizador de oración: campanas y fondo.
 *
 * Como el metrónomo (`services/metronome/engine.ts`), va sobre
 * `react-native-audio-api`, que es Web Audio en iOS y Android y reexporta el
 * del navegador en web: el mismo código en las tres. Los sonidos no son
 * grabaciones: se sintetizan una vez (`utils/prayerSounds.ts`, menos de un
 * segundo para todos) y se guardan en memoria como `AudioBuffer`.
 *
 * Las campanas se programan en el RELOJ DEL AUDIO (`ctx.currentTime`), no con
 * `setTimeout`: un tirón de la interfaz no las mueve. Al pausar se cancelan
 * las pendientes y al reanudar se vuelven a programar (`pendingBells`).
 *
 * Con la app en el fondo o el móvil bloqueado, el binario 2.6 no tiene audio
 * en segundo plano: el sistema duerme el contexto y la campana no suena. Para
 * eso está el aviso local de `services/prayerTimer/notice.ts`. Desde la 2.7 el
 * audio sigue en segundo plano, pero otra app (música, una llamada) puede
 * quitárnoslo: `isRunning`, `lag`, `volume` y `wake` dejan al hook comprobarlo
 * antes de fiarse de la campana y volver a programarla al recuperarlo.
 *
 * OJO con `ctx.state`: cuando iOS nos para el audio (una llamada, Siri, una
 * alarma) SIGUE diciendo `'running'`; solo cambia con nuestros `resume`,
 * `suspend` y `close`. Lo único que no miente es que el reloj avance.
 */
import { Platform } from 'react-native';
import {
  AudioContext,
  AudioManager,
  type AudioBuffer,
  type AudioBufferSourceNode,
  type GainNode,
} from 'react-native-audio-api';
import { holdAudioSession } from '@/services/audioSession';
import { logger } from '@/utils/logger';
import {
  renderAmbient,
  renderBell,
  type PrayerAmbientId,
  type PrayerSoundId,
} from '@/utils/prayerSounds';
import {
  END_STRIKES,
  END_STRIKE_GAP_S,
  VOLUME_GAIN,
  type BellKind,
  type PrayerBellSound,
  type PrayerVolume,
} from '@/utils/prayerTimer';

/** Volumen de cada campanada según para qué suena. */
const STRIKE_GAIN: Record<BellKind, number> = {
  start: 0.85,
  interval: 0.5,
  end: 0.9,
};
/** Cada campanada del final, un poco más suave que la anterior. */
const END_FALLOFF = 0.78;
/** El fondo acompaña: bastante por debajo de las campanas. */
const AMBIENT_GAIN = 0.32;
const AMBIENT_FADE_IN_S = 3;
const AMBIENT_FADE_OUT_S = 6;
/** Lo que tarda en apagarse del todo el final (tres campanadas largas). */
const CLOSE_AFTER_MS = 26_000;
/** Si el reloj del audio lleva este tiempo sin avanzar, está parado. */
const STALL_MS = 1000;
/** Entre intentos de recuperar el audio (en una llamada fallan todos). */
const WAKE_EVERY_MS = 2000;

export interface PrayerAudio {
  /** Una campanada ya, para probar el sonido en el selector. */
  preview: (sound: PrayerSoundId, volume?: PrayerVolume) => void;
  /** Programa estas campanas (sustituye a las que hubiera programadas). */
  schedule: (
    bells: { kind: BellKind; inSeconds: number }[],
    sound: PrayerBellSound,
    volume?: PrayerVolume,
  ) => void;
  /** Quita las campanas programadas que aún no han sonado. */
  cancel: () => void;
  /**
   * ¿El audio está sonando de verdad? Mira si su reloj avanza desde la última
   * vez que se preguntó, así que hay que preguntarlo a menudo (en cada tic).
   */
  isRunning: () => boolean;
  /**
   * Segundos que el reloj del audio se ha quedado atrás del reloj de pared
   * desde la última `schedule`. Si el audio estuvo parado (una interrupción),
   * las campanas programadas sonarían tarde: hay que volver a programarlas.
   */
  lag: () => number;
  /** Volumen multimedia del móvil, de 0 a 1 (`null` si no se sabe). */
  volume: () => number | null;
  /** Intenta reanudar el audio tras una interrupción (no hace nada si corre). */
  wake: () => void;
  startAmbient: (id: PrayerAmbientId) => void;
  /** Funde el fondo y lo para. `afterSeconds`: cuándo empieza a fundirse. */
  stopAmbient: (afterSeconds?: number) => void;
  close: () => void;
}

const bufferCache = new Map<string, AudioBuffer>();

function toBuffer(
  ctx: AudioContext,
  key: string,
  render: (sampleRate: number) => Float32Array | null,
): AudioBuffer | null {
  const cacheKey = `${key}@${ctx.sampleRate}`;
  const cached = bufferCache.get(cacheKey);
  if (cached) return cached;
  const samples = render(ctx.sampleRate);
  if (!samples) return null;
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  bufferCache.set(cacheKey, buffer);
  return buffer;
}

/**
 * `playback`: el rato suena aunque el móvil esté en silencio, como el
 * metrónomo. El volumen lo lleva la persona con los botones.
 *
 * `mixWithOthers`: sin esto, cualquier app que ponga sonido nos quita el audio,
 * y con el móvil bloqueado iOS no deja recuperarlo: la campana no sonaba. A
 * cambio, la música que tuvieras puesta sigue sonando.
 */
function setUpSession() {
  if (Platform.OS !== 'ios') return;
  AudioManager.setSystemOptions({
    ios: {
      category: 'playback',
      options: ['mixWithOthers'],
      notifyOthersOnDeactivation: true,
    },
  });
}

export async function createPrayerAudio(): Promise<PrayerAudio> {
  setUpSession();
  const ctx = new AudioContext();
  if (ctx.state === 'suspended') await ctx.resume();
  const releaseSession = holdAudioSession();

  let scheduled: AudioBufferSourceNode[] = [];
  let ambient: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  let closed = false;
  /** Reloj de pared y del audio en la última `schedule`, para medir el retraso. */
  let armedWall: number | null = null;
  let armedCtx = 0;
  let waking = false;
  let lastWakeAt = 0;
  /** El último avance que se ha visto del reloj del audio. */
  let seenCtx = ctx.currentTime;
  let seenAt = Date.now();

  const isRunning = () => {
    if (closed) return false;
    const t = ctx.currentTime;
    if (t > seenCtx) {
      seenCtx = t;
      seenAt = Date.now();
    }
    return ctx.state === 'running' && Date.now() - seenAt < STALL_MS;
  };

  const wake = () => {
    if (closed || waking || Date.now() - lastWakeAt < WAKE_EVERY_MS) return;
    waking = true;
    lastWakeAt = Date.now();
    // El afinador o el metrónomo pudieron dejar la sesión a su manera.
    setUpSession();
    void ctx
      .resume()
      // Sin `warn`: durante una llamada es lo normal, y se reintenta.
      .catch((e) => logger.info('prayerAudio: resume failed', e))
      .finally(() => {
        waking = false;
      });
  };
  // Android avisa así cuando pierde la salida de audio. En el fondo no corren
  // los temporizadores de JS, pero este aviso sí llega.
  ctx.onerror = wake;

  const strike = (sound: PrayerSoundId, at: number, gain: number) => {
    const buffer = toBuffer(ctx, sound, (sr) => renderBell(sound, sr));
    if (!buffer) return null;
    const source = ctx.createBufferSource();
    const g = ctx.createGain();
    source.buffer = buffer;
    g.gain.setValueAtTime(gain, at);
    source.connect(g);
    g.connect(ctx.destination);
    source.start(at);
    return source;
  };

  const cancel = () => {
    for (const s of scheduled) {
      try {
        s.stop();
      } catch {
        // Ya había sonado: nada que parar.
      }
    }
    scheduled = [];
  };

  const stopAmbient = (afterSeconds = 0) => {
    const a = ambient;
    if (!a) return;
    ambient = null;
    const from = ctx.currentTime + Math.max(0, afterSeconds);
    try {
      a.gain.gain.setValueAtTime(AMBIENT_GAIN, from);
      a.gain.gain.linearRampToValueAtTime(0, from + AMBIENT_FADE_OUT_S);
      a.source.stop(from + AMBIENT_FADE_OUT_S + 0.1);
    } catch (e) {
      logger.warn('prayerAudio: stopAmbient', e);
    }
  };

  return {
    preview(sound, volume = 'medio') {
      if (closed) return;
      strike(
        sound,
        ctx.currentTime + 0.03,
        STRIKE_GAIN.start * VOLUME_GAIN[volume],
      );
    },
    schedule(bells, sound, volume = 'medio') {
      cancel();
      armedWall = Date.now() / 1000;
      armedCtx = ctx.currentTime;
      if (closed || sound === 'vibracion') return;
      const now = ctx.currentTime + 0.05;
      for (const b of bells) {
        const strikes = b.kind === 'end' ? END_STRIKES : 1;
        for (let k = 0; k < strikes; k++) {
          const s = strike(
            sound,
            now + b.inSeconds + k * END_STRIKE_GAP_S,
            STRIKE_GAIN[b.kind] * END_FALLOFF ** k * VOLUME_GAIN[volume],
          );
          if (s) scheduled.push(s);
        }
      }
    },
    cancel,
    isRunning,
    lag() {
      if (armedWall === null) return 0;
      return Date.now() / 1000 - armedWall - (ctx.currentTime - armedCtx);
    },
    volume() {
      try {
        return AudioManager.getSystemVolume();
      } catch {
        return null;
      }
    },
    wake,
    startAmbient(id) {
      if (closed) return;
      stopAmbient();
      const buffer = toBuffer(ctx, `ambient-${id}`, (sr) =>
        renderAmbient(id, sr),
      );
      if (!buffer) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      const t = ctx.currentTime + 0.05;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(AMBIENT_GAIN, t + AMBIENT_FADE_IN_S);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(t);
      ambient = { source, gain };
    },
    stopAmbient,
    close() {
      if (closed) return;
      closed = true;
      // NO se cancelan las campanas: si el rato acaba de terminar, las del
      // final están sonando y pararlas las cortaría en seco. Quien sale antes
      // de tiempo llama antes a `cancel()`. Se deja sonar lo que quede (la
      // última campanada, el fundido del fondo) y luego se cierra.
      stopAmbient();
      setTimeout(() => {
        void ctx
          .close()
          .finally(releaseSession)
          .catch((e) => logger.warn('prayerAudio: close failed', e));
      }, CLOSE_AFTER_MS);
    },
  };
}
