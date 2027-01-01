/**
 * «Lecturas para seguir creciendo»: lo que queda guardado al proponer, editar,
 * promocionar y quitar una lectura, y lo que ve quien abre la estantería (en
 * vivo). Sin cobertura: `recursosSinRed.test.ts`.
 *
 * Si esto falla: la propuesta de alguien sale como recomendación del MCM, un
 * retoque borra quién la propuso, o quitar una lectura se lleva otra.
 */
import * as db from 'firebase/database';
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useRecursos } from '@/hooks/useRecursos';
import {
  deleteRecurso,
  editRecurso,
  promoteRecurso,
  proposeRecurso,
  searchBooks,
  setReaccion,
  unpromoteRecurso,
} from '@/services/recursosService';
import { draftFrom, emptyDraft, type RecursoDraft } from '@/utils/recursos';
import { __setNetworkState } from '../__mocks__/expo-network';
import { installFakeRtdb } from './helpers/fakeRtdb';

// El mock compartido no trae `serverTimestamp`.
jest.mock('firebase/database', () => ({
  ...jest.requireActual<object>('../__mocks__/firebase'),
  serverTimestamp: () => 1,
}));
jest.mock('@/utils/logger', () => ({
  logger: {
    warn: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    observe: jest.fn(),
  },
}));

const NOW = Date.UTC(2026, 11, 1, 10, 0, 0);
const ADE = { uid: 'ade', nombre: 'Ade' };
const draft = (patch: Partial<RecursoDraft> = {}): RecursoDraft => ({
  ...emptyDraft('Ade'),
  titulo: 'El principito',
  autor: 'Saint-Exupéry',
  resena: 'Para releer.',
  ...patch,
});

let server: ReturnType<typeof installFakeRtdb>;
const settle = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
  server = installFakeRtdb();
  let n = 0;
  (db.push as jest.Mock).mockImplementation((r: { path: string }) => {
    const key = `lectura-${++n}`;
    return { key, path: `${r.path}/${key}` };
  });
  await AsyncStorage.clear();
});
afterEach(() => {
  jest.useRealTimers();
});

async function openShelf() {
  const hook = await renderHook(() => useRecursos());
  await settle();
  return {
    get now() {
      return hook.result.current;
    },
    titles: () => ({
      oficiales: hook.result.current.oficiales.map((r) => r.titulo),
      propuestas: hook.result.current.propuestas.map((r) => r.titulo),
    }),
    close: async () => {
      await hook.unmount();
      await settle();
    },
  };
}

