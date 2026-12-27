/**
 * «Vincular» a un monitor sin grupo, con el proveedor y la cola de verdad y el
 * servidor falso: una vez mandado, ninguna pantalla vuelve a ofrecerlo.
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { QueryClient } from '@tanstack/react-query';
import ComunicaAreaProvider, {
  useArea,
} from '@/components/comunica/comun/ComunicaAreaProvider';
import CoordinationScreen from '@/components/comunica/coordinacion/CoordinationScreen';
import MonitorScreen from '@/components/comunica/coordinacion/MonitorScreen';
import {
  __resetComunicaApiForTests,
  getComunicaApi,
  getFakeServer,
} from '@/services/comunica';
import { ComunicaApiError } from '@/services/comunica/client';
import type { Outbox } from '@/services/comunica/outbox';
import { __resetSessionForTests, signIn } from '@/services/comunica/session';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';

jest.mock('@expo/vector-icons', () => {
  const stub = () => null;
  return { MaterialIcons: stub, Ionicons: stub };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('@/hooks/useColorScheme', () => ({ useColorScheme: () => 'light' }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: jest.fn(), setParams: jest.fn() }),
  useNavigation: () => ({ setOptions: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/components/BottomSheet', () => ({
  __esModule: true,
  default: () => null,
  SheetScrollView: () => null,
}));
jest.mock('expo-image', () => ({
  Image: Object.assign(() => null, {
    clearDiskCache: jest.fn().mockResolvedValue(true),
    clearMemoryCache: jest.fn().mockResolvedValue(true),
    prefetch: jest.fn().mockResolvedValue(true),
  }),
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const wait = (ms: number) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });

let area: Outbox | null = null;
let close = () => {};
function Probe() {
  const { outbox } = useArea();
  React.useEffect(() => {
    area = outbox;
  }, [outbox]);
  return null;
}

const plain = (n: unknown): string =>
  typeof n === 'string'
    ? n
    : Array.isArray(n)
      ? n.map(plain).join('')
      : plain((n as { children?: unknown[] } | null)?.children ?? []);
const text = (tree: ReactTestRenderer) => plain(tree.toJSON());

async function until(ok: () => boolean) {
  for (let i = 0; i < 80 && !ok(); i++) await wait(25);
}

async function setup(screen: (monitorId: string) => React.ReactElement) {
  __resetSessionForTests();
  __resetComunicaApiForTests();
  setStorageBackend(memoryBackend());
  const api = getComunicaApi();
  const fake = getFakeServer()!;
  fake.setControls({ latencyMs: 0 });
  const s = fake.issueSession('coordination');
  await signIn(s, s.me);
  const home = await api.getCoordination();
  const m = home.team.find((x) => x.unassigned?.kind === 'none')!;
  const membershipId = m.unassigned!.membershipId;
  const groupId = (await api.getGroups()).groups[0]!.id;
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <HeroUINativeProvider>
          <ComunicaAreaProvider client={qc}>
            <Probe />
            {screen(m.id)}
          </ComunicaAreaProvider>
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
  await until(() => text(tree).includes('Vincular'));
  expect(text(tree)).toContain('Vincular');
  const key = `membership-group:${membershipId}`;
  const link = async () => {
    await act(async () => {
      await area!.enqueue({
        key,
        kind: 'membership-group',
        clientId: '3b241101-e2bb-4255-8caf-4136c566a964',
        payload: { groupId },
        meta: { membershipId, personId: m.id, groupId },
      });
    });
    await wait(200);
    return area!.get(key)?.status;
  };
  /** El servidor la recibe, pero el CRM tarda (202). */
  const slowCrm = () =>
    jest
      .spyOn(api, 'assignGroup')
      .mockRejectedValue(new ComunicaApiError('queued', 'En cola', 202));
  close = () => {
    act(() => tree.unmount());
    qc.clear();
  };
  return { tree, link, slowCrm };
}

afterEach(() => {
  close();
  jest.restoreAllMocks();
  __resetComunicaApiForTests();
  __resetSessionForTests();
});

it('coordinación: con el CRM lento no vuelve a salir «Sin grupo»', async () => {
  const { tree, link, slowCrm } = await setup(() => <CoordinationScreen />);
  const before = text(tree).split('Vincular').length;
  slowCrm();
  expect(await link()).toBe('queued');
  expect(text(tree).split('Vincular').length).toBe(before - 1);
  expect(text(tree)).toContain('Recibida en Comunica');
});

it('su ficha: con el CRM lento dice cómo va, no ofrece vincularlo otra vez', async () => {
  const { tree, link, slowCrm } = await setup((id) => (
    <MonitorScreen monitorId={id} />
  ));
  slowCrm();
  expect(await link()).toBe('queued');
  expect(text(tree)).not.toContain('Vincular');
  expect(text(tree)).toContain('Recibida en Comunica');
});

it('su ficha: al subir, enseña el grupo sin salir de ella', async () => {
  const { tree, link } = await setup((id) => <MonitorScreen monitorId={id} />);
  expect(await link()).toBe('applied');
  await until(() => !text(tree).includes('Sin grupo asignado'));
  expect(text(tree)).not.toContain('Sin grupo asignado');
});
