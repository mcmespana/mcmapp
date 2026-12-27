// Lecturas y escrituras de Grupos y fichas (plan 05 «Datos»).
//
//   · `people`, un grupo y la ficha se guardan en el móvil (sin la salud ni
//     los datos personales, que van en sus propias rutas, `persist: false` en
//     `ROUTES`, y solo se piden con conexión).
//   · Las escrituras (aviso, pañuelo, vincular) van por la cola: la pantalla
//     las enseña al momento con su `UploadStatus`.
//   · Con conexión se precargan las fichas y fotos de TUS grupos, de cuatro en
//     cuatro: el sábado sin cobertura se abren sin haberlas visitado.

import { useCallback, useEffect, useState } from 'react';
import {
  onlineManager,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { getComunicaApi } from '@/services/comunica';
import {
  isComunicaApiError,
  type ComunicaApi,
} from '@/services/comunica/client';
import type {
  GroupDetail,
  GroupsResponse,
  NoticeWrite,
  PeopleIndex,
  SetScarf,
} from '@/services/comunica/contract';
import { prefetchPhotos } from '@/services/comunica/photos';
import { readDrawer, writeDrawer } from '@/services/comunica/storage';
import { useArea } from '@/components/comunica/comun/ComunicaAreaProvider';
import { uuidV4 } from '@/utils/comunica/uuid';
import { areaKey, STALE, useAreaQuery } from './useAreaQuery';

export const GRUPOS_KEYS = {
  people: ['grupos', 'people'],
  group: (gid: string) => ['grupos', 'group', gid],
  person: (pid: string) => ['grupos', 'person', pid],
  personal: (pid: string) => ['grupos', 'personal', pid],
  health: (pid: string) => ['grupos', 'health', pid],
  monitorCard: (id: string) => ['grupos', 'monitorCard', id],
} as const;

/** Lo que nunca se guarda vive en memoria un minuto. */
const SECRET_GC_MS = 60_000;

export function usePeople() {
  return useAreaQuery({
    key: GRUPOS_KEYS.people,
    route: 'people',
    fetch: () => getComunicaApi().getPeople(),
    staleTime: STALE.structure,
  });
}

/**
 * Un grupo. Mientras llega, los chavales salen al instante de `people` y el
 * grupo de `/v1/groups` (los monitores, en esqueleto: `isPlaceholderData`).
 */
export function useGroupDetail(groupId: string) {
  const qc = useQueryClient();
  return useAreaQuery({
    key: GRUPOS_KEYS.group(groupId),
    route: 'group',
    fetch: () => getComunicaApi().getGroupDetail(groupId),
    staleTime: STALE.structure,
    enabled: !!groupId,
    placeholderData: () =>
      groupPlaceholder(
        qc.getQueryData<PeopleIndex>(areaKey(GRUPOS_KEYS.people)),
        qc.getQueryData<GroupsResponse>(areaKey(['pasar-lista', 'groups'])),
        groupId,
      ),
  });
}

export function groupPlaceholder(
  people: PeopleIndex | undefined,
  groups: GroupsResponse | undefined,
  groupId: string,
): GroupDetail | undefined {
  const g = groups?.groups.find((x) => x.id === groupId);
  if (!people || !g) return undefined;
  // `monitorNames` no es de `GroupSummary`: fuera.
  const { monitorNames: _monitorNames, ...group } = g;
  return {
    generatedAt: people.generatedAt,
    group,
    monitors: [],
    participants: people.people.filter((p) => p.groupId === groupId),
  };
}

export function useParticipant(personId: string) {
  return useAreaQuery({
    key: GRUPOS_KEYS.person(personId),
    route: 'person',
    fetch: () => getComunicaApi().getPerson(personId),
    staleTime: STALE.state,
    enabled: !!personId,
  });
}

/** Los datos personales: nunca en el móvil, solo con conexión. */
export function usePersonal(personId: string, enabled: boolean) {
  return useAreaQuery({
    key: GRUPOS_KEYS.personal(personId),
    route: 'personal',
    fetch: () => getComunicaApi().getPersonal(personId),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled: enabled && !!personId,
    retry: false,
  });
}

/** La salud: solo con `canSeeHealth`, solo con conexión, nunca en el móvil. */
export function useHealth(personId: string, enabled: boolean) {
  return useAreaQuery({
    key: GRUPOS_KEYS.health(personId),
    route: 'health',
    fetch: () => getComunicaApi().getHealth(personId),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled: enabled && !!personId,
    retry: false,
  });
}

/**
 * La tarjeta de un monitor/a: lo que un compañero puede ver de él. Puede
 * llevar alergias, así que va como la salud: con conexión y nunca en el móvil.
 */
export function useMonitorCard(monitorId: string) {
  return useAreaQuery({
    key: GRUPOS_KEYS.monitorCard(monitorId),
    route: 'monitorCard',
    fetch: () => getComunicaApi().getMonitorCard(monitorId),
    gcTime: SECRET_GC_MS,
    staleTime: STALE.fresh,
    enabled: !!monitorId,
    retry: false,
  });
}

/**
 * «Hoy le estoy cubriendo»: abre los datos del grupo, solo hoy. No va por la
 * cola (sin conexión no abriría nada): o sale, o se dice. Al salir, se vuelve
 * a pedir lo de ese grupo.
 */
export function useCoverGroup(groupId: string) {
  const qc = useQueryClient();
  const [covering, setCovering] = useState(false);
  const cover = useCallback(async (): Promise<boolean> => {
    setCovering(true);
    try {
      await getComunicaApi().coverGroup(groupId);
      await Promise.all(
        [
          GRUPOS_KEYS.group(groupId),
          ['grupos', 'person'],
          ['grupos', 'personal'],
          ['grupos', 'health'],
        ].map((k) => qc.invalidateQueries({ queryKey: areaKey(k) })),
      );
      return true;
    } catch {
      return false;
    } finally {
      setCovering(false);
    }
  }, [qc, groupId]);
  return { cover, covering };
}

// ── Escrituras (por la cola) ────────────────────────────────────────────────

export const outboxKeys = {
  assign: (membershipId: string) => `membership-group:${membershipId}`,
  scarf: (personId: string) => `scarf:${personId}`,
  notice: (clientId: string) => `notice:${clientId}`,
};

export function useGruposWrites() {
  const { outbox } = useArea();
  const assignGroup = useCallback(
    async (input: {
      membershipId: string;
      personId: string;
      groupId: string;
    }) => {
      await outbox?.enqueue({
        key: outboxKeys.assign(input.membershipId),
        kind: 'membership-group',
        clientId: uuidV4(),
        payload: { groupId: input.groupId },
        meta: { ...input },
      });
    },
    [outbox],
  );
  const setScarf = useCallback(
    async (personId: string, scarf: SetScarf) => {
      await outbox?.enqueue({
        key: outboxKeys.scarf(personId),
        kind: 'scarf',
        clientId: uuidV4(),
        payload: { scarf },
        meta: { personId },
      });
    },
    [outbox],
  );
  const createNotice = useCallback(
    async (personId: string, body: Omit<NoticeWrite, 'clientId'>) => {
      const clientId = uuidV4();
      await outbox?.enqueue({
        key: outboxKeys.notice(clientId),
        kind: 'notice',
        clientId,
        payload: body,
        meta: { personId },
      });
    },
    [outbox],
  );
  return { assignGroup, setScarf, createNotice };
}

// ── Precarga ────────────────────────────────────────────────────────────────

const POOL = 4;

/** Devuelve el último fallo de los que se arreglan insistiendo (red, CRM caído), si lo hubo. */
async function inPool<T>(items: readonly T[], fn: (x: T) => Promise<unknown>) {
  let i = 0;
  let failure: unknown = null;
  const worker = async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item).catch((e: unknown) => {
        if (isComunicaApiError(e) && e.retryable) failure = e;
      });
    }
  };
  await Promise.all(Array.from({ length: POOL }, worker));
  return failure;
}

