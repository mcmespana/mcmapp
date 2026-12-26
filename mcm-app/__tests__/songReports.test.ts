/**
 * Lo que manda la gente sobre las canciones (`services/songReports.ts`): al
 * Buzón del editor por la web, y a Firebase con la misma clave si no contesta.
 */
import { set, ref } from 'firebase/database';
import { __setNetworkState } from '@/__mocks__/expo-network';
import { sendSongReport } from '@/services/songReports';
import { __resetWebChoirsForTests } from '@/utils/webChoirs';

const fetchMock = jest.fn();
const enviado = (n = 0) => JSON.parse(fetchMock.mock.calls[n][1].body);
const contesta = (status: number, body: object) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

beforeEach(() => {
  jest.clearAllMocks();
  __resetWebChoirsForTests();
  __setNetworkState({ isConnected: true, isInternetReachable: true });
  (set as jest.Mock).mockResolvedValue(undefined);
  global.fetch = fetchMock as never;
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(contesta(200, { ok: true, copia: true }));
});

it('va por la web, y a Firebase no se escribe nada', async () => {
  await sendSongReport('fallitos/catZotros/Alzad', { description: 'mal' });
  expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/avisos$/);
  const { ruta, datos } = enviado();
  expect(ruta).toMatch(/^fallitos\/catZotros\/Alzad\/.+/);
  expect(datos).toEqual({ description: 'mal' });
  expect(set).not.toHaveBeenCalled();
});

it('si la web no contesta, a Firebase con la misma clave', async () => {
  fetchMock.mockRejectedValue(new Error('timeout'));
  await sendSongReport('solicitudes', { title: 'Nueva' });
  const { ruta } = enviado();
  expect(jest.mocked(ref).mock.calls.at(-1)?.[1]).toBe(`songs/${ruta}`);
  expect((set as jest.Mock).mock.calls[0][1]).toEqual({ title: 'Nueva' });
});

it('sin conexión lo dice; si nadie espera, queda en la cola de Firebase', async () => {
  fetchMock.mockRejectedValue(new Error('Network request failed'));
  __setNetworkState({ isConnected: false, isInternetReachable: false });
  await expect(
    sendSongReport('solicitudes', { title: 'Nueva' }),
  ).rejects.toThrow('No hay conexión');
  expect(set).not.toHaveBeenCalled();
  await sendSongReport('fallitos', { message: 'rota' }, { sinPrisa: true });
  expect(set).toHaveBeenCalledTimes(1);
});
