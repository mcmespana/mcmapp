/**
 * La hoja «Nuevo acompañamiento» con el servidor falso: programar con algo
 * escrito no lo tira, y el botón general crea otro aunque ya haya uno.
 */
import React from 'react';
import { TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { QueryClient } from '@tanstack/react-query';
import ComunicaAreaProvider from '@/components/comunica/comun/ComunicaAreaProvider';
import MomentSheet, {
  type MomentRequest,
} from '@/components/comunica/coordinacion/MomentSheet';
import {
  __resetComunicaApiForTests,
  getComunicaApi,
  getFakeServer,
} from '@/services/comunica';
import type { ComunicaApi } from '@/services/comunica/client';
import type { TeamMember } from '@/services/comunica/contract';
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
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/components/BottomSheet', () => {
  const Pass = ({ children }: { children: React.ReactNode }) => children;
  return { __esModule: true, default: Pass, SheetScrollView: Pass };
});
jest.mock('expo-image', () => ({
  Image: Object.assign(() => null, {
    clearDiskCache: jest.fn().mockResolvedValue(true),
    clearMemoryCache: jest.fn().mockResolvedValue(true),
    prefetch: jest.fn().mockResolvedValue(true),
  }),
}));
const mockConfirm = jest.fn();
jest.mock('@/components/comunica/comun/confirm', () => ({
  confirmAction: (...a: unknown[]) => mockConfirm(...a),
}));

const HABLADO =
  'Está contento con su grupo y quiere preparar la próxima convivencia.';
const wait = (ms: number) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
const plain = (n: unknown): string =>
  typeof n === 'string'
    ? n
    : Array.isArray(n)
      ? n.map(plain).join('')
      : plain((n as { children?: unknown[] } | null)?.children ?? []);
const text = (tree: ReactTestRenderer) => plain(tree.toJSON());
async function until(ok: () => boolean) {
  for (let i = 0; i < 80 && !ok(); i++) await wait(25);
  expect(ok()).toBe(true);
}
const press = (tree: ReactTestRenderer, label: string) =>
  act(async () => {
    const hit = tree.root
      .findAll((n) => typeof n.props.onPress === 'function')
      .filter(
        (n) =>
          n.props.accessibilityLabel === label ||
          n.props.label === label ||
          n.props.accessibilityLabel?.startsWith?.(label),
      )[0];
    if (!hit) throw new Error(`No hay nada que tocar con «${label}»`);
    hit.props.onPress();
  });
const field = (tree: ReactTestRenderer, label: string) =>
  tree.root
    .findAllByType(TextInput)
    .find((n) => n.props.accessibilityLabel === label)!;

let api: ComunicaApi;
let close = () => {};
const onClose = jest.fn();

async function setup(
  request: (team: TeamMember[], planned: string[]) => MomentRequest,
) {
  __resetSessionForTests();
  __resetComunicaApiForTests();
  setStorageBackend(memoryBackend());
  api = getComunicaApi();
  const fake = getFakeServer()!;
  fake.setControls({ latencyMs: 0 });
  const s = fake.issueSession('companion');
  await signIn(s, s.me);
  const team = (await api.getCoordination()).team;
  const { plans } = await api.getAccompanimentPlans();
  // El segundo de partida está por venir.
  const upcoming = plans.find((p) => p.place)!;
  const who = team.find((m) => m.id === upcoming.monitorId)!;
  const req = request(
    [who],
    plans.map((p) => p.id),
  );
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 375, height: 812 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <HeroUINativeProvider>
          <ComunicaAreaProvider client={qc}>
            <MomentSheet
              request={req}
              team={[who]}
              mineIds={[who.id]}
              onClose={onClose}
            />
          </ComunicaAreaProvider>
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
  close = () => {
    act(() => tree.unmount());
    qc.clear();
  };
  const plansOf = async () =>
    (await api.getAccompanimentPlans()).plans.filter(
      (p) => p.monitorId === who.id,
    );
  return { tree, who, upcoming, plansOf };
}

beforeEach(() => {
  onClose.mockClear();
  mockConfirm.mockReset().mockResolvedValue(true);
});
afterEach(() => {
  close();
  __resetComunicaApiForTests();
  __resetSessionForTests();
});

it('el botón general programa OTRO y deja el que ya había como estaba', async () => {
  const { tree, who, upcoming, plansOf } = await setup(() => ({}));
  await until(() => text(tree).includes('Programado ·'));
  await press(tree, `${who.firstName} ${who.lastName}`);
  await press(tree, 'Programar');
  expect(text(tree)).toContain('Este será otro.');
  await press(tree, 'Dejar programado');
  await until(() => text(tree).includes('Programado con'));
  const plans = await plansOf();
  expect(plans).toHaveLength(2);
  expect(plans.find((p) => p.id === upcoming.id)).toMatchObject({
    date: upcoming.date,
    time: upcoming.time,
    place: upcoming.place,
  });
});

it('programar con lo hablado ya escrito no lo tira: la hoja sigue ahí para guardarlo', async () => {
  const { tree, who, plansOf } = await setup(([m]) => ({ monitor: m }));
  await until(() => !!field(tree, 'De qué habéis hablado'));
  await act(async () =>
    field(tree, 'De qué habéis hablado').props.onChangeText(HABLADO),
  );
  await press(tree, 'Programar');
  await press(tree, 'Dejar programado');
  await until(() => text(tree).includes('Falta guardar lo que hablasteis'));
  expect(await plansOf()).toHaveLength(2);
  expect(onClose).not.toHaveBeenCalled();
  expect(field(tree, 'De qué habéis hablado').props.value).toBe(HABLADO);

  await press(tree, 'Guardar lo que hablasteis');
  await until(() => onClose.mock.calls.length > 0);
  await wait(200);
  const notes = await api.getFollowUps(who.id);
  expect(notes.items.some((f) => f.text === HABLADO)).toBe(true);
  // Lo recién programado sigue en pie.
  expect(await plansOf()).toHaveLength(2);
});

it('sin nada escrito, programar cierra la hoja como siempre', async () => {
  const { tree } = await setup(([m]) => ({ monitor: m }));
  await until(() => !!field(tree, 'De qué habéis hablado'));
  await press(tree, 'Programar');
  await press(tree, 'Dejar programado');
  await until(() => onClose.mock.calls.length > 0);
});