/**
 * Fichas y fotos de TUS grupos, para abrirlas luego sin cobertura. Las guarda
 * la caché por persona (la ficha va sin salud ni datos personales). Baja lo que
 * puede y, si algo no ha llegado por la red, lanza: no está todo.
 */
export async function prefetchMyFichas(
  qc: QueryClient,
  api: ComunicaApi,
): Promise<number> {
  const groups = await qc.fetchQuery({
    queryKey: areaKey(['pasar-lista', 'groups']),
    queryFn: () => api.getGroups(),
    staleTime: STALE.structure,
    meta: { persist: true },
  });
  const ids: string[] = [];
  const photos: string[] = [];
  const missing: string[] = [];
  const fresh = (pid: string) => {
    const st = qc.getQueryState(areaKey(GRUPOS_KEYS.person(pid)));
    return !!st?.data && Date.now() - st.dataUpdatedAt < STALE.structure;
  };
  const groupsFailed = await inPool(groups.myGroupIds, async (gid) => {
    const detail = await qc.fetchQuery({
      queryKey: areaKey(GRUPOS_KEYS.group(gid)),
      queryFn: () => api.getGroupDetail(gid),
      staleTime: STALE.structure,
      meta: { persist: true },
    });
    for (const p of detail.participants) {
      ids.push(p.id);
      if (p.photoUrl) photos.push(p.photoUrl);
    }
    // Las fichas del grupo de una vez (una petición, no una por persona),
    // solo si falta alguna o es de hace más de 12 h.
    const stale = detail.participants
      .map((p) => p.id)
      .filter((id) => !fresh(id));
    if (!stale.length) return;
    try {
      const batch = await api.getGroupPeople(gid);
      // Por `fetchQuery` (no `setQueryData`) para que la consulta lleve su
      // `meta.persist` y se guarde en el móvil como la ficha suelta.
      for (const ficha of batch.people) {
        await qc.fetchQuery({
          queryKey: areaKey(GRUPOS_KEYS.person(ficha.person.id)),
          queryFn: async () => ({ generatedAt: batch.generatedAt, ...ficha }),
          staleTime: 0,
          meta: { persist: true },
        });
      }
      const got = new Set(batch.people.map((f) => f.person.id));
      missing.push(...stale.filter((id) => !got.has(id)));
    } catch {
      // Un servidor sin la ruta (o un fallo): una a una, como antes.
      missing.push(...stale);
    }
  });
  const fichasFailed = await inPool(missing, (pid) =>
    qc.fetchQuery({
      queryKey: areaKey(GRUPOS_KEYS.person(pid)),
      queryFn: () => api.getPerson(pid),
      staleTime: STALE.structure,
      meta: { persist: true },
    }),
  );
  for (let i = 0; i < photos.length; i += POOL) {
    await prefetchPhotos(
      photos.slice(i, i + POOL).map((u) => api.photoSource(u)),
    );
  }
  const failure = groupsFailed ?? fichasFailed;
  if (failure) throw failure;
  return ids.length;
}

