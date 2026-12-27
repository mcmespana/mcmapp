// La hoja de «¿de dónde lo sacas?» al subir algo (un archivo o la foto de
// perfil): hacer una foto, la galería o un archivo. En web, sin cámara.

import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useComunicaTheme } from '../useComunicaTheme';

export type FileSource = 'camera' | 'library' | 'file';

export interface SourceOption<S extends FileSource> {
  source: S;
  label: string;
  icon: React.ComponentProps<typeof IconSymbol>['name'];
}

const FILE_SOURCES: SourceOption<FileSource>[] = [
  { source: 'camera', label: 'Hacer una foto', icon: 'camera' },
  {
    source: 'library',
    label: 'Elegir de la galería',
    icon: 'photo.on.rectangle',
  },
  { source: 'file', label: 'Elegir un archivo', icon: 'doc.text' },
];

/** Las que valen en esta plataforma: en web no hay cámara. */
export const availableSources = <S extends FileSource>(
  sources: SourceOption<S>[],
) => sources.filter((s) => Platform.OS !== 'web' || s.source !== 'camera');

/** De dónde puede salir un documento. */
export const fileSources = () => availableSources(FILE_SOURCES);

export default function SourceSheet<S extends FileSource>({
  visible,
  onClose,
  title,
  sources,
  hint,
  onChoose,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  sources: SourceOption<S>[];
  /** La letra pequeña de abajo (formatos y tamaño). */
  hint: string;
  /** Se llama con la hoja ya cerrándose. */
  onChoose: (source: S) => void;
}) {
  const t = useComunicaTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={[styles.list, { backgroundColor: t.card }]}>
        {sources.map((s, i) => (
          <PressableFeedback
            key={s.source}
            onPress={() => {
              onClose();
              onChoose(s.source);
            }}
            accessibilityRole="button"
            accessibilityLabel={s.label}
            style={[
              styles.option,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: t.separator,
              },
            ]}
          >
            <IconSymbol name={s.icon} size={20} color={t.accentText} />
            <Text style={[styles.optionText, { color: t.text }]}>
              {s.label}
            </Text>
            <PressableFeedback.Highlight />
          </PressableFeedback>
        ))}
      </View>
      <Text style={[styles.sheetHint, { color: t.textSecondary }]}>{hint}</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: radii.md, overflow: 'hidden', marginBottom: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  optionText: { ...typography.body, flex: 1 },
  sheetHint: { ...typography.caption, textAlign: 'center', marginBottom: 16 },
});
