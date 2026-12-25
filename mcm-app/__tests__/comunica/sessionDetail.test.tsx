/** «Sesión» cuando el servidor no contesta: sale del calendario guardado y, sin él, se dice y se puede reintentar. */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SessionScreen from '@/components/comunica/calendario/SessionScreen';
import { ComunicaApiError } from '@/services/comunica/client';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import { calendarKey } from '@/hooks/comunica/useCalendar';

const mockGet = jest.fn();
jest.mock('@/services/comunica', () => ({
  getComunicaApi: () => ({ getProfileSession: () => mockGet() }),
  comunicaNow: () => new Date('2026-11-10T10:00:00Z'),
}));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));
jest.mock('@/hooks/comunica/useActiveProfile', () => ({
  useActiveProfile: () => ({ active: { id: 'hijo-1' } }),
}));
jest.mock('@/components/comunica/comun/AreaScreen', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));

const session = {
  id: 's1',
  name: 'Sesión 1',
  eventId: 'e1',
  eventName: 'Curso',
  startsAt: '2026-10-24T17:30:00+02:00',
  endsAt: '2026-10-24T19:00:00+02:00',
  attendance: 'yes',
};
const open = async (saved: boolean) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  if (saved)
    qc.setQueryData(areaKey(calendarKey('hijo-1')), {
      generatedAt: '2026-11-09T10:00:00Z',
      sessions: [session],
      registeredEvents: [],
      openEvents: [],
    });
  const view = await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 812 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <HeroUINativeProvider>
        <QueryClientProvider client={qc}>
          <SessionScreen id="s1" />
        </QueryClientProvider>
      </HeroUINativeProvider>
    </SafeAreaProvider>,
  );
  await waitFor(() => expect(mockGet).toHaveBeenCalled());
  // Con la lectura ya fallada, no solo pedida.
  await waitFor(() => expect(qc.isFetching()).toBe(0));
  await act(async () => new Promise((r) => setTimeout(r, 20)));
  return view;
};

beforeEach(() => {
  mockGet
    .mockReset()
    .mockRejectedValue(new ComunicaApiError('network', 'sin red'));
});

it('con el calendario en el móvil, la sesión se sigue viendo aunque la lectura falle', async () => {
  const view = await open(true);
  expect(view.getByText('Sesión 1')).toBeTruthy();
  expect(view.getByText('17:30 – 19:00')).toBeTruthy();
});

it('sin nada guardado no se queda cargando: lo dice y deja reintentar', async () => {
  const view = await open(false);
  await waitFor(() =>
    expect(
      view.getByText('Necesitas conexión para ver la sesión'),
    ).toBeTruthy(),
  );
  mockGet.mockResolvedValue({
    generatedAt: '2026-11-10T10:00:00Z',
    session: { ...session, description: 'Lectura y juego' },
  });
  await act(async () => fireEvent.press(view.getByText('Reintentar')));
  await waitFor(() => expect(view.getByText('Lectura y juego')).toBeTruthy());
});
