/**
 * Canción nueva: de dónde sale la letra. Una foto o un PDF (los lee la IA del
 * admin del cantoral), un texto pegado (lo convierte el mismo admin) o en blanco.
 */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { PressableFeedback } from 'heroui-native';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useToast } from '@/contexts/AppToastContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import {
  convertPastedText,
  fetchSongFromUrl,
  isSongUrl,
  readSongPhotos,
  type EditorStatus,
} from '@/services/songEditorService';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';

/** Lo que dura el aviso de error: que dé tiempo a leer el porqué. */
const ERROR_TOAST_MS = 7000;

/** Lado largo máximo de la foto que se manda: de sobra para leer una hoja. */
const PHOTO_MAX_SIDE = 2000;

/**
 * La foto, lista para mandarla: en el móvil se pasa SIEMPRE a JPEG y se
 * reduce. Las del iPhone llegan en HEIC, que el cantoral no sabe abrir, y una
 * foto entera pesa varios MB que hay que subir por el móvil.
 */
async function toUpload(a: ImagePicker.ImagePickerAsset, i: number) {
  const name = `foto-${i + 1}.jpg`;
  if (Platform.OS === 'web') {
    return {
      uri: a.uri,
      name: a.fileName ?? name,
      type: a.mimeType ?? 'image/jpeg',
      file: a.file as Blob | undefined,
    };
  }
  const long = Math.max(a.width || 0, a.height || 0);
  const resize =
    long > PHOTO_MAX_SIDE
      ? [
          {
            resize:
              (a.width || 0) >= (a.height || 0)
                ? { width: PHOTO_MAX_SIDE }
                : { height: PHOTO_MAX_SIDE },
          },
        ]
      : [];
  const out = await ImageManipulator.manipulateAsync(a.uri, resize, {
    compress: 0.8,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: out.uri, name, type: 'image/jpeg' };
}

const MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, Menlo, Consolas, monospace',
});

