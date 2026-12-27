/**
 * El acceso guardado a los eventos restringidos es de la ficha, no del móvil:
 * cuando se acaba la sesión de Comunica no puede quedar en disco. Si esto
 * falla, en un móvil prestado se queda escrito a qué eventos va la persona
 * anterior. Sesión y caché de verdad; solo el servidor es de mentira.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  EVENT_ACCESS_CACHE_KEY,
  fetchEventAccess,
} from '@/services/comunica/eventAccess';
import {
  configureSession,
  getAccessToken,
  getSessionState,
  memorySecretStore,
  signIn,
  signOut,
} from '@/services/comunica/session';
import { ComunicaApiError } from '@/services/comunica/client';
import type { Me } from '@/services/comunica/contract';

const mockApi = { getEventAccess: jest.fn() };
jest.mock('@/services/comunica/index', () => ({
  getComunicaApi: () => mockApi,
  isComunicaApiAvailable: () => true,
}));

const tokens = { accessToken: 'a', refreshToken: 'r', expiresIn: 900 };
const me = { personId: 'p1', name: 'Ana' } as unknown as Me;
const refresh = jest.fn();
const saved = () => AsyncStorage.getItem(EVENT_ACCESS_CACHE_KEY);

beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  configureSession({
    refresh,
    logout: async () => undefined as never,
    secrets: memorySecretStore(),
  });
});
afterAll(() => jest.restoreAllMocks());

// Sin reiniciar los módulos entre tests: el borrado se engancha una sola vez
// por arranque y tiene que valer para todas las sesiones que vengan después.
beforeEach(async () => {
  mockApi.getEventAccess.mockResolvedValue({
    generatedAt: '2026-12-09T10:00:00+01:00',
    events: { congreso: { linked: true, self: true, child: false } },
  });
  await signIn(tokens, me);
  await fetchEventAccess({ congreso: true });
  expect(await saved()).toContain('p1');
});

it('al salir se borra', async () => {
  await signOut();
  expect(await saved()).toBeNull();
});

it('si el servidor revoca la sesión, también', async () => {
  refresh.mockRejectedValue(new ComunicaApiError('unauthenticated', 'x', 401));
  await getAccessToken(true);
  expect(getSessionState()).toMatchObject({
    status: 'signedOut',
    reason: 'revoked',
  });
  expect(await saved()).toBeNull();
});
