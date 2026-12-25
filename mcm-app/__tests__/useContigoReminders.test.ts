/** «Añadir hora» en los recordatorios de Contigo, también cerca de medianoche. */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useContigoReminders } from '@/hooks/useContigoReminders';
import { defaultReminderConfig, MAX_TIMES } from '@/utils/contigoReminders';

const mockLoad = jest.fn();
jest.mock('@/services/contigoReminders', () => ({
  loadReminderConfig: () => mockLoad(),
  saveReminderConfig: jest.fn(async () => {}),
  syncContigoReminders: jest.fn(async () => {}),
  readNoticePermission: jest.fn(async () => 'granted'),
  requestNoticePermission: jest.fn(async () => 'granted'),
}));

async function withTimes(times: string[]) {
  const config = defaultReminderConfig();
  config.revision = { ...config.revision, times, timeDays: undefined };
  mockLoad.mockResolvedValue(config);
  const hook = await renderHook(() => useContigoReminders());
  await waitFor(() => expect(hook.result.current.loaded).toBe(true));
  const add = () => act(async () => hook.result.current.addTime('revision'));
  return { add, times: () => hook.result.current.config.revision.times };
}

it('de 23:30 pasa a 00:30 y cada toque sigue añadiendo hasta el máximo, sin repetir', async () => {
  const { add, times } = await withTimes(['23:30']);
  await add();
  expect(times()).toEqual(['00:30', '23:30']);
  for (let n = 3; n <= MAX_TIMES; n++) {
    await add();
    expect(times()).toHaveLength(n);
  }
  expect(new Set(times()).size).toBe(MAX_TIMES);
  await add();
  expect(times()).toHaveLength(MAX_TIMES);
});

it('de día, una hora más tarde que la última', async () => {
  const { add, times } = await withTimes(['08:15', '21:00']);
  await add();
  expect(times()).toEqual(['08:15', '21:00', '22:00']);
});
