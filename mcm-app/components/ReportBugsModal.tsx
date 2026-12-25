import { logger } from '@/utils/logger';
import React, { useState } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import BottomSheet, { SheetScrollView } from './BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import AppTextField from '@/components/ui/AppTextField';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { MaterialIcons } from '@/components/ui/icons';
import { Colors, themeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { radii } from '@/constants/uiStyles';
import {
  FAULT_LABEL,
  lineFaultDescription,
  type LineFaultKind,
} from '@/utils/lineFault';
import { assertOnline, pushWithRetry } from '@/services/firebaseWrites';
import {
  getCategoryFromFirebaseCategory,
  cleanSongTitle,
} from '@/utils/songUtils';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useResolvedProfileConfig } from '@/hooks/useResolvedProfileConfig';
import typography from '@/constants/typography';

interface ReportBugsModalProps {
  visible: boolean;
  onClose: () => void;
  songTitle?: string;
  songFilename?: string;
  songAuthor?: string;
  songKey?: string;
  songCapo?: number;
  songInfo?: string;
  songContent?: string;
  firebaseCategory?: string;
  onSuccess?: () => void;
  /**
   * Desde una línea de la hoja (toque largo): su número en el ChordPro y su
   * letra. Se elige qué falla y el texto pasa a ser opcional.
   */
  line?: { index: number; text: string } | null;
}

export default function ReportBugsModal({
  visible,
  onClose,
  songTitle,
  songFilename,
  firebaseCategory,
  onSuccess,
  line = null,
}: ReportBugsModalProps) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const theme = Colors[scheme ?? 'light'];
  const { profile } = useUserProfile();
  const resolved = useResolvedProfileConfig();
  const [bugDescription, setBugDescription] = useState('');
  const [kind, setKind] = useState<LineFaultKind>('acorde');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async () => {
    if (!line && !bugDescription.trim()) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const category = firebaseCategory
        ? getCategoryFromFirebaseCategory(firebaseCategory)
        : 'catZotros';
      // Firebase no admite `. # $ [ ] /` en la ruta («Quien llega a probar...»):
      // el aviso no se mandaba y no decía nada. El título entero va dentro.
      const cleanTitle =
        cleanSongTitle(songTitle ?? '')
          .replace(/[.#$[\]/]/g, ' ')
          .trim() || 'Sin título';
      await assertOnline();
      await pushWithRetry(`songs/fallitos/${category}/${cleanTitle}`, {
        description: line
          ? lineFaultDescription(kind, line.text, bugDescription)
          : bugDescription.trim(),
        ...(line ? { line: line.index, lineText: line.text, kind } : {}),
        timestamp: Date.now(),
        songTitle: songTitle || 'Sin título',
        songFilename: songFilename || 'Sin archivo',
        platform: Platform.OS,
        status: 'pending',
        reportedAt: new Date().toISOString(),
        userName: profile.name || 'Anónimo',
        userProfileType: profile.profileType ?? 'sin-perfil',
        userDelegation: resolved.delegationLabel || 'Sin delegación',
      });
      setBugDescription('');
      setKind('acorde');
      onClose();
      if (onSuccess) onSuccess();
    } catch (error) {
      logger.error('Error submitting bug report:', error);
      setErrorMsg('No se pudo enviar. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setBugDescription('');
    setKind('acorde');
    setErrorMsg('');
    onClose();
  };

  const canSubmit =
    (!!line || bugDescription.trim().length > 0) && !isSubmitting;

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title="Reportar fallitos 🐛"
      paddingHorizontal={0}
    >
      <SheetScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {songTitle && (
          <View
            style={[
              styles.songBadge,
              { backgroundColor: themeColors(isDark).background },
            ]}
          >
            <MaterialIcons name="music-note" size={14} color={theme.icon} />
            <Text
              style={[styles.songBadgeText, { color: theme.icon }]}
              numberOfLines={1}
            >
              {songTitle}
            </Text>
          </View>
        )}

        {line ? (
          <>
            <Text style={[styles.lineQuote, { color: theme.text }]}>
              {line.text.trim() ? `«${line.text.trim()}»` : 'Línea sin letra'}
            </Text>
            <SegmentedControl<LineFaultKind>
              options={[
                { value: 'acorde', label: FAULT_LABEL.acorde, icon: 'piano' },
                { value: 'letra', label: FAULT_LABEL.letra, icon: 'notes' },
                {
                  value: 'otro',
                  label: FAULT_LABEL.otro,
                  icon: 'help-outline',
                },
              ]}
              value={kind}
              onChange={setKind}
              accessibilityLabel="Qué falla en esta línea"
              style={styles.kinds}
            />
          </>
        ) : null}

        <Text style={[styles.label, { color: theme.text }]}>
          {line ? 'Cuéntalo (si quieres)' : '¿Qué falla?'}
        </Text>
        <Text style={[styles.sublabel, { color: theme.icon }]}>
          {line
            ? 'P. ej. «es un Sol, no un Do» o «va en la sílaba de antes».'
            : 'Acordes incorrectos, letra con errores, formato roto...'}
        </Text>

        <AppTextField
          accentWhenFilled
          style={styles.textArea}
          accessibilityLabel="¿Qué falla?"
          value={bugDescription}
          onChangeText={setBugDescription}
          maxLength={500}
          multiline
          numberOfLines={5}
          returnKeyType="default"
          editable={!isSubmitting}
        />
        <Text style={[styles.charCount, { color: theme.icon }]}>
          {bugDescription.length}/500
        </Text>

        {errorMsg ? (
          <View style={styles.errorRow}>
            <MaterialIcons name="error-outline" size={15} color="#FF3B30" />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Botón principal */}
        <AppPrimaryButton
          label={isSubmitting ? 'Enviando...' : 'Enviar'}
          icon="bug-report"
          color="#FF3B30"
          onPress={handleSubmit}
          disabled={!canSubmit}
          loading={isSubmitting}
          style={styles.submitBtn}
        />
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
  songBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.md,
    marginBottom: 20,
  },
  songBadgeText: {
    ...typography.caption,
    fontStyle: 'italic',
    flex: 1,
  },
  lineQuote: {
    ...typography.body,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  kinds: {
    marginBottom: 20,
  },
  label: {
    ...typography.body,
    fontWeight: '700',
    marginBottom: 4,
  },
  sublabel: {
    ...typography.caption,
    marginBottom: 12,
    lineHeight: 18,
  },
  textArea: {
    minHeight: 120,
    lineHeight: 22,
  },
  charCount: {
    ...typography.micro,
    textAlign: 'right',
    marginTop: 6,
    marginBottom: 20,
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
    marginBottom: 4,
  },
});
