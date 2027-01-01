/**
 * Lo que Contigo guarda en el móvil es de una cuenta: al entrar otra no se ve
 * ni se sube, y al volver la primera está entero.
 */
import React from 'react';
import { act, render, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import fs from 'fs';
import path from 'path';
import {
  ContigoHabitsProvider,
  useContigoHabitsContext,
  type ContigoHabitsContextValue,
} from '@/contexts/ContigoHabitsContext';
import { useAuth } from '@/contexts/AuthContext';
import { useReaderBookmarks } from '@/hooks/useReaderBookmarks';
import { loadRevisions } from '@/services/contigoExport';
import {
  fetchContigoBookmarks,
  fetchContigoHabits,
  syncContigoHabit,
} from '@/utils/authHelpers';
import {
  claimContigoStorage,
  readContigoItem,
  saveContigoItem,
} from '@/utils/contigoOwner';

jest.mock('@/contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/utils/authHelpers', () => ({
  syncContigoHabit: jest.fn(() => Promise.resolve()),
  fetchContigoHabits: jest.fn(() => Promise.resolve({})),
  syncContigoBookmark: jest.fn(() => Promise.resolve()),
  fetchContigoBookmarks: jest.fn(() => Promise.resolve([])),
}));
jest.mock('@/services/contigoReminders', () => ({
  syncContigoReminders: jest.fn(() => Promise.resolve()),
}));

const HABITS = '@contigo_habits';
const BOOKMARKS = '@contigo_bookmarks';
const REVISION = '@contigo_revision_2026-12-20';
const DAY = '2026-12-20';
const ANA = { uid: 'ana' };
const LUIS = { uid: 'luis' };
const day = (date: string) => ({
  date,
  readingDone: true,
  prayerDone: false,
  timestamp: 1,
});
const signIn = (user: { uid: string } | null) =>
  (useAuth as jest.Mock).mockReturnValue({ user });

const seed = () =>
  AsyncStorage.multiSet([
    [HABITS, JSON.stringify({ [DAY]: day(DAY) })],
    [BOOKMARKS, JSON.stringify([{ date: DAY, bookmarkedAt: 1 }])],
    [REVISION, JSON.stringify({ date: DAY, grateful: { items: ['a'] } })],
  ]);
const snapshot = async () =>
  Object.fromEntries(
    await AsyncStorage.multiGet([HABITS, BOOKMARKS, REVISION]),
  );

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  (fetchContigoHabits as jest.Mock).mockResolvedValue({});
  (fetchContigoBookmarks as jest.Mock).mockResolvedValue([]);
});

describe('claimContigoStorage', () => {
  it('al actualizar, lo que ya había se queda donde estaba', async () => {
    await seed();
    const before = await snapshot();
    await claimContigoStorage('ana');
    await claimContigoStorage('ana');
    expect(await snapshot()).toEqual(before);
  });

  it('lo guardado sin sesión pasa a la primera cuenta, y no a la segunda', async () => {
    await seed();
    await claimContigoStorage('ana');
    await claimContigoStorage('luis');
    expect(await snapshot()).toEqual({
      [HABITS]: null,
      [BOOKMARKS]: null,
      [REVISION]: null,
    });
    expect(await loadRevisions()).toEqual([]);
  });

  it('al volver la primera, está todo, y lo de la segunda queda aparte', async () => {
    await seed();
    const before = await snapshot();
    await claimContigoStorage('ana');
    await claimContigoStorage('luis');
    await AsyncStorage.setItem(REVISION, 'de luis');
    await claimContigoStorage('ana');
    expect(await snapshot()).toEqual(before);
    await claimContigoStorage('luis');
    expect((await snapshot())[REVISION]).toBe('de luis');
  });

  it('si el cambio falla no se pierde ni se enseña nada', async () => {
    await seed();
    const before = await snapshot();
    await claimContigoStorage('ana');
    (AsyncStorage.multiSet as jest.Mock).mockRejectedValueOnce(
      new Error('lleno'),
    );
    expect(await claimContigoStorage('luis')).toBe(false);
    expect(await readContigoItem('luis', REVISION)).toBeNull();
    await saveContigoItem('luis', REVISION, 'de luis');
    expect(await snapshot()).toEqual(before);
    // Lo que guardó entretanto es suyo cuando ya se puede cambiar.
    expect(await claimContigoStorage('luis')).toBe(true);
    expect((await snapshot())[REVISION]).toBe('de luis');
  });

  it('un guardado que llega tarde va a lo apartado de su cuenta', async () => {
    await claimContigoStorage('ana');
    await claimContigoStorage('luis');
    await saveContigoItem('ana', HABITS, 'tarde');
    expect(await AsyncStorage.getItem(HABITS)).toBeNull();
    await claimContigoStorage('ana');
    expect(await AsyncStorage.getItem(HABITS)).toBe('tarde');
  });
});

