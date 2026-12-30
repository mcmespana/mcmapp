/**
 * La matriz de privacidad (Comunica Tools → Privacidad) en la app: el dato
 * oculto no llega y se dice con palabras, «Hoy le estoy cubriendo» abre solo
 * ese grupo y solo hoy, lo que se ve por un día no se guarda en el móvil, y si
 * la delegación cambia la matriz se tira lo guardado.
 */
import { QueryClient } from '@tanstack/react-query';
import { createFakeServer } from '@/services/comunica/fake';
import { dehydrateArea } from '@/services/comunica/persist';
import {
  __resetPrivacyTagForTests,
  syncPrivacyTag,
} from '@/services/comunica/privacyTag';
import {
  memoryBackend,
  readDrawer,
  setStorageBackend,
  writeDrawer,
} from '@/services/comunica/storage';
import {
  HIDDEN_TEXT,
  coverToday,
  hiddenMonitorText,
  hiddenParticipantText,
  missesCover,
} from '@/utils/comunica/privacy';

const strict = () =>
  createFakeServer({ latencyMs: 0, strictPrivacy: true, persona: 'monitor' });

/** Un grupo suyo y otro que no lo es, los dos con gente. */
async function twoGroups(s: ReturnType<typeof strict>) {
  const { groups, myGroupIds } = await s.getGroups();
  const mine = myGroupIds[0];
  const other = groups.find((g) => {
    const raw = s.data.groups.find((x) => x.id === g.id)!;
    return !myGroupIds.includes(g.id) && raw.participantIds.length > 0;
  })!.id;
  return { mine, other };
}
const someoneIn = (s: ReturnType<typeof strict>, gid: string) =>
  s.data.groups.find((g) => g.id === gid)!.participantIds[0];

describe('las frases', () => {
  const de = (hidden?: string[]) => hiddenParticipantText(hidden);

  it('nombra tres como mucho, lo más relevante, y calla lo que no conoce', () => {
    expect(
      de(['address', 'phones', 'mail', 'treatments', 'conditions', 'notices']),
    ).toBe(`${HIDDEN_TEXT} (teléfonos, correos, tratamientos…)`);
    expect(
      de(['phones', 'allergies', 'treatments', 'conditions', 'notices', 'x']),
    ).toBe(`${HIDDEN_TEXT} (teléfonos, salud, avisos)`);
    expect(de(['conditions'])).toBe(`${HIDDEN_TEXT} (otras patologías)`);
    expect(de(['algo_nuevo'])).toBeNull();
    expect(de([])).toBeNull();
    expect(de(undefined)).toBeNull();
  });

  it('de un monitor/a, sin nombrar las notas de acompañamiento', () => {
    expect(hiddenMonitorText(['phones', 'mail', 'accompaniment'])).toBe(
      `${HIDDEN_TEXT} (teléfono, correo)`,
    );
    expect(hiddenMonitorText(['accompaniment'])).toBe(HIDDEN_TEXT);
    expect(hiddenMonitorText([])).toBeNull();
  });

  it('cubrir solo se ofrece si falta algo de lo que abre', () => {
    expect(missesCover(['notices', 'address'])).toBe(false);
    expect(missesCover(['treatments'])).toBe(true);
  });
});

describe('«Hoy le estoy cubriendo»', () => {
  const now = new Date('2026-12-27T10:00:00Z');
  it('lo guardado ayer ya no vale', () => {
    const at = (generatedAt: string) =>
      coverToday({ cover: 'today', generatedAt }, now);
    expect(at('2026-12-27T08:00:00Z')).toBe('today');
    expect(at('2026-12-26T18:00:00Z')).toBe('available');
    // 23:30 UTC del 26 ya es 27 en Madrid.
    expect(at('2026-12-26T23:30:00Z')).toBe('today');
    expect(coverToday(undefined, now)).toBeUndefined();
  });

  it('en su grupo lo ve todo y no hay nada que cubrir', async () => {
    const s = strict();
    const { mine } = await twoGroups(s);
    expect((await s.getGroupDetail(mine)).cover).toBeUndefined();
    const p = await s.getPerson(someoneIn(s, mine));
    expect(p.hidden).toBeUndefined();
    expect(p.temporary).toBeUndefined();
  });

  it('en otro, los datos no llegan hasta que lo dice, y entonces son de un día', async () => {
    const s = strict();
    const { other } = await twoGroups(s);
    const pid = someoneIn(s, other);
    expect((await s.getGroupDetail(other)).cover).toBe('available');
    const before = await s.getPerson(pid);
    expect(before.phones).toEqual({});
    expect(before.guardians).toEqual([]);
    expect(before.hidden).toEqual(expect.arrayContaining(['phones']));
    expect(await s.getHealth(pid)).toMatchObject({
      items: [],
      hidden: ['allergies', 'treatments', 'conditions'],
    });
    expect((await s.getPersonal(pid)).document).toBeUndefined();

    await s.coverGroup(other);
    expect((await s.getGroupDetail(other)).cover).toBe('today');
    const after = await s.getPerson(pid);
    expect(after.temporary).toBe(true);
    expect(after.hidden).not.toContain('phones');
    expect(after.hidden).toContain('notices');
    expect((await s.getHealth(pid)).hidden).toBeUndefined();
  });

  it('un compañero se ve en su tarjeta, sin el teléfono si está oculto', async () => {
    const s = strict();
    const { other } = await twoGroups(s);
    const id = s.data.groups.find((g) => g.id === other)!.monitorIds[0];
    const card = await s.getMonitorCard(id);
    expect(card.mobile).toBeUndefined();
    expect(card.hidden).toEqual(['phones', 'mail']);
    expect(card.monitor.groups.map((g) => g.id)).toContain(other);
  });
});

