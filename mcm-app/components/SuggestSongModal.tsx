import { logger } from '@/utils/logger';
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
} from 'react-native';
import BottomSheet, { SheetScrollView } from './BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { Colors, themeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { assertOnline, pushWithRetry } from '@/services/firebaseWrites';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

interface SuggestSongModalProps {
  visible: boolean;
  onClose: () => void;
  availableCategories: string[];
  songsData: Record<string, { categoryTitle: string; songs: unknown[] }> | null;
  onSuccess: () => void;
}

export default function SuggestSongModal({
  visible,
  onClose,
  availableCategories,
  songsData,
  onSuccess,
}: SuggestSongModalProps) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const theme = Colors[scheme ?? 'light'];
  const { profile } = useUserProfile();
  const resolved = useResolvedProfileConfig();

  const [titulo, setTitulo] = useState('');
  const [artista, setArtista] = useState('');
  const [letra, setLetra] = useState('');
  const [pickedCategoria, setCategoria] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const sentRef = useRef(false);

  // Mientras el usuario no elija, vale la primera categoría disponible. Es un
  // valor por defecto DERIVADO: antes lo sembraba un efecto, que además volvía
  // a dispararse cada vez que cambiaba la lista de categorías.
  const categoria = pickedCategoria || (availableCategories[0] ?? '');

  const handleSubmit = async () => {
    if (!titulo.trim() || !artista.trim()) {
      setErrorMsg('El título y el artista son obligatorios');
      return;
    }
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const contenido = `{title: ${titulo}}\n{author: ${artista}}\n\n${letra}`;

      await assertOnline();
      await pushWithRetry('songs/solicitudes', {
        title: titulo,
        author: artista,
        category: categoria,
        content: contenido,
        status: 'pendiente',
        timestamp: Date.now(),
        platform: Platform.OS,
        requestedAt: new Date().toISOString(),
        userName: profile.name || 'Anónimo',
        userProfileType: profile.profileType ?? 'sin-perfil',
        userDelegation: resolved.delegationLabel || 'Sin delegación',
      });

      // Sin tocar `songs/updatedAt`: una solicitud no cambia el catálogo, y
      // moverlo obligaba a todos los móviles a re-bajar el cantoral entero.

      setTitulo('');
      setArtista('');
      setLetra('');
      setErrorMsg('');
      // El aviso, cuando la hoja ya se ha ido (en iOS no se veía debajo).
      sentRef.current = true;
      onClose();
    } catch (error) {
      logger.error('Error enviando sugerencia:', error);
      setErrorMsg('No se pudo enviar. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setTitulo('');
    setArtista('');
    setLetra('');
    setErrorMsg('');
    onClose();
  };

  const sortedCategories = [...availableCategories].sort((a, b) => {
    const titleA = songsData?.[a]?.categoryTitle ?? a;
    const titleB = songsData?.[b]?.categoryTitle ?? b;
    return titleA.localeCompare(titleB);
  });

  const canSubmit =
    titulo.trim().length > 0 && artista.trim().length > 0 && !isSubmitting;

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title="Sugerir canción"
      onCloseComplete={() => {
        if (!sentRef.current) return;
        sentRef.current = false;
        onSuccess();
      }}
      paddingHorizontal={0}
    >
      <SheetScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.content}
      >
        {/* Título */}
        <Text style={[styles.fieldLabel, { color: theme.text }]}>Título *</Text>
        <AppTextField
          accentWhenFilled
          placeholder="Nombre de la canción"
          value={titulo}
          onChangeText={(t) => {
            setTitulo(t);
            setErrorMsg('');
          }}
          maxLength={100}
          returnKeyType="next"
          editable={!isSubmitting}
        />

        {/* Artista */}
        <Text style={[styles.fieldLabel, { color: theme.text }]}>
          Artista *
        </Text>
        <AppTextField
          accentWhenFilled
          placeholder="Nombre del artista o banda"
          value={artista}
          onChangeText={(t) => {
            setArtista(t);
            setErrorMsg('');
          }}
          maxLength={100}
          returnKeyType="next"
          editable={!isSubmitting}
        />

        {/* Letra / información adicional */}
        <Text style={[styles.fieldLabel, { color: theme.text }]}>
          Información adicional
        </Text>
        <Text style={[styles.fieldSublabel, { color: theme.icon }]}>
          Letra, acordes o cualquier detalle útil
        </Text>
        <AppTextField
          accentWhenFilled
          placeholder="Opcional"
          value={letra}
          onChangeText={setLetra}
          maxLength={10000}
          multiline
          numberOfLines={4}
          editable={!isSubmitting}
        />
        <Text style={[styles.charCount, { color: theme.icon }]}>
          {letra.length}/10000
        </Text>

        {/* Categoría */}
        <Text style={[styles.fieldLabel, { color: theme.text }]}>
          Categoría
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScroll}
          contentContainerStyle={styles.categoryScrollContent}
        >
          {sortedCategories.map((cat) => {
            const isSelected = categoria === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: isSelected
                      ? isDark
                        ? '#1A3A6E'
                        : '#E8F0FE'
                      : themeColors(isDark).background,
                    borderColor: isSelected
                      ? '#4A90D9'
                      : themeColors(isDark).separator,
                  },
                ]}
                onPress={() => setCategoria(cat)}
                activeOpacity={0.7}
              >
                {isSelected && (
                  <MaterialIcons name="check" size={13} color="#4A90D9" />
                )}
                <Text
                  style={[
                    styles.categoryPillText,
                    { color: isSelected ? '#4A90D9' : theme.icon },
                    isSelected && { fontWeight: '600' },
                  ]}
                >
                  {songsData?.[cat]?.categoryTitle ?? cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Error */}
        {errorMsg ? (
          <View style={styles.errorRow}>
            <MaterialIcons name="error-outline" size={15} color="#FF3B30" />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Botón enviar */}
        <AppPrimaryButton
          label={isSubmitting ? 'Enviando...' : 'Enviar sugerencia'}
          icon="send"
          onPress={handleSubmit}
          disabled={!canSubmit}
          loading={isSubmitting}
          style={styles.submitBtn}
        />

        <Text style={[styles.disclaimer, { color: theme.icon }]}>
          Recibiremos tu sugerencia y, con algo de tiempo y suerte, la
          añadiremos al cantoral. ¡Gracias!
        </Text>
      </SheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 48,
  },
  fieldLabel: {
    ...typography.subhead,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 16,
  },
  fieldSublabel: {
    ...typography.footnote,
    marginBottom: 8,
    marginTop: -4,
  },
  charCount: {
    ...typography.micro,
    textAlign: 'right',
    marginTop: 6,
  },
  categoryScroll: {
    flexShrink: 0,
    marginTop: 4,
    marginBottom: 8,
  },
  categoryScrollContent: {
    gap: 8,
    paddingVertical: 4,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pillFull,
    borderWidth: 1.5,
  },
  categoryPillText: {
    ...typography.caption,
    fontWeight: '500',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 4,
  },
  errorText: {
    color: '#FF3B30',
    ...typography.caption,
    fontWeight: '500',
  },
  submitBtn: {
    marginTop: 20,
    marginBottom: 16,
  },
  disclaimer: {
    ...typography.footnote,
    lineHeight: 18,
    textAlign: 'center',
  },
});
