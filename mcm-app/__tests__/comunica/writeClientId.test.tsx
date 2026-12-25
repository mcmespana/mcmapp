/**
 * El `clientId` de las escrituras directas de Comunica: el mismo al reintentar lo MISMO (no se aplica dos veces) y otro si se corrige algo. Con el mismo, el
 * servidor devuelve el primer resultado sin escribir: la corrección (un IBAN) se perdía y la app decía «guardado».
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ComunicaApiError } from '@/services/comunica/client';
import { useDocumentWrites } from '@/hooks/comunica/useDocuments';
import { useSavePayAccount } from '@/hooks/comunica/usePayments';
import { useSaveProfile } from '@/hooks/comunica/usePersonDetails';
import {
  useRegistrationWrites,
  useSignUp,
} from '@/hooks/comunica/useRegistrations';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
const mockSend = jest.fn();
jest.mock('@/services/comunica', () => ({
  comunicaNow: () => new Date('2026-12-25T10:00:00Z'),
  getComunicaApi: () => ({
    updateProfilePayAccount: (_p: string, b: { clientId: string }) =>
      mockSend(b.clientId),
    updateProfileDetails: (_p: string, b: { clientId: string }) =>
      mockSend(b.clientId),
    updateProfileHealth: (_p: string, b: { clientId: string }) =>
      mockSend(b.clientId),
    signUp: (_p: string, b: { clientId: string }) => mockSend(b.clientId),
    updateRegistration: (_p: string, _r: string, b: { clientId: string }) =>
      mockSend(b.clientId),
    createProfileDocument: (_p: string, b: { clientId: string }) =>
      mockSend(b.clientId),
    updateProfileDocument: (_p: string, _i: string, b: { clientId: string }) =>
      mockSend(b.clientId),
  }),
}));

const file = (name: string) => ({
  uri: `file:///${name}`,
  name,
  mimeType: 'application/pdf',
  size: 10,
});

type Case = [string, () => (v: string) => Promise<unknown>];
const CASES: Case[] = [
  [
    'la forma de pago (IBAN)',
    () => {
      const { save } = useSavePayAccount('p1');
      return (iban) => save({ kind: 'domiciliacion', iban } as never);
    },
  ],
  [
    'los datos de la persona',
    () => {
      const { save } = useSaveProfile('p1');
      return (phone) =>
        save({
          changes: { phone } as never,
          health: {},
          confirmedHealth: null,
        });
    },
  ],
  [
    'la salud',
    () => {
      const { save } = useSaveProfile('p1');
      return (v) =>
        save({
          changes: {},
          health: { allergies: v } as never,
          confirmedHealth: null,
        });
    },
  ],
  [
    'apuntarse',
    () => {
      const { submit } = useSignUp('p1');
      return (iban) =>
        submit((clientId) => ({ clientId, eventId: 'e1', iban }) as never);
    },
  ],
  [
    'modificar una inscripción',
    () => {
      const { edit } = useRegistrationWrites('p1', 'r1');
      return (v) => edit({ answers: [v] } as never);
    },
  ],
  [
    'subir un documento (otro archivo)',
    () => {
      const { create } = useDocumentWrites('p1');
      return (v) => create({ name: 'Autorización' }, file(v));
    },
  ],
  [
    'editar un documento',
    () => {
      const { edit } = useDocumentWrites('p1');
      return (name) => edit('d1', { name });
    },
  ],
];

const lost = () => new ComunicaApiError('network', 'Se cortó la respuesta', 0);

describe.each(CASES)('%s', (_name, use) => {
  it('reintentar lo mismo repite el `clientId`; corregir estrena otro', async () => {
    mockSend.mockReset().mockRejectedValue(lost());
    const qc = new QueryClient();
    const { result } = await renderHook(use, {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      ),
    });
    const send = (v: string) =>
      act(async () => {
        await result.current(v).catch(() => undefined);
      });
    await send('A');
    await send('A');
    await send('B');
    const [first, again, corrected] = mockSend.mock.calls.map((c) => c[0]);
    expect(first).toBeTruthy();
    expect(again).toBe(first);
    expect(corrected).not.toBe(first);
    qc.clear();
  });
});
