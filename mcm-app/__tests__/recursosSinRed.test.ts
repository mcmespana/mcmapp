/**
 * La estantería de lecturas sin cobertura: se pinta lo último que se vio y, al
 * volver la red, manda lo de la nube.
 *
 * Va en su propio fichero porque la suscripción es una para toda la app (vive
 * en el módulo): hace falta una app recién abierta, sin nada en memoria.
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useRecursos } from '@/hooks/useRecursos';
import { installFakeRtdb } from './helpers/fakeRtdb';

const lectura = (titulo: string) => ({
  tipo: 'libro',
  titulo,
  estado: 'oficial',
  propuestoPor: { uid: 'ade', nombre: 'Ade' },
  createdAt: 1,
});

it('abre con lo guardado, y al volver la red se pone al día y lo guarda', async () => {
  const server = installFakeRtdb();
  await AsyncStorage.setItem(
    '@contigo_recursos_cache',
    JSON.stringify({ items: { a: lectura('La de ayer') } }),
  );
  server.cut();
  const { result, unmount } = await renderHook(() => useRecursos());
  await act(async () => {});
  expect(result.current.loaded).toBe(true);
  expect(result.current.oficiales.map((r) => r.titulo)).toEqual(['La de ayer']);

  server.restore();
  await act(async () => {
    server.push('recursos/items', { b: lectura('La de hoy') });
  });
  expect(result.current.oficiales.map((r) => r.titulo)).toEqual(['La de hoy']);
  expect(await AsyncStorage.getItem('@contigo_recursos_cache')).toContain(
    'La de hoy',
  );
  await unmount();
});
