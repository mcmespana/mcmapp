/**
 * El audio del temporizador de oración cuando iOS se lo quita a la app.
 *
 * Qué se rompe para la persona si algo de aquí falla: una llamada o Siri paran
 * el audio a mitad del rato, la app cree que la campana va a sonar, quita el
 * aviso de fin y el rato acaba en silencio.
 *
 * El audio de mentira copia lo que hace el de verdad (Audio API 1.0.x): al
 * interrumpirlo el reloj se para, pero `state` SIGUE diciendo `'running'`.
 */
import { AudioManager } from 'react-native-audio-api';
import { createPrayerAudio } from '@/services/prayerTimer/audio';
import { bellAudioState } from '@/utils/prayerCapabilities';

const mockMovil = { parado: false, dejaReanudar: true, perdidoMs: 0, desde: 0 };
const mockReanudar = jest.fn();

jest.mock('react-native-audio-api', () => {
  const reloj = () =>
    ((mockMovil.parado ? mockMovil.desde : Date.now()) - mockMovil.perdidoMs) /
    1000;
  const param = () => ({
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
  });
  class AudioContext {
    state = 'running';
    sampleRate = 8000;
    destination = {};
    onerror: (() => void) | null = null;
    get currentTime() {
      return reloj();
    }
    async resume() {
      mockReanudar();
      if (!mockMovil.dejaReanudar) throw new Error('en llamada');
      if (mockMovil.parado) {
        mockMovil.perdidoMs += Date.now() - mockMovil.desde;
        mockMovil.parado = false;
      }
    }
    async close() {
      this.state = 'closed';
    }
    createBuffer = () => ({ copyToChannel: jest.fn() });
    createGain = () => ({ gain: param(), connect: jest.fn() });
    createBufferSource = () => ({
      connect: jest.fn(),
      start: jest.fn(),
      stop: jest.fn(),
    });
  }
  return {
    AudioContext,
    AudioManager: {
      setSystemOptions: jest.fn(),
      setAudioSessionActivity: jest.fn(async () => {}),
      getSystemVolume: jest.fn(() => 0.8),
    },
  };
});

const interrumpe = () => {
  mockMovil.parado = true;
  mockMovil.desde = Date.now();
};

beforeEach(() => {
  jest.useFakeTimers({ now: 1_000_000 });
  jest.clearAllMocks();
  Object.assign(mockMovil, {
    parado: false,
    dejaReanudar: true,
    perdidoMs: 0,
    desde: 0,
  });
});
afterEach(async () => {
  abiertos.forEach((a) => a.close());
  abiertos = [];
  await jest.advanceTimersByTimeAsync(30_000);
  jest.useRealTimers();
});

type Audio = Awaited<ReturnType<typeof createPrayerAudio>>;
let abiertos: Audio[] = [];
const abre = async () => {
  const a = await createPrayerAudio();
  abiertos.push(a);
  return a;
};

/** Lo que hace el rato en cada tic (250 ms). Devuelve lo que fue viendo. */
async function tics(a: Audio, ms: number) {
  const visto: string[] = [];
  for (let t = 0; t < ms; t += 250) {
    await jest.advanceTimersByTimeAsync(250);
    const e = bellAudioState('cuenco', {
      running: a.isRunning(),
      lag: a.lag(),
      volume: a.volume(),
    });
    if (e === 'wake') a.wake();
    if (e === 'rearm') a.schedule([{ kind: 'end', inSeconds: 60 }], 'cuenco');
    visto.push(e);
  }
  return visto;
}

it('durante una llamada no se fía NUNCA de la campana, aunque el contexto diga «running»', async () => {
  const a = await abre();
  a.schedule([{ kind: 'end', inSeconds: 300 }], 'cuenco');
  expect(new Set(await tics(a, 5000))).toEqual(new Set(['ok']));

  mockMovil.dejaReanudar = false;
  interrumpe();
  const visto = await tics(a, 30_000);
  expect(visto.slice(4)).not.toContain('ok');
  expect(visto.slice(4)).not.toContain('rearm');
  // Insiste, pero sin machacar al sistema cuatro veces por segundo.
  expect(mockReanudar.mock.calls.length).toBeGreaterThan(5);
  expect(mockReanudar.mock.calls.length).toBeLessThan(20);
});

it('al acabar la llamada recupera el audio y vuelve a programar las campanas', async () => {
  const a = await abre();
  a.schedule([{ kind: 'end', inSeconds: 300 }], 'cuenco');
  mockMovil.dejaReanudar = false;
  interrumpe();
  await tics(a, 20_000);
  mockMovil.dejaReanudar = true;
  const visto = await tics(a, 5000);
  expect(visto).toContain('rearm');
  expect(visto.at(-1)).toBe('ok');
});

it('otra app con sonido no le quita el audio: se mezclan', async () => {
  await abre();
  expect(AudioManager.setSystemOptions).toHaveBeenCalledWith({
    ios: expect.objectContaining({
      category: 'playback',
      options: ['mixWithOthers'],
    }),
  });
});

it('cerrar un temporizador no apaga el audio del que se acaba de abrir', async () => {
  const viejo = await abre();
  viejo.close();
  const nuevo = await abre();
  await jest.advanceTimersByTimeAsync(30_000);
  expect(AudioManager.setAudioSessionActivity).not.toHaveBeenCalled();
  nuevo.close();
  await jest.advanceTimersByTimeAsync(30_000);
  expect(AudioManager.setAudioSessionActivity).toHaveBeenCalledWith(false);
});
