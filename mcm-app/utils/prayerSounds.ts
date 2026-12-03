/**
 * Los sonidos del temporizador de oración, sintetizados. Sin grabaciones.
 *
 * Igual que el metrónomo (`services/metronome/engine.ts`), aquí no hay ningún
 * fichero de audio: cada campana se calcula muestra a muestra con síntesis
 * aditiva —una suma de parciales que se apagan cada uno a su ritmo— más un
 * golpe corto de ruido que hace de mazo. Así:
 *
 *   - suena igual en iOS, Android y web,
 *   - sale por OTA (no hay que meter nada en el binario),
 *   - no pesa nada en la app,
 *   - y la MISMA función genera el `.wav` que la rama nativa 2.7 mete en el
 *     aviso local de fin de rato (`scripts/generate-prayer-sounds.mjs`), para
 *     que el gong de la pantalla bloqueada sea el mismo que el de la app.
 *
 * Es lógica pura (sin React ni audio): se prueba en
 * `__tests__/prayerSounds.test.ts`. La reproducción vive en
 * `services/prayerTimer/audio.ts`.
 *
 * Las colas se acortaron un 25 % el 3/12/2026 (al usuario le gustaban largas,
 * «pero un poquito menos»): menos `tau` y `seconds`, mismos parciales.
 *
 * Cómo se eligieron los parciales: los cuencos tibetanos tienen parciales
 * inarmónicos en torno a 1 : 2,7 : 5,2 : 8,3 y cada uno «late» (dos modos casi
 * iguales que se baten), que es lo que da el vaivén; un gong grande es grave,
 * con muchos parciales juntos y un ataque que florece; una campana de iglesia
 * sigue el reparto clásico de hum, prime, tercera menor, quinta y nominal; un
 * cuenco de cristal es casi un seno puro con un batido lento.
 */

export type PrayerSoundId = 'cuenco' | 'gong' | 'campana' | 'cristal';
export type PrayerAmbientId = 'silencio' | 'brisa' | 'lluvia';

interface BellPartial {
  /** Múltiplo de la frecuencia base. */
  ratio: number;
  /** Peso relativo del parcial. */
  gain: number;
  /** Constante de tiempo de la caída (s): a 6,9·tau está 60 dB por debajo. */
  tau: number;
  /** Batido (Hz): el parcial se parte en dos modos separados por esto. */
  beat?: number;
}

export interface BellVoice {
  id: PrayerSoundId;
  label: string;
  /** Una línea para el selector. */
  hint: string;
  baseHz: number;
  /** Duración del render (s). Lo que pasa de aquí ya no se oye. */
  seconds: number;
  /** Ataque (s): un gong «florece», una campana es instantánea. */
  attack: number;
  partials: BellPartial[];
  /** El golpe del mazo: ruido filtrado muy corto. */
  mallet: { gain: number; decay: number; tone: number };
}

