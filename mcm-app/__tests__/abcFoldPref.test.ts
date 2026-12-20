/**
 * Qué partituras salen abiertas (`utils/abcFoldPref.ts`): ninguna de serie;
 * se recuerda el último gesto con cada instrumento y sobrevive a la sesión.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ABC_SCORES_OPEN_KEY,
  __resetAbcScoresPrefForTests,
  getOpenAbcScores,
  isAbcScoresPrefLoaded,
  loadAbcScoresPref,
  setAbcScoreOpen,
} from '@/utils/abcFoldPref';

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetAbcScoresPrefForTests();
});

it('de serie, todas plegadas', async () => {
  expect(getOpenAbcScores()).toEqual([]);
  expect(isAbcScoresPrefLoaded()).toBe(false);
  expect(await loadAbcScoresPref()).toEqual([]);
  expect(isAbcScoresPrefLoaded()).toBe(true);
});

it('recuerda cada instrumento y lo guarda para la próxima vez', async () => {
  await loadAbcScoresPref();
  setAbcScoreOpen('flauta', true);
  setAbcScoreOpen('trompeta', true);
  setAbcScoreOpen('trompeta', false);
  expect(getOpenAbcScores()).toEqual(['flauta']);
  await Promise.resolve();
  expect(
    JSON.parse((await AsyncStorage.getItem(ABC_SCORES_OPEN_KEY))!),
  ).toEqual(['flauta']);

  __resetAbcScoresPrefForTests();
  expect(await loadAbcScoresPref()).toEqual(['flauta']);
});

it('un valor guardado roto cuenta como «ninguna»', async () => {
  await AsyncStorage.setItem(ABC_SCORES_OPEN_KEY, '{roto');
  expect(await loadAbcScoresPref()).toEqual([]);
});
