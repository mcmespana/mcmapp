/**
 * El peor caso del servidor falso (pasada Emil, tanda 4): con
 * `EXPO_PUBLIC_FIREBASE_FIXTURES=worst` los nombres, grupos, eventos e
 * importes se ponen feos, pero el falso sigue respondiendo con los MISMOS
 * esquemas del contrato (si no, reventaría al validar). Es la prueba de
 * regresión de `services/comunica/fake/worst.ts`.
 */
import { createFakeServer } from '@/services/comunica/fake';

const MORNING = '2026-11-14T07:30:00Z';
const server = (persona = {}) =>
  createFakeServer({ latencyMs: 0, clock: MORNING, ...persona });

const prev = process.env.EXPO_PUBLIC_FIREBASE_FIXTURES;
afterEach(() => {
  if (prev === undefined) delete process.env.EXPO_PUBLIC_FIREBASE_FIXTURES;
  else process.env.EXPO_PUBLIC_FIREBASE_FIXTURES = prev;
});

describe('servidor falso, peor caso', () => {
  it('alarga grupos y eventos y sigue cumpliendo el contrato', async () => {
    process.env.EXPO_PUBLIC_FIREBASE_FIXTURES = 'worst';
    const s = server();
    const groups = await s.getGroups();
    const names = groups.groups.map((g) => g.name);
    expect(names.some((n) => n.length > 50)).toBe(true);
    const events = await s.getEvents();
    expect(events.events.every((e) => e.name.length > 40)).toBe(true);
  });

  it('sin el interruptor, los datos de siempre', async () => {
    delete process.env.EXPO_PUBLIC_FIREBASE_FIXTURES;
    const s = server();
    const groups = await s.getGroups();
    expect(groups.groups.every((g) => g.name.length < 40)).toBe(true);
  });
});
