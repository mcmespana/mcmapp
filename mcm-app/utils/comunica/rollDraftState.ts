// utils/comunica/rollDraftState.ts
//
// El borrador de una lista cuando OTRA persona la cambia, sin React (lo usa
// `useRollDraft`). Se guarda de dónde partió cada uno (`base`): así se sabe qué
// marcas son tuyas de verdad y cuáles solo eran lo que había entonces.
//
//   · Lo que no has tocado sigue siempre al servidor.
//   · Lo que has tocado se queda encima, sin guardar, hasta que lo guardes o
//     lo descartes.
//   · Con la lista en la cola no se mueve nada: manda lo que se está subiendo,
//     y lo mandado pasa a ser la base (solo lo tocado después es tuyo).

import { NOTE_MAX } from '@/services/comunica/contract';
import type { RollDraft } from './rollDraft';

/** Lo que se guarda en el móvil. Sin `base`: borradores de antes del 24/12/2026. */
export interface SavedDraft extends RollDraft {
  base?: RollDraft;
  updatedAt: number;
}

export interface DraftState {
  draft: RollDraft;
  /** La lista del servidor sobre la que se han hecho los cambios. */
  base: RollDraft;
  /** Lo último visto del servidor y de la cola (para detectar cambios). */
  server: RollDraft;
  queuedId: string | null;
  /** Ya se ha mirado el móvil (o se ha tocado antes de que contestara). */
  ready: boolean;
  /** Hay marcas recuperadas de otra vez. */
  restored: boolean;
  /** La lista ha cambiado por fuera mientras había marcas sin guardar. */
  othersChanged: boolean;
  /** `base` es más nueva que `server` (la acaba de dar la subida). */
  baseAhead: boolean;
}

const note = (d: RollDraft, id: string) =>
  (d.notes[id] ?? '').trim().slice(0, NOTE_MAX);

/** Marca y motivo van juntos: el motivo es de esa marca. */
const same = (a: RollDraft, b: RollDraft, id: string) =>
  (a.marks[id] ?? null) === (b.marks[id] ?? null) &&
  note(a, id) === note(b, id);

/** ¿Hay algo tuyo sin guardar? */
export const hasOwnChanges = (s: Pick<DraftState, 'draft' | 'base'>) =>
  Object.keys(s.base.marks).some((id) => !same(s.draft, s.base, id));

export function rebaseDraft(
  draft: RollDraft,
  base: RollDraft,
  server: RollDraft,
): { draft: RollDraft; othersChanged: boolean } {
  const marks = { ...server.marks };
  const notes = { ...server.notes };
  let othersChanged = false;
  for (const id of Object.keys(server.marks)) {
    // Quien no estaba en la lista de partida no puede ser un cambio tuyo.
    if (!(id in base.marks) || !(id in draft.marks)) continue;
    if (!same(server, base, id) && !same(server, draft, id)) {
      othersChanged = true;
    }
    if (!same(draft, base, id)) {
      marks[id] = draft.marks[id] ?? null;
      notes[id] = draft.notes[id] ?? '';
    }
  }
  return { draft: { marks, notes }, othersChanged };
}

export const initialDraftState = (
  server: RollDraft,
  queuedId: string | null,
): DraftState => ({
  draft: server,
  base: server,
  server,
  queuedId,
  ready: false,
  restored: false,
  othersChanged: false,
  baseAhead: false,
});

function rebased(s: DraftState): DraftState {
  const r = rebaseDraft(s.draft, s.base, s.server);
  const next = { ...s, draft: r.draft, base: s.server, baseAhead: false };
  const own = hasOwnChanges(next);
  return {
    ...next,
    restored: s.restored && own,
    othersChanged: own && (s.othersChanged || r.othersChanged),
  };
}

/** Ha cambiado la lista del servidor o el estado de la cola. */
export function syncDraft(
  s: DraftState,
  server: RollDraft,
  queuedId: string | null,
): DraftState {
  const next = { ...s, server, queuedId };
  if (queuedId) {
    // Recién encolada: lo mandado es la base.
    return queuedId === s.queuedId
      ? next
      : { ...next, base: s.draft, restored: false, othersChanged: false };
  }
  if (s.baseAhead && server === s.server) return next;
  return rebased(next);
}

/** Lo que había en el móvil. Lo tocado antes de leerlo gana. */
export function restoreDraft(
  s: DraftState,
  saved: SavedDraft | null | undefined,
): DraftState {
  if (s.ready) return s;
  if (!saved) return { ...s, ready: true };
  const next: DraftState = {
    ...s,
    ready: true,
    restored: true,
    draft: { marks: saved.marks, notes: saved.notes },
    base: saved.base ?? s.server,
  };
  return s.queuedId ? next : rebased(next);
}

export const editDraft = (
  s: DraftState,
  fn: (d: RollDraft) => RollDraft,
): DraftState => ({ ...s, ready: true, draft: fn(s.draft) });

/** Pone el borrador a `draft`; lo que difiera de `base` sigue sin guardar. */
export const resetDraft = (
  s: DraftState,
  draft: RollDraft,
  base: RollDraft = draft,
): DraftState => ({
  ...s,
  ready: true,
  draft,
  base,
  baseAhead: true,
  restored: false,
  othersChanged: false,
});
