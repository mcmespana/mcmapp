import {
  choirLiveProps,
  choirLiveText,
  sameChoirLive,
  titleFromFilename,
} from '@/utils/liveActivity/choirLive';
import type { ChoirSession } from '@/services/choirSessionService';

const song = (filename: string, order: number) => ({
  filename,
  order,
  transpose: 0,
  addedAt: 0,
});

const session = (current: string | null): ChoirSession =>
  ({
    v: 1,
    master: { deviceId: 'd' },
    playlist: [
      song('03-cordero.cho', 2),
      song('01-entrada.cho', 0),
      song('02-gloria.cho', 1),
    ],
    current: current
      ? { filename: current, transpose: 2, updatedAt: 1, title: 'Gloria' }
      : null,
    createdAt: 0,
    startedAt: 0,
    updatedAt: 0,
    lastActivity: 0,
    expiresAt: 0,
    choirName: 'Coro de San José',
  }) as ChoirSession;

const titles: Record<string, string> = {
  '01-entrada.cho': 'Vienen con alegría',
  '03-cordero.cho': 'Cordero de Dios',
};
const titleOf = (f: string) => titles[f] ?? null;
const keyOf = () => 'Tono Re';

describe('choirLiveProps', () => {
  it('canción actual, posición en la lista ordenada y la siguiente', () => {
    const p = choirLiveProps(session('02-gloria.cho'), false, titleOf, keyOf)!;
    expect(p.title).toBe('Gloria');
    expect(p.position).toBe(2);
    expect(p.total).toBe(3);
    expect(p.nextTitle).toBe('Cordero de Dios');
    expect(p.keyLine).toBe('Tono Re');
    expect(p.choir).toBe('Coro de San José');
  });

  it('la última de la lista no tiene siguiente', () => {
    const p = choirLiveProps(session('03-cordero.cho'), false, titleOf, keyOf)!;
    expect(p.nextTitle).toBe('');
    expect(choirLiveText(p).body).toContain('Última de la lista');
  });

  it('sin canción puesta: esperando, y la primera como siguiente', () => {
    const p = choirLiveProps(session(null), false, titleOf, keyOf)!;
    expect(p.title).toBe('Esperando al líder');
    expect(p.hasSong).toBe(false);
    expect(p.nextTitle).toBe('Vienen con alegría');
    expect(choirLiveProps(session(null), true, titleOf, keyOf)!.title).toBe(
      'Elige la primera canción',
    );
  });

  it('sin título en el catálogo, se saca del fichero', () => {
    const p = choirLiveProps(
      session('01-entrada.cho'),
      false,
      () => null,
      keyOf,
    )!;
    expect(p.nextTitle).toBe('Gloria');
  });

  it('sin sesión, nada', () => {
    expect(choirLiveProps(null, false, titleOf, keyOf)).toBeNull();
  });
});

it('titleFromFilename', () => {
  expect(titleFromFilename('canciones/12-el-senor-es-mi-pastor.cho')).toBe(
    'El senor es mi pastor',
  );
});

it('sameChoirLive detecta cambios visibles', () => {
  const a = choirLiveProps(session('01-entrada.cho'), false, titleOf, keyOf);
  const b = choirLiveProps(session('02-gloria.cho'), false, titleOf, keyOf);
  expect(sameChoirLive(a, a)).toBe(true);
  expect(sameChoirLive(a, b)).toBe(false);
});

it('texto de Android', () => {
  const p = choirLiveProps(session('02-gloria.cho'), false, titleOf, keyOf)!;
  expect(choirLiveText(p)).toEqual({
    title: 'Coro de San José · 2/3 · Gloria',
    body: 'Tono Re · Después: Cordero de Dios',
  });
});
