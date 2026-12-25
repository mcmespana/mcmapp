/**
 * Lo que se le dice a quien pasa lista cuando la cola contesta (listas de
 * grupo y de evento). Si falla, un monitor cree que está guardada una lista que
 * no lo está, o se queda sin las marcas que el CRM no quiso.
 */
import React, { useCallback, useState } from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import { EVENT_KEYS, useSaveEventRoll } from '@/hooks/comunica/events';
import { useRollSave } from '@/hooks/comunica/useRollSave';
import { ComunicaApiError } from '@/services/comunica/client';
import type {
  EventRoll,
  EventRollWrite,
  RollDetail,
  RollWrite,
  RollWriteResult,
  TodayResponse,
} from '@/services/comunica/contract';
import { createFakeServer } from '@/services/comunica/fake';
import { createOutbox, type OutboxEntry } from '@/services/comunica/outbox';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';
import { eventDraftFrom } from '@/utils/comunica/eventRoll';
import { draftFrom, type RollDraft } from '@/utils/comunica/rollDraft';

const box = (handler: (e: OutboxEntry) => Promise<unknown>) =>
  createOutbox({
    personId: 'p1',
    schedule: () => undefined,
    handlers: { roll: handler, 'event-roll': handler },
  });

let qc: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);
beforeEach(() => {
  setStorageBackend(memoryBackend());
  qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
});
afterEach(() => qc.clear());

