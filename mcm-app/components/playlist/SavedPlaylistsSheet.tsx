/**
 * «Mis playlists»: guardar la lista que tienes puesta con un nombre y volver a
 * cualquiera de las guardadas. Guardar con el nombre de una que ya está la
 * actualiza (el botón lo dice). Abrir reemplaza «Tu selección», con deshacer.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import AppTextField from '@/components/ui/AppTextField';
import { MaterialIcons } from '@/components/ui/icons';
import { themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useToast } from '@/contexts/AppToastContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useSavedPlaylists } from '@/hooks/useSavedPlaylists';
import {
  deleteSavedPlaylist,
  savedPlaylistNamed,
  type SavedPlaylist,
} from '@/services/savedPlaylists';
import { h } from '@/utils/haptics';
import { formatRelativeDate } from '@/utils/playlistSync';

const songsLabel = (n: number) => `${n} ${n === 1 ? 'canción' : 'canciones'}`;

export default function SavedPlaylistsSheet({
  visible,
  songCount,
  suggestedName,
  onSave,
  onOpen,
  onClose,
}: {
  visible: boolean;
  /** Canciones de «Tu selección»: sin ninguna, no hay qué guardar. */
  songCount: number;
  /** Nombre que se propone si la lista no es una de las guardadas. */
  suggestedName: string;
  onSave: (name: string) => void;
  onOpen: (playlist: SavedPlaylist) => void;
  onClose: () => void;
}) {
  const theme = themeColors(useColorScheme() === 'dark');
  const { toast } = useToast();
  const { list, openId, loaded } = useSavedPlaylists();
  const [name, setName] = useState('');

  // El nombre se propone al ABRIR (ajuste durante el render, como en
  // `ArrangementInputModal`).
  const ready = visible && loaded;
  const [wasReady, setWasReady] = useState(false);
  if (ready !== wasReady) {
    setWasReady(ready);
    if (ready) {
      setName(list.find((p) => p.id === openId)?.name ?? suggestedName);
    }
  }

  const existing = savedPlaylistNamed(list, name);

  const remove = async (p: SavedPlaylist) => {
    h.remove();
    try {
      const undo = await deleteSavedPlaylist(p.id);
      toast.show({
        label: `«${p.name}» borrada`,
        actionLabel: 'Deshacer',
        onActionPress: ({ hide }) => {
          hide();
          void undo();
        },
      });
    } catch {
      toast.show({ variant: 'danger', label: 'No se ha podido borrar' });
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Mis playlists"
      paddingHorizontal={0}
    >
      <SheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {songCount > 0 ? (
          <View style={styles.save}>
            <AppTextField
              value={name}
              onChangeText={setName}
              accessibilityLabel="Nombre de la playlist"
              placeholder="Boda de Ana"
              maxLength={80}
              returnKeyType="done"
            />
            <AppPrimaryButton
              icon="bookmark-add"
              label={
                existing
                  ? `Actualizar «${existing.name}»`
                  : `Guardar esta lista (${songsLabel(songCount)})`
              }
              disabled={!name.trim()}
              onPress={() => onSave(name)}
            />
          </View>
        ) : null}

        {list.length === 0 ? (
          <Text style={[styles.empty, { color: theme.textSecondary }]}>
            {songCount > 0
              ? 'Aún no has guardado ninguna. Se quedan en este móvil.'
              : 'Aún no has guardado ninguna. Añade canciones a tu selección y guárdala aquí con un nombre.'}
          </Text>
        ) : (
          list.map((p) => (
            <View
              key={p.id}
              style={[styles.row, { backgroundColor: theme.background }]}
            >
              <PressableFeedback
                style={styles.open}
                onPress={() => onOpen(p)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir «${p.name}», ${songsLabel(p.songs.length)}`}
              >
                <PressableFeedback.Highlight />
                <Text
                  style={[styles.name, { color: theme.text }]}
                  numberOfLines={2}
                >
                  {p.name}
                </Text>
                <Text style={[styles.meta, { color: theme.textSecondary }]}>
                  {`${songsLabel(p.songs.length)}, ${formatRelativeDate(p.updatedAt)}`}
                </Text>
              </PressableFeedback>
              <TouchableOpacity
                style={styles.remove}
                onPress={() => void remove(p)}
                accessibilityRole="button"
                accessibilityLabel={`Borrar «${p.name}»`}
              >
                <MaterialIcons
                  name="delete-outline"
                  size={22}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>
            </View>
          ))
        )}
      </SheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  save: { gap: spacing.sm, marginBottom: spacing.sm },
  empty: { ...typography.subhead, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  open: {
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    overflow: 'hidden',
  },
  name: { ...typography.body, fontWeight: '600' },
  meta: { ...typography.footnote, marginTop: 2 },
  remove: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
