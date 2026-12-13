import {
  AMBIENT_LOOP_SECONDS,
  PRAYER_SOUNDS,
  PRAYER_SOUND_IDS,
  RENDER_PEAK,
  encodeWav,
  renderAmbient,
  renderBell,
  seededRandom,
} from '@/utils/prayerSounds';

// Una frecuencia de muestreo baja: los tests no necesitan alta fidelidad.
const SR = 16000;

function rms(a: Float32Array, from: number, to: number): number {
  let sum = 0;
  for (let i = from; i < to; i++) sum += a[i] * a[i];
  return Math.sqrt(sum / Math.max(1, to - from));
}

describe('renderBell', () => {
  it.each(PRAYER_SOUND_IDS)('%s: dura lo suyo, no satura y se apaga', (id) => {
    const out = renderBell(id, SR);
    expect(out.length).toBe(Math.floor(PRAYER_SOUNDS[id].seconds * SR));
    let peak = 0;
    for (const v of out) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeCloseTo(RENDER_PEAK, 3);
    // El primer segundo suena mucho más que el último.
    const head = rms(out, 0, SR);
    const tail = rms(out, out.length - SR, out.length);
    expect(tail).toBeLessThan(head / 20);
    // Termina en silencio: sin chasquido al cortarse.
    expect(Math.abs(out[out.length - 1])).toBeLessThan(1e-4);
  });

  it('sale siempre igual (el ruido del mazo lleva semilla)', () => {
    expect(renderBell('campana', SR)).toEqual(renderBell('campana', SR));
  });
});

describe('renderAmbient', () => {
  it('el silencio no renderiza nada', () => {
    expect(renderAmbient('silencio', SR)).toBeNull();
  });

  it.each(['brisa', 'naturaleza'] as const)(
    '%s: bucle sin costura y por debajo de las campanas',
    (id) => {
      const out = renderAmbient(id, SR)!;
      expect(out.length).toBe(AMBIENT_LOOP_SECONDS[id] * SR);
      let peak = 0;
      for (const v of out) peak = Math.max(peak, Math.abs(v));
      expect(peak).toBeLessThanOrEqual(RENDER_PEAK / 2 + 1e-6);
      // La costura: el salto del final al principio es como un salto normal.
      let typical = 0;
      for (let i = 1; i < out.length; i++) {
        typical += Math.abs(out[i] - out[i - 1]);
      }
      typical /= out.length - 1;
      expect(Math.abs(out[0] - out[out.length - 1])).toBeLessThan(typical * 8);
    },
  );
});

it('la naturaleza no es más fuerte que la brisa (la lluvia sí lo era)', () => {
  // La lluvia que sustituye tenía un RMS de ~0,11 y se hacía «demasiado
  // fuerte»; la brisa (~0,08) gusta. El fondo nuevo se queda por debajo.
  const rms = (a: Float32Array) => {
    let sum = 0;
    for (const v of a) sum += v * v;
    return Math.sqrt(sum / a.length);
  };
  expect(rms(renderAmbient('naturaleza', SR)!)).toBeLessThan(
    rms(renderAmbient('brisa', SR)!),
  );
});

describe('encodeWav', () => {
  it('cabecera RIFF/WAVE de 16 bits mono', () => {
    const bytes = encodeWav(new Float32Array([0, 1, -1]), 8000);
    const text = String.fromCharCode(...bytes.slice(0, 4));
    expect(text).toBe('RIFF');
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe('WAVE');
    expect(bytes.length).toBe(44 + 6);
    const view = new DataView(bytes.buffer);
    expect(view.getInt16(46, true)).toBe(0x7fff);
    expect(view.getInt16(48, true)).toBe(-0x8000);
  });
});

it('seededRandom es reproducible y está en [0, 1)', () => {
  const a = seededRandom(3);
  const b = seededRandom(3);
  for (let i = 0; i < 100; i++) {
    const v = a();
    expect(v).toBe(b());
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  }
});
