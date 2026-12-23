/**
 * El borrador de una lista cuando OTRA persona la cambia (24/12/2026): lo que no
 * has tocado sigue al servidor, lo tuyo se queda encima y se puede descartar.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createOutbox } from '@/services/comunica/outbox';
import {
  memoryBackend,
  readDrawer,
  setStorageBackend,
  writeDrawer,
} from '@/services/comunica/storage';
import { useRollDraft } from '@/hooks/comunica/useRollDraft';
import type { Mark } from '@/services/comunica/contract';
import type { RollDraft } from '@/utils/comunica/rollDraft';
import {
  hasOwnChanges,
  initialDraftState,
  rebaseDraft,
  resetDraft,
  syncDraft,
} from '@/utils/comunica/rollDraftState';

let mockOutbox = createOutbox({ personId: 'p1', handlers: {} });
jest.mock('@/components/comunica/comun/ComunicaAreaProvider', () => ({
  useArea: () => ({
    session: { me: { personId: 'p1' } },
    outbox: mockOutbox,
  }),
}));

const list = (marks: Record<string, Mark>): RollDraft => ({
  marks,
  notes: Object.fromEntries(Object.keys(marks).map((k) => [k, ''])),
});
const mark = (id: string, m: Mark) => (d: RollDraft) => ({
  ...d,
  marks: { ...d.marks, [id]: m },
});
const KEY = 'roll:s:g';
const setup = async (server: RollDraft) => {
  const hook = await renderHook(
    ({ s }: { s: RollDraft }) => useRollDraft(KEY, s),
    { initialProps: { s: server } },
  );
  await act(async () => {});
  return hook;
};
const onDisk = async () =>
  (await readDrawer<Record<string, unknown>>('p1', 'drafts'))?.[KEY];

beforeEach(() => {
  setStorageBackend(memoryBackend());
  mockOutbox = createOutbox({
    personId: 'p1',
    schedule: () => {},
    handlers: { roll: () => new Promise(() => {}) },
  });
});

describe('rebaseDraft', () => {
  const base = list({ a: 'yes', b: 'yes', c: 'yes' });

  it('adopta lo de los demás y deja lo tuyo encima', () => {
    const r = rebaseDraft(
      list({ a: 'no_unjustified', b: 'yes', c: 'yes' }),
      base,
      list({ a: 'yes', b: 'no_justified', c: 'yes', d: 'yes' }),
    );
    expect(r.draft.marks).toEqual({
      a: 'no_unjustified',
      b: 'no_justified',
      c: 'yes',
      d: 'yes',
    });
    expect(r.othersChanged).toBe(true);
  });

  it('si otra persona puso lo mismo que tú, no hay nada que avisar', () => {
    const mine = list({ a: 'no_unjustified', b: 'yes', c: 'yes' });
    expect(rebaseDraft(mine, base, { ...mine }).othersChanged).toBe(false);
  });
});

it('lo que no entró al subir sobrevive a la lista optimista de la caché', () => {
  const sent = list({ a: 'yes', b: 'yes' });
  const fresh = list({ a: null, b: 'yes' });
  // La subida contesta (reset) antes de que la caché pinte lo releído.
  let s = syncDraft(initialDraftState(sent, 'q1'), sent, 'q1');
  s = resetDraft(s, sent, fresh);
  s = syncDraft(s, sent, null);
  s = syncDraft(s, { ...fresh }, null);
  expect(s.draft.marks.a).toBe('yes');
  expect(hasOwnChanges(s)).toBe(true);
});

describe('useRollDraft', () => {
  it('sin tocar nada, la pantalla sigue a la lista del servidor', async () => {
    const hook = await setup(list({ a: 'yes', b: 'yes' }));
    await act(async () =>
      hook.rerender({ s: list({ a: 'no_unjustified', b: 'yes' }) }),
    );
    expect(hook.result.current.draft.marks.a).toBe('no_unjustified');
    expect(hook.result.current.othersChanged).toBe(false);
  });

  it('un borrador olvidado no tapa lo que marcó otra persona, y se descarta', async () => {
    await writeDrawer('p1', 'drafts', {
      [KEY]: {
        ...list({ a: 'no_unjustified', b: 'yes', c: 'yes' }),
        base: list({ a: 'yes', b: 'yes', c: 'yes' }),
        updatedAt: 1,
      },
    });
    const server = list({ a: 'yes', b: 'no_justified', c: 'no_unjustified' });
    const hook = await setup(server);
    expect(hook.result.current.draft.marks).toEqual({
      a: 'no_unjustified',
      b: 'no_justified',
      c: 'no_unjustified',
    });
    expect(hook.result.current.restored).toBe(true);
    expect(hook.result.current.othersChanged).toBe(true);
    await act(async () => hook.result.current.discard());
    expect(hook.result.current.draft).toEqual(server);
    expect(hook.result.current.othersChanged).toBe(false);
    await waitFor(async () => expect(await onDisk()).toBeUndefined());
  });

  it('un borrador de antes (sin base) se recupera entero y se puede descartar', async () => {
    await writeDrawer('p1', 'drafts', {
      [KEY]: { ...list({ a: 'yes', b: 'yes' }), updatedAt: 1 },
    });
    const server = list({ a: 'no_unjustified', b: 'yes' });
    const hook = await setup(server);
    expect(hook.result.current.draft.marks.a).toBe('yes');
    expect(hook.result.current.restored).toBe(true);
    await act(async () => hook.result.current.discard());
    expect(hook.result.current.draft).toEqual(server);
  });

  it('con la lista en la cola, releer el servidor no se lleva las marcas', async () => {
    const before = list({ a: null, b: null });
    const hook = await setup(before);
    await act(async () => hook.result.current.setDraft(mark('a', 'yes')));
    await act(async () => {
      await mockOutbox.enqueue({
        key: KEY,
        kind: 'roll',
        payload: {},
        clientId: 'q1',
      });
    });
    await act(async () => hook.rerender({ s: { ...before } }));
    expect(hook.result.current.draft.marks.a).toBe('yes');
    // Y sigue en el móvil por si se cierra la app.
    await waitFor(async () => expect(await onDisk()).toBeDefined());
  });

  it('lo ya subido con la app cerrada no vuelve como cambio tuyo', async () => {
    const sent = list({ a: 'yes', b: null });
    await writeDrawer('p1', 'drafts', {
      [KEY]: { ...sent, base: sent, updatedAt: 1 },
    });
    const hook = await setup(list({ a: 'no_unjustified', b: 'yes' }));
    expect(hook.result.current.draft.marks).toEqual({
      a: 'no_unjustified',
      b: 'yes',
    });
    expect(hook.result.current.restored).toBe(false);
  });
});
