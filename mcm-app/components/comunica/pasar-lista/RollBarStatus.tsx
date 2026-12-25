// El aviso de la barra de guardar, el MISMO en las tres pantallas de marcar
// (grupo, monitores y evento): en qué está la subida, si hay marcas sin guardar
// y cómo descartarlas para quedarse con la última versión de la lista.

import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import typography from '@/constants/typography';
import type { Outbox, OutboxEntry } from '@/services/comunica/outbox';
import { uploadText } from '@/utils/comunica/uploadText';
import { confirmAction } from '../comun/confirm';
import UploadStatus from '../comun/UploadStatus';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export const OTHERS_CHANGED =
  'La lista ha cambiado desde que empezaste. Ves lo último, con tus cambios sin guardar encima.';

/** Salir con cambios sin guardar: guardarlos, dejarlos en el móvil o quitarlos. */
export function askBeforeLeaving({
  save,
  discard,
  leave,
}: {
  save: () => Promise<boolean>;
  discard: () => void;
  leave: () => void;
}) {
  Alert.alert('Tienes cambios sin guardar', 'Se quedan en el móvil si sales.', [
    {
      text: 'Guardar',
      onPress: () =>
        void save().then((ok) => {
          if (ok) leave();
        }),
    },
    { text: 'Salir sin guardar', onPress: leave },
    {
      text: 'Descartar mis cambios',
      style: 'destructive',
      onPress: () => {
        discard();
        leave();
      },
    },
  ]);
}

export default function RollBarStatus({
  outbox,
  queued,
  dirty,
  notice,
  othersChanged,
  discard,
  refetch,
}: {
  outbox: Outbox | null;
  queued: OutboxEntry | undefined;
  dirty: boolean;
  /** Lo que toca decir sin nada subiendo (lo decide la pantalla). */
  notice: string | null;
  othersChanged: boolean;
  /** El `discard` de `useRollDraft`. */
  discard: () => void;
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();

  // Se quita ya lo suyo y se pide lo último: lo que llegue se adopta solo.
  const dropDraft = async () => {
    const ok = await confirmAction(
      '¿Descartar tus cambios?',
      'Se quitan tus marcas sin guardar y se carga la última versión de la lista.',
      'Descartar',
      true,
    );
    if (!ok) return;
    discard();
    void refetch();
  };
  const dropUpload = async () => {
    if (!queued) return;
    const ok = await confirmAction(
      '¿Descartar esta lista?',
      'Lo que no se ha subido se pierde.',
      'Descartar',
      true,
    );
    if (!ok) return;
    await outbox?.discard(queued.key);
    discard();
    void refetch();
  };

  if (queued && queued.status !== 'applied') {
    // Atascada o rechazada: no va a entrar sola.
    const blocked =
      queued.status === 'stuck' ||
      (queued.status === 'failed' && queued.error?.auto === false);
    return (
      <View style={styles.center}>
        <UploadStatus
          state={queued.status}
          onRetry={() => void outbox?.retry(queued.key)}
        />
        <Text style={[styles.text, { color: t.textSecondary }]}>
          {uploadText(queued)}
        </Text>
        {blocked ? (
          <DiscardButton label="Descartar" onPress={() => void dropUpload()} />
        ) : null}
      </View>
    );
  }
  const text = dirty && othersChanged ? OTHERS_CHANGED : notice;
  if (!text) return null;
  return (
    <View style={styles.center}>
      <Text
        style={[
          styles.text,
          { color: dirty ? t.warningText : t.textSecondary },
        ]}
        accessibilityLiveRegion="polite"
      >
        {text}
      </Text>
      {dirty ? (
        <DiscardButton
          label="Descartar mis cambios"
          onPress={() => void dropDraft()}
        />
      ) : null}
    </View>
  );
}

function DiscardButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const t = useComunicaTheme();
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      style={styles.tapTarget}
    >
      <Text style={[styles.action, { color: t.dangerText }]}>{label}</Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 2 },
  text: { ...typography.caption, textAlign: 'center' },
  action: { ...typography.caption, fontWeight: '600' },
  tapTarget: { minHeight: 44, justifyContent: 'center' },
});