describe('lo guardado en el móvil', () => {
  const fetch = (qc: QueryClient, key: string[], data: object, at?: number) => {
    qc.setQueryDefaults(key, { meta: { persist: true } });
    qc.setQueryData(
      key,
      data,
      at === undefined ? undefined : { updatedAt: at },
    );
  };

  beforeEach(() => {
    __resetPrivacyTagForTests();
    setStorageBackend(memoryBackend());
  });

  it('la ficha que solo se ve hoy, y la tarjeta de un monitor, no se guardan', () => {
    const qc = new QueryClient();
    fetch(qc, ['comunica', 'grupos', 'person', 'a'], { quien: 'siempre' });
    fetch(qc, ['comunica', 'grupos', 'person', 'b'], {
      quien: 'soloHoy',
      temporary: true,
    });
    fetch(qc, ['comunica', 'grupos', 'monitorCard', 'c'], { quien: 'tarjeta' });
    const saved = JSON.stringify(dehydrateArea(qc));
    expect(saved).toContain('siempre');
    expect(saved).not.toContain('soloHoy');
    expect(saved).not.toContain('tarjeta');
    qc.clear();
  });

  const FICHA = ['comunica', 'grupos', 'person', 'a'];
  const OTHER = ['comunica', 'd:otra', 'grupos', 'person', 'a'];

  it('si cambia la matriz, se tiran las fichas de ESA delegación y se repite la precarga', async () => {
    const qc = new QueryClient();
    await writeDrawer('yo', 'privacy', { home: 'v1', otra: 'v1' });
    await writeDrawer('yo', 'prefetch', { at: 123 });
    fetch(qc, FICHA, { a: 1 });
    fetch(qc, OTHER, { a: 1 });
    fetch(qc, ['comunica', 'pasar-lista', 'today'], { a: 1 });
    await syncPrivacyTag(qc, 'yo', null, 'v2');
    expect(qc.getQueryData(FICHA)).toBeUndefined();
    expect(qc.getQueryData(OTHER)).toEqual({ a: 1 });
    expect(qc.getQueryData(['comunica', 'pasar-lista', 'today'])).toBeTruthy();
    expect(await readDrawer('yo', 'privacy')).toEqual({
      home: 'v2',
      otra: 'v1',
    });
    expect(await readDrawer('yo', 'prefetch')).toEqual({ at: 0 });
    qc.clear();
  });

  it('con la misma huella, o sin huella, no se toca nada', async () => {
    const qc = new QueryClient();
    await writeDrawer('yo', 'privacy', { home: 'v1' });
    fetch(qc, FICHA, { a: 1 });
    await syncPrivacyTag(qc, 'yo', null, 'v1');
    await syncPrivacyTag(qc, 'yo', null, undefined);
    expect(qc.getQueryData(FICHA)).toEqual({ a: 1 });
    qc.clear();
  });

  it('la primera vez tira lo de una app de antes, no lo que se acaba de pedir', async () => {
    const qc = new QueryClient();
    fetch(qc, FICHA, { a: 1 }, Date.now() - 3_600_000);
    fetch(qc, ['comunica', 'grupos', 'person', 'b'], { b: 1 });
    await syncPrivacyTag(qc, 'yo', null, 'v1');
    expect(qc.getQueryData(FICHA)).toBeUndefined();
    expect(qc.getQueryData(['comunica', 'grupos', 'person', 'b'])).toEqual({
      b: 1,
    });
    qc.clear();
  });
});
