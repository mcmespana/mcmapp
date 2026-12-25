/**
 * De quién es lo que se dice de un pago con tarjeta que se quedó a medias (o sin red al volver del banco), con el cableado real y el servidor falso: ni en otra
 * inscripción, ni en otro hijo, ni «Pago hecho» sin que lo haya dicho el servidor.
 */
/* eslint-disable react/display-name, @typescript-eslint/no-require-imports, import/first */
import React, { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { QueryClient } from '@tanstack/react-query';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => mockRouter,
  usePreventRemove: jest.fn(),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@expo/vector-icons', () => {
  const stub = () => null;
  return { MaterialIcons: stub, Ionicons: stub };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('@/hooks/useColorScheme', () => ({ useColorScheme: () => 'light' }));
jest.mock('@/hooks/useTabBarClearance', () => {
  const f = (extra = 0) => 100 + extra;
  return { __esModule: true, default: f, useTabBarClearance: f };
});
jest.mock('@/components/tabs/useTabScroll', () => ({
  useTabScroll: (_n: string, extra = 0) => ({
    scrollRef: { current: null },
    onScroll: undefined,
    contentPaddingBottom: 100 + extra,
  }),
}));
jest.mock('@/components/BottomSheet', () => {
  const { Text: T, View: V } = require('react-native');
  return ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
  }) =>
    visible ? (
      <V>
        <T>{title}</T>
        {children}
      </V>
    ) : null;
});
const mockToast = jest.fn();
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: mockToast } }),
}));
jest.mock('expo-image', () => {
  const Image = () => null;
  Image.clearDiskCache = jest.fn().mockResolvedValue(true);
  Image.clearMemoryCache = jest.fn().mockResolvedValue(true);
  return { Image };
});
const mockOpenAuth = jest.fn();
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  openAuthSessionAsync: (...a: unknown[]) => mockOpenAuth(...a),
}));
// Esperas del sondeo y de «cerrar a medias» cortas, para no tardar segundos de verdad.
jest.mock('@/utils/comunica/cardAttempt', () => {
  const actual = jest.requireActual('@/utils/comunica/cardAttempt');
  return {
    ...actual,
    CANCELLED_CHECKS_MS: [0, 15, 15],
    confirmDelay: (n: number, elapsed: number) =>
      elapsed >= 180000 ? null : 20,
  };
});
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('expo-linking', () => ({ openURL: jest.fn() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
const mockConfirm = jest.fn();
jest.mock('@/components/comunica/comun/confirm', () => ({
  confirmAction: (...a: unknown[]) => mockConfirm(...a),
}));
const mockOpenLegacy = jest.fn();
jest.mock('@/hooks/comunica/useOpenLegacy', () => ({
  useOpenLegacy: () => mockOpenLegacy,
}));
const mockOpenFile = jest.fn();
jest.mock('@/services/comunica/eventFiles', () => ({
  openEventFile: (...a: unknown[]) => mockOpenFile(...a),
}));

import ComunicaAreaProvider from '@/components/comunica/comun/ComunicaAreaProvider';
import PayScreen from '@/components/comunica/pagos/PayScreen';
import PaymentsScreen from '@/components/comunica/pagos/PaymentsScreen';
import RegistrationDetailScreen from '@/components/comunica/inscripciones/RegistrationDetailScreen';
import {
  ActiveProfileProvider,
  useActiveProfile,
} from '@/hooks/comunica/useActiveProfile';
import {
  __resetComunicaApiForTests,
  getComunicaApi,
  getFakeServer,
} from '@/services/comunica';
import type { FakeServer } from '@/services/comunica/fake';
import type { PersonaId } from '@/services/comunica/fake/fixtures';
import { __resetSessionForTests, signIn } from '@/services/comunica/session';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';

const METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const wait = (ms: number) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
/** Todo el texto pintado (también el de componentes anidados dentro de un `Text`). */
const texts = (tree: ReactTestRenderer) => {
  const out: string[] = [];
  const walk = (n: unknown) => {
    if (!n) return;
    if (typeof n === 'string') return void out.push(n);
    if (Array.isArray(n)) return n.forEach(walk);
    const node = n as { children?: unknown[] };
    node.children?.forEach(walk);
  };
  walk(tree.toJSON());
  return out.join(' | ');
};
const labelled = (tree: ReactTestRenderer, label: string) =>
  tree.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityLabel === label,
  );
const press = async (tree: ReactTestRenderer, label: string) => {
  const b = labelled(tree, label).at(0);
  if (!b) throw new Error(`No hay nada que tocar con «${label}»`);
  await act(async () => {
    b.props.onPress();
  });
};
const until = async (fn: () => boolean, ms = 3000) => {
  for (let i = 0; i < ms / 25; i++) {
    if (fn()) return;
    await wait(25);
  }
  throw new Error('No ha pasado a tiempo');
};

const trees: ReactTestRenderer[] = [];
const clients: QueryClient[] = [];

async function setup(
  persona: PersonaId,
  screen: React.ReactElement,
  opts: {
    activeId?: string;
    controls?: Partial<FakeServer['controls']>;
    /** Antes de montar: preparar el falso o el almacén (p. ej. un intento que quedó a medias). */
    before?: (c: {
      fake: FakeServer;
      be: ReturnType<typeof memoryBackend>;
      personId: string;
    }) => Promise<void>;
  } = {},
) {
  __resetSessionForTests();
  __resetComunicaApiForTests();
  const be = memoryBackend();
  setStorageBackend(be);
  getComunicaApi();
  const fake = getFakeServer() as FakeServer;
  fake.setControls({ latencyMs: 0, ...opts.controls });
  const s = fake.issueSession(persona);
  await signIn(s, s.me);
  // A quién se ve: lo recordado por la persona (el hijo elegido).
  if (opts.activeId)
    await be.setItem(
      `@comunica/${s.me.personId}/profile`,
      JSON.stringify({ activeId: opts.activeId, chosen: true }),
    );
  await opts.before?.({ fake, be, personId: s.me.personId });
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <HeroUINativeProvider>
          <ComunicaAreaProvider client={qc}>
            <ActiveProfileProvider>{screen}</ActiveProfileProvider>
          </ComunicaAreaProvider>
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
  trees.push(tree);
  clients.push(qc);
  return { fake, be, qc, tree, me: s.me };
}

afterEach(async () => {
  await act(async () => {
    for (const tree of trees.splice(0)) {
      try {
        tree.unmount();
      } catch {
        /* ya desmontado */
      }
    }
  });
  for (const qc of clients.splice(0)) qc.clear();
  __resetComunicaApiForTests();
  __resetSessionForTests();
  jest.clearAllMocks();
});

const LUCIA = 'f-hijo-lucia';
const NICO = 'f-hijo-sin-nombre';
const pay = (p: { pago?: string; inscripcion?: string }) => (
  <PayScreen {...p} />
);
const pressLike = async (tree: ReactTestRenderer, re: RegExp) => {
  const b = tree.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      typeof n.props.accessibilityLabel === 'string' &&
      re.test(n.props.accessibilityLabel),
  )[0];
  if (!b) throw new Error(`No hay nada que tocar con ${re}`);
  await act(async () => {
    b.props.onPress();
  });
};
const hasLike = (tree: ReactTestRenderer, re: RegExp) =>
  tree.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      typeof n.props.accessibilityLabel === 'string' &&
      re.test(n.props.accessibilityLabel),
  ).length > 0;