describe('la lista de un grupo', () => {
  const SATURDAY = '2026-10-24T15:00:00Z';

  async function setup(
    reply: (
      save: () => Promise<RollWriteResult>,
      ids: string[],
    ) => Promise<RollWriteResult>,
  ) {
    const fake = createFakeServer({ latencyMs: 0, clock: SATURDAY });
    const group = fake.data.groups.find((g) => g.code === 'C1')!;
    const sid = fake.data.sessions.find(
      (x) => x.date === '2026-10-17' && x.stage === 'com',
    )!.id;
    const roll = await fake.getRoll(sid, group.id);
    const ids = roll.entries.map((e) => e.person.id);
    const today = await fake.getToday();
    qc.setQueryData(areaKey(['pasar-lista', 'today']), today);
    const sent: OutboxEntry[] = [];
    const outbox = box((e) => {
      sent.push({ ...e });
      return reply(
        () =>
          fake.saveRoll(e.meta.sessionId, e.meta.groupId, {
            ...(e.payload as RollWrite),
            clientId: e.clientId,
          }),
        ids,
      );
    });
    const refetch = jest.fn().mockResolvedValue(undefined);
    const hook = await renderHook(
      () => {
        const [draft, setDraft] = useState<RollDraft>(() => draftFrom(roll));
        const resetTo = useCallback((d: RollDraft) => setDraft(d), []);
        const api = useRollSave({
          outbox,
          roll,
          group,
          draft,
          resetTo,
          refetch,
        });
        const markAll = () =>
          setDraft((d) => ({
            ...d,
            marks: Object.fromEntries(ids.map((id) => [id, 'yes' as const])),
          }));
        return { ...api, draft, markAll };
      },
      { wrapper },
    );
    const save = (action: 'save' | 'skip' = 'save') =>
      act(async () => {
        await hook.result.current.save(action);
        await outbox.flush();
      });
    return { hook, ids, roll, group, sid, sent, outbox, refetch, save };
  }

  it('si el CRM no guarda una marca, lo dice con nombre y motivo y la marca sigue en el borrador', async () => {
    const s = await setup(async (save, ids) => {
      const r = await save();
      const lost = (d: RollDetail): RollDetail => ({
        ...d,
        entries: d.entries.map((e) =>
          e.person.id === ids[0] ? { ...e, mark: null } : e,
        ),
      });
      return {
        ...r,
        roll: lost(r.roll),
        notSaved: [{ personId: ids[0], reason: 'crm_error' }],
      };
    });
    await act(async () => s.hook.result.current.markAll());
    await s.save();
    const { outcome, draft } = s.hook.result.current;
    expect(outcome?.ok).toBe(false);
    expect(outcome?.text).toContain('1 marca no ha quedado guardada');
    expect(outcome?.text).toContain(s.roll.entries[0].person.firstName);
    expect(draft.marks[s.ids[0]]).toBe('yes');
  });

  it('si lo releído no trae una marca que se mandó, no se da por guardada aunque el servidor no avise', async () => {
    const s = await setup(async (save, ids) => {
      const r = await save();
      return {
        ...r,
        roll: {
          ...r.roll,
          entries: r.roll.entries.map((e) =>
            e.person.id === ids[1] ? { ...e, mark: 'no_unjustified' } : e,
          ),
        },
        notSaved: [],
      };
    });
    await act(async () => s.hook.result.current.markAll());
    await s.save();
    expect(s.hook.result.current.outcome?.ok).toBe(false);
    expect(s.hook.result.current.draft.marks[s.ids[1]]).toBe('yes');
  });

  it('un rechazo: nunca dice «guardada», relee el servidor una vez y conserva todas las marcas', async () => {
    const s = await setup(async () => {
      throw new ComunicaApiError('forbidden', 'no', 403);
    });
    await act(async () => s.hook.result.current.markAll());
    await s.save();
    expect(s.outbox.get(s.hook.result.current.key)?.status).toBe('failed');
    expect(s.hook.result.current.outcome).toBeNull();
    expect(s.refetch).toHaveBeenCalledTimes(1);
    expect(Object.values(s.hook.result.current.draft.marks)).toEqual(
      s.ids.map(() => 'yes'),
    );
  });

  it('«Sin registro» no manda ninguna marca aunque hubiera alguna puesta', async () => {
    const s = await setup((save) => save());
    await act(async () => s.hook.result.current.markAll());
    await s.save('skip');
    expect(s.sent[0].payload).toEqual({ action: 'skip', marks: {}, notes: {} });
    expect(s.hook.result.current.outcome).toEqual({
      ok: true,
      text: 'Guardada como «sin registro»',
    });
  });

  it('va a la sesión y al grupo de la pantalla, y «Hoy» solo cambia esa lista', async () => {
    const s = await setup((save) => save());
    const key = areaKey(['pasar-lista', 'today']);
    const before = qc.getQueryData<TodayResponse>(key)!;
    // La de otro grupo, ya pasada, no se puede tocar.
    const other = {
      ...before.rollCalls[0],
      sessionId: s.sid,
      groupId: 'otro-grupo',
    };
    qc.setQueryData<TodayResponse>(key, { ...before, rollCalls: [other] });
    await act(async () => s.hook.result.current.markAll());
    await s.save();
    expect(s.sent[0].meta).toMatchObject({
      sessionId: s.sid,
      groupId: s.group.id,
      date: s.roll.session.date,
    });
    const mine = qc.getQueryData<TodayResponse>(key)!.rollCalls;
    expect(mine).toContainEqual(other);
    expect(mine.filter((r) => r.groupId === s.group.id)).toHaveLength(1);
  });
});

