/**
 * La ficha con datos ocultos por la matriz de privacidad: ni el dato, ni una
 * frase que diga que «falta en el CRM», ni una sección vacía. Y la ficha de
 * quien también es monitor/a, que a un compañero le sale como tarjeta.
 */
/* eslint-disable @typescript-eslint/no-require-imports, import/first */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import type { ParticipantProfile } from '@/services/comunica/contract';

let mockProfile: ParticipantProfile;
const mockSend = jest.fn(async () => true);
let mockError: unknown = null;
let mockCover: 'available' | 'today' | undefined;
const PROFILE: ParticipantProfile = {
  generatedAt: '2026-10-24T13:00:00Z',
  person: {
    id: 'p-1',
    firstName: 'Lucía',
    lastName: 'Arenas Bosque',
    fullName: 'Lucía Arenas Bosque',
  },
  group: { id: 'g-1', code: 'C1', name: 'Los Peques', stage: 'com' },
  phones: {},
  guardians: [],
  consents: { goHomeAlone: null } as ParticipantProfile['consents'],
  badges: { healthNote: true, noPhotos: false, notHomeAlone: true },
  scarf: 'none',
  events: [],
  notices: [],
  noticeLimit: 3,
  attendance: null,
} as unknown as ParticipantProfile;

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));
jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('@/hooks/useColorScheme', () => ({ useColorScheme: () => 'light' }));
jest.mock('@/hooks/useTabBarClearance', () => {
  const f = (extra = 0) => 100 + extra;
  return { __esModule: true, default: f, useTabBarClearance: f };
});
jest.mock('@/components/tabs/useTabScroll', () => ({
  useTabScroll: () => ({
    scrollRef: { current: null },
    onScroll: undefined,
    contentPaddingBottom: 100,
  }),
}));
jest.mock('@/services/comunica', () => ({
  comunicaNow: () => new Date('2026-10-24T13:00:00Z'),
}));
jest.mock('@/hooks/comunica/useGrupos', () => ({
  outboxKeys: { scarf: (id: string) => `scarf:${id}` },
  useParticipant: () => ({
    data: mockError ? undefined : mockProfile,
    error: mockError,
    isPending: false,
    refetch: jest.fn(),
    generatedAt: mockError ? null : mockProfile.generatedAt,
  }),
  useHealth: () => ({
    data: {
      items: [],
      hidden: mockProfile.hidden?.includes('allergies')
        ? ['allergies', 'treatments', 'conditions']
        : undefined,
    },
    error: null,
  }),
  usePersonal: () => ({ data: undefined, error: null }),
  useGroupDetail: (id: string) => ({
    data: id
      ? { cover: mockCover, generatedAt: '2026-10-24T12:00:00Z' }
      : undefined,
  }),
  useCoverGroup: () => ({ cover: mockSend, covering: false }),
  useMonitorCard: () => ({
    data: {
      generatedAt: '2026-10-24T12:00:00Z',
      monitor: {
        id: 'p-1',
        firstName: 'Berta',
        lastName: 'Soler',
        groups: [{ id: 'g-2', code: 'C2', name: 'Olas' }],
      },
      allergies: [{ kind: 'allergies', text: 'Marisco' }],
      more: [
        {
          block: 'identity',
          title: 'Dirección y nacimiento',
          rows: [{ label: 'Fecha de nacimiento', value: '3/5/1999' }],
        },
        { block: 'health', title: 'Otra salud', rows: [] },
      ],
      hidden: ['phones', 'mail'],
    },
    error: null,
  }),
}));
jest.mock('@/hooks/comunica/useMe', () => ({
  useMe: () => ({ me: { name: 'Ana', canSeeHealth: true } }),
}));
jest.mock('@/hooks/comunica/useOutbox', () => ({
  useOutbox: () => ({ entries: [], outbox: null }),
}));
jest.mock('@/components/comunica/comun/PersonAvatar', () => () => null);
jest.mock('@/components/comunica/grupos/FichaAttendance', () => ({
  __esModule: true,
  default: () => null,
  useAttendance: () => ({ streak: 0 }),
}));
jest.mock('@/components/comunica/grupos/FichaNotices', () => {
  const { Text: T } = require('react-native');
  return function Avisos() {
    return <T>LOS AVISOS</T>;
  };
});
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
jest.mock('@/components/comunica/grupos/FichaParts', () => {
  const { Text: T, View: V } = require('react-native');
  return {
    FichaSection: ({
      title,
      children,
    }: {
      title: string;
      children: React.ReactNode;
    }) => (
      <V>
        <T>{title}</T>
        {children}
      </V>
    ),
    ConsentsFold: () => <T>LAS AUTORIZACIONES</T>,
    PersonalFold: () => null,
    ScarfBlock: () => null,
    Pager: () => null,
    openUrl: jest.fn(),
  };
});

