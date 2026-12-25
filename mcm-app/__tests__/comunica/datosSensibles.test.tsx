/**
 * Lo delicado, solo donde toca: un documento con sesión no se queda en el móvil
 * ni sale en los registros; la salud y los datos personales no se piden sin
 * permiso ni se marcan para guardar; y elegir delegación no deja trabajar con
 * una que no es de quien ha entrado.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import {
  notifyManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { openEventFile } from '@/services/comunica/eventFiles';
import {
  getWorkingDelegation,
  setWorkingDelegation,
} from '@/services/comunica/delegation';
import {
  memoryBackend,
  readDrawer,
  setStorageBackend,
} from '@/services/comunica/storage';
import {
  useManagedHealth,
  useManagedPersonal,
} from '@/hooks/comunica/managedEvents';
import {
  useDelegation,
  useFollowGroupDelegation,
} from '@/hooks/comunica/useDelegation';
import { useHealth, usePersonal } from '@/hooks/comunica/useGrupos';
import { usePayAccount, usePayments } from '@/hooks/comunica/usePayments';

// El disco de mentira: qué ficheros hay ahora mismo.
const mockDisk = new Set<string>();
const mockDownload = jest.fn();
jest.mock('expo-file-system', () => {
  const uriOf = (parts: unknown[]) =>
    parts
      .map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri))
      .join('/');
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = uriOf(parts);
    }
    get exists() {
      return [...mockDisk].some((f) => f.startsWith(this.uri));
    }
    create() {
      mockDisk.add(`${this.uri}/`);
    }
    delete() {
      for (const f of [...mockDisk])
        if (f.startsWith(this.uri)) mockDisk.delete(f);
    }
  }
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = uriOf(parts);
    }
    static async downloadFileAsync(url: string, to: File, opts: unknown) {
      await mockDownload(url, to.uri, opts);
      mockDisk.add(to.uri);
      return to;
    }
  }
  return { Directory, File, Paths: { cache: 'file:///cache' } };
});
const mockShare = jest.fn();
let mockCanShare = true;
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => mockCanShare,
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));

const mockApi = {
  getHealth: jest.fn(),
  getPersonal: jest.fn(),
  getManagedHealth: jest.fn(),
  getManagedPersonal: jest.fn(),
  getProfilePayments: jest.fn(),
  getProfilePayAccount: jest.fn(),
};
jest.mock('@/services/comunica', () => ({
  getComunicaApi: () => mockApi,
  comunicaNow: () => new Date('2026-11-14T10:00:00Z'),
}));

/** Deja llegar las respuestas. */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });

const HOME = { id: 'd-casa', name: 'Casa' };
const OTHER = { id: 'd-otra', name: 'Otra' };
let mockTeam = [HOME, OTHER];
jest.mock('@/components/comunica/comun/ComunicaAreaProvider', () => ({
  useArea: () => ({ session: { me: { personId: 'p1' } }, outbox: null }),
}));
jest.mock('@/hooks/comunica/useMe', () => ({
  useMe: () => ({
    me: { personId: 'p1', delegation: HOME, teamDelegations: mockTeam },
  }),
}));

let qc: QueryClient;
// Las consultas avisan en microtareas: `act` las espera sin relojes de verdad.
beforeAll(() => notifyManager.setScheduler((cb) => queueMicrotask(cb)));
afterAll(() => notifyManager.setScheduler((cb) => setTimeout(cb, 0)));
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);

beforeEach(() => {
  setStorageBackend(memoryBackend());
  setWorkingDelegation(null);
  mockTeam = [HOME, OTHER];
  mockDisk.clear();
  mockCanShare = true;
  mockDownload.mockReset().mockResolvedValue(undefined);
  mockShare.mockReset().mockResolvedValue(undefined);
  Object.values(mockApi).forEach((f) =>
    f.mockReset().mockResolvedValue({ generatedAt: '2026-11-14T10:00:00Z' }),
  );
  qc = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
});
afterEach(async () => {
  await act(async () => setWorkingDelegation(null));
  qc.clear();
});

describe('abrir un documento con sesión', () => {
  const source = {
    uri: 'https://area.example.org/archivo/secreto-77',
    headers: { Authorization: 'Bearer de-prueba' },
  };

  it('se baja con la sesión, se enseña y no queda copia en el móvil', async () => {
    mockShare.mockImplementation(async (uri: string) => {
      // Mientras se enseña, el fichero está.
      expect(mockDisk.has(uri)).toBe(true);
    });
    expect(await openEventFile(source, 'Autorización')).toBe('opened');
    expect(mockDownload.mock.calls[0][0]).toBe(source.uri);
    expect(mockDownload.mock.calls[0][2]).toEqual({ headers: source.headers });
    expect(mockShare).toHaveBeenCalledTimes(1);
    expect([...mockDisk]).toEqual([]);
  });

  it('si no se puede enseñar, lo dice y tampoco queda copia', async () => {
    mockShare.mockRejectedValue(new Error('cancelado por el sistema'));
    expect(await openEventFile(source, 'Autorización')).toBe('failed');
    expect([...mockDisk]).toEqual([]);
    mockCanShare = false;
    expect(await openEventFile(source, 'Autorización')).toBe('failed');
    expect([...mockDisk]).toEqual([]);
  });

  it('un título con barras no escribe fuera de la carpeta que se borra', async () => {
    await openEventFile(source, '../../otra/carpeta');
    const target = mockDownload.mock.calls[0][1] as string;
    const dir = 'file:///cache/comunica/open/';
    expect(target.startsWith(dir)).toBe(true);
    expect(target.slice(dir.length)).not.toContain('/');
  });

  it('distingue «sin conexión» de un fallo, y el registro no lleva ni la dirección ni el título', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockDownload.mockRejectedValue(new Error('Network request failed'));
    expect(await openEventFile(source, 'Informe médico')).toBe('offline');
    mockDownload.mockRejectedValue(new Error(`403 en ${source.uri}`));
    expect(await openEventFile(source, 'Informe médico')).toBe('failed');
    const logged = JSON.stringify(
      warn.mock.calls.flat().map((x) => (x instanceof Error ? x.message : x)),
    );
    expect(logged).not.toContain('secreto-77');
    expect(logged).not.toContain('médico');
    warn.mockRestore();
  });
});

