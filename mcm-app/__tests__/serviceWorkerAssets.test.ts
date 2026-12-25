/**
 * El service worker de la web (`public/sw.js`), ejecutado de verdad con una
 * caché de mentira: los bundles con hash ya guardados no vuelven a la red en
 * cada visita; lo que puede cambiar con el mismo nombre, sí.
 */
import fs from 'fs';
import path from 'path';

const source = fs.readFileSync(
  path.resolve(__dirname, '../public/sw.js'),
  'utf8',
);
const ORIGIN = 'https://app.test';
const BUNDLE = '/_expo/static/js/web/entry-0123456789abcdef0123.js';

type Handler = (event: unknown) => void;

function boot(stored: Record<string, string>) {
  const handlers: Record<string, Handler> = {};
  const cache = {
    match: async (r: { url: string }) => stored[new URL(r.url).pathname],
    put: jest.fn(async () => {}),
    keys: async () => [],
    delete: jest.fn(),
  };
  const fetchMock = jest.fn(async () => ({
    status: 200,
    type: 'basic',
    clone: () => 'copia',
  }));
  const self = {
    addEventListener: (t: string, h: Handler) => (handlers[t] = h),
    location: { origin: ORIGIN },
  };
  // eslint-disable-next-line no-new-func
  new Function('self', 'caches', 'fetch', 'Request', 'Response', source)(
    self,
    { open: async () => cache },
    fetchMock,
    class {},
    { error: () => 'error' },
  );
  const get = async (pathname: string) => {
    let answer: unknown;
    const waits: Promise<unknown>[] = [];
    handlers.fetch({
      request: {
        method: 'GET',
        url: ORIGIN + pathname,
        mode: 'no-cors',
        headers: { get: () => '*/*' },
      },
      respondWith: (p: unknown) => (answer = p),
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    const value = await answer;
    await Promise.all(waits);
    return value;
  };
  return { get, fetchMock, cache };
}

it('un bundle con hash ya guardado no vuelve a la red', async () => {
  const sw = boot({ [BUNDLE]: 'guardado' });
  expect(await sw.get(BUNDLE)).toBe('guardado');
  expect(sw.fetchMock).not.toHaveBeenCalled();
});

it('un bundle nuevo se baja y se guarda', async () => {
  const sw = boot({});
  await sw.get(BUNDLE);
  expect(sw.fetchMock).toHaveBeenCalledTimes(1);
  expect(sw.cache.put).toHaveBeenCalledTimes(1);
});

it('lo que puede cambiar con el mismo nombre se sigue revalidando', async () => {
  const sw = boot({ '/manifest.json': 'guardado' });
  expect(await sw.get('/manifest.json')).toBe('guardado');
  expect(sw.fetchMock).toHaveBeenCalledTimes(1);
});
