/**
 * `database.rules.json`: qué DATOS entran, además de quién puede escribir
 * (eso está en `databaseRules.test.ts`).
 *
 * Lo que se rompe si falla: alguien se da permisos escribiendo el nodo entero
 * en vez del campo, una propuesta se cuela con un estado inventado, o un dato
 * mal formado (una caducidad en texto, un coro sin nombre) deja una sesión que
 * no caduca o una lista que la app no sabe pintar.
 */
import { loadRules } from './helpers/rulesEngine';
import { canWrite, type WriteRequest } from './helpers/rulesSim';

const rules = loadRules();
const ok = (req: WriteRequest) => canWrite(rules, req);

const PANEL = { _config: { legacyPanelWrites: true } };

describe('el nodo de una persona', () => {
  const profile = {
    displayName: 'Ana',
    provider: 'google',
    mcm: { profileType: 'monitor', onboardingCompleted: true },
  };

  it('guarda su perfil y su diario', () => {
    expect(ok({ path: 'users/ana', value: profile, uid: 'ana' })).toBe(true);
    expect(
      ok({
        path: 'users/ana/contigo/habits/2026-12-01',
        value: { date: '2026-12-01', prayerDone: true },
        uid: 'ana',
      }),
    ).toBe(true);
  });

  it.each([true, 'true', 1, false])(
    'no se cuela el permiso de administrar escribiendo el nodo entero (isAdmin: %p)',
    (isAdmin) => {
      const value = { ...profile, isAdmin };
      expect(ok({ path: 'users/ana', value, uid: 'ana' })).toBe(false);
    },
  );

  it('quien ya administra puede guardar su nodo entero sin perderlo', () => {
    const value = { ...profile, isAdmin: true };
    const db = { users: { ana: { isAdmin: true } } };
    expect(ok({ path: 'users/ana', value, uid: 'ana', db })).toBe(true);
  });

  it('que administre otra persona no vale, ni con un «true» en texto', () => {
    const value = { ...profile, isAdmin: true };
    const otra = { users: { luis: { isAdmin: true } } };
    const texto = { users: { ana: { isAdmin: 'true' } } };
    expect(ok({ path: 'users/ana', value, uid: 'ana', db: otra })).toBe(false);
    expect(ok({ path: 'users/ana', value, uid: 'ana', db: texto })).toBe(false);
  });

  it('borrar la cuenta borra también el permiso', () => {
    const db = { users: { ana: { ...profile, isAdmin: true } } };
    expect(ok({ path: 'users/ana', value: null, uid: 'ana', db })).toBe(true);
    expect(ok({ path: 'users/ana', value: null, uid: 'luis', db })).toBe(false);
  });
});

describe('proponer una lectura', () => {
  const item = {
    tipo: 'libro',
    titulo: 'Un libro',
    estado: 'propuesta',
    propuestoPor: { uid: 'ana' },
    createdAt: 1,
  };
  const propose = (patch: Record<string, string | null> = {}) =>
    ok({ path: 'recursos/items/r1', value: { ...item, ...patch }, uid: 'ana' });

  it('una propuesta normal entra, con y sin reseña', () => {
    expect(propose()).toBe(true);
    expect(propose({ resena: 'a'.repeat(1500) })).toBe(true);
  });

  it.each([
    ['sin título', { titulo: '' }],
    ['con un título larguísimo', { titulo: 'a'.repeat(161) }],
    ['con una reseña larguísima', { resena: 'a'.repeat(1501) }],
    ['sin tipo', { tipo: null }],
  ])('%s, no', (_name, patch) => expect(propose(patch)).toBe(false));

  it('ni quien administra puede dejar un estado que la app no conoce', () => {
    const db = { users: { ana: { isAdmin: true } } };
    const write = (estado: string) =>
      ok({
        path: 'recursos/items/r1',
        value: { ...item, estado },
        uid: 'ana',
        db,
      });
    expect(write('oficial')).toBe(true);
    expect(write('destacada')).toBe(false);
  });
});

describe('lo que caduca, caduca', () => {
  // Con la caducidad en texto, `Date.now() > expiresAt` no salta nunca y la
  // sesión (o la playlist compartida) se quedaría viva para siempre.
  it.each(['playlistShares/1234', 'choirSessions/coro-1'])(
    '/%s solo admite la caducidad en número',
    (path) => {
      expect(ok({ path, value: { expiresAt: 5 } })).toBe(true);
      expect(ok({ path, value: { expiresAt: 'nunca' } })).toBe(false);
      expect(ok({ path: `${path}/expiresAt`, value: 'nunca' })).toBe(false);
      // Cambiar otra cosa sin tocar la caducidad sigue pudiéndose.
      expect(ok({ path: `${path}/name`, value: 'Ensayo' })).toBe(true);
    },
  );
});

describe('nombres que se enseñan en listas', () => {
  it('un coro necesita un nombre de tamaño normal', () => {
    const name = (v: string) => ok({ path: 'choirs/c1', value: { name: v } });
    expect(name('Coro de prueba')).toBe(true);
    expect(name('a'.repeat(120))).toBe(true);
    expect(name('')).toBe(false);
    expect(name('a'.repeat(121))).toBe(false);
  });

  it('un montaje no se crea sin título, pero sí se borra', () => {
    const path = 'montajes/lista/m1';
    expect(ok({ path, value: { title: 'Montaje' } })).toBe(true);
    expect(ok({ path, value: { sitio: 'Aquí' } })).toBe(false);
    expect(ok({ path, value: { title: '' } })).toBe(false);
    const db = { montajes: { lista: { m1: { title: 'Montaje' } } } };
    expect(ok({ path, value: null, db })).toBe(true);
  });
});

describe('marcas y credenciales', () => {
  it.each([
    'surveys/e1/updatedAt',
    'activities/ev/evaluacion/updatedAt',
    'jubileo/evaluacion/updatedAt',
  ])('/%s admite fecha en texto o en número, y nada más', (path) => {
    expect(ok({ path, value: 1_700_000_000_000 })).toBe(true);
    expect(ok({ path, value: '2026-12-01T10:00:00Z' })).toBe(true);
    expect(ok({ path, value: { a: 1 } })).toBe(false);
    expect(ok({ path, value: true })).toBe(false);
  });

  it('un código de edición solo se guarda como huella, nunca en claro', () => {
    const path = '_config/cantoral/adminCodeHashes/c1';
    const save = (value: string) => ok({ path, value, db: PANEL });
    expect(save('0123456789abcdef'.repeat(4))).toBe(true);
    expect(save('un-codigo-en-claro')).toBe(false);
    expect(save('0123456789abcdef'.repeat(3))).toBe(false);
    expect(save('Z'.repeat(64))).toBe(false);
  });

  it('un token de avisos que no es texto no entra', () => {
    const register = (token: string | number) =>
      ok({
        path: 'pushTokens/movil',
        value: { token, topics: { general: 1 } },
      });
    expect(register('ExponentPushToken[abc]')).toBe(true);
    expect(register(12)).toBe(false);
  });
});
