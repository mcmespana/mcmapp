/**
 * Dónde se pide la evaluación de un evento (Home / página del evento).
 *
 * El caso que motivó esto: al ARCHIVAR el Congreso M+C desde el panel (lo
 * normal al acabar), su evaluación desapareció de la Home justo cuando tocaba
 * pedirla. Por eso `eventEvaluationPlacement` ni siquiera recibe el evento:
 * deciden la evaluación (abierta, `showIn`), si ya está hecha y la campanita.
 */
import {
  eventEvaluationPlacement,
  hasEventEvaluation,
  resolveEvaluationShowIn,
  type EvaluationConfig,
} from '@/constants/evaluation';

const NOW = 1_796_000_000_000;
const open: Partial<EvaluationConfig> = {
  status: 'open',
  opensAt: NOW - 1000,
  closesAt: NOW + 1000,
};

const place = (
  over: Partial<Parameters<typeof eventEvaluationPlacement>[0]> = {},
) =>
  eventEvaluationPlacement({
    exists: true,
    config: open,
    done: false,
    subscribed: true,
    now: NOW,
    ...over,
  });

describe('resolveEvaluationShowIn', () => {
  it('por defecto: Home a quien sigue el evento y también en su página', () => {
    expect(resolveEvaluationShowIn(undefined)).toEqual({
      home: 'subscribed',
      event: true,
    });
    expect(resolveEvaluationShowIn({ showIn: {} })).toEqual({
      home: 'subscribed',
      event: true,
    });
  });

  it('respeta lo que elige el panel e ignora valores raros', () => {
    expect(
      resolveEvaluationShowIn({ showIn: { home: 'off', event: false } }),
    ).toEqual({ home: 'off', event: false });
    expect(
      resolveEvaluationShowIn({
        showIn: { home: 'nadie' as never },
      }).home,
    ).toBe('subscribed');
  });
});

describe('eventEvaluationPlacement', () => {
  it('abierta y sin hacer: Home (con campanita) y aviso en la página', () => {
    expect(place()).toEqual({ home: true, event: 'cta' });
  });

  it('sin campanita: no sale en la Home, pero sí en la página del evento', () => {
    expect(place({ subscribed: false })).toEqual({ home: false, event: 'cta' });
  });

  it('`home: all` la pide en la Home aunque no siga el evento', () => {
    expect(
      place({ subscribed: false, config: { ...open, showIn: { home: 'all' } } })
        .home,
    ).toBe(true);
  });

  it('`home: off` la quita de la Home; `event: false`, de la página', () => {
    expect(
      place({ config: { ...open, showIn: { home: 'off', event: false } } }),
    ).toEqual({ home: false, event: null });
  });

  it('hecha: fuera de la Home y «ya la has hecho» en la página', () => {
    expect(place({ done: true })).toEqual({ home: false, event: 'done' });
  });

  it('hecha y ya cerrada: la página lo sigue recordando', () => {
    expect(
      place({ done: true, config: { ...open, status: 'closed' } }),
    ).toEqual({ home: false, event: 'done' });
  });

  it('cerrada (o fuera de fechas) y sin hacer: nada en ningún sitio', () => {
    expect(place({ config: { ...open, status: 'closed' } })).toEqual({
      home: false,
      event: null,
    });
    expect(place({ now: NOW + 5000 })).toEqual({ home: false, event: null });
  });

  it('borrador o evento sin evaluación: nada', () => {
    expect(place({ config: { ...open, status: 'draft' } })).toEqual({
      home: false,
      event: null,
    });
    expect(place({ exists: false })).toEqual({ home: false, event: null });
  });

  it('`hidden` en el nodo la quita de la página, no de la Home', () => {
    expect(place({ nodeHidden: true })).toEqual({ home: true, event: null });
  });
});

describe('hasEventEvaluation', () => {
  it('sí con config en Firebase o evaluación propia en código', () => {
    expect(hasEventEvaluation('loquesea', { status: 'open' })).toBe(true);
    expect(hasEventEvaluation('congresomc26', null)).toBe(true);
  });

  it('no para un evento sin nada (la genérica abierta no cuenta)', () => {
    expect(hasEventEvaluation('jubileo', null)).toBe(false);
    expect(hasEventEvaluation('jubileo', undefined)).toBe(false);
  });
});
