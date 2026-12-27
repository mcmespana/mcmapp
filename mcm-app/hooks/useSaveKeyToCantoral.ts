/**
 * «Dejar este tono en el cantoral» (solo quien administra): desde la hoja de
 * Tono, sin abrir el editor. Reescribe SOLO los acordes y el `{key:}`
 * (`utils/songRetune.ts`), pregunta antes, y lo guarda por el mismo camino que
 * el editor (`saveSongEdition`; sin red, se queda en cola en este móvil).
 *
 * Quien llama deja el transporte a 0 en `onSaved` (el tono nuevo ya es el
 * original); las playlists guardadas se corrigen aquí: lo que iba en un tono
 * concreto sigue sonando igual.
 */
import { useState } from 'react';
import { useToast } from '@/contexts/AppToastContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { retuneSavedPlaylists } from '@/services/savedPlaylists';
import { EditorApiError, saveSongEdition } from '@/services/songEditorService';
import type { Notation } from '@/utils/chordNotation';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { retuneContent } from '@/utils/songRetune';
import { songTitle } from '@/utils/songTitle';
import { keyLabel } from '@/utils/transposeKey';

const REFUSED = {
  score:
    'Lleva partitura, tablatura o rejilla: su tono se cambia a mano en el editor.',
  mismatch:
    'Esta canción tiene algo que no sé transportar solo: cámbiala en el editor.',
  nothing: 'Ese tono es el que ya tiene el cantoral.',
} as const;

/** `undefined` si no toca: no admin, sin canción o siguiendo a otro. */
export function useSaveKeyToCantoral({
  song,
  transpose,
  notation,
  disabled,
  onSaved,
}: {
  song: {
    title?: string;
    filename?: string;
    category?: string;
    key?: string;
    content?: string;
  };
  transpose: number;
  notation: Notation;
  disabled?: boolean;
  onSaved: (content: string, key: string) => void;
}): { busy: boolean; save: () => void } | undefined {
  const { isAdmin } = useAdminStatus();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const { title, filename, category, key, content } = song;

  if (!isAdmin || disabled || !filename || !category || !content) {
    return undefined;
  }

  const save = async () => {
    if (busy) return;
    const r = retuneContent(content, transpose);
    if (!r.ok) {
      h.limit();
      toast.show({ variant: 'warning', label: REFUSED[r.reason] });
      return;
    }
    const from = keyLabel(key, 0, notation);
    const to = keyLabel(key, transpose, notation);
    const ok = await confirmAsync({
      title: to ? `¿Dejarla en ${to} para siempre?` : '¿Dejar este tono?',
      message: `${
        from && to
          ? `El cantoral pasa de ${from} a ${to} para todos.`
          : 'El cantoral la guarda en este tono para todos.'
      } Solo cambian los acordes: la letra no se toca.`,
      confirmLabel: 'Guardar en el cantoral',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await saveSongEdition({
        filename,
        category,
        title: songTitle(filename, title),
        changes: {
          keyOld: key ?? '',
          keyNew: r.key,
          contentOld: content,
          contentNew: r.content,
        },
        fields: { key: r.key, content: r.content },
      });
      await retuneSavedPlaylists(filename, transpose);
      onSaved(r.content, r.key);
      h.formSuccess();
      toast.show({
        variant: 'success',
        label:
          res.where === 'sent'
            ? `Guardada en ${to || 'este tono'}: el cantoral la publica en un par de minutos.`
            : 'Guardada en este móvil: va al cantoral en cuanto haya conexión.',
      });
    } catch (e) {
      logger.warn('[tono] guardar en el cantoral', e);
      toast.show({
        variant: 'danger',
        label:
          e instanceof EditorApiError || e instanceof Error
            ? e.message
            : 'No se ha podido guardar',
      });
    } finally {
      setBusy(false);
    }
  };

  return { busy, save: () => void save() };
}
