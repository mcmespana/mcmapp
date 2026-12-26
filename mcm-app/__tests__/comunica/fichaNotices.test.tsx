/**
 * Un aviso de comportamiento que el servidor rechaza se puede quitar de la
 * ficha: antes solo se podía reintentar, una y otra vez.
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import FichaNotices from '@/components/comunica/grupos/FichaNotices';
import type { UploadState } from '@/components/comunica/comun/UploadStatus';

jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('@/hooks/useColorScheme', () => ({ useColorScheme: () => 'light' }));
jest.mock('@/hooks/comunica/useGrupos', () => ({
  useGruposWrites: () => ({ createNotice: jest.fn() }),
}));
jest.mock('@/components/BottomSheet', () => ({
  __esModule: true,
  default: () => null,
  SheetScrollView: () => null,
}));
const mockConfirm = jest.fn();
jest.mock('@/components/comunica/comun/confirm', () => ({
  confirmAction: (...a: unknown[]) => mockConfirm(...a),
}));

const onDiscard = jest.fn();
let tree: ReactTestRenderer;
const mount = (state: UploadState) =>
  act(async () => {
    tree = create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 375, height: 812 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <HeroUINativeProvider>
          <FichaNotices
            personId="p1"
            firstName="Lucía"
            notices={[
              {
                id: 'n1',
                number: 1,
                date: '2026-11-14',
                reason: 'Se fue sin avisar',
                familyNotified: false,
                outboxKey: 'notice:1',
              } as never,
            ]}
            limit={3}
            uploadOf={() => state}
            onRetry={jest.fn()}
            onDiscard={onDiscard}
            today="2026-11-14"
          />
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
const discard = () =>
  tree.root.findAll(
    (n) =>
      n.props.accessibilityLabel === 'Descartar' &&
      typeof n.props.onPress === 'function',
  )[0];

beforeEach(() => {
  onDiscard.mockClear();
  mockConfirm.mockReset();
});
afterEach(() => act(() => tree.unmount()));

it('rechazado: se descarta, preguntando antes', async () => {
  await mount('failed');
  mockConfirm.mockResolvedValueOnce(false);
  await act(async () => discard().props.onPress());
  expect(onDiscard).not.toHaveBeenCalled();
  mockConfirm.mockResolvedValueOnce(true);
  await act(async () => discard().props.onPress());
  expect(onDiscard).toHaveBeenCalledWith('notice:1');
});

it('mientras espera o sube, no se ofrece', async () => {
  await mount('pending');
  expect(discard()).toBeUndefined();
});