export default function NewSongStart({
  status,
  onReady,
}: {
  status: EditorStatus | null;
  onReady: (title: string, cho: string, category?: string) => void;
}) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [pasting, setPasting] = useState<false | 'text' | 'url'>(false);
  const [text, setText] = useState('');

  const fail = (e: unknown) => {
    logger.warn('song editor: foto/enlace', e);
    toast.show({
      variant: 'danger',
      label: e instanceof Error ? e.message : 'No ha salido bien',
      // Que dé tiempo a leer el porqué.
      duration: ERROR_TOAST_MS,
    });
  };

  const readFiles = async (
    files: Parameters<typeof readSongPhotos>[0],
    where: string,
  ) => {
    const song = (await readSongPhotos(files))[0];
    if (!song?.cho) throw new Error(`No he encontrado una canción en ${where}`);
    if (song.doubts?.length) {
      toast.show({ label: `Revisa: ${song.doubts.slice(0, 2).join('; ')}` });
    }
    onReady(song.title, song.cho, song.category);
  };

  const fromPhoto = async (camera: boolean) => {
    try {
      if (camera && Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
      }
      const opts: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.7,
        allowsMultipleSelection: !camera,
        selectionLimit: 4,
      };
      const res = camera
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets.length) return;
      setBusy('Leyendo la foto con la IA… (puede tardar un minuto)');
      await readFiles(
        await Promise.all(res.assets.map((a, i) => toUpload(a, i))),
        'la foto',
      );
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const fromPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
      });
      const a = res.canceled ? undefined : res.assets[0];
      if (!a) return;
      setBusy('Leyendo el PDF… Puede tardar unos minutos.');
      await readFiles(
        [{ uri: a.uri, name: a.name, type: 'application/pdf', file: a.file }],
        'el PDF',
      );
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const fromText = async () => {
    // Un enlace (doceacordes y compañía): lo trae el cantoral.
    if (isSongUrl(text)) {
      try {
        setBusy('Trayendo la canción…');
        const song = await fetchSongFromUrl(text.trim());
        if (!song.cho) throw new Error('No he encontrado la canción');
        onReady(song.title, song.cho, song.category);
      } catch (e) {
        fail(e);
      } finally {
        setBusy(null);
      }
      return;
    }
    try {
      setBusy('Convirtiendo…');
      const song = await convertPastedText(text);
      onReady(song.title, song.cho || text);
    } catch (e) {
      // Sin el cantoral a mano, el texto entra tal cual.
      logger.info('song editor: convert', (e as Error).message);
      onReady('', text);
    } finally {
      setBusy(null);
    }
  };

  if (busy) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.link} />
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          {busy}
        </Text>
      </View>
    );
  }

  if (pasting) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <TextInput
          value={text}
          onChangeText={setText}
          multiline={pasting !== 'url'}
          autoFocus
          autoCorrect={false}
          placeholder={
            pasting === 'url'
              ? 'https://doceacordes.es/cancion/972'
              : 'Pega aquí la letra (con los acordes encima o en ChordPro) o un enlace'
          }
          autoCapitalize={pasting === 'url' ? 'none' : 'sentences'}
          keyboardType={pasting === 'url' ? 'url' : 'default'}
          placeholderTextColor={theme.textMuted}
          style={[
            styles.textArea,
            { color: theme.text, backgroundColor: theme.backgroundSunken },
          ]}
        />
        <AppPrimaryButton
          label="Continuar"
          icon="arrow-forward"
          iconPosition="right"
          onPress={() => void fromText()}
          disabled={!text.trim()}
          color={theme.link}
        />
      </ScrollView>
    );
  }

  // Las fotos salen siempre: si no se pueden usar ahora, dice por qué.
  const photoBlock =
    status === null
      ? 'Sin conexión con el cantoral'
      : !status.ai
        ? 'El cantoral no tiene la IA activada'
        : null;
  const options = [
    ...(Platform.OS !== 'web'
      ? [
          {
            icon: 'photo-camera' as const,
            title: 'Hacer una foto',
            sub: photoBlock,
            disabled: !!photoBlock,
            onPress: () => void fromPhoto(true),
          },
        ]
      : []),
    {
      icon: 'photo-library' as const,
      title: Platform.OS === 'web' ? 'Subir fotos' : 'Elegir fotos',
      sub: photoBlock ?? 'Hasta cuatro páginas seguidas.',
      disabled: !!photoBlock,
      onPress: () => void fromPhoto(false),
    },
    {
      icon: 'picture-as-pdf' as const,
      title: 'Elegir un PDF',
      sub: photoBlock ?? 'Solo las páginas de la canción, hasta doce.',
      disabled: !!photoBlock,
      onPress: () => void fromPdf(),
    },
    {
      icon: 'content-paste' as const,
      title: 'Pegar el texto',
      sub: 'Con los acordes encima de la letra o en ChordPro.',
      onPress: () => setPasting('text'),
    },
    {
      icon: 'link' as const,
      title: 'Desde un enlace',
      sub: 'Doceacordes se convierte tal cual, sin IA.',
      onPress: () => setPasting('url'),
    },
    {
      icon: 'edit-note' as const,
      title: 'Empezar en blanco',
      onPress: () => onReady('', ''),
    },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      {status === null && (
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          Sin conexión con el cantoral: no se pueden leer fotos ni crear
          canciones ahora mismo.
        </Text>
      )}
      <View style={[styles.group, { backgroundColor: theme.backgroundSunken }]}>
        {options.map((o, i) => (
          <PressableFeedback
            key={o.title}
            onPress={() => {
              h.tap();
              o.onPress();
            }}
            isDisabled={'disabled' in o && !!o.disabled}
            style={[
              styles.option,
              'disabled' in o && o.disabled && styles.optionOff,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.separator,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: 'disabled' in o && !!o.disabled }}
          >
            <MaterialIcons name={o.icon} size={24} color={theme.link} />
            <View style={styles.flex}>
              <Text style={[styles.optionTitle, { color: theme.text }]}>
                {o.title}
              </Text>
              {'sub' in o && o.sub ? (
                <Text
                  style={[styles.optionSub, { color: theme.textSecondary }]}
                >
                  {o.sub}
                </Text>
              ) : null}
            </View>
            <MaterialIcons
              name="chevron-right"
              size={22}
              color={theme.textMuted}
            />
          </PressableFeedback>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  content: { padding: spacing.md, gap: spacing.md },
  hint: { ...typography.caption },
  textArea: {
    fontFamily: MONO,
    fontSize: 15,
    lineHeight: 24,
    minHeight: 320,
    padding: spacing.md,
    borderRadius: radii.md,
    textAlignVertical: 'top',
  },
  group: { borderRadius: radii.lg, overflow: 'hidden' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 64,
  },
  optionOff: { opacity: 0.45 },
  optionTitle: { ...typography.title },
  optionSub: { ...typography.caption, marginTop: 2 },
});
