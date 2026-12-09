/**
 * La puerta de los eventos restringidos (`components/events/EventGate.tsx`):
 *   · está montada en las DOS pilas de evento (y cubre todas sus pantallas de
 *     evento: si se añade una ruta nueva sin la puerta, esto se pone en rojo);
 *   · sin regla, pasa la pantalla tal cual; con regla, pinta lo que toca.
 */
/* eslint-disable import/first */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import type { EventAccessView } from '@/contexts/EventAccessContext';

let mockView: EventAccessView = {
  state: 'open',
  visible: true,
  adminBypass: false,
  rule: null,
};
let mockChoose: unknown = null;
jest.mock('@/contexts/EventAccessContext', () => ({
  useEventAccess: () => mockView,
  useEventAccessContext: () => ({
    get: () => mockView,
    recheck: jest.fn(),
    choose: mockChoose,
    hiddenEmail: false,
    personName: 'Ana Pérez',
  }),
}));
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn() },
  usePathname: () => '/mas/evento',
}));

import EventGate, { GATE_COPY } from '@/components/events/EventGate';
import { EVENT_GATED_ROUTES } from '@/app/screens/eventStackScreens';

const APP = path.join(__dirname, '..', 'app', '(tabs)');
const routeFiles = (dir: string) =>
  fs
    .readdirSync(path.join(APP, dir))
    .filter((f) => f.endsWith('.tsx') && !f.startsWith('_'))
    .map((f) => f.replace(/\.tsx$/, ''));

describe('la puerta está en las dos pilas', () => {
  it.each(['mas', 'visitapapa'])('%s/_layout usa withEventGate', (dir) => {
    const src = fs.readFileSync(path.join(APP, dir, '_layout.tsx'), 'utf8');
    expect(src).toMatch(
      new RegExp(`withEventGate\\(EVENT_GATED_ROUTES\\.${dir}\\)`),
    );
    expect(src).toMatch(/screenLayout=\{gateLayout\}/);
  });

  it('todas las rutas de la pestaña del evento llevan la puerta', () => {
    for (const r of routeFiles('visitapapa'))
      expect(EVENT_GATED_ROUTES.visitapapa).toContain(r);
  });

  it('en «Más», toda ruta que monta una pantalla de evento lleva la puerta', () => {
    const MAS_OWN = [
      'index',
      'fotos',
      'calendario',
      'comunica',
      'comunica-gestion',
      'mcm-panel',
      'eventos-pasados',
    ];
    for (const r of routeFiles('mas')) {
      if (MAS_OWN.includes(r)) continue;
      expect(EVENT_GATED_ROUTES.mas).toContain(r);
    }
  });
});

const Real = () => <Text>pantalla real</Text>;
const show = () =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <HeroUINativeProvider>
        <EventGate eventId="congresomc26">
          <Real />
        </EventGate>
      </HeroUINativeProvider>
    </SafeAreaProvider>,
  );

describe('EventGate', () => {
  beforeEach(() => {
    mockChoose = null;
  });

  it('sin regla: la pantalla tal cual', async () => {
    mockView = { state: 'open', visible: true, adminBypass: false, rule: null };
    await show();
    expect(screen.getByText('pantalla real')).toBeTruthy();
  });

  it('concedido: la pantalla tal cual', async () => {
    mockView = {
      state: 'granted',
      visible: true,
      adminBypass: false,
      rule: { mode: 'strict', family: true },
    };
    await show();
    expect(screen.getByText('pantalla real')).toBeTruthy();
  });

  const notice = { mode: 'notice' as const, family: true };

  it('aviso sin Comunica: «Inicia sesión en Comunica»', async () => {
    mockView = {
      state: 'needs-comunica',
      visible: true,
      adminBypass: false,
      rule: notice,
    };
    await show();
    expect(screen.queryByText('pantalla real')).toBeNull();
    expect(screen.getByText(GATE_COPY.needsComunica.title)).toBeTruthy();
    expect(screen.getByText(GATE_COPY.needsComunica.action)).toBeTruthy();
  });

  it('aviso con varias fichas: «Elige quién eres»', async () => {
    mockChoose = { idToken: 't', choices: [] };
    mockView = {
      state: 'needs-comunica',
      visible: true,
      adminBypass: false,
      rule: notice,
    };
    await show();
    expect(screen.getByText(GATE_COPY.choose.title)).toBeTruthy();
  });

  it('aviso no inscrito: con el nombre y el mensaje del panel', async () => {
    mockView = {
      state: 'not-enrolled',
      visible: true,
      adminBypass: false,
      rule: { ...notice, message: 'Habla con tu monitor' },
    };
    await show();
    expect(screen.getByText(GATE_COPY.notEnrolled.title)).toBeTruthy();
    expect(
      screen.getByText(/Ana Pérez[\s\S]*Habla con tu monitor/),
    ).toBeTruthy();
    expect(screen.getByText(GATE_COPY.notEnrolled.other)).toBeTruthy();
  });

  it('aviso sin poder comprobar: «Reintentar»', async () => {
    mockView = {
      state: 'unavailable',
      visible: true,
      adminBypass: false,
      rule: notice,
    };
    await show();
    expect(screen.getByText(GATE_COPY.unavailable.title)).toBeTruthy();
    expect(screen.getByText(GATE_COPY.unavailable.action)).toBeTruthy();
  });

  it('invisible sin acceso: pantalla neutra, sin decir qué evento es', async () => {
    mockView = {
      state: 'not-enrolled',
      visible: false,
      adminBypass: false,
      rule: { mode: 'strict', family: true },
    };
    await show();
    expect(screen.getByText(GATE_COPY.hidden.title)).toBeTruthy();
    expect(screen.queryByText(/Congreso/)).toBeNull();
    expect(screen.queryByText(/inscrit/)).toBeNull();
  });

  it('los textos no dicen «error» y son neutros de género', () => {
    const all = JSON.stringify(GATE_COPY) + GATE_COPY.notEnrolled.body('X');
    expect(all).not.toMatch(/error/i);
    expect(all).not.toMatch(/inscrito\/a|inscrita/);
  });
});
