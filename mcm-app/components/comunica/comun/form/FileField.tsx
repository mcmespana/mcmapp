// Un archivo para subir (plan 09, reglas 8-10): el título o el certificado.
//
//   · Con archivo ya en el CRM: «Ya subido» como dato y «Revisarlo en
//     Documentos ›»; la pista invita a sustituirlo.
//   · «Elegir archivo» abre una hoja: hacer una foto, elegir de la galería o
//     un archivo (`fotos-documentos` = sí). En web, sin cámara.
//   · Lo elegido se comprueba ANTES de subir (PDF, JPG o PNG, 4 MB) y se sube
//     en el acto, sin esperar a «Guardar», con su `UploadStatus`.
//
// Este componente solo pinta y avisa: elegir y subir lo hace
// `useDocumentUpload` (por `services/comunica/`).

import React, { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';
import UploadStatus, { type UploadState } from '../UploadStatus';
import { useComunicaTheme } from '../useComunicaTheme';
import { FieldHint, FieldLabel } from './FormField';
import LockedRow from './LockedRow';
import SourceSheet, { fileSources, type FileSource } from './SourceSheet';

export interface FileFieldUpload {
  name: string;
  sizeText: string;
  state: Extract<UploadState, 'sending' | 'applied' | 'failed'>;
  /** Por qué no ha subido, en palabras de persona. */
  message?: string;
}

export const FILE_HINT_EMPTY =
  'Formatos: pdf, jpg, png · Tamaño máximo: 4MB · Puedes subirlo ahora o más adelante.';
export const FILE_HINT_REPLACE = 'Sube uno nuevo para sustituirlo.';
export const PAPER_HINT =
  '¿Lo tienes en papel? Escanéalo con Notas o Archivos y elígelo aquí.';

export default function FileField({
  label,
  hasFile,
  upload,
  problem,
  showHints = false,
  onChoose,
  onRetry,
  onReview,
  children,
}: {
  label: string;
  /** El CRM ya tiene un archivo de este tipo. */
  hasFile: boolean;
  upload?: FileFieldUpload | null;
  /** Lo elegido no vale («Ese archivo pesa más de 4 MB.»). */
  problem?: string | null;
  /**
   * Las pistas del plugin bajo el campo (formatos, o «Sube uno nuevo para
   * sustituirlo»). En una sección con varios archivos NO: la de formatos va
   * una vez al pie de la sección, y «Cambiar» ya dice que se sustituye.
   */
  showHints?: boolean;
  onChoose: (source: FileSource) => void;
  onRetry?: () => void;
  /** «Revisarlo en Documentos ›». */
  onReview?: () => void;
  /** Lo que va debajo (el enlace al trámite del Ministerio). */
  children?: React.ReactNode;
}) {
  const t = useComunicaTheme();
  const [choosing, setChoosing] = useState(false);
  const sending = upload?.state === 'sending';
  const uploaded = hasFile || upload?.state === 'applied';
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <View style={styles.head}>
          <FieldLabel label={label} />
          {uploaded && upload?.state !== 'applied' ? (
            <LockedRow
              value="Ya subido"
              action={
                onReview
                  ? { label: 'Revisarlo en Documentos', onPress: onReview }
                  : undefined
              }
            />
          ) : !upload ? (
            <Text style={[styles.state, { color: t.textMuted }]}>
              Sin subir
            </Text>
          ) : null}
        </View>
        <PressableFeedback
          onPress={() => {
            h.tap();
            setChoosing(true);
          }}
          isDisabled={sending}
          accessibilityRole="button"
          accessibilityLabel={`${uploaded ? 'Sustituir' : 'Elegir'}: ${label}`}
          accessibilityState={{ disabled: sending }}
          style={[
            styles.button,
            { borderColor: sending ? t.separator : t.accentText },
          ]}
        >
          <IconSymbol
            name="paperclip"
            size={16}
            color={sending ? t.textMuted : t.accentText}
          />
          <Text
            style={[
              styles.buttonText,
              { color: sending ? t.textMuted : t.accentText },
            ]}
          >
            {uploaded ? 'Cambiar' : 'Elegir'}
          </Text>
          {/* Al final: en web, delante, el hueco (`gap`) movía el contenido. */}
          <PressableFeedback.Highlight />
        </PressableFeedback>
      </View>
      {upload ? (
        <View
          style={[styles.upload, { backgroundColor: t.backgroundSunken }]}
          accessible
          accessibilityLabel={`${upload.name}, ${upload.sizeText}`}
        >
          <IconSymbol name="doc.text" size={18} color={t.textSecondary} />
          <View style={styles.uploadBody}>
            <Text
              style={[styles.fileName, { color: t.text }]}
              numberOfLines={1}
              ellipsizeMode="middle"
            >
              {upload.name} · {upload.sizeText}
            </Text>
            <UploadStatus state={upload.state} onRetry={onRetry} />
            {upload.state === 'failed' && upload.message ? (
              <Text style={[styles.message, { color: t.textSecondary }]}>
                {upload.message}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <FieldHint
        hint={
          !showHints
            ? undefined
            : uploaded
              ? FILE_HINT_REPLACE
              : FILE_HINT_EMPTY
        }
        error={problem ?? undefined}
      />
      {Platform.OS === 'ios' && !uploaded ? (
        <Text style={[styles.message, { color: t.textSecondary }]}>
          {PAPER_HINT}
        </Text>
      ) : null}
      {children}
      <SourceSheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        title={label}
        sources={fileSources()}
        hint="PDF, JPG o PNG de hasta 4 MB."
        onChoose={onChoose}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  head: { flex: 1, gap: 2 },
  state: { ...typography.subhead },
  upload: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: radii.md,
  },
  uploadBody: { flex: 1, gap: 4 },
  fileName: { ...typography.subhead, fontWeight: '600' },
  message: { ...typography.caption },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  buttonText: { ...typography.button },
});