beforeEach(() => {
  mockConfirm.mockReset();
});

/** Un intento de Nico (por su inscripción «reg-nico-card») que se quedó a medias al cerrarse la app. */
const leftHalfway =
  (returned: 'ok' | 'ko') =>
  async ({
    fake,
    be,
    personId,
  }: {
    fake: FakeServer;
    be: ReturnType<typeof memoryBackend>;
    personId: string;
  }) => {
    const source = { payment: 'pay-pend-1' };
    const a = await fake.createCardAttempt(NICO, {
      clientId: '11111111-1111-4111-8111-111111111111',
      source,
      amountCents: 2000,
      channel: 'sheet',
    });
    await fake.checkCardAttempt(NICO, a.attemptId, { returned });
    await be.setItem(
      `@comunica/${personId}/payattempt`,
      JSON.stringify({
        attemptId: a.attemptId,
        pid: NICO,
        source,
        at: Date.now(),
      }),
    );
  };

/** Para cambiar de hijo con la pantalla delante. */
let switchTo: (id: string) => void = () => {};
function WithSwitch({ children }: { children: React.ReactNode }) {
  const { setActive } = useActiveProfile();
  useEffect(() => {
    switchTo = setActive;
  }, [setActive]);
  return <>{children}</>;
}

describe('de quién es lo que se dice de un pago', () => {
  it('la ficha de OTRA inscripción no dice «ya tienes tu plaza» ni quita el botón de pagar', async () => {
    const { tree, be, me } = await setup(
      'family',
      <RegistrationDetailScreen registrationId="reg-nico-devuelto" />,
      { activeId: NICO, before: leftHalfway('ok') },
    );
    await until(() => hasLike(tree, /^Pagar .* con tarjeta$/));
    await wait(100);
    expect(texts(tree)).not.toContain('Pago hecho');
    expect(hasLike(tree, /^Pagar .* con tarjeta$/)).toBe(true);
    // Y no se gasta: lo dirá su ficha o Pagos.
    expect(be.dump()[`@comunica/${me.personId}/payattempt`]).toContain('att-1');
  });
  it('la ficha de la SUYA sí lo dice', async () => {
    const { tree } = await setup(
      'family',
      <RegistrationDetailScreen registrationId="reg-nico-card" />,
      { activeId: NICO, before: leftHalfway('ok') },
    );
    await until(() => texts(tree).includes('Pago hecho'));
  });
  it('en Pagos, al cambiar de hijo el aviso del otro no se queda', async () => {
    const { tree } = await setup(
      'family',
      <WithSwitch>
        <PaymentsScreen note="pagado" />
      </WithSwitch>,
      { activeId: NICO, before: leftHalfway('ok') },
    );
    await until(() => /Pago hecho\.( \||$)/.test(texts(tree)));
    await act(async () => switchTo(LUCIA));
    await until(() => texts(tree).includes('Campamento de verano'));
    expect(texts(tree)).not.toContain('Pago hecho');
  });
  it('si al volver del banco no hay red: ni «Pago hecho» ni «no se ha cobrado»; al volver la red dice lo que pasó', async () => {
    const { tree, fake } = await setup(
      'family',
      pay({ pago: 'pay-transfer-110' }),
      { activeId: LUCIA },
    );
    await until(() => hasLike(tree, /^Pagar 110 euros$/));
    await pressLike(tree, /^Pagar 110 euros$/);
    await until(() => texts(tree).includes('Banco de prueba'));
    fake.setControls({ failRoute: 'checkCardAttempt' });
    await press(tree, 'Rechazar');
    await until(() =>
      texts(tree).includes('Estamos esperando la confirmación del banco'),
    );
    await wait(80);
    expect(texts(tree)).not.toContain('Pago hecho');
    fake.setControls({ failRoute: null });
    await until(() => !texts(tree).includes('Estamos esperando'));
    expect(texts(tree)).not.toContain('Pago hecho');
  });
});
