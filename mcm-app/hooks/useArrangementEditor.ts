/**
 * Arreglos `{arr:}` desde la hoja (solo admin, toque largo). En una línea, uno
 * nuevo encima; en un arreglo, cambiarlo o quitarlo. Se guarda por el mismo
 * camino que el editor (`saveSongContent`): se ve ya en este aparato, en todas
 * las pantallas, y llega a todos cuando el cantoral lo publica; sin red, se
 * queda en cola y sale solo. Antes iba a `songs/ediciones` y aquí solo se
 * veía mientras no se salía de la canción (revisión, 10/12/2026).
 *
 * Uno cada vez: el cantoral guarda la canción entera, así que dos guardados a
 * la vez podían llegar al revés y perder el primero.
 */
import { useRef, useState } from 'react';
import { useToast } from '@/contexts/AppToastContext';
import { EditorApiError, saveSongContent } from '@/services/songEditorService';
import {
  arrangementAtLine,
  insertArrangementAtLine,
  setArrangementAtLine,
} from '@/utils/arrangements';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { linePreview } from '@/utils/lineFault';
import { logger } from '@/utils/logger';
import { songTitle } from '@/utils/songTitle';

/** La línea tocada y, si es un arreglo, su texto (`null`: uno nuevo). */
interface Target {
  line: number;
  current: string | null;
}

const errorText = (e: unknown) =>
  e instanceof EditorApiError || e instanceof Error
    ? e.message
    : 'No se ha podido guardar';

export function useArrangementEditor({
  chordPro,
  setChordPro,
  filename,
  category,
  title,
}: {
  chordPro: string | null;
  setChordPro: (text: string) => void;
  filename?: string;
  category?: string;
  title?: string;
}) {
  const { toast } = useToast();
  const [target, setTarget] = useState<Target | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const openRef = useRef(false);

  const open = (line: number) => {
    if (!chordPro) return;
    if (savingRef.current) {
      h.limit();
      toast.show({
        variant: 'warning',
        label: 'Aún se está guardando el arreglo anterior.',
      });
      return;
    }
    h.select();
    openRef.current = true;
    setError(null);
    setTarget({ line, current: arrangementAtLine(chordPro, line) });
  };

  const close = () => {
    openRef.current = false;
    setTarget(null);
    setError(null);
  };

  const commit = async (before: string, after: string, done: string) => {
    if (after === before) {
      close();
      return;
    }
    if (!filename || !category) {
      setError('Esta canción no se puede guardar desde aquí: usa el editor.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const res = await saveSongContent({
        filename,
        category,
        title: songTitle(filename, title),
        before,
        after,
      });
      setChordPro(after);
      h.formSuccess();
      close();
      toast.show({
        variant: 'success',
        label:
          res.where === 'sent'
            ? `${done}. A los demás les llega en un par de minutos.`
            : `${done} en este móvil: llega a los demás en cuanto haya conexión.`,
      });
    } catch (e) {
      logger.warn('[arreglos] guardar', e);
      // Con la hoja cerrada (se deslizó mientras guardaba), el aviso fuera.
      if (openRef.current) setError(errorText(e));
      else toast.show({ variant: 'danger', label: errorText(e) });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const onSave = (text: string) => {
    if (!chordPro || !target || savingRef.current) return;
    const isNew = target.current === null;
    void commit(
      chordPro,
      isNew
        ? insertArrangementAtLine(chordPro, target.line, text)
        : setArrangementAtLine(chordPro, target.line, text),
      isNew ? 'Arreglo añadido' : 'Arreglo cambiado',
    );
  };

  const onRemove = async () => {
    if (!chordPro || !target || target.current === null) return;
    if (savingRef.current) return;
    const ok = await confirmAsync({
      title: '¿Quitar este arreglo?',
      message: `«${target.current}» deja de verse para todos.`,
      confirmLabel: 'Quitar',
      destructive: true,
    });
    if (!ok) return;
    void commit(
      chordPro,
      setArrangementAtLine(chordPro, target.line, ''),
      'Arreglo quitado',
    );
  };

  const previewLine =
    target === null || target.current !== null || !chordPro
      ? undefined
      : linePreview(chordPro, target.line) || undefined;

  return {
    open,
    visible: target !== null,
    /** La línea tocada (para avisar de un fallo en vez de arreglarla). */
    line: target?.line ?? null,
    modalProps: {
      visible: target !== null,
      previewLine,
      initialText: target?.current ?? undefined,
      saving,
      error,
      onCancel: close,
      onSave,
      onRemove: target?.current != null ? onRemove : undefined,
    },
  };
}
