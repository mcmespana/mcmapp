/**
 * Eventos restringidos a los inscritos: la regla de `_meta.access` y la
 * decisión de acceso (puras). PLAN_EVENTOS_RESTRINGIDOS (archivado).
 */
import {
  decideEventAccess,
  isAnswerGranted,
  isApplePrivateRelay,
  isSafeEventReturnTo,
  parseEventAccess,
  type DecideEventAccessInput,
  type EventAccessRule,
} from '@/utils/eventAccess';
import { mergeEventMeta } from '@/utils/mergeEventMeta';
import { CONGRESO_MC } from '@/constants/events';
import {
  RETURN_TO_TTL_MS,
  setPendingEventReturnTo,
  takePendingEventReturnTo,
} from '@/utils/eventReturnTo';

describe('parseEventAccess', () => {
  it('sin access (o no objeto) = null: como hoy', () => {
    expect(parseEventAccess(undefined)).toBeNull();
    expect(parseEventAccess(null)).toBeNull();
    expect(parseEventAccess('strict')).toBeNull();
    expect(parseEventAccess(['strict'])).toBeNull();
  });

  it('sin mode, o mode open = abierto', () => {
    expect(parseEventAccess({})).toEqual({ mode: 'open', family: true });
    expect(parseEventAccess({ mode: 'open' })?.mode).toBe('open');
  });

  it('lee notice y strict', () => {
    expect(parseEventAccess({ mode: 'notice' })?.mode).toBe('notice');
    expect(parseEventAccess({ mode: 'strict' })?.mode).toBe('strict');
  });

  it('un modo desconocido cierra con aviso, nunca abre', () => {
    expect(parseEventAccess({ mode: 'estricto' })?.mode).toBe('notice');
    expect(parseEventAccess({ mode: 3 })?.mode).toBe('notice');
  });

  it('family por defecto true; false si lo dice', () => {
    expect(parseEventAccess({ mode: 'strict' })?.family).toBe(true);
    expect(parseEventAccess({ mode: 'strict', family: false })?.family).toBe(
      false,
    );
    expect(parseEventAccess({ mode: 'strict', family: 'no' })?.family).toBe(
      true,
    );
  });

  it('message recortado y truncado a 280; vacío = sin mensaje', () => {
    expect(
      parseEventAccess({ mode: 'notice', message: '  Habla con tu monitor ' })
        ?.message,
    ).toBe('Habla con tu monitor');
    expect(
      parseEventAccess({ mode: 'notice', message: 'x'.repeat(400) })?.message,
    ).toHaveLength(280);
    expect(
      parseEventAccess({ mode: 'notice', message: '   ' }),
    ).not.toHaveProperty('message');
  });
});

describe('mergeEventMeta + access', () => {
  it('copia la regla validada', () => {
    const e = mergeEventMeta(CONGRESO_MC, {
      access: { mode: 'raro', family: false },
    });
    expect(e.access).toEqual({ mode: 'notice', family: false });
  });
  it('sin access, el evento queda como estaba', () => {
    expect(mergeEventMeta(CONGRESO_MC, { title: 'X' }).access).toBe(
      CONGRESO_MC.access,
    );
  });
});

const notice: EventAccessRule = { mode: 'notice', family: true };
const strict: EventAccessRule = { mode: 'strict', family: true };
const yes = { linked: true, self: true, child: false };
const kid = { linked: true, self: false, child: true };
const no = { linked: true, self: false, child: false };

const decide = (p: Partial<DecideEventAccessInput>) =>
  decideEventAccess({
    rule: notice,
    isAdmin: false,
    session: 'signedIn',
    remote: { kind: 'none' },
    ...p,
  });

