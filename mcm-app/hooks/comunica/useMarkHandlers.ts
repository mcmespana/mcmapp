// Marcar en una lista (la de un grupo y la de un evento): tocar la fila, elegir
// una marca o abrir la hoja de esa persona. Por id y estables: la fila (memo)
// no se repinta si no cambia. `setDraft` y `openSheet` tienen que ser estables.

import { useCallback } from 'react';
import type { SetMark } from '@/services/comunica/contract';
import { h } from '@/utils/haptics';
import { nextMarkOnTap } from '@/utils/comunica/marks';
import { withMark, type RollDraft } from '@/utils/comunica/rollDraft';

export function useMarkHandlers(
  setDraft: (fn: (d: RollDraft) => RollDraft) => void,
  openSheet: (id: string) => void,
) {
  const onTap = useCallback(
    (id: string) => {
      h.select();
      setDraft((d) => withMark(d, id, nextMarkOnTap(d.marks[id] ?? null)));
    },
    [setDraft],
  );
  const onSet = useCallback(
    (id: string, m: SetMark) => {
      h.select();
      setDraft((d) => withMark(d, id, m));
    },
    [setDraft],
  );
  const onMore = useCallback(
    (id: string) => {
      h.tap();
      openSheet(id);
    },
    [openSheet],
  );
  return { onTap, onSet, onMore };
}
