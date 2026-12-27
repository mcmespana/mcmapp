/**
 * Toque largo en una línea de la hoja. Quien administra, un arreglo (nuevo,
 * cambiar o quitar, `useArrangementEditor`); los demás, avisar de que ahí hay
 * un fallo. Devuelve el `onMessage` de la hoja y las dos hojas que abre.
 */
import React, { useState } from 'react';
import ArrangementInputModal from '@/components/ArrangementInputModal';
import ReportBugsModal from '@/components/ReportBugsModal';
import { useToast } from '@/contexts/AppToastContext';
import { useArrangementEditor } from '@/hooks/useArrangementEditor';
import { h } from '@/utils/haptics';
import { linePreview } from '@/utils/lineFault';

export function useSongLineActions({
  chordPro,
  setChordPro,
  filename,
  category,
  title,
  isAdmin,
  readOnly,
}: {
  chordPro: string | null;
  setChordPro: (text: string) => void;
  filename?: string;
  category?: string;
  title?: string;
  isAdmin: boolean;
  /** Siguiendo a quien dirige la letra es la suya: solo se puede avisar. */
  readOnly: boolean;
}) {
  const { toast } = useToast();
  const arrangement = useArrangementEditor({
    chordPro,
    setChordPro,
    filename,
    category,
    title,
  });
  const [fault, setFault] = useState<{ index: number; text: string } | null>(
    null,
  );
  const report = (line: number) =>
    setFault({ index: line, text: linePreview(chordPro ?? '', line) });

  const onMessage = (data: any) => {
    if (typeof data?.line !== 'number') return;
    const isArr = data.type === 'arr-longpress';
    if (!isArr && data.type !== 'line-longpress') return;
    if (isArr && isAdmin && !readOnly) {
      arrangement.open(data.line);
      return;
    }
    h.select();
    report(data.line);
  };

  return {
    onMessage,
    overlayOpen: arrangement.visible || fault !== null,
    sheets: (
      <>
        {isAdmin ? (
          <ArrangementInputModal
            {...arrangement.modalProps}
            onReport={() => {
              const line = arrangement.line;
              arrangement.modalProps.onCancel();
              if (line !== null) report(line);
            }}
          />
        ) : null}
        <ReportBugsModal
          visible={fault !== null}
          line={fault}
          onClose={() => setFault(null)}
          songTitle={title}
          songFilename={filename}
          firebaseCategory={category}
          onSuccess={() => {
            h.formSuccess();
            toast.show({
              variant: 'success',
              label: 'Gracias por tu aviso. Lo revisaremos pronto',
            });
          }}
        />
      </>
    ),
  };
}
