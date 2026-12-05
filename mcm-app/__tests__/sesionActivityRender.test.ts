/**
 * La Live Activity de la sesión del sábado, pintada en todos sus estados.
 *
 * El layout lleva la directiva `'widget'`: Babel lo convierte en el TEXTO de
 * la función, que la extensión de widgets evalúa con Expo UI como globales.
 * Aquí se evalúa igual (`new Function` con solo esos globales), así que un
 * nombre que no exista allí revienta aquí y no en el iPhone.
 */
import * as modifiers from '@expo/ui/swift-ui/modifiers';

import { DEFAULT_SCHEDULE, planPhase } from '@/utils/comunica/sessionPlans';
import { sesionLiveUpdate } from '@/utils/liveActivity/sesionLive';
import type { MySessionPlan } from '@/services/comunica/contract';

jest.mock('expo-widgets', () => ({
  createLiveActivity: (_name: string, layout: unknown) => layout,
}));

type Node = { type: unknown; props: Record<string, any> };
type Layout = (
  props: object,
  env: { colorScheme: 'dark'; isStale: boolean },
) => Record<string, Node>;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const src: string = require('@/widgets/SesionHoyActivity').default;
const COMPONENTS = ['HStack', 'VStack', 'Image', 'ProgressView', 'Spacer'];
const jsx = (type: unknown, props: Record<string, any>): Node => ({
  type,
  props,
});
const GLOBALS: Record<string, unknown> = {
  ...modifiers,
  ...Object.fromEntries(COMPONENTS.map((c) => [c, c])),
  Text: 'Text',
  _jsx: jsx,
  _jsxs: jsx,
  jsx,
  jsxs: jsx,
};
const names = Object.keys(GLOBALS);
const layout = new Function(...names, `return (${src});`)(
  ...names.map((n) => GLOBALS[n]),
) as Layout;

const at = (hhmm: string) => new Date(`2026-12-12T${hhmm}:00+01:00`).getTime();
const plan: MySessionPlan = {
  id: 'p1',
  date: '2026-12-12',
  title: 'Desigualdades',
  schedule: {
    name: DEFAULT_SCHEDULE.name,
    liveFrom: DEFAULT_SCHEDULE.liveFrom,
    items: DEFAULT_SCHEDULE.items,
  },
  parts: [],
  style: 'live',
  sentAt: '2026-12-10T10:00:00Z',
  seenAt: null,
  readAt: null,
};

function paint(now: number, isStale: boolean) {
  const u = sesionLiveUpdate(
    plan,
    planPhase(plan, now),
    { tint: '#6c4b9e' },
    now,
  )!;
  return layout(u.props, { colorScheme: 'dark', isStale });
}

/** Todos los nodos de un árbol, en orden. */
function nodes(n: unknown, out: Node[] = []): Node[] {
  if (Array.isArray(n)) n.forEach((c) => nodes(c, out));
  else if (n && typeof n === 'object' && 'type' in n) {
    out.push(n as Node);
    nodes((n as Node).props.children, out);
  }
  return out;
}

const words = (n: unknown) =>
  nodes(n)
    .map((x) =>
      x.type === 'Text' && !x.props.date
        ? String(x.props.children)
        : x.type === 'Image'
          ? `[${x.props.systemName}]`
          : '',
    )
    .filter(Boolean)
    .join(' ');

const timers = (n: unknown) =>
  nodes(n).filter((x) => x.type === 'Text' && x.props.date);

const frameWidth = (t: Node) =>
  (t.props.modifiers as { $type: string; width?: number }[]).find(
    (m) => m.$type === 'frame',
  )?.width;

describe('sin leer', () => {
  it('título, primer momento y la cuenta atrás grande con ancho fijo', () => {
    const l = paint(at('13:32'), false);
    expect(words(l.banner)).toContain('SIN LEER');
    expect(words(l.banner)).toContain('Desigualdades');
    expect(words(l.banner)).toContain('empieza en');
    const [big] = timers(l.banner);
    expect(big!.props.dateStyle).toBe('timer');
    // 2h28 por delante: ancho de «h:mm:ss».
    expect(frameWidth(big!)).toBeGreaterThan(100);
  });

  it('la isla es discreta: el reloj con su ancho justo, sin horas si no quedan', () => {
    const conHoras = timers(paint(at('13:32'), false).compactTrailing)[0]!;
    const sinHoras = timers(paint(at('15:30'), false).compactTrailing)[0]!;
    expect(frameWidth(conHoras)).toBeLessThan(60);
    expect(frameWidth(sinHoras)!).toBeLessThan(frameWidth(conHoras)!);
  });

  it('a las 15:45 sin abrir la app: campana y «ya empieza la tarde»', () => {
    const l = paint(at('13:32'), true);
    expect(words(l.banner)).toContain('[bell.fill] YA EMPIEZA LA TARDE');
    expect(words(l.banner)).toContain('SIN LEER');
    expect(timers(l.banner)).toHaveLength(0);
  });
});

describe('en directo', () => {
  it('ahora, luego y lo que queda', () => {
    const l = paint(at('16:10'), false);
    expect(words(l.banner)).toContain('AHORA Llegada de monitores');
    expect(words(l.banner)).toContain('Luego 16:25 Apertura de puertas');
    expect(words(l.banner)).toContain('quedan');
    expect(timers(l.compactTrailing)).toHaveLength(1);
  });

  it('la campanita: al llegar la hora, campana y qué toca, sin reloj', () => {
    const l = paint(at('16:10'), true);
    expect(words(l.banner)).toContain('[bell.fill] ES LA HORA');
    expect(words(l.banner)).toContain('16:25 Apertura de puertas');
    expect(words(l.banner)).toContain('Luego: 16:30 Llegan los participantes');
    expect(words(l.compactLeading)).toBe('[bell.fill]');
    expect(words(l.compactTrailing)).toBe('¡Ya!');
    // Pasada la hora no hay cuenta atrás que pueda contar hacia arriba.
    for (const part of Object.values(l)) expect(timers(part)).toHaveLength(0);
  });

  it('el icono cambia con transición de símbolo, no de golpe', () => {
    const l = paint(at('16:10'), true);
    const icon = nodes(l.compactLeading).find((x) => x.type === 'Image')!;
    expect(icon.props.modifiers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          $type: 'contentTransition',
          transitionType: 'symbolEffect',
        }),
      ]),
    );
  });

  it('al acabar la tarde: sesión terminada', () => {
    const l = paint(at('18:10'), true);
    expect(words(l.banner)).toContain(
      '[checkmark.circle.fill] SESIÓN TERMINADA',
    );
    expect(words(l.compactTrailing)).toBe('Fin');
  });
});

it('ningún reloj usa `timerInterval` (enseñaría las horas a cero)', () => {
  for (const [t, stale] of [
    ['13:32', false],
    ['15:50', false],
    ['16:10', false],
  ] as const) {
    for (const part of Object.values(paint(at(t), stale))) {
      for (const n of nodes(part)) {
        if (n.type === 'Text') expect(n.props.timerInterval).toBeUndefined();
      }
    }
  }
});