export const PRAYER_SOUNDS: Record<PrayerSoundId, BellVoice> = {
  cuenco: {
    id: 'cuenco',
    label: 'Cuenco',
    hint: 'Cuenco tibetano, cálido y largo',
    baseHz: 233,
    seconds: 12,
    attack: 0.012,
    partials: [
      { ratio: 1, gain: 1, tau: 2.55, beat: 0.9 },
      { ratio: 2.72, gain: 0.5, tau: 1.8, beat: 1.6 },
      { ratio: 5.18, gain: 0.24, tau: 1.12, beat: 2.4 },
      { ratio: 8.3, gain: 0.1, tau: 0.68 },
      { ratio: 12.1, gain: 0.04, tau: 0.38 },
    ],
    mallet: { gain: 0.12, decay: 0.012, tone: 0.15 },
  },
  gong: {
    id: 'gong',
    label: 'Gong',
    hint: 'Grave y envolvente',
    baseHz: 98,
    seconds: 12,
    attack: 0.09,
    partials: [
      { ratio: 1, gain: 1, tau: 2.85, beat: 0.4 },
      { ratio: 1.52, gain: 0.6, tau: 2.33, beat: 0.7 },
      { ratio: 2.03, gain: 0.55, tau: 1.95 },
      { ratio: 2.48, gain: 0.4, tau: 1.65, beat: 1.1 },
      { ratio: 2.97, gain: 0.3, tau: 1.35 },
      { ratio: 3.51, gain: 0.22, tau: 1.05, beat: 1.5 },
      { ratio: 4.2, gain: 0.14, tau: 0.75 },
      { ratio: 5.4, gain: 0.08, tau: 0.52 },
    ],
    mallet: { gain: 0.22, decay: 0.03, tone: 0.06 },
  },
  campana: {
    id: 'campana',
    label: 'Campana',
    hint: 'Campana de capilla, clara',
    baseHz: 330,
    seconds: 8,
    attack: 0.003,
    partials: [
      { ratio: 0.5, gain: 0.35, tau: 2.7 },
      { ratio: 1, gain: 0.5, tau: 2.1, beat: 0.5 },
      { ratio: 1.19, gain: 0.45, tau: 1.65 },
      { ratio: 1.5, gain: 0.25, tau: 1.35 },
      { ratio: 2, gain: 0.6, tau: 1.2, beat: 0.8 },
      { ratio: 2.99, gain: 0.18, tau: 0.68 },
      { ratio: 4.02, gain: 0.1, tau: 0.38 },
    ],
    mallet: { gain: 0.18, decay: 0.006, tone: 0.4 },
  },
  cristal: {
    id: 'cristal',
    label: 'Cristal',
    hint: 'Cuenco de cristal, muy suave',
    baseHz: 528,
    seconds: 11,
    attack: 0.05,
    partials: [
      { ratio: 1, gain: 1, tau: 2.7, beat: 0.6 },
      { ratio: 2, gain: 0.07, tau: 1.2 },
      { ratio: 3, gain: 0.025, tau: 0.6 },
    ],
    mallet: { gain: 0.03, decay: 0.01, tone: 0.1 },
  },
};

export const PRAYER_SOUND_IDS: readonly PrayerSoundId[] = [
  'cuenco',
  'gong',
  'campana',
  'cristal',
];

export const PRAYER_AMBIENTS: Record<
  PrayerAmbientId,
  { id: PrayerAmbientId; label: string; hint: string }
> = {
  silencio: { id: 'silencio', label: 'Silencio', hint: 'Solo las campanas' },
  brisa: { id: 'brisa', label: 'Brisa', hint: 'Un rumor que va y viene' },
  lluvia: { id: 'lluvia', label: 'Lluvia', hint: 'Lluvia fina, constante' },
};

export const PRAYER_AMBIENT_IDS: readonly PrayerAmbientId[] = [
  'silencio',
  'brisa',
  'lluvia',
];

/** Pico al que se normaliza todo lo renderizado. */
export const RENDER_PEAK = 0.9;

/** Generador pseudoaleatorio con semilla (mulberry32): el ruido sale igual siempre. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalize(out: Float32Array, peak: number): Float32Array {
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    const v = Math.abs(out[i]);
    if (v > max) max = v;
  }
  if (max > 0) {
    const k = peak / max;
    for (let i = 0; i < out.length; i++) out[i] *= k;
  }
  return out;
}

/**
 * Suma un seno con envolvente «ataque × caída exponencial». Se usa una
 * rotación (dos multiplicaciones por muestra) en vez de `Math.sin`: con
 * cientos de miles de muestras por campana, es lo que hace que el render tarde
 * décimas y no segundos en un móvil.
 */
function addPartial(
  out: Float32Array,
  sampleRate: number,
  hz: number,
  gain: number,
  tau: number,
  attack: number,
  phase: number,
) {
  if (hz <= 0 || hz >= sampleRate / 2) return;
  const w = (2 * Math.PI * hz) / sampleRate;
  const c = Math.cos(w);
  const s = Math.sin(w);
  let x = Math.cos(phase);
  let y = Math.sin(phase);
  let env = gain;
  const decay = Math.exp(-1 / (tau * sampleRate));
  let rise = 1; // 1 - (1 - e^{-t/attack}) → arranca en 1 y cae a 0
  const riseK = Math.exp(-1 / (Math.max(attack, 1e-4) * sampleRate));
  for (let i = 0; i < out.length; i++) {
    out[i] += y * env * (1 - rise);
    const nx = x * c - y * s;
    y = x * s + y * c;
    x = nx;
    env *= decay;
    rise *= riseK;
    // La rotación acumula error de redondeo: se re-normaliza de vez en cuando.
    if ((i & 1023) === 0) {
      const r = 1 / Math.sqrt(x * x + y * y);
      x *= r;
      y *= r;
    }
  }
}

