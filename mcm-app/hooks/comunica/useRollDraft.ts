// El borrador de una lista mientras se marca (plan 04): se guarda en el móvil
// a cada toque, por persona, y se recupera si la app se cierra a medias. Se
// borra al guardar, al descartarlo y al salir del área. Qué pasa cuando otra
// persona cambia la lista mientras tanto: `utils/comunica/rollDraftState.ts`.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useArea } from '@/components/comunica/comun/ComunicaAreaProvider';
import { useOutbox } from '@/hooks/comunica/useOutbox';
import { readDrawer, writeDrawer } from '@/services/comunica/storage';
import type { RollDraft } from '@/utils/comunica/rollDraft';
import {
  editDraft,
  hasOwnChanges,
  initialDraftState,
  resetDraft,
  restoreDraft,
  syncDraft,
  type SavedDraft,
} from '@/utils/comunica/rollDraftState';

type Drafts = Record<string, SavedDraft>;

const SAVE_DEBOUNCE_MS = 300;

/**
 * Los borradores de todas las listas van en un mismo cajón, que se lee y se
 * reescribe entero: los cambios, de uno en uno, o dos a la vez se pisarían.
 */
let writes: Promise<unknown> = Promise.resolve();
function saveDraft(personId: string, key: string, draft: SavedDraft | null) {
  writes = writes.then(async () => {
    const all = (await readDrawer<Drafts>(personId, 'drafts')) ?? {};
    if (draft) all[key] = draft;
    else if (key in all) delete all[key];
    else return;
    await writeDrawer(personId, 'drafts', all);
  });
}

/**
 * `key` es también la de la cola. `server` (la lista como está en la caché)
 * tiene que venir de un `useMemo`: cambia cuando cambia la lista.
 */
export function useRollDraft(key: string, server: RollDraft) {
  const personId = useArea().session.me?.personId ?? null;
  const queued = useOutbox().get(key);
  const queuedId =
    queued && queued.status !== 'applied' ? queued.clientId : null;
  const [state, setState] = useState(() => initialDraftState(server, queuedId));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ajuste durante el render (no en un efecto): nunca se pinta lo de antes.
  if (state.server !== server || state.queuedId !== queuedId) {
    setState((s) => syncDraft(s, server, queuedId));
  }

  useEffect(() => {
    if (!personId) return;
    let cancelled = false;
    void readDrawer<Drafts>(personId, 'drafts').then((all) => {
      if (!cancelled) setState((s) => restoreDraft(s, all?.[key]));
    });
    return () => {
      cancelled = true;
    };
  }, [personId, key]);

  // Guardar en el móvil lo que haya sin guardar, o quitarlo si ya no hay nada.
  const { draft, base, ready } = state;
  const keep = !!queuedId || hasOwnChanges(state);
  useEffect(() => {
    if (!personId || !ready) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(
      () =>
        saveDraft(
          personId,
          key,
          keep ? { ...draft, base, updatedAt: Date.now() } : null,
        ),
      keep ? SAVE_DEBOUNCE_MS : 0,
    );
    // Sin limpiar al desmontar: lo último marcado se tiene que escribir.
  }, [personId, key, ready, keep, draft, base]);

  const setDraft = useCallback(
    (fn: (d: RollDraft) => RollDraft) => setState((s) => editDraft(s, fn)),
    [],
  );

  /** Pone el borrador a `next`; lo que difiera de `from` sigue sin guardar. */
  const resetTo = useCallback(
    (next: RollDraft, from?: RollDraft) =>
      setState((s) => resetDraft(s, next, from)),
    [],
  );

  /** Fuera lo tuyo sin guardar: la lista como está en el servidor. */
  const discard = useCallback(() => {
    setState((s) => resetDraft(s, s.server));
    // Y del móvil ya: al salir descartando, la pantalla se cierra antes de que
    // corra el efecto de arriba y el borrador volvería al abrir la lista.
    if (timer.current) clearTimeout(timer.current);
    if (personId) saveDraft(personId, key, null);
  }, [personId, key]);

  return {
    draft,
    setDraft,
    resetTo,
    discard,
    restored: state.restored,
    othersChanged: state.othersChanged,
  };
}
