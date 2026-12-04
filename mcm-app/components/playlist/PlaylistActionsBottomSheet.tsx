import { radii } from '@/constants/uiStyles';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useColorScheme } from '@/hooks/useColorScheme';
import BottomSheet, { SheetScrollView } from '@/components/BottomSheet';
import { KeyPillColors, SwipeColors, themeColors } from '@/constants/colors';
import typography from '@/constants/typography';

export interface PlaylistAction {
  id: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  description?: string;
  onPress: () => void;
  variant?: 'normal' | 'danger';
  disabled?: boolean;
}

export interface PlaylistActionSection {
  /** Cabecera de la sección. Sin título = solo separador (p.ej. zona peligro). */
  title?: string;
  actions: PlaylistAction[];
  /**
   * Trastienda: códigos sueltos, archivos, gestión de la copia en la nube. Se
   * esconde tras «Más opciones» cuando el menú es largo, para que lo de todas
   * las semanas (coro y compartir) quepa en la hoja sin hacer scroll.
   */
  secondary?: boolean;
}

/**
 * Con menos acciones que esto todo se ve de golpe: esconder dos opciones tras
 * un «Más opciones» sería un toque de más para nada.
 */
const COLLAPSE_FROM = 9;

interface Props {
  visible: boolean;
  sections: PlaylistActionSection[];
  onClose: () => void;
  title?: string;
}

const PlaylistActionsBottomSheet: React.FC<Props> = ({
  visible,
  sections,
  onClose,
  title = 'Acciones',
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const maxListHeight = Dimensions.get('window').height * 0.6;

  // Store the action to fire once the sheet is fully dismissed.
  // Using a ref (not state) avoids a re-render between press and close.
  const pendingActionRef = useRef<PlaylistAction | null>(null);

  // La trastienda se pliega de nuevo cada vez que se abre la hoja.
  const [expanded, setExpanded] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  if (wasVisible !== visible) {
    setWasVisible(visible);
    if (visible) setExpanded(false);
  }

  const nonEmpty = sections.filter((s) => s.actions.length > 0);
  const total = nonEmpty.reduce((n, s) => n + s.actions.length, 0);
  const hidden = nonEmpty.filter((s) => s.secondary);
  const collapsible = total >= COLLAPSE_FROM && hidden.length > 0;
  const shown =
    collapsible && !expanded ? nonEmpty.filter((s) => !s.secondary) : nonEmpty;
  const hiddenSummary = hidden
    .map((s) => s.title)
    .filter(Boolean)
    .join(' · ');

  const handleCloseComplete = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.onPress();
  }, []);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      onCloseComplete={handleCloseComplete}
    >
      <SheetScrollView
        style={[styles.list, { maxHeight: maxListHeight }]}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {shown.map((section, sIdx) => (
          <React.Fragment key={section.title ?? `section-${sIdx}`}>
            {sIdx > 0 ? <View style={styles.separator} /> : null}
            {section.title ? (
              <Text style={styles.sectionTitle}>{section.title}</Text>
            ) : null}
            {section.actions.map((a) => (
              <TouchableOpacity
                key={a.id}
                style={[styles.item, a.disabled && styles.itemDisabled]}
                onPress={() => {
                  if (a.disabled) return;
                  // Store the action so handleCloseComplete fires it after
                  // the sheet Modal is fully dismissed. iOS cannot present a
                  // second Modal while the first one is still mounted.
                  pendingActionRef.current = a;
                  onClose();
                }}
                disabled={a.disabled}
              >
                <View
                  style={[
                    styles.iconWrap,
                    a.variant === 'danger' && styles.iconWrapDanger,
                  ]}
                >
                  <MaterialIcons
                    name={a.icon}
                    size={22}
                    color={
                      a.variant === 'danger'
                        ? SwipeColors.remove
                        : themeColors(isDark).link
                    }
                  />
                </View>
                <View style={styles.itemText}>
                  <Text
                    style={[
                      styles.itemLabel,
                      a.variant === 'danger' && styles.itemLabelDanger,
                    ]}
                  >
                    {a.label}
                  </Text>
                  {a.description ? (
                    <Text style={styles.itemDescription}>{a.description}</Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            ))}
          </React.Fragment>
        ))}
        {collapsible && !expanded ? (
          <>
            <View style={styles.separator} />
            <TouchableOpacity
              style={styles.item}
              onPress={() => setExpanded(true)}
              accessibilityRole="button"
              accessibilityLabel="Más opciones"
              accessibilityHint={hiddenSummary}
            >
              <View style={styles.iconWrap}>
                <MaterialIcons
                  name="more-horiz"
                  size={22}
                  color={themeColors(isDark).link}
                />
              </View>
              <View style={styles.itemText}>
                <Text style={styles.itemLabel}>Más opciones</Text>
                {hiddenSummary ? (
                  <Text style={styles.itemDescription}>{hiddenSummary}</Text>
                ) : null}
              </View>
              <MaterialIcons
                name="expand-more"
                size={22}
                color={themeColors(isDark).textMuted}
              />
            </TouchableOpacity>
          </>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
  );
};

const createStyles = (isDark: boolean) =>
  StyleSheet.create({
    list: {},
    listContent: {
      paddingBottom: 8,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: radii.md,
      gap: 14,
    },
    itemDisabled: {
      opacity: 0.4,
    },
    iconWrap: {
      width: 38,
      height: 38,
      borderRadius: radii.pillFull,
      backgroundColor: isDark ? KeyPillColors.bgDark : KeyPillColors.bgLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconWrapDanger: {
      backgroundColor: isDark ? '#3A1517' : '#FFE5E4',
    },
    itemText: {
      flex: 1,
    },
    itemLabel: {
      ...typography.button,
      fontWeight: '600',
      color: themeColors(isDark).text,
    },
    itemLabelDanger: {
      color: SwipeColors.remove,
    },
    itemDescription: {
      ...typography.caption,
      color: themeColors(isDark).textSecondary,
      marginTop: 2,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
      marginVertical: 6,
      marginHorizontal: 20,
    },
    sectionTitle: {
      ...typography.micro,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      color: themeColors(isDark).textSecondary,
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 4,
    },
  });

export default PlaylistActionsBottomSheet;