describe('decideEventAccess', () => {
  it('sin regla o abierto: open y visible', () => {
    expect(decide({ rule: null })).toEqual({
      state: 'open',
      visible: true,
      adminBypass: false,
    });
    expect(decide({ rule: { mode: 'open', family: true } }).state).toBe('open');
  });

  it('admin: open, visible y marcado', () => {
    expect(decide({ rule: strict, isAdmin: true })).toEqual({
      state: 'open',
      visible: true,
      adminBypass: true,
    });
  });

  it('granted por self, o por un hijo si family', () => {
    expect(decide({ remote: { kind: 'answer', answer: yes } }).state).toBe(
      'granted',
    );
    expect(decide({ remote: { kind: 'answer', answer: kid } }).state).toBe(
      'granted',
    );
    expect(
      decide({
        rule: { mode: 'notice', family: false },
        remote: { kind: 'answer', answer: kid },
      }).state,
    ).toBe('not-enrolled');
  });

  it('sin enlazar en el CRM: nadie entra', () => {
    expect(
      isAnswerGranted({ linked: false, self: true, child: true }, true),
    ).toBe(false);
    expect(
      decide({
        remote: {
          kind: 'answer',
          answer: { linked: false, self: true, child: false },
        },
      }).state,
    ).toBe('not-enrolled');
  });

  it('checking: sesión cargando o respuesta en camino', () => {
    expect(decide({ session: 'loading' }).state).toBe('checking');
    expect(decide({ remote: { kind: 'loading' } }).state).toBe('checking');
    expect(decide({ remote: { kind: 'none' } }).state).toBe('checking');
  });

  it('needs-comunica sin sesión', () => {
    expect(decide({ session: 'signedOut' }).state).toBe('needs-comunica');
  });

  it('unavailable si no se ha podido comprobar', () => {
    expect(decide({ remote: { kind: 'error' } }).state).toBe('unavailable');
  });

  it('modo aviso: se ve siempre', () => {
    for (const session of ['loading', 'signedOut', 'signedIn'] as const)
      expect(decide({ session, remote: { kind: 'error' } }).visible).toBe(true);
    expect(decide({ remote: { kind: 'answer', answer: no } }).visible).toBe(
      true,
    );
  });

  it('modo invisible: solo con acceso', () => {
    expect(decide({ rule: strict, session: 'signedOut' }).visible).toBe(false);
    expect(decide({ rule: strict, remote: { kind: 'loading' } }).visible).toBe(
      false,
    );
    expect(decide({ rule: strict, remote: { kind: 'error' } }).visible).toBe(
      false,
    );
    expect(
      decide({ rule: strict, remote: { kind: 'answer', answer: no } }).visible,
    ).toBe(false);
    expect(
      decide({ rule: strict, remote: { kind: 'answer', answer: yes } }),
    ).toEqual({ state: 'granted', visible: true, adminBypass: false });
  });
});

describe('utilidades', () => {
  it('reconoce el correo oculto de Apple', () => {
    expect(isApplePrivateRelay('abc@privaterelay.appleid.com')).toBe(true);
    expect(isApplePrivateRelay('ABC@PrivateRelay.AppleID.com ')).toBe(true);
    expect(isApplePrivateRelay('ana@gmail.com')).toBe(false);
    expect(isApplePrivateRelay(null)).toBe(false);
  });

  it('returnTo: solo rutas de evento', () => {
    expect(isSafeEventReturnTo('/visitapapa')).toBe(true);
    expect(isSafeEventReturnTo('/visitapapa?eventId=congresomc26')).toBe(true);
    expect(isSafeEventReturnTo('/visitapapa/horario')).toBe(true);
    expect(isSafeEventReturnTo('/mas/evento?eventId=jubileo')).toBe(true);
    expect(isSafeEventReturnTo('/mas')).toBe(false);
    expect(isSafeEventReturnTo('/comunica')).toBe(false);
    expect(isSafeEventReturnTo('https://malo.com/visitapapa')).toBe(false);
    expect(isSafeEventReturnTo('//malo.com/mas/x')).toBe(false);
    expect(isSafeEventReturnTo('/visitapapamalo')).toBe(false);
    expect(isSafeEventReturnTo(42)).toBe(false);
  });

  it('returnTo pendiente: se toma una vez y caduca', () => {
    setPendingEventReturnTo('/comunica', 1000);
    expect(takePendingEventReturnTo(1000)).toBeNull();
    setPendingEventReturnTo('/mas/horario?eventId=x', 1000);
    expect(takePendingEventReturnTo(2000)).toBe('/mas/horario?eventId=x');
    expect(takePendingEventReturnTo(2000)).toBeNull();
    setPendingEventReturnTo('/visitapapa', 0);
    expect(takePendingEventReturnTo(RETURN_TO_TTL_MS + 1)).toBeNull();
  });
});
