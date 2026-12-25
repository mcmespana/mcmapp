/**
 * La sesión del sábado y lo que se dice mientras algo sube: que llegue a los
 * grupos elegidos y a ninguno más, que al corregirla no se pierda nada de lo
 * que tenía, que «leída» no se apunte sin poder subirla y que la barra de una
 * lista no diga «guardada» cuando no lo está.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import {
  SESSION_PLAN_KEYS,
  useMarkSessionPlan,
} from '@/hooks/comunica/sessionPlans';
import type { MySessionPlansResponse } from '@/services/comunica/contract';
import {
  createOutbox,
  type Outbox,
  type OutboxEntry,
} from '@/services/comunica/outbox';
import { memoryBackend, setStorageBackend } from '@/services/comunica/storage';
import {
  draftFromDetail,
  draftProblems,
  toPlanBody,
} from '@/utils/comunica/sessionPlanDraft';
import {
  audiencePresets,
  partLabelFor,
  upcomingSessionDays,
} from '@/utils/comunica/sessionPlans';
import { uploadText } from '@/utils/comunica/uploadText';

let mockOutbox: Outbox | null = null;
jest.mock('@/components/comunica/comun/ComunicaAreaProvider', () => ({
  useArea: () => ({ outbox: mockOutbox }),
}));
const NOW = '2026-12-11T18:00:00.000Z';
jest.mock('@/services/comunica', () => ({
  getComunicaApi: () => ({}),
  comunicaNow: () => new Date('2026-12-11T18:00:00.000Z'),
}));
const mockLocallyRead = jest.fn();
jest.mock('@/services/liveActivity/sesionLive', () => ({
  markSesionLocallyRead: (...a: unknown[]) => mockLocallyRead(...a),
  setSesionPlans: jest.fn(),
}));

type Groups = Parameters<typeof audiencePresets>[0];
type StageEvent = Parameters<typeof upcomingSessionDays>[0][number];
const group = (
  id: string,
  stage: string,
  segment: string | null,
  ...levels: string[]
) =>
  ({ id, stage, segment, schoolLevels: levels }) as unknown as Groups[number];

describe('para quién es', () => {
  const groups = [
    group('m1', 'mic', null, 'prim_4'),
    group('m2', 'mic', null, 'prim_5'),
    group('c1', 'com', 'com_1', 'eso_1'),
    group('c2', 'com', 'com_2', 'eso_3'),
  ];

  it('«Todo el MIC» lleva los del MIC y ninguno del COM', () => {
    const presets = audiencePresets(groups);
    const by = (key: string) => presets.find((p) => p.key === key)?.groupIds;
    expect(by('all')).toEqual(['m1', 'm2', 'c1', 'c2']);
    expect(by('stage:mic')).toEqual(['m1', 'm2']);
    expect(by('stage:com')).toEqual(['c1', 'c2']);
    expect(by('segment:com_1')).toEqual(['c1']);
    // Sin ningún grupo de LC, no se ofrece un atajo que no llega a nadie.
    expect(by('stage:lc')).toBeUndefined();
  });

  it('la etiqueta que lee el monitor es la del conjunto exacto, no la de uno que se le parece', () => {
    const presets = audiencePresets(groups);
    const mic = presets.find((p) => p.key === 'stage:mic')!;
    const code = (id: string) => id.toUpperCase();
    expect(partLabelFor(['m2', 'm1'], presets, code)).toBe(mic.label);
    expect(partLabelFor(['m1', 'c2'], presets, code)).toBe('M1, C2');
  });

  it('los días que se proponen: solo sábados con sesión semanal, de hoy en adelante y de sus etapas', () => {
    const ev = (stage: string, ...sessions: [string, string][]) =>
      ({
        stage,
        sessions: sessions.map(([date, kind]) => ({ date, kind })),
      }) as unknown as StageEvent;
    const events = [
      ev(
        'mic',
        ['2026-12-19', 'weekly'],
        ['2026-12-05', 'weekly'],
        ['2026-12-12', 'weekly'],
        ['2026-12-13', 'meeting'],
      ),
      ev('com', ['2026-12-12', 'weekly'], ['2027-01-09', 'weekly']),
    ];
    expect(upcomingSessionDays(events, '2026-12-12')).toEqual([
      { date: '2026-12-12', stages: ['mic', 'com'] },
      { date: '2026-12-19', stages: ['mic'] },
      { date: '2027-01-09', stages: ['com'] },
    ]);
    expect(
      upcomingSessionDays(events, '2026-12-12', ['com']).map((d) => d.date),
    ).toEqual(['2026-12-12', '2027-01-09']);
  });
});

describe('corregir una sesión ya preparada', () => {
  const detail = {
    date: '2026-12-12',
    title: 'Gymkana',
    schedule: {
      name: 'Sábado',
      liveFrom: '15:45',
      items: [{ at: '16:00', label: 'Llegada' }],
    },
    parts: [
      {
        id: 'parte-a',
        label: 'Todo el MIC',
        groupIds: ['g1', 'g2'],
        title: 'La luz',
        note: 'Traed linternas',
        docs: [{ label: 'Guion', url: 'https://a.example.org/guion' }],
      },
      { id: 'parte-b', label: 'C1', groupIds: ['g3'], docs: [] },
    ],
    notice: {
      when: 'day',
      day: '2026-12-11',
      style: 'push',
      message: 'Sesión lista',
    },
    morningReminder: false,
  } as unknown as Parameters<typeof draftFromDetail>[0];
  const presets = [
    { key: 'stage:mic', label: 'Todo el MIC', groupIds: ['g2', 'g1'] },
  ];
  const body = (d = draftFromDetail(detail, presets)) =>
    toPlanBody(d, '2026-12-08', presets, () => 'C1');

  it('abrir y guardar sin tocar nada manda exactamente lo que había', () => {
    expect(body()).toEqual({
      date: detail.date,
      title: detail.title,
      schedule: detail.schedule,
      parts: detail.parts,
      notice: detail.notice,
      morningReminder: false,
    });
  });

  it('tocar el borrador no cambia lo que había en pantalla del servidor', () => {
    const d = draftFromDetail(detail, presets);
    d.parts[0].groupIds.push('g9');
    d.parts[0].docs[0].label = 'Otro';
    expect(detail.parts[0].groupIds).toEqual(['g1', 'g2']);
    expect(detail.parts[0].docs[0].label).toBe('Guion');
  });

  it('una parte sin grupos no deja mandar, y dice cuál', () => {
    const d = draftFromDetail(detail, presets);
    d.parts[1].groupIds = [];
    expect(draftProblems(d, '2026-12-08')).toEqual([
      'Elige para qué grupos (parte 2).',
    ]);
  });
});

describe('el monitor marca la sesión', () => {
  let qc: QueryClient;
  let sent: OutboxEntry[];
  const key = areaKey(SESSION_PLAN_KEYS.mine);
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const plan = (id: string) =>
    qc
      .getQueryData<MySessionPlansResponse>(key)!
      .plans.find((p) => p.id === id);
  const mark = async (id: string, state: 'seen' | 'read') => {
    const { result } = await renderHook(() => useMarkSessionPlan(), {
      wrapper,
    });
    let ok = false;
    await act(async () => {
      ok = await result.current(id, state);
      await mockOutbox?.flush();
    });
    return ok;
  };

  beforeEach(() => {
    setStorageBackend(memoryBackend());
    mockLocallyRead.mockReset();
    sent = [];
    mockOutbox = createOutbox({
      personId: 'p1',
      schedule: () => undefined,
      handlers: { 'plan-read': async (e) => void sent.push({ ...e }) },
    });
    qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    qc.setQueryData(key, {
      generatedAt: NOW,
      plans: [
        { id: 'uno', seenAt: null, readAt: null },
        { id: 'dos', seenAt: '2026-12-10T09:00:00.000Z', readAt: null },
      ],
    });
  });
  afterEach(() => qc.clear());

  it('«Ya la he leído»: se ve al momento, se quita del bloqueo y sube; las demás, igual', async () => {
    expect(await mark('uno', 'read')).toBe(true);
    expect(plan('uno')).toMatchObject({ seenAt: NOW, readAt: NOW });
    expect(plan('dos')).toMatchObject({ readAt: null });
    expect(mockLocallyRead).toHaveBeenCalledWith('uno', NOW);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      payload: { state: 'read' },
      meta: { planId: 'uno' },
    });
  });

  it('abrirla no es leerla, y conserva cuándo se abrió la primera vez', async () => {
    await mark('uno', 'seen');
    expect(plan('uno')).toMatchObject({ seenAt: NOW, readAt: null });
    expect(mockLocallyRead).not.toHaveBeenCalled();
    await mark('dos', 'read');
    expect(plan('dos')).toMatchObject({
      seenAt: '2026-12-10T09:00:00.000Z',
      readAt: NOW,
    });
  });

  it('sin la cola preparada avisa de que no se ha apuntado', async () => {
    mockOutbox = null;
    expect(await mark('uno', 'seen')).toBe(false);
    expect(plan('uno')?.seenAt).toBeNull();
    expect(await mark('uno', 'read')).toBe(false);
  });
});

describe('la barra de una lista mientras sube', () => {
  type Q = Parameters<typeof uploadText>[0];
  const failed = (error: object, status = 'failed') =>
    uploadText({
      status,
      error: { code: 'x', message: '', auto: false, ...error },
    } as Q);

  it('un rechazo nunca suena a guardada, y dice qué hacer', () => {
    expect(failed({ code: 'forbidden' })).toMatch(/No tienes acceso/);
    expect(failed({ code: 'validation', message: 'Falta el motivo' })).toBe(
      'Falta el motivo',
    );
    expect(
      failed({ code: 'validation', reason: 'session_in_future', message: 'x' }),
    ).toMatch(/aún no ha llegado/);
    expect(failed({ code: 'internal' })).toMatch(/No se ha guardado/);
  });

  it('distingue lo que sube solo de lo que hay que reintentar', () => {
    expect(uploadText({ status: 'pending' })).toMatch(/Se enviará solo/);
    expect(failed({ code: 'crm_unavailable', auto: true })).toMatch(/sola/);
    expect(failed({ code: 'crm_unavailable', auto: true }, 'stuck')).toMatch(
      /Reintentar/,
    );
    expect(uploadText({ status: 'queued' })).toMatch(/Puedes salir/);
    expect(uploadText(undefined)).toBe('');
  });
});