describe('de propuesta a recomendación del MCM', () => {
  it('lo que propone cualquiera sale como propuesta suya, nunca como oficial', async () => {
    const shelf = await openShelf();
    let id = '';
    await act(async () => {
      id = await proposeRecurso(draft(), ADE);
    });
    await settle();
    expect(shelf.titles()).toEqual({
      oficiales: [],
      propuestas: ['El principito'],
    });
    expect(shelf.now.byId(id)?.propuestoPor).toEqual(ADE);
    await shelf.close();
  });

  it('editar cambia la ficha, borra lo que se vacía y conserva de quién es', async () => {
    const id = await proposeRecurso(draft(), ADE);
    await editRecurso(id, draft({ titulo: 'Tierra de hombres', autor: '' }));
    const shelf = await openShelf();
    const r = shelf.now.byId(id)!;
    expect(r.titulo).toBe('Tierra de hombres');
    expect(r.autor).toBeUndefined();
    expect(r.estado).toBe('propuesta');
    expect(r.propuestoPor).toEqual(ADE);
    expect(r.createdAt).toBe(NOW);
    await shelf.close();
  });

  it('promocionar la pone primera en la estantería, con lo retocado; devolverla la baja a propuestas', async () => {
    const primera = await proposeRecurso(draft({ titulo: 'Uno' }), ADE);
    jest.setSystemTime(NOW + 1000);
    const segunda = await proposeRecurso(draft({ titulo: 'Dos' }), ADE);
    jest.setSystemTime(NOW + 2000);
    await promoteRecurso(segunda, draft({ titulo: 'Dos' }));
    jest.setSystemTime(NOW + 3000);
    await promoteRecurso(
      primera,
      draft({ titulo: 'Uno', resena: 'Con reseña nueva.' }),
    );

    const shelf = await openShelf();
    expect(shelf.titles()).toEqual({
      oficiales: ['Uno', 'Dos'],
      propuestas: [],
    });
    expect(shelf.now.byId(primera)?.resena).toBe('Con reseña nueva.');
    expect(shelf.now.byId(primera)?.propuestoPor).toEqual(ADE);

    await act(async () => {
      await unpromoteRecurso(primera);
    });
    await settle();
    expect(shelf.titles()).toEqual({ oficiales: ['Dos'], propuestas: ['Uno'] });
    expect(shelf.now.byId(primera)?.promovidoAt).toBeUndefined();
    expect(shelf.now.byId(primera)?.resena).toBe('Con reseña nueva.');
    await shelf.close();
  });

  it('abrir a editar y guardar sin tocar nada no pierde ningún campo', async () => {
    const id = await proposeRecurso(
      draft({ enlace: 'https://ejemplo.org/libro' }),
      ADE,
    );
    const shelf = await openShelf();
    const before = shelf.now.byId(id)!;
    await act(async () => {
      await editRecurso(id, draftFrom(before));
    });
    await settle();
    expect(shelf.now.byId(id)).toEqual({ ...before, updatedAt: NOW });
    await shelf.close();
  });

  it('quitar una lectura no toca las demás', async () => {
    const fuera = await proposeRecurso(draft({ titulo: 'Fuera' }), ADE);
    const queda = await proposeRecurso(draft({ titulo: 'Queda' }), ADE);
    await setReaccion(queda, 'bea', 'gusta', true);
    await deleteRecurso(fuera);
    const shelf = await openShelf();
    expect(shelf.now.all.map((r) => r.id)).toEqual([queda]);
    expect(shelf.now.reacciones[queda]).toEqual({ bea: { gusta: true } });
    await shelf.close();
  });

  it('si el servidor deniega una edición, quien la hace se entera', async () => {
    const id = await proposeRecurso(draft(), ADE);
    (db.update as jest.Mock).mockRejectedValueOnce(
      new Error('PERMISSION_DENIED'),
    );
    await expect(editRecurso(id, draft({ titulo: 'Otro' }))).rejects.toThrow(
      'PERMISSION_DENIED',
    );
  });

  it('quitar el «me gusta» no borra el «lo he leído» ni lo de los demás', async () => {
    const id = await proposeRecurso(draft(), ADE);
    await setReaccion(id, 'ade', 'gusta', true);
    await setReaccion(id, 'ade', 'hecho', true);
    await setReaccion(id, 'bea', 'gusta', true);
    await setReaccion(id, 'ade', 'gusta', false);
    expect(server.at(`recursos/reacciones/${id}`)).toEqual({
      ade: { hecho: true },
      bea: { gusta: true },
    });
  });
});

describe('buscar un libro para rellenar la ficha', () => {
  const answer = (body: unknown, ok = true) => ({
    ok,
    status: ok ? 200 : 429,
    json: async () => body,
  });
  const google = { items: [{ volumeInfo: { title: 'De Google' } }] };
  const openLibrary = { docs: [{ title: 'De Open Library', key: '/w/1' }] };
  const realFetch = global.fetch;
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock;
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('si Google Books no deja o no encuentra nada, prueba con Open Library', async () => {
    fetchMock
      .mockResolvedValueOnce(answer(null, false))
      .mockResolvedValueOnce(answer(openLibrary));
    expect((await searchBooks('fe'))[0].titulo).toBe('De Open Library');
    fetchMock
      .mockResolvedValueOnce(answer({}))
      .mockResolvedValueOnce(answer(openLibrary));
    expect((await searchBooks('fe'))[0].titulo).toBe('De Open Library');
    fetchMock.mockResolvedValueOnce(answer(google));
    expect((await searchBooks('fe'))[0].titulo).toBe('De Google');
  });

  it('un buscador colgado se corta a los 8 s, y sin ninguno devuelve vacío', async () => {
    fetchMock.mockImplementation(
      (_url: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    );
    const search = searchBooks('fe');
    await jest.advanceTimersByTimeAsync(16_001);
    await expect(search).resolves.toEqual([]);
  });
});

describe('sin cobertura', () => {
  afterEach(() => __setNetworkState({ isConnected: true }));

  it('proponer, editar, promocionar y quitar avisan en vez de quedarse esperando', async () => {
    __setNetworkState({ isConnected: false });
    const writes = [
      () => proposeRecurso(draft(), ADE),
      () => editRecurso('a', draft()),
      () => promoteRecurso('a', draft()),
      () => unpromoteRecurso('a'),
      () => deleteRecurso('a'),
    ];
    for (const write of writes) {
      await expect(write()).rejects.toThrow('sin conexión');
    }
    expect(db.set).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.remove).not.toHaveBeenCalled();
  });
});