describe('la lista de un evento', () => {
  const MORNING = '2026-11-14T08:30:00Z';
  const TODAY = '2026-11-14';
  const EVENT = 'f-ev-excursion';

  async function setup(
    reply: (save: () => Promise<unknown>) => Promise<unknown> = (s) => s(),
  ) {
    const fake = createFakeServer({ latencyMs: 0, clock: MORNING });
    const roll = await fake.getEventRoll(EVENT);
    qc.setQueryData(areaKey(EVENT_KEYS.roll(EVENT)), roll);
    const outbox = box((e) =>
      reply(() =>
        fake.saveEventRoll(e.meta.eventId, {
          ...(e.payload as Omit<EventRollWrite, 'clientId'>),
          clientId: e.clientId,
        }),
      ),
    );
    const hook = await renderHook(
      () => {
        const [draft, setDraft] = useState<RollDraft>(() =>
          eventDraftFrom(roll, `new-${TODAY}`),
        );
        const mark = (id: string, m: RollDraft['marks'][string]) =>
          setDraft((d) => ({ ...d, marks: { ...d.marks, [id]: m } }));
        const api = useSaveEventRoll({
          outbox,
          roll,
          sessionId: null,
          day: TODAY,
          draft,
        });
        return { ...api, mark };
      },
      { wrapper },
    );
    return { hook, outbox, roll, fake };
  }

  it('el «Guardar» de siempre manda lo marcado hasta ahora, no lo de cuando se abrió', async () => {
    const { hook, outbox, roll, fake } = await setup();
    const first = hook.result.current.save;
    const [a, b] = roll.people.map((p) => p.person.id);
    await act(async () => hook.result.current.mark(a, 'yes'));
    await act(async () => hook.result.current.mark(b, 'no_unjustified'));
    await act(async () => {
      expect(await first()).toBe(true);
      await outbox.flush();
    });
    expect(hook.result.current.outcome).toEqual({
      ok: true,
      text: 'Lista guardada · 1 está, 1 falta',
    });
    const after = await fake.getEventRoll(EVENT);
    const sid = after.sessions[0].id;
    const markOf = (id: string) => eventDraftFrom(after, sid).marks[id] ?? null;
    expect([markOf(a), markOf(b)]).toEqual(['yes', 'no_unjustified']);
  });

  it('al volver a abrir una lista ya subida no dice otra vez «Lista guardada»', async () => {
    const { hook, outbox, roll } = await setup();
    await act(async () =>
      hook.result.current.mark(roll.people[0].person.id, 'yes'),
    );
    await act(async () => {
      await hook.result.current.save();
      await outbox.flush();
    });
    expect(hook.result.current.outcome).toMatchObject({ ok: true });
    const again = await renderHook(
      () =>
        useSaveEventRoll({
          outbox,
          roll,
          sessionId: null,
          day: TODAY,
          draft: eventDraftFrom(roll, `new-${TODAY}`),
        }),
      { wrapper },
    );
    expect(again.result.current.outcome).toBeNull();
  });

  it('sin ninguna marca no se encola nada y lo dice', async () => {
    const { hook, outbox } = await setup();
    await act(async () => {
      expect(await hook.result.current.save()).toBe(false);
    });
    expect(outbox.entries()).toEqual([]);
    expect(hook.result.current.outcome).toMatchObject({ ok: false });
  });

  it('si alguien ya no está inscrito, dice que su marca no se ha guardado', async () => {
    const { hook, outbox, roll } = await setup(async (save) => ({
      ...((await save()) as object),
      skipped: ['x'],
    }));
    await act(async () =>
      hook.result.current.mark(roll.people[0].person.id, 'yes'),
    );
    await act(async () => {
      await hook.result.current.save();
      await outbox.flush();
    });
    expect(hook.result.current.outcome?.text).toContain(
      '1 persona ya no está inscrita: no se ha guardado',
    );
  });

  it('sin red no dice «guardada»; al volver, sí', async () => {
    let offline = true;
    const { hook, outbox, roll } = await setup(async (save) => {
      if (offline) throw new ComunicaApiError('network', 'sin red');
      return save();
    });
    await act(async () =>
      hook.result.current.mark(roll.people[0].person.id, 'yes'),
    );
    await act(async () => {
      await hook.result.current.save();
      await outbox.flush();
    });
    expect(hook.result.current.outcome).toBeNull();
    expect(outbox.get(hook.result.current.key)?.status).toBe('pending');
    offline = false;
    await act(async () => outbox.wake());
    expect(hook.result.current.outcome?.ok).toBe(true);
  });

  it('un rechazo pide otra vez la lista: la pintada al momento no se queda como buena', async () => {
    const { hook, outbox, roll } = await setup(async () => {
      throw new ComunicaApiError('forbidden', 'no', 403);
    });
    const key = areaKey(EVENT_KEYS.roll(EVENT));
    await act(async () =>
      hook.result.current.mark(roll.people[0].person.id, 'yes'),
    );
    await act(async () => {
      await hook.result.current.save();
      await outbox.flush();
    });
    expect(qc.getQueryData<EventRoll>(key)).toBeDefined();
    expect(qc.getQueryState(key)?.isInvalidated).toBe(true);
    expect(hook.result.current.outcome).toBeNull();
  });
});
