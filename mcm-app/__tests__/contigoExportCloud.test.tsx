/**
 * Exportar en un móvil nuevo: las revisiones que solo están en la cuenta
 * también salen; sin sesión o sin red, sale lo del móvil y se dice que falta.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { get } from 'firebase/database';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import ExportSheet from '@/components/contigo/ExportSheet';
import { loadCloudRevisions, loadExportDays } from '@/services/contigoExport';

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({}));
jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: jest.fn() }));
jest.mock('@/hooks/useColorScheme', () => ({ useColorScheme: () => 'light' }));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
let mockUser: { uid: string } | null = null;
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, loading: false }),
}));
jest.mock('heroui-native', () => ({
  PressableFeedback: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));
jest.mock('@/components/BottomSheet', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/ui/AppPrimaryButton', () => {
  const { Text } = require('react-native');
  return {
    __esModule: true,
    default: ({ label, disabled }: { label: string; disabled: boolean }) => (
      <Text>{`${label}:${disabled ? 'no' : 'sí'}`}</Text>
    ),
  };
});

const revision = (date: string, text: string) => ({
  date,
  type: 'grateful',
  grateful: { mode: 'list', items: [text], revision: '' },
});
const snap = (val: unknown) => ({ exists: () => val !== null, val: () => val });
const mGet = get as jest.Mock;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockUser = { uid: 'u1' };
  mGet.mockReset().mockResolvedValue(
    snap({
      '2026-12-01': revision('2026-12-01', 'solo en la nube'),
      '2026-12-02': revision('2026-12-02', 'la de la nube'),
    }),
  );
  await AsyncStorage.setItem(
    '@contigo_revision_2026-12-02',
    JSON.stringify(revision('2026-12-02', 'la del móvil')),
  );
});

it('junta las de la cuenta con las del móvil, y gana la del móvil', async () => {
  const days = await loadExportDays(
    { highlights: false, revisions: true },
    (await loadCloudRevisions('u1')) ?? [],
  );
  expect(days.map((d) => [d.date, d.grateful])).toEqual([
    ['2026-12-02', ['la del móvil']],
    ['2026-12-01', ['solo en la nube']],
  ]);
});

it('la hoja las trae al abrir', async () => {
  await render(<ExportSheet visible onClose={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('2 días')).toBeTruthy());
  expect(screen.getByText('PDF:sí')).toBeTruthy();
  expect(screen.queryByText(/puede faltar alguna/)).toBeNull();
});

it('sin poder leer la cuenta: se exporta lo del móvil y se avisa de que falta', async () => {
  mGet.mockRejectedValue(new Error('offline'));
  await render(<ExportSheet visible onClose={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('1 día')).toBeTruthy());
  expect(screen.getByText(/puede faltar alguna/)).toBeTruthy();
  expect(screen.getByText('PDF:sí')).toBeTruthy();
});

it('sin red (Firebase no contesta) no se queda esperando para siempre', async () => {
  jest.useFakeTimers();
  try {
    mGet.mockReturnValue(new Promise(() => {}));
    const pending = loadCloudRevisions('u1');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(6100);
    });
    await expect(pending).resolves.toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

it('sin sesión: lo del móvil, sin preguntar a la nube ni avisar', async () => {
  mockUser = null;
  await render(<ExportSheet visible onClose={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('1 día')).toBeTruthy());
  expect(mGet).not.toHaveBeenCalled();
  expect(screen.queryByText(/puede faltar alguna/)).toBeNull();
});