/** Funde a cero el final para que nunca termine en seco. */
function fadeOut(out: Float32Array, sampleRate: number, seconds: number) {
  const n = Math.min(out.length, Math.floor(seconds * sampleRate));
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[out.length - 1 - i] *= k * k;
  }
}

/**
 * Una campanada completa del sonido `id`, mono, normalizada a `RENDER_PEAK`.
 * Dura `PRAYER_SOUNDS[id].seconds`.
 */
export function renderBell(
  id: PrayerSoundId,
  sampleRate: number,
): Float32Array {
  const voice = PRAYER_SOUNDS[id];
  const out = new Float32Array(Math.floor(voice.seconds * sampleRate));
  const rnd = seededRandom(voice.baseHz * 31 + voice.partials.length);

  voice.partials.forEach((p, idx) => {
    const hz = voice.baseHz * p.ratio;
    const phase = idx * 1.3;
    if (p.beat) {
      // Dos modos casi iguales que se baten: el vaivén del cuenco.
      addPartial(
        out,
        sampleRate,
        hz - p.beat / 2,
        p.gain / 2,
        p.tau,
        voice.attack,
        phase,
      );
      addPartial(
        out,
        sampleRate,
        hz + p.beat / 2,
        p.gain / 2,
        p.tau * 0.92,
        voice.attack,
        phase + 0.7,
      );
    } else {
      addPartial(out, sampleRate, hz, p.gain, p.tau, voice.attack, phase);
    }
  });

  // El mazo: ruido con un paso bajo de un polo (tone: 0 = sordo, 1 = brillante).
  const { gain, decay, tone } = voice.mallet;
  const n = Math.min(out.length, Math.floor(decay * 8 * sampleRate));
  const k = Math.exp(-1 / (decay * sampleRate));
  let env = gain;
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += tone * (rnd() * 2 - 1 - lp);
    out[i] += lp * env;
    env *= k;
  }

  fadeOut(out, sampleRate, 1.2);
  return normalize(out, RENDER_PEAK);
}

/** Duración del bucle de los fondos (s). */
export const AMBIENT_LOOP_SECONDS = 16;
/** Fundido con el que se cose el final del bucle con su principio (s). */
const LOOP_SEAM_SECONDS = 0.5;

/**
 * Un bucle de fondo que se puede repetir sin costura: se renderiza un poco
 * más largo y la cola se funde sobre el principio.
 *
 *  - `brisa`: ruido marrón (grave, como viento o mar lejano) con dos oleadas
 *    lentas por vuelta.
 *  - `lluvia`: ruido rosa sin graves ni agudos, constante.
 *
 * Devuelve `null` para `silencio`. Normalizado a la mitad de `RENDER_PEAK`:
 * el fondo acompaña, no tapa a las campanas.
 */
export function renderAmbient(
  id: PrayerAmbientId,
  sampleRate: number,
): Float32Array | null {
  if (id === 'silencio') return null;
  const len = Math.floor(AMBIENT_LOOP_SECONDS * sampleRate);
  const seam = Math.floor(LOOP_SEAM_SECONDS * sampleRate);
  const raw = new Float32Array(len + seam);
  const rnd = seededRandom(id === 'brisa' ? 7 : 11);

  if (id === 'brisa') {
    let b = 0;
    for (let i = 0; i < raw.length; i++) {
      b = (b + 0.02 * (rnd() * 2 - 1)) / 1.02;
      // Dos oleadas por vuelta: el seno al cuadrado es periódico en `len`.
      const swell = Math.sin((2 * Math.PI * i) / len);
      raw[i] = b * (0.45 + 0.55 * swell * swell);
    }
  } else {
    // Ruido rosa (filtro de Paul Kellet) con un paso alto y un paso bajo.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let hp = 0;
    let prev = 0;
    let lp = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = rnd() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = b0 + b1 + b2 + white * 0.1848;
      hp = 0.97 * (hp + pink - prev);
      prev = pink;
      lp += 0.35 * (hp - lp);
      raw[i] = lp;
    }
  }

  const out = raw.slice(0, len);
  for (let i = 0; i < seam; i++) {
    const k = i / seam;
    out[i] = out[i] * k + raw[len + i] * (1 - k);
  }
  return normalize(out, RENDER_PEAK / 2);
}

/** WAV PCM de 16 bits, mono. Para el sonido del aviso local de la 2.7. */
export function encodeWav(
  samples: Float32Array,
  sampleRate: number,
): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return bytes;
}
