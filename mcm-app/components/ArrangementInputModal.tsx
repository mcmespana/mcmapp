import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  type TextInputInstance,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import BottomSheet from './BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { ChordProColors, Colors, themeColors } from '@/constants/colors';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import typography from '@/constants/typography';
import { getNativeFontFamily } from '@/utils/fontUtils';

interface ArrangementInputModalProps {
  visible: boolean;
  /** Texto de la línea sobre la que se insertará (preview, opcional). */
  previewLine?: string;
  /** El texto de un arreglo que ya está: la hoja es para cambiarlo. */
  initialText?: string;
  saving?: boolean;
  error?: string | null;
  onCancel: () => void;
  onSave: (text: string) => void;
  /** Quitar el arreglo (solo al cambiar uno que ya está). */
  onRemove?: () => void;
  /** «Avisar de un fallo en esta línea», para quien no va a arreglarlo ya. */
  onReport?: () => void;
}

/**
 * Hoja compacta para escribir una anotación de arreglo `{arr: ...}`. Se abre al
 * hacer long-press sobre una línea de la canción (modo admin): en una línea,
 * el arreglo nuevo va ENCIMA de ella; en un arreglo, se cambia o se quita.
 */
export default function ArrangementInputModal({
  visible,
  previewLine,
  initialText,
  saving = false,
  error,
  onCancel,
  onSave,
  onRemove,
  onReport,
}: ArrangementInputModalProps) {
  const scheme = useColorScheme();
  const theme = Colors[scheme ?? 'light'];
  const isDark = scheme === 'dark';
  const [text, setText] = useState('');
  const inputRef = useRef<TextInputInstance>(null);

  // El campo se vacía al ABRIR, ajustando el estado durante el render (el
  // patrón que documenta React para "cambiar estado cuando cambia una prop").
  // Antes lo hacía un efecto, que pintaba un render con el texto anterior.
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setText(initialText ?? '');
  }
  const editing = initialText !== undefined;

  // El foco sí es un efecto de verdad: toca el input nativo, y con un pequeño
  // retardo para que el sheet termine de montar antes.
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(t);
  }, [visible]);

  const canSave =
    text.trim().length > 0 && !saving && text.trim() !== initialText;

  return (
    <BottomSheet
      visible={visible}
      onClose={onCancel}
      title={editing ? 'Cambiar arreglo' : 'Añadir arreglo'}
    >
      <View style={styles.container}>
        <Text style={[styles.hint, { color: theme.icon }]}>
          {editing ? (
            'Cambia el texto, o quítalo si ya no va.'
          ) : (
            <>
              Se insertará una línea de arreglo{' '}
              <Text style={styles.mono}>{'{arr: …}'}</Text> encima de:
            </>
          )}
        </Text>
        {previewLine ? (
          <View
            style={[
              styles.previewBox,
              { backgroundColor: themeColors(isDark).background },
            ]}
          >
            <Text
              style={[styles.previewText, { color: theme.text }]}
              numberOfLines={2}
            >
              {previewLine}
            </Text>
          </View>
        ) : null}

        <AppTextField
          ref={inputRef}
          accentWhenFilled
          accentColor="#E15C62"
          style={styles.input}
          placeholder="Ej: Intro: solo guitarra (x2)"
          value={text}
          onChangeText={setText}
          multiline
          editable={!saving}
          onSubmitEditing={() => canSave && onSave(text)}
          returnKeyType="done"
          blurOnSubmit
        />

        {error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <Text style={[styles.note, { color: theme.icon }]}>
            Se ve ya en este móvil y va al cantoral, para todos.
          </Text>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.btn, styles.cancelBtn, { borderColor: theme.icon }]}
            onPress={onCancel}
            disabled={saving}
            activeOpacity={0.8}
          >
            <Text style={[styles.cancelText, { color: theme.text }]}>
              Cancelar
            </Text>
          </TouchableOpacity>
          <AppPrimaryButton
            label={saving ? 'Guardando…' : editing ? 'Guardar' : 'Añadir'}
            icon="check"
            onPress={() => onSave(text)}
            disabled={!canSave}
            loading={saving}
            style={styles.btn}
          />
        </View>
        {editing && onRemove ? (
          <TouchableOpacity
            style={styles.remove}
            onPress={onRemove}
            disabled={saving}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.removeText,
                {
                  color: isDark
                    ? ChordProColors.dark.error
                    : ChordProColors.light.error,
                },
              ]}
            >
              Quitar este arreglo
            </Text>
          </TouchableOpacity>
        ) : null}
        {!editing && onReport ? (
          <TouchableOpacity
            style={styles.remove}
            onPress={onReport}
            disabled={saving}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.removeText, { color: theme.icon }]}>
              Avisar de un fallo en esta línea
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
  },
  hint: {
    ...typography.subhead,
    lineHeight: 20,
    marginBottom: 8,
  },
  mono: {
    // 'Courier' solo existe en iOS: en Android caía a Roboto proporcional y la
    // vista previa no se parecía a la hoja.
    fontFamily: getNativeFontFamily('monospace'),
    fontWeight: '600',
  },
  previewBox: {
    borderRadius: radii.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  previewText: {
    ...typography.subhead,
    fontStyle: 'italic',
  },
  input: {
    minHeight: 52,
  },
  note: {
    ...typography.footnote,
    marginTop: 8,
    lineHeight: 16,
  },
  error: {
    ...typography.caption,
    marginTop: 8,
    color: '#C62828',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: radii.sm,
  },
  cancelBtn: {
    borderWidth: 1,
  },
  cancelText: {
    ...typography.button,
    fontWeight: '600',
  },
  remove: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 8,
  },
  removeText: {
    ...typography.button,
    fontWeight: '600',
  },
});
