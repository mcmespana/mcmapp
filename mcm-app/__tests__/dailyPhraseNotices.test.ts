/**
 * La frase que lleva el aviso de la mañana de Contigo
 * (`services/dailyPhraseNotices.ts`): cada día la SUYA, sacada de lo que haya
 * en el móvil o en Firebase, y sin que un fallo de red deje sin avisos.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { get } from 'firebase/database';
import {
  clearReminderPhrases,
  loadReminderPhrases,
} from '@/services/dailyPhraseNotices';
import { DAILY_READINGS_PREFIX } from '@/utils/dailyReadingsCache';

jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: () => ({}) }));

const mockGet = get as unknown as jest.Mock;

const LUNES = '2027-02-01';
const MARTES = '2027-02-02';

const evangelio = (frase: string) =>
  `En aquel tiempo, Jesús dijo a sus discípulos: «${frase}»`;
const FRASE_A = 'Yo soy la luz del mundo, quien me sigue no camina a oscuras.';
const FRASE_B = 'Permaneced en mi amor como yo permanezco en el del Padre.';

/** Lo que hay en Firebase; `null` = sin conexión. */
let server: Record<string, unknown> | null;

const saveReadings = (date: string, frase: string, cita: string) =>
  AsyncStorage.setItem(
    `${DAILY_READINGS_PREFIX}${date}`,
    JSON.stringify({ evangelio: { texto: evangelio(frase), cita } }),
  );
const node = (frase: string, cita: string) => ({
  activoTexto: 'dominicos',
  dominicosEvangelioTexto: evangelio(frase),
  dominicosCita: cita,
});

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  server = {};
  mockGet.mockReset();
  mockGet.mockImplementation(async ({ path }: { path: string }) => {
    if (!server) throw new Error('Client is offline.');
    const value = server[path];
    return { exists: () => value !== undefined, val: () => value };
  });
});

afterEach(() => {
  jest.useRealTimers();
});

it('cada día lleva la frase y la cita de SU evangelio, esté en el móvil o en Firebase', async () => {
  await saveReadings(LUNES, FRASE_A, 'Juan 8,12');
  server = {
    [`seccion_oracion/lecturas/${MARTES}/evangelio`]: node(
      FRASE_B,
      'Juan 15,9',
    ),
  };
  expect(await loadReminderPhrases([LUNES, MARTES])).toEqual({
    [LUNES]: { text: FRASE_A, source: 'Juan 8,12' },
    [MARTES]: { text: FRASE_B, source: 'Juan 15,9' },
  });
});

it('sin red salen las de los días que ya están en el móvil, y solo esas', async () => {
  server = null;
  await saveReadings(LUNES, FRASE_A, 'Juan 8,12');
  expect(await loadReminderPhrases([LUNES, MARTES])).toEqual({
    [LUNES]: { text: FRASE_A, source: 'Juan 8,12' },
  });
});

it('lo que se quedó sin frase por falta de red la recibe al volver', async () => {
  server = null;
  await loadReminderPhrases([LUNES]);
  server = {
    [`seccion_oracion/lecturas/${LUNES}/evangelio`]: node(FRASE_A, 'Juan 8,12'),
  };
  expect((await loadReminderPhrases([LUNES]))[LUNES]?.text).toBe(FRASE_A);
});

it('una frase ya buscada sirve después sin conexión', async () => {
  server = {
    [`seccion_oracion/lecturas/${LUNES}/evangelio`]: node(FRASE_A, 'Juan 8,12'),
  };
  await loadReminderPhrases([LUNES]);
  server = null;
  expect((await loadReminderPhrases([LUNES]))[LUNES]?.text).toBe(FRASE_A);
});

it('una frase puesta para una fecha manda sobre el evangelio ese día', async () => {
  await saveReadings(LUNES, FRASE_A, 'Juan 8,12');
  await saveReadings(MARTES, FRASE_B, 'Juan 15,9');
  server = {
    'frases/data': {
      modo: 'evangelio',
      frases: [],
      fechas: { [MARTES]: { texto: 'Hoy es fiesta.', fuente: 'MCM' } },
    },
  };
  const out = await loadReminderPhrases([LUNES, MARTES]);
  expect(out[LUNES].text).toBe(FRASE_A);
  expect(out[MARTES]).toEqual({ text: 'Hoy es fiesta.', source: 'MCM' });
});

it('al olvidar las frases, el aviso recoge las nuevas', async () => {
  await saveReadings(LUNES, FRASE_A, 'Juan 8,12');
  await loadReminderPhrases([LUNES]);
  await saveReadings(LUNES, FRASE_B, 'Juan 15,9');
  await clearReminderPhrases();
  expect((await loadReminderPhrases([LUNES]))[LUNES].text).toBe(FRASE_B);
});

it('algo ilegible en el móvil no deja sin frase: se pide a Firebase', async () => {
  await AsyncStorage.setItem(`${DAILY_READINGS_PREFIX}${LUNES}`, '{roto');
  await AsyncStorage.setItem('frases_contigo_data', '<html>');
  await AsyncStorage.setItem('@contigo_phrase_by_date', 'null');
  server = {
    [`seccion_oracion/lecturas/${LUNES}/evangelio`]: node(FRASE_A, 'Juan 8,12'),
  };
  expect((await loadReminderPhrases([LUNES]))[LUNES]?.text).toBe(FRASE_A);
});

it('si la red se queda colgada, no retiene los avisos', async () => {
  mockGet.mockImplementation(() => new Promise(() => {}));
  const done = jest.fn();
  void loadReminderPhrases([LUNES]).then(done);
  await jest.advanceTimersByTimeAsync(15_000);
  expect(done).toHaveBeenCalledWith({});
});

it('un día sin frase y sin red no deja a los demás sin la suya', async () => {
  // Sin red, Firebase no falla: se queda esperando.
  mockGet.mockImplementation(() => new Promise(() => {}));
  await AsyncStorage.setItem(
    '@contigo_phrase_by_date',
    JSON.stringify({ '2026-12-26': { text: 'Ya sacada', source: 'gospel' } }),
  );
  await AsyncStorage.setItem('frases_contigo_data', JSON.stringify([]));
  // El 28 tiene la lectura en el móvil; el 27, no.
  await AsyncStorage.setItem(
    `${DAILY_READINGS_PREFIX}2026-12-28`,
    JSON.stringify({
      evangelio: {
        texto:
          'En aquel tiempo, dijo Jesús a sus discípulos: «Amaos unos a otros como yo os he amado».',
        cita: 'Juan 15,12',
      },
    }),
  );
  const result = loadReminderPhrases([
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
  ]);
  await jest.advanceTimersByTimeAsync(6100);
  const phrases = await result;
  expect(phrases['2026-12-26']?.text).toBe('Ya sacada');
  expect(phrases['2026-12-27']).toBeUndefined();
  expect(phrases['2026-12-28']?.text).toBeTruthy();
});
