// services/comunica/privacyTag.ts
//
// Si la delegación cambia quién ve qué (Comunica Tools → Privacidad), lo que
// este móvil tenía guardado de antes sobra: se tira y se vuelve a pedir. Se
// sabe por `Me.privacyTag`, una huella de la matriz. Va por delegación de
// trabajo, como la caché.

import type { QueryClient } from '@tanstack/react-query';
import { areaKeyIn } from '@/hooks/comunica/useAreaQuery';
import { logger } from '@/utils/logger';
import { readDrawer, writeDrawer } from './storage';

type Tags = Record<string, string>;

/** Lo ya mirado en esta sesión de la app, para no leer el móvil cada vez. */
const known = new Map<string, string>();
/** De una en una: dos pantallas a la vez no se pisan el cajón. */
let queue: Promise<void> = Promise.resolve();

/** Sin huella guardada (una app de antes): lo que lleve más de esto, fuera. */
const JUST_READ_MS = 60_000;

/** Las fichas, los grupos y lo de coordinación de esa delegación. */
function dropStored(
  qc: QueryClient,
  delegation: string | null,
  before: number,
): void {
  for (const block of ['grupos', 'coordination']) {
    const filters = {
      queryKey: areaKeyIn([block], delegation),
      predicate: (q: { state: { dataUpdatedAt: number } }) =>
        q.state.dataUpdatedAt > 0 && q.state.dataUpdatedAt < before,
    };
    qc.removeQueries({ ...filters, type: 'inactive' });
    // Lo que está en pantalla se vacía y se vuelve a pedir.
    void qc.resetQueries({ ...filters, type: 'active' });
  }
}

export function syncPrivacyTag(
  qc: QueryClient,
  personId: string,
  delegation: string | null,
  tag: string | undefined,
): Promise<void> {
  // Un servidor de antes, o alguien sin papel: nada que comparar.
  if (!tag) return Promise.resolve();
  const slot = delegation ?? 'home';
  const key = `${personId}|${slot}`;
  if (known.get(key) === tag) return Promise.resolve();
  known.set(key, tag);
  queue = queue
    .then(async () => {
      const saved = (await readDrawer<Tags>(personId, 'privacy')) ?? {};
      if (saved[slot] === tag) return;
      const now = Date.now();
      dropStored(
        qc,
        delegation,
        saved[slot] === undefined ? now - JUST_READ_MS : now + 1,
      );
      // La precarga de «tus grupos» se repite: las fichas ya no están.
      if (saved[slot] !== undefined)
        await writeDrawer(personId, 'prefetch', { at: 0 });
      await writeDrawer(personId, 'privacy', { ...saved, [slot]: tag });
    })
    .catch((e) => logger.warn('[comunica] huella de privacidad', e));
  return queue;
}

export function __resetPrivacyTagForTests(): void {
  known.clear();
}