/** Cada cuánto, como mucho, se repite la precarga entera (fichas y fotos). */
export const PREFETCH_EVERY_MS = 6 * 60 * 60_000;

/**
 * La precarga, como mucho una vez cada `PREFETCH_EVERY_MS` por persona (la
 * hora va en su cajón `prefetch`, así vale también entre arranques). Solo se
 * anota si sale bien. Devuelve si se ha lanzado.
 */
export async function prefetchMyFichasThrottled(
  qc: QueryClient,
  api: ComunicaApi,
  personId: string,
  now = Date.now(),
): Promise<boolean> {
  const last = await readDrawer<{ at?: number }>(personId, 'prefetch');
  const at = typeof last?.at === 'number' ? last.at : 0;
  if (at <= now && now - at < PREFETCH_EVERY_MS) return false;
  await prefetchMyFichas(qc, api);
  await writeDrawer(personId, 'prefetch', { at: now });
  return true;
}

/** Monta la precarga una vez por persona, solo con conexión y como mucho cada 6 h. */
export function usePrefetchMyFichas(enabled: boolean) {
  const qc = useQueryClient();
  const personId = useArea().session.me?.personId ?? null;
  useEffect(() => {
    if (!enabled || !personId || !onlineManager.isOnline()) return;
    void prefetchMyFichasThrottled(qc, getComunicaApi(), personId).catch(
      () => {},
    );
  }, [enabled, personId, qc]);
}
