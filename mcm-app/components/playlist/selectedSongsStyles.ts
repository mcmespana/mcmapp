/**
 * Estilos de `app/screens/SelectedSongsScreen.tsx`.
 *
 * Extraídos tal cual (sin tocar ni un valor): eran 250 líneas de las 2.039 de la
 * pantalla, que es la más tocada del repo. Mismo patrón que
 * `components/grupos/gruposStyles.ts` y `components/evaluation/wizardStyles.ts`.
 *
 * Depende del esquema de color y del layout responsive, así que sigue siendo una
 * factoría y la pantalla la memoiza.
 */
import { Platform, StyleSheet } from 'react-native';
import colors, { Colors, KeyPillColors, themeColors } from '@/constants/colors';
import { radii } from '@/constants/uiStyles';
import typography from '@/constants/typography';

export const createStyles = (
  scheme: 'light' | 'dark' | null,
  isWide: boolean = false,
  maxWidth: number = 9999,
) => {
  const isDark = scheme === 'dark';
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      marginRight: 4,
    },
    headerIconBtn: {
      width: 36,
      height: 36,
      borderRadius: radii.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 4,
      gap: 8,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 20,
      paddingVertical: 4,
    },
    statusText: {
      flex: 1,
      marginTop: 0,
    },
    statusAction: {
      marginTop: 0,
      textDecorationLine: 'underline',
    },
    viewToggleRow: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 4,
    },
    selectionCount: {
      flexShrink: 1,
      ...typography.caption,
      fontWeight: '700',
      color: themeColors(isDark).textSecondary,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    subInfo: {
      ...typography.footnote,
      color: themeColors(isDark).link,
      marginTop: 3,
      fontWeight: '600',
    },
    /** Mismo sitio, color de aviso: hay cambios que no están subidos. */
    subInfoDirty: {
      color: isDark ? '#F0B429' : '#B26B00',
    },
    clearBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 5,
      paddingHorizontal: 8,
      borderRadius: radii.sm,
      backgroundColor: isDark ? '#2C2C2E' : '#EFEFF4',
    },
    clearBtnText: {
      ...typography.footnote,
      fontWeight: '700',
      color: '#8E8E93',
    },
    viewToggle: {
      flexDirection: 'row',
      backgroundColor: isDark ? '#2C2C2E' : '#E5E5EA',
      borderRadius: radii.sm,
      padding: 2,
    },
    viewToggleBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 7,
      paddingHorizontal: 10,
      borderRadius: radii.sm,
    },
    viewToggleBtnActive: {
      backgroundColor: isDark ? KeyPillColors.bgDark : '#FFFFFF',
      ...Platform.select({
        web: { boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
        default: {
          shadowColor: '#000',
          shadowOpacity: 0.1,
          shadowOffset: { width: 0, height: 1 },
          shadowRadius: 2,
          elevation: 1,
        },
      }),
    },
    viewToggleText: {
      ...typography.footnote,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
    },
    viewToggleTextActive: {
      color: themeColors(isDark).link,
      fontWeight: '700',
    },
    // `paddingBottom` lo pone la pantalla (`useTabBarPaddingBottom`): el
    // hueco de la barra de pestañas flotante depende del safe-area.
    listContentContainer: {
      ...(isWide ? { maxWidth, width: '100%', alignSelf: 'center' } : null),
    },
    categoryContainer: {
      marginTop: 12,
      marginHorizontal: 16,
      backgroundColor: themeColors(isDark).background,
      borderRadius: radii.lg,
      overflow: 'hidden',
      ...Platform.select({
        web: {
          boxShadow: isDark
            ? '0 1px 3px rgba(0,0,0,0.4)'
            : '0 1px 3px rgba(0,0,0,0.06)',
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDark ? 0.25 : 0.04,
          shadowRadius: 3,
          elevation: 1,
        },
      }),
    },
    categoryTitle: {
      ...typography.subhead,
      fontWeight: '700',
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: isDark ? Colors.dark.card : '#F2F2F7',
      color: themeColors(isDark).textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    emptyContainer: {
      flex: 1,
      padding: 20,
      backgroundColor: themeColors(isDark).backgroundSunken,
      // Todo arriba, junto: con el mensaje centrado en el hueco y los botones
      // al fondo quedaba media pantalla vacía y el último botón bajo la barra.
      justifyContent: 'flex-start',
      gap: 28,
      ...(isWide ? { maxWidth, width: '100%', alignSelf: 'center' } : null),
    },
    emptyScroll: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    // Dentro del ScrollView: crece hasta llenar (no `flex: 1`, que no deja
    // hacer scroll con letra grande) y reparte arriba y abajo como antes.
    emptyScrollContent: {
      flex: undefined,
      flexGrow: 1,
    },
    emptySunday: { marginTop: 10 },
    // El contenedor ya pone 20 de margen: el banner no suma el suyo.
    emptyChoirBanner: { marginHorizontal: 0, marginTop: 0 },
    emptyContent: {
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingTop: 12,
    },
    emptyIconContainer: {
      width: 76,
      height: 76,
      borderRadius: radii.full,
      backgroundColor: themeColors(isDark).background,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
      ...Platform.select({
        web: {
          boxShadow: isDark
            ? '0 2px 8px rgba(0,0,0,0.3)'
            : '0 2px 8px rgba(0,0,0,0.06)',
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.25 : 0.06,
          shadowRadius: 8,
          elevation: 2,
        },
      }),
    },
    emptyTitle: {
      ...typography.h3,
      color: themeColors(isDark).text,
      marginBottom: 8,
      textAlign: 'center',
    },
    emptyDescription: {
      ...typography.body,
      color: themeColors(isDark).textSecondary,
      textAlign: 'center',
      lineHeight: 22,
    },
    importButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      borderRadius: radii.lg,
      backgroundColor: isDark ? KeyPillColors.bgDark : '#E8F0FE',
      gap: 8,
    },
    importButtonText: {
      ...typography.body,
      fontWeight: '600',
      color: themeColors(isDark).link,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: themeColors(isDark).background,
      borderRadius: radii.xl,
      padding: 22,
      ...Platform.select({
        web: { boxShadow: '0 12px 40px rgba(0,0,0,0.25)' },
        default: {
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 8 },
          elevation: 12,
        },
      }),
    },
    modalTitle: {
      fontSize: 19,
      fontWeight: '700',
      color: themeColors(isDark).text,
      letterSpacing: -0.3,
      marginBottom: 6,
    },
    modalDescription: {
      ...typography.subhead,
      color: themeColors(isDark).textSecondary,
      marginBottom: 14,
    },
    modalInput: {
      marginBottom: 8,
    },
    modalNote: {
      ...typography.footnote,
      color: themeColors(isDark).textMuted,
      marginBottom: 18,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: 10,
      justifyContent: 'flex-end',
    },
    modalBtn: {
      paddingVertical: 11,
      paddingHorizontal: 18,
      borderRadius: radii.md,
      minWidth: 100,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBtnSecondary: {
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F2F2F7',
    },
    modalBtnSecondaryText: {
      ...typography.button,
      fontWeight: '600',
      color: themeColors(isDark).text,
    },
    modalBtnPrimary: {
      backgroundColor: colors.primary,
    },
    modalBtnPrimaryText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    modalBtnDisabled: {
      opacity: 0.45,
    },
  });
};

export type SelectedSongsStyles = ReturnType<typeof createStyles>;
