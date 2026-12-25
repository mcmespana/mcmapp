/**
 * Guardar una lista (`useRollSave`, revisión B hallazgo 1): no se pierden
 * marcas ni al salir con «Guardar» (el `save` registrado al principio manda el
 * borrador del momento) ni al corregir mientras sube (lo tocado después de
 * encolar sobrevive a que se aplique la subida).
 */
import React, { useCallback, useState } from 'react';
import { act, renderHook } from '@testing-library/react-native';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import { createFakeServer } from '@/services/comunica/fake';
import { createOutbox, type Outbox } from '@/services/comunica/outbox';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';
import type {
  RollDetail,
  RollWrite,
  RollWriteResult,
  TodayResponse,
} from '@/services/comunica/contract';
import { useRollSave } from '@/hooks/comunica/useRollSave';
import { draftFrom, type RollDraft } from '@/utils/comunica/rollDraft';

const SATURDAY = '2026-10-24T15:00:00Z';

async function setup({
  hold = false,
  before,
}: {
  hold?: boolean;
  /** Lo que ya ha pasado en la cola antes de abrir la pantalla. */
  before?: (outbox: Outbox, roll: RollDetail) => Promise<void>;
} = {}) {
  setStorageBackend(memoryBackend());
  const fake = createFakeServer({ latencyMs: 0, clock: SATURDAY });
  const c1 = fake.data.groups.find((g) => g.code === 'C1')!;
  const sid = fake.data.sessions.find(
    (x) => x.date === '2026-10-17' && x.stage === 'com',
  )!.id;
  const roll = await fake.getRoll(sid, c1.id);
  const sent: RollWrite[] = [];
  let release: () => void = () => {};
  const gate = hold
    ? new Promise<void>((r) => {
        release = r;
      })
    : Promise.resolve();
  const outbox = createOutbox({
    personId: 'p1',
    schedule: () => {},
    handlers: {
      roll: async (e) => {
        const body = { ...(e.payload as RollWrite), clientId: e.clientId };
        sent.push(body);
        await gate;
        return fake.saveRoll(e.meta.sessionId, e.meta.groupId, body);
      },
    },
  });
  const qc = new QueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  await before?.(outbox, roll);
  const hook = await renderHook(
    () => {
      // Como la pantalla: la lista sale de la caché (la optimista y la
      // releída la sustituyen).
      const { data: current } = useQuery({
        queryKey: areaKey(['pasar-lista', 'roll', sid, c1.id]),
        queryFn: async () => roll,
        initialData: roll,
        staleTime: Infinity,
      });
      const [state, setState] = useState<{ d: RollDraft }>({
        d: draftFrom(roll),
      });
      const resetTo = useCallback(
        (next: RollDraft) => setState({ d: next }),
        [],
      );
      const api = useRollSave({
        outbox,
        roll: current,
        group: c1,
        draft: state.d,
        resetTo,
        refetch: async () => {},
      });
      const mark = (id: string, m: RollDraft['marks'][string]) =>
        setState((s) => ({ d: { ...s.d, marks: { ...s.d.marks, [id]: m } } }));
      return { ...api, draft: state.d, mark };
    },
    { wrapper },
  );
  return { hook, outbox, sent, release, roll, fake, qc };
}

