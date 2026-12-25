/**
 * Las frases de los avisos de la mañana: si un día no contesta (sin red), los
 * demás conservan la suya; antes el tope de tiempo las tiraba todas.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { get } from 'firebase/database';
import { loadReminderPhrases } from '@/services/dailyPhraseNotices';
import { DAILY_READINGS_PREFIX } from '@/utils/dailyReadingsCache';

jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: jest.fn() }));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

it('un día sin frase y sin red no deja a los demás sin la suya', async () => {
  // Sin red, Firebase no falla: se queda esperando.
  (get as jest.Mock).mockReturnValue(new Promise(() => {}));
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
