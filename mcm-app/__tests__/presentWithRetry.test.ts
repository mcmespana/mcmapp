/**
 * `presentWithRetry`: la hoja que iOS no puede presentar al primer intento
 * («No presenting view controller found», Sentry MCMAPP-48) se reintenta
 * una vez; si tampoco, se avisa para que no se quede «abierta» sin verse.
 */
import { presentWithRetry } from '@/utils/presentWithRetry';

const flush = () =>
  new Promise((r) => jest.requireActual('timers').setImmediate(r));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function setup(results: boolean[], wanted = () => true) {
  const present = jest.fn(() =>
    results.shift() ? Promise.resolve() : Promise.reject(new Error('no VC')),
  );
  const onGiveUp = jest.fn();
  const onDropped = jest.fn();
  const cancel = presentWithRetry({
    present,
    wanted,
    onGiveUp,
    onDropped,
    delayMs: 100,
  });
  return { present, onGiveUp, onDropped, cancel };
}

it('a la primera: no reintenta', async () => {
  const t = setup([true]);
  await flush();
  jest.advanceTimersByTime(200);
  expect(t.present).toHaveBeenCalledTimes(1);
  expect(t.onGiveUp).not.toHaveBeenCalled();
});

it('falla y a la segunda sí: se abre sin avisar', async () => {
  const t = setup([false, true]);
  await flush();
  jest.advanceTimersByTime(100);
  await flush();
  expect(t.present).toHaveBeenCalledTimes(2);
  expect(t.onGiveUp).not.toHaveBeenCalled();
});

it('falla las dos: se rinde (el padre la da por cerrada)', async () => {
  const t = setup([false, false]);
  await flush();
  jest.advanceTimersByTime(100);
  await flush();
  expect(t.onGiveUp).toHaveBeenCalledTimes(1);
});

it('se cierra antes del reintento: no reintenta y queda sin abrir', async () => {
  const t = setup([false, true]);
  await flush();
  t.cancel();
  jest.advanceTimersByTime(200);
  expect(t.present).toHaveBeenCalledTimes(1);
  expect(t.onDropped).toHaveBeenCalledTimes(1);
  expect(t.onGiveUp).not.toHaveBeenCalled();
});

it('ya no se quiere al llegar el reintento: no reintenta', async () => {
  let open = true;
  const t = setup([false, true], () => open);
  await flush();
  open = false;
  jest.advanceTimersByTime(100);
  expect(t.present).toHaveBeenCalledTimes(1);
  expect(t.onDropped).toHaveBeenCalledTimes(1);
});