describe('las pantallas, al cambiar de cuenta', () => {
  let value: ContigoHabitsContextValue;
  const Probe = () => {
    value = useContigoHabitsContext();
    return null;
  };
  const tree = () => (
    <ContigoHabitsProvider>
      <Probe />
    </ContigoHabitsProvider>
  );

  it('los hábitos de una persona ni se ven ni se suben con la cuenta de otra', async () => {
    signIn(ANA);
    const r = await render(tree());
    await act(() => value.setPrayerDone(DAY, '5_to_10', 'sadness', 7));
    signIn(null);
    await act(async () => void (await r.rerender(tree())));
    expect(value.records[DAY]).toBeDefined();

    (syncContigoHabit as jest.Mock).mockClear();
    const other = '2026-12-01';
    (fetchContigoHabits as jest.Mock).mockResolvedValue({
      [other]: day(other),
    });
    signIn(LUIS);
    await act(async () => void (await r.rerender(tree())));
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(Object.keys(value.records)).toEqual([other]);
    expect(syncContigoHabit).not.toHaveBeenCalled();
  });

  it('lo marcado en pleno cambio es de quien entra', async () => {
    await seed();
    signIn(ANA);
    const r = await render(tree());
    (syncContigoHabit as jest.Mock).mockClear();
    // El cambio se queda a medias hasta que se abre la puerta.
    let open = () => {};
    const gate = new Promise<void>((done) => (open = done));
    const keys = await AsyncStorage.getAllKeys();
    (AsyncStorage.getAllKeys as jest.Mock).mockImplementationOnce(() =>
      gate.then(() => keys),
    );
    signIn(LUIS);
    await act(async () => void (await r.rerender(tree())));
    await act(async () => {
      const marked = value.setReadingDone('2026-12-21', true);
      open();
      await marked;
    });
    expect(Object.keys(value.records)).toEqual(['2026-12-21']);
    expect((syncContigoHabit as jest.Mock).mock.calls.map((c) => c[0])).toEqual(
      ['luis'],
    );
  });

  it('los guardados tampoco se ven', async () => {
    await seed();
    signIn(ANA);
    const r = await renderHook(() => useReaderBookmarks());
    await act(async () => {});
    expect(r.result.current.bookmarks).toHaveLength(1);
    signIn(LUIS);
    await act(async () => void (await r.rerender(undefined)));
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(r.result.current.bookmarks).toEqual([]);
  });
});

/**
 * Una clave nueva de Contigo: si lleva algo personal, tiene que entrar en
 * `isPersonal` (`utils/contigoOwner.ts`) o la verá quien entre después.
 */
it('toda clave de Contigo está clasificada', () => {
  const personal = ['habits', 'bookmarks', 'revision_', 'revision_focus'];
  const shared = [
    'owner',
    'parked:',
    'lecturas_dates',
    'recursos_cache',
    'recap_opens',
    'phrase_by_date',
    'dayComplete',
    'reminders',
    'prayer_timer_prefs',
    'prayer_timer_session',
  ];
  const root = path.join(__dirname, '..');
  const found = new Set<string>();
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name))
        for (const m of fs
          .readFileSync(p, 'utf8')
          .matchAll(/['"`]@contigo_([\w:]+)/g))
          found.add(m[1]);
    }
  };
  for (const d of [
    'app',
    'components',
    'constants',
    'contexts',
    'hooks',
    'services',
    'utils',
  ])
    walk(path.join(root, d));
  expect(
    [...found].filter((k) => ![...personal, ...shared].includes(k)),
  ).toEqual([]);
});
