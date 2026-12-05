/**
 * Banner del coro en vivo: está en la letra y en «Tu selección» mientras
 * diriges o sigues a alguien.
 *
 * Rehecho en diciembre de 2026 para que sea discreto: va justo debajo de la
 * cabecera, donde ya hay atrás, pantalla completa y añadir, y antes sumaba un
 * bloque azul macizo con cuatro botones. Ahora dice solo lo que importa
 * —quién dirige, qué coro, en qué tono— con el punto de «en directo», y
 * deja dos acciones:
 *   - «Mi tono» / «Sincronizar» (solo quien sigue, con canción puesta);
 *   - salir (quien dirige lo confirma: cierra el coro para todos).
 *
 * El QR y compartir ya no están aquí: entrar en el coro en vivo es darle a tu
 * coro (cabecera del cantoral u hoja del coro) y, si alguien dirige, seguirle.
 * Siguen en el menú ⋯ de «Tu selección» para quien no tiene coro.
 */
import React, { useMemo } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import GlassSurface from '@/components/ui/GlassSurface';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { transposeLabel } from '@/utils/transposeKey';
import { isValidCode } from '@/utils/playlistCodes';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { hexAlpha } from '@/utils/colorUtils';
import { liveDotColor, themeColors } from '@/constants/colors';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii, shadows } from '@/constants/uiStyles';

interface Props {
  /** Si true, el banner se muestra en posición fija arriba (no en flujo). */
  floating?: boolean;
  /**
   * Margen superior cuando es floating: el alto de la cabecera (que ya
   * incluye la barra de estado). Con 0 el banner se pinta ENCIMA de la hora y
   * la batería.
   */
  topOffset?: number;
  /** Para quien tenga que dejarle hueco (p. ej. la letra bajo él). */
  onHeightChange?: (height: number) => void;
  style?: StyleProp<ViewStyle>;
}

/** Margen de arriba del banner (`marginTop`) + aire por debajo. */
export const CHOIR_BANNER_SPACING = spacing.sm * 2;

/** Nombre a enseñar: el del coro, o el código de una sesión suelta. */
export function choirBannerName(
  choirName: string | undefined,
  code: string,
): string {
  if (choirName?.trim()) return choirName.trim();
  return isValidCode(code) ? `Código ${code}` : 'Coro en vivo';
}

const ChoirSessionBanner: React.FC<Props> = ({
  floating,
  topOffset = 0,
  onHeightChange,
  style,
}) => {
  const {
    mode,
    code,
    session,
    overrideTranspose,
    setOverrideTranspose,
    leave,
  } = useChoirSession();
  const isDark = useColorScheme() === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  if (mode === 'off' || !code) return null;

  const theme = themeColors(isDark);
  const leading = mode === 'master';
  const leaderName = session?.master?.name?.trim();
  const masterTranspose = session?.current?.transpose ?? 0;
  const isOverriding = overrideTranspose !== null;
  const effectiveTranspose = isOverriding
    ? overrideTranspose!
    : masterTranspose;

  const title = leading
    ? 'Dirigiendo'
    : leaderName
      ? `Siguiendo a ${leaderName}`
      : 'Siguiendo al coro';
  const tone = session?.current
    ? `${isOverriding ? 'Tu tono' : 'Tono'} ${
        effectiveTranspose === 0
          ? 'original'
          : `${transposeLabel(effectiveTranspose)} st`
      }`
    : leading
      ? 'Abre una canción para empezar'
      : 'Esperando la primera canción';
  const detail = `${choirBannerName(session?.choirName, code)} · ${tone}`;

  const handleLeave = async () => {
    h.tap();
    if (leading) {
      const ok = await confirmAsync({
        title: '¿Cerrar el coro en vivo?',
        message: 'Quienes te siguen dejarán de ver tus canciones.',
        confirmLabel: 'Cerrar',
        destructive: true,
      });
      if (!ok) return;
    }
    void leave();
  };

  return (
    <View
      testID="choir-session-banner"
      onLayout={
        onHeightChange
          ? (e) => onHeightChange(e.nativeEvent.layout.height)
          : undefined
      }
      style={[
        styles.banner,
        floating
          ? {
              position: 'absolute',
              top: topOffset,
              left: 0,
              right: 0,
              zIndex: 50,
            }
          : undefined,
        style,
      ]}
      accessibilityRole="summary"
      accessibilityLabel={`En directo. ${title}. ${detail}`}
    >
      {Platform.OS === 'ios' ? (
        <GlassSurface variant="regular" style={styles.glass} />
      ) : null}

      <View style={styles.dot} />
      <View style={styles.textBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>

      {!leading && session?.current ? (
        <PressableFeedback
          style={styles.toneChip}
          onPress={() => {
            h.tap();
            setOverrideTranspose(isOverriding ? null : masterTranspose);
          }}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel={
            isOverriding
              ? 'Volver al tono de quien dirige'
              : 'Usar mi propio tono'
          }
        >
          <Text style={styles.toneChipText}>
            {isOverriding ? 'Sincronizar' : 'Mi tono'}
          </Text>
        </PressableFeedback>
      ) : null}

      <PressableFeedback
        style={styles.close}
        onPress={handleLeave}
        hitSlop={spacing.sm}
        accessibilityRole="button"
        accessibilityLabel={
          leading ? 'Cerrar el coro en vivo' : 'Dejar de seguir al coro'
        }
      >
        <MaterialIcons name="close" size={18} color={theme.textSecondary} />
      </PressableFeedback>
    </View>
  );
};

const createStyles = (isDark: boolean) => {
  const theme = themeColors(isDark);
  return StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginHorizontal: spacing.md,
      marginTop: spacing.sm,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      paddingVertical: spacing.xs,
      minHeight: 48,
      borderRadius: radii.lg,
      // En iOS el fondo es el cristal (como la cabecera, que está justo
      // encima); en Android y web, la superficie de tarjeta.
      backgroundColor: Platform.OS === 'ios' ? 'transparent' : theme.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.separator,
      ...shadows.card,
    },
    glass: { borderRadius: radii.lg },
    dot: {
      width: spacing.sm,
      height: spacing.sm,
      borderRadius: radii.pillFull,
      backgroundColor: liveDotColor(isDark),
    },
    textBlock: { flex: 1, minWidth: 0 },
    title: {
      ...typography.subhead,
      fontWeight: '600',
      color: theme.text,
    },
    detail: {
      ...typography.footnote,
      color: theme.textSecondary,
      marginTop: 1,
    },
    toneChip: {
      paddingVertical: spacing.xs + 2,
      paddingHorizontal: spacing.sm + 2,
      borderRadius: radii.sm,
      backgroundColor: hexAlpha(theme.link, '1A'),
    },
    toneChipText: {
      ...typography.footnote,
      fontWeight: '600',
      color: theme.link,
    },
    close: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
};

export default ChoirSessionBanner;