describe('useRollSave', () => {
  it('el «Guardar» registrado al principio manda TODAS las marcas de después', async () => {
    const { hook, outbox, sent, roll } = await setup();
    // Lo que capturaría el `beforeRemove` registrado con la primera marca.
    const firstSave = hook.result.current.save;
    const ids = roll.entries.map((e) => e.person.id);
    for (const id of ids) {
      await act(async () => hook.result.current.mark(id, 'yes'));
    }
    expect(hook.result.current.save).toBe(firstSave);
    await act(async () => {
      await firstSave('save');
      await outbox.flush();
    });
    expect(Object.keys(sent[0].marks)).toHaveLength(ids.length);
    // Y al aplicarse, no se borra nada: todo vino.
    expect(Object.values(hook.result.current.draft.marks)).toEqual(
      ids.map(() => 'yes'),
    );
    expect(hook.result.current.outcome?.ok).toBe(true);
  });

  it('lo corregido mientras sube se queda en el borrador al aplicarse', async () => {
    const { hook, outbox, sent, release, roll } = await setup({ hold: true });
    const [a, b, c] = roll.entries.map((e) => e.person.id);
    await act(async () => {
      hook.result.current.mark(a, 'yes');
      hook.result.current.mark(b, 'yes');
    });
    let flushed: Promise<void> = Promise.resolve();
    await act(async () => {
      await hook.result.current.save('save');
      flushed = outbox.flush();
    });
    expect(outbox.get(`roll:${roll.session.id}:${roll.groupId}`)?.status).toBe(
      'sending',
    );
    // Mientras dice «Guardando…»: b pasa a «No vino» y se marca a c.
    await act(async () => {
      hook.result.current.mark(b, 'no_unjustified');
      hook.result.current.mark(c, 'yes');
    });
    await act(async () => {
      release();
      await flushed;
    });
    expect(sent).toHaveLength(1);
    const q = outbox.get(`roll:${roll.session.id}:${roll.groupId}`);
    expect((q?.result as RollWriteResult).roll.entries[1].mark).toBe('yes');
    const d = hook.result.current.draft.marks;
    expect(d[a]).toBe('yes');
    expect(d[b]).toBe('no_unjustified');
    expect(d[c]).toBe('yes');
  });

  it('sin nada que escribir no encola; dejar a cero una lista pasada sí', async () => {
    const { hook, outbox, sent, roll } = await setup();
    await act(async () => {
      expect(await hook.result.current.save('save')).toBe(false);
    });
    expect(hook.result.current.outcome?.text).toMatch(/No has marcado a nadie/);
    const [a] = roll.entries.map((e) => e.person.id);
    await act(async () => hook.result.current.mark(a, 'yes'));
    await act(async () => {
      await hook.result.current.save('save');
      await outbox.flush();
    });
    // La lista ya está pasada (en la caché del hook, la optimista): se quita
    // la única marca y se guarda.
    await act(async () => hook.result.current.mark(a, null));
    await act(async () => {
      expect(await hook.result.current.save('save')).toBe(true);
      await outbox.flush();
    });
    expect(sent[1].marks).toEqual({ [a]: null });
  });

  it('«Sin registro» descarta las marcas puestas: no vuelven como cambios sin guardar', async () => {
    const { hook, outbox, sent, release, roll } = await setup({ hold: true });
    const id = roll.entries[0].person.id;
    await act(async () => hook.result.current.mark(id, 'yes'));
    await act(async () => {
      await hook.result.current.save('skip');
    });
    await act(async () => release());
    await act(async () => outbox.flush());
    expect(sent[0]).toMatchObject({ action: 'skip', marks: {} });
    expect(hook.result.current.outcome?.text).toBe(
      'Guardada como «sin registro»',
    );
    expect(hook.result.current.draft.marks[id]).toBeNull();
  });

  it('lo subido antes de abrir la pantalla no se anuncia al subir OTRA lista', async () => {
    const { hook, outbox, qc, roll } = await setup({
      before: async (box, r) => {
        await box.enqueue({
          key: `roll:${r.session.id}:${r.groupId}`,
          kind: 'roll',
          clientId: '00000000-0000-4000-8000-000000000001',
          payload: {
            action: 'save',
            marks: { [r.entries[0].person.id]: 'yes' },
            notes: {},
          },
          meta: { sessionId: r.session.id, groupId: r.groupId },
        });
        await box.flush();
      },
    });
    const key = areaKey(['pasar-lista', 'roll', roll.session.id, roll.groupId]);
    expect(outbox.get(`roll:${roll.session.id}:${roll.groupId}`)).toMatchObject(
      { status: 'applied', result: { status: 'applied' } },
    );
    const seen = qc.getQueryData(key);
    // Ahora se mueve la cola por otra lista.
    await act(async () => {
      await outbox.enqueue({
        key: 'roll:otra:otro',
        kind: 'roll',
        clientId: 'otra',
        payload: { action: 'skip', marks: {}, notes: {} },
        meta: { sessionId: 'otra', groupId: 'otro' },
      });
    });
    expect(hook.result.current.outcome).toBeNull();
    // Ni se cambia lo que se está viendo por la respuesta de entonces.
    expect(qc.getQueryData(key)).toBe(seen);
  });

  it('al descartar lo que no subió, «Hoy» se vuelve a pedir: la lista falta', async () => {
    const { hook, outbox, qc, roll } = await setup({ hold: true });
    const today = areaKey(['pasar-lista', 'today']);
    qc.setQueryData(today, { rollCalls: [] } as unknown as TodayResponse);
    await act(async () =>
      hook.result.current.mark(roll.entries[0].person.id, 'yes'),
    );
    await act(async () => {
      await hook.result.current.save('save');
    });
    // Pintada ya como pasada, sin haber subido.
    expect(qc.getQueryData<TodayResponse>(today)?.rollCalls).toHaveLength(1);
    expect(qc.getQueryState(today)?.isInvalidated).toBe(false);
    await act(async () => outbox.discard(hook.result.current.key));
    expect(qc.getQueryState(today)?.isInvalidated).toBe(true);
  });
});