describe('la salud, los datos personales y el dinero', () => {
  const mount = async (use: () => unknown) => {
    await renderHook(use, { wrapper });
    await settle();
  };
  const persisted = () =>
    qc
      .getQueryCache()
      .getAll()
      .map((q) => q.meta?.persist);

  it.each([
    ['la salud de un chaval', 'getHealth', (on: boolean) => useHealth('x', on)],
    [
      'sus datos personales',
      'getPersonal',
      (on: boolean) => usePersonal('x', on),
    ],
    [
      'la salud de un inscrito',
      'getManagedHealth',
      (on: boolean) => useManagedHealth('ev', 'x', on),
    ],
    [
      'los datos de un inscrito',
      'getManagedPersonal',
      (on: boolean) => useManagedPersonal('ev', 'x', on),
    ],
  ] as const)(
    '%s: sin permiso ni se pide; con él, no se guarda en el móvil',
    async (_what, method, use) => {
      await mount(() => use(false));
      expect(mockApi[method]).not.toHaveBeenCalled();
      await mount(() => use(true));
      expect(mockApi[method]).toHaveBeenCalledTimes(1);
      expect(persisted()).toEqual([false]);
    },
  );

  it('los pagos y la cuenta: solo con un perfil elegido, cada hijo aparte y nunca al móvil', async () => {
    await mount(() => [usePayments(null), usePayAccount(undefined)]);
    expect(mockApi.getProfilePayments).not.toHaveBeenCalled();
    expect(mockApi.getProfilePayAccount).not.toHaveBeenCalled();
    mockApi.getProfilePayments.mockImplementation(async (pid: string) => ({
      generatedAt: 'x',
      payments: [pid],
    }));
    const { result, rerender } = await renderHook(
      ({ pid }: { pid: string }) => usePayments(pid),
      { wrapper, initialProps: { pid: 'hija' } },
    );
    await settle();
    expect(result.current.data).toMatchObject({ payments: ['hija'] });
    let resolve: (v: unknown) => void = () => {};
    mockApi.getProfilePayments.mockReturnValue(
      new Promise((r) => (resolve = r)),
    );
    await act(async () => rerender({ pid: 'hijo' }));
    // Mientras llega lo del otro, no se ve lo de la primera.
    expect(result.current.data).toBeUndefined();
    await act(async () => resolve({ generatedAt: 'x', payments: ['hijo'] }));
    expect(result.current.data).toMatchObject({ payments: ['hijo'] });
    expect(persisted().every((p) => p === false)).toBe(true);
  });
});

describe('la delegación de trabajo', () => {
  const mount = () => renderHook(() => useDelegation(), { wrapper });
  const remembered = () => readDrawer<string>('p1', 'delegation');

  it('elegir otra de las suyas la aplica y la recuerda; volver a la de la ficha la olvida', async () => {
    const { result } = await mount();
    expect(result.current).toMatchObject({ current: HOME.id, several: true });
    await act(async () => result.current.choose(OTHER.id));
    expect(getWorkingDelegation()).toBe(OTHER.id);
    expect(result.current.current).toBe(OTHER.id);
    expect(await remembered()).toBe(OTHER.id);
    await act(async () => result.current.choose(HOME.id));
    expect(getWorkingDelegation()).toBeNull();
    expect(await remembered()).toBe('');
  });

  it('una que no es suya no se puede elegir, ni por un enlace a un grupo', async () => {
    const { result } = await mount();
    await act(async () => result.current.choose('d-ajena'));
    expect(getWorkingDelegation()).toBeNull();
    expect(await remembered()).toBeNull();
    await renderHook(() => useFollowGroupDelegation('d-ajena'), { wrapper });
    expect(getWorkingDelegation()).toBeNull();
    await renderHook(() => useFollowGroupDelegation(OTHER.id), { wrapper });
    expect(getWorkingDelegation()).toBe(OTHER.id);
  });

  it('si deja de estar en la que tenía elegida, vuelve a la de su ficha', async () => {
    setWorkingDelegation(OTHER.id);
    mockTeam = [HOME];
    const { result } = await mount();
    expect(getWorkingDelegation()).toBeNull();
    expect(result.current).toMatchObject({ current: HOME.id, several: false });
    expect(await remembered()).toBe('');
  });
});
