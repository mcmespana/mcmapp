/** La portada del monitor: el atajo a la lista de la sesión que toca. */
/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { QueryClient } from '@tanstack/react-query';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => mockRouter,
  usePreventRemove: jest.fn(),
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-router/react-navigation', () => ({
  useIsFocused: () => true,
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
  useTabListScroll: () => ({
    listRef: { current: null },
    onScroll: undefined,
    contentPaddingBottom: 100,
  }),
}));
jest.mock('@/components/BottomSheet', () => {
  const { Text: T, View: V, ScrollView: S } = require('react-native');
  const Sheet = ({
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
  // Las hojas con scroll usan `SheetScrollView`: aquí, un ScrollView normal.
  return { __esModule: true, default: Sheet, SheetScrollView: S };
});
const mockToast = jest.fn();
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: mockToast } }),
}));
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => store.get(k) ?? null,
      setItem: async (k: string, v: string) => void store.set(k, v),
      removeItem: async (k: string) => void store.delete(k),
    },
  };
});
jest.mock('expo-image', () => {
  const Image = () => null;
  Image.clearDiskCache = jest.fn().mockResolvedValue(true);
  Image.clearMemoryCache = jest.fn().mockResolvedValue(true);
  return { Image };
});
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('@/hooks/comunica/useOpenLegacy', () => ({
  useOpenLegacy: () => jest.fn(),
}));
jest.mock('@/components/NotificationPermissionBanner', () => () => null);

import ComunicaAreaProvider from '@/components/comunica/comun/ComunicaAreaProvider';
import ComunicaHome from '@/components/comunica/pasar-lista/ComunicaHome';
import { ActiveProfileProvider } from '@/hooks/comunica/useActiveProfile';
import {
  __resetComunicaApiForTests,
  comunicaNow,
  getComunicaApi,
  getFakeServer,
} from '@/services/comunica';
import { __resetSessionForTests, signIn } from '@/services/comunica/session';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';
import {
  compareGroups,
  proposeSession,
  sessionsForGroup,
} from '@/utils/comunica/pasarLista';

const plain = (n: unknown): string => {
  if (typeof n === 'string') return n;
  if (Array.isArray(n)) return n.map(plain).join(' | ');
  return n && typeof n === 'object' && 'children' in n
    ? plain((n as { children: unknown }).children ?? [])
    : '';
};

it('el atajo no dice «Pasada» ni cuenta a nadie si la sesión quedó sin registro', async () => {
  __resetSessionForTests();
  __resetComunicaApiForTests();
  setStorageBackend(memoryBackend());
  const api = getComunicaApi();
  const fake = getFakeServer()!;
  fake.setControls({ latencyMs: 0 });
  const s = fake.issueSession('monitor');
  await signIn(s, s.me);
  const groups = await api.getGroups();
  const group = groups.groups
    .filter((g) => groups.myGroupIds.includes(g.id))
    .sort(compareGroups)[0];
  const { session } = proposeSession(
    sessionsForGroup(group, groups.stageEvents),
    comunicaNow(),
  )!;
  await api.saveRoll(session.id, group.id, {
    clientId: 'c0000000-0000-4000-8000-000000000001',
    action: 'skip',
    marks: {},
    notes: {},
  });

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
            <ActiveProfileProvider>
              <ComunicaHome />
            </ActiveProfileProvider>
          </ComunicaAreaProvider>
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
  const text = () => plain(tree.toJSON());
  for (let i = 0; i < 120 && !/Revisar la lista/.test(text()); i++)
    await act(async () => new Promise((r) => setTimeout(r, 25)));
  expect(text()).toMatch(/Revisar la lista/);
  expect(text()).toMatch(/Sin registro/);
  expect(text()).not.toMatch(/Pasada|0 vinieron|0 ausencias/);
  await act(async () => tree.unmount());
  qc.clear();
});
