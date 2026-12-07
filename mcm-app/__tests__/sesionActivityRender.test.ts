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
      x.type === 'Text' && !x.props.date && !x.props.timerInterval
        ? String(x.props.children)
        : x.type === 'Image'
          ? `[${x.props.systemName}]`
          : '',
    )
    .filter(Boolean)
    .join(' ');

const timers = (n: unknown) =>
  nodes(n).filter(
    (x) => x.type === 'Text' && (x.props.date || x.props.timerInterval),
  );

/** Todo el texto de la actividad, en todas sus partes. */
const allWords = (l: Record<string, Node>) =>
  Object.values(l)
    .map((part) => words(part))
    .join(' ');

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

  it('a las 15:45 sin abrir la app: pasa sola a «ya casi» con su cuenta atrás', () => {
    const l = paint(at('13:32'), true);
    expect(words(l.banner)).toContain('YA CASI Desigualdades');
    expect(words(l.banner)).toContain('empieza en');
    expect(words(l.banner)).toContain('para Llegada de monitores · 16:00');
    expect(words(l.banner)).not.toContain('SIN LEER');
    const [big] = timers(l.banner);
    expect(big!.props.date).toEqual(new Date(at('16:00')));
  });
});

describe('en directo', () => {
  it('la fase en grande, lo que queda en grande y para qué', () => {
    const l = paint(at('16:10'), false);
    expect(words(l.banner)).toContain('AHORA Llegada de monitores');
    expect(words(l.banner)).toContain('quedan');
    expect(words(l.banner)).toContain('para Apertura de puertas · 16:25');
    const [big] = timers(l.banner);
    expect(big!.props.date).toEqual(new Date(at('16:25')));
    expect(timers(l.compactTrailing)).toHaveLength(1);
  });

  it('caducada sin abrir la app: pasa sola a la fase siguiente, igual de aspecto', () => {
    const l = paint(at('16:10'), true);
    expect(words(l.banner)).toContain('AHORA Apertura de puertas');
    expect(words(l.banner)).toContain('quedan');
    expect(words(l.banner)).toContain('para Llegan los participantes · 16:30');
    // La cuenta atrás, a lo que viene después de esa fase.
    for (const part of [l.banner, l.compactTrailing, l.expandedTrailing]) {
      const [t] = timers(part);
      expect(t!.props.date).toEqual(new Date(at('16:30')));
    }
  });

  it('NUNCA enseña el horario entero', () => {
    for (const [t, stale] of [
      ['13:32', false],
      ['13:32', true],
      ['15:50', false],
      ['16:10', false],
      ['16:10', true],
      ['17:30', true],
    ] as const) {
      const text = allWords(paint(at(t), stale));
      // Como mucho, la fase de ahora y la siguiente: nunca la tercera.
      const hours = text.match(/\b\d{1,2}:\d{2}\b/g) ?? [];
      expect(new Set(hours).size).toBeLessThanOrEqual(1);
    }
  });

  it('el último momento: sin cuenta atrás, «último momento»', () => {
    const l = paint(at('18:10'), false);
    expect(words(l.banner)).toContain('AHORA Eucaristía');
    expect(words(l.banner)).toContain('Último momento de la tarde');
    expect(timers(l.banner)).toHaveLength(0);
  });

  it('el icono cambia con transición de símbolo, no de golpe', () => {
    const l = paint(at('18:10'), true);
    const icon = nodes(l.compactLeading).find((x) => x.type === 'Image')!;
    expect(icon.props.systemName).toBe('checkmark.circle.fill');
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
  for (const t of ['13:32', '15:50', '16:10', '17:30'] as const) {
    for (const stale of [false, true]) {
      for (const part of Object.values(paint(at(t), stale))) {
        for (const n of nodes(part)) {
          if (n.type === 'Text') expect(n.props.timerInterval).toBeUndefined();
        }
      }
    }
  }
});