import { ComunicaApiError } from '@/services/comunica/client';
import ParticipantScreen from '@/components/comunica/grupos/ParticipantScreen';

function shown(over: Partial<ParticipantProfile> = {}): string {
  mockProfile = { ...PROFILE, ...over };
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 375, height: 812 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <HeroUINativeProvider>
          <ParticipantScreen personId="p-1" />
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
  const text = tree.root
    .findAllByType(Text)
    .map((t) => [t.props.children].flat().join(''))
    .join(' | ');
  act(() => tree.unmount());
  return text;
}

const LOCKED = [
  'phones',
  'mail',
  'allergies',
  'treatments',
  'conditions',
  'consents',
  'notices',
];

beforeEach(() => {
  mockError = null;
  mockCover = undefined;
});

it('sin nada oculto, sale todo como siempre', () => {
  const text = shown();
  expect(text).toContain('Contacto');
  expect(text).toContain('LOS AVISOS');
  expect(text).toContain('LAS AUTORIZACIONES');
  expect(text).not.toContain('No se muestran algunos datos por privacidad');
});

it('lo oculto no se pinta ni se dice que falta; las marcas siguen', () => {
  const text = shown({ hidden: LOCKED });
  expect(text).toContain(
    'No se muestran algunos datos por privacidad (teléfonos, correos, salud…)',
  );
  expect(text).not.toContain('Avisa a coordinación');
  expect(text).not.toContain('Contacto');
  expect(text).not.toContain('LOS AVISOS');
  expect(text).not.toContain('LAS AUTORIZACIONES');
  expect(text).toContain('No puede irse solo/a a casa.');
  expect(text).toContain('Alergia o tratamiento');
  expect(text).not.toContain('Hoy le estoy cubriendo');
});

it('ofrece cubrir el grupo solo si el servidor lo ofrece', () => {
  mockCover = 'available';
  expect(shown({ hidden: LOCKED })).toContain('Hoy le estoy cubriendo');
  expect(shown({ hidden: ['notices'] })).not.toContain('cubriendo');
  mockCover = 'today';
  expect(shown({ hidden: ['notices'], temporary: true })).toContain(
    'Hoy estás cubriendo este grupo.',
  );
});

it('con correos pero sin teléfonos, no dice «sin teléfono»', () => {
  const text = shown({
    hidden: ['phones'],
    guardians: [
      {
        id: 't',
        fullName: 'Marta Bosque',
        firstName: 'Marta',
        relationship: 'Madre',
        email: 'marta@ejemplo.org',
      },
    ],
  });
  expect(text).toContain('marta@ejemplo.org');
  expect(text).not.toContain('sin teléfono');
  expect(text).not.toContain('Nadie de la familia');
});

it('quien también es monitor/a sale como tarjeta, no como «sin acceso»', () => {
  mockError = new ComunicaApiError('forbidden', '', 403, 'monitor_profile');
  const text = shown();
  expect(text).toContain('Berta Soler');
  expect(text).toContain('C2');
  expect(text).toContain('Marisco');
  // Lo delicado, solo porque su delegación lo ha abierto.
  expect(text).toContain('3/5/1999');
  expect(text).toContain('Nada anotado.');
  expect(text).toContain(
    'No se muestran algunos datos por privacidad (teléfono, correo)',
  );
  expect(text).not.toContain('No tienes acceso');
});
