/**
 * Banner persistente del modo Coro. Se muestra en SongDetailScreen
 * (y desde cualquier sitio donde lo añadamos). Indica:
 *   - el código activo,
 *   - el rol (maestro o esclavo),
 *   - el tono que está dictando el maestro (si hay canción actual),
 *   - botón "Usar mi tono" para que el esclavo se desincronice del tono,
 *   - botón "Salir" / "Cerrar sesión".
 */
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Share,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { MaterialIcons } from '@/components/ui/icons';
import { useToast } from '@/contexts/AppToastContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { transposeLabel } from '@/utils/transposeKey';
import ShareQrModal from '@/components/playlist/ShareQrModal';
import colors from '@/constants/colors';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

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
export const CHOIR_BANNER_SPACING = 12;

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
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const { toast } = useToast();
  const [showQr, setShowQr] = useState(false);

  if (mode === 'off' || !code) return null;

  const handleShare = () => {
    const url = `https://mcm.expo.app/coro?c=${code}`;
    const desktopLike =
      Platform.OS === 'web' ||
      Platform.OS === 'windows' ||
      Platform.OS === 'macos';
    if (desktopLike) {
      void Clipboard.setStringAsync(url);
      toast.show({ label: 'Enlace copiado' });
    } else {
      Share.share({ message: `Únete al coro con este enlace:\n${url}` }).catch(
        () => {},
      );
    }
  };

  const masterTranspose = session?.current?.transpose ?? 0;
  const isOverriding = overrideTranspose !== null;
  const effectiveTranspose = isOverriding
    ? overrideTranspose!
    : masterTranspose;

  return (
    <>
      <View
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
      >
        <View style={styles.left}>
          <View style={styles.icon}>
            <MaterialIcons
              name={mode === 'master' ? 'campaign' : 'headphones'}
              size={16}
              color="#fff"
            />
          </View>
          <View style={styles.textBlock}>
            <Text style={styles.role}>
              {mode === 'master' ? 'Líder de coro' : 'Coro'} · {code}
            </Text>
            <Text style={styles.detail}>
              {session?.current ? (
                <>
                  Tono:{' '}
                  {effectiveTranspose === 0
                    ? 'original'
                    : `${transposeLabel(effectiveTranspose)} st`}
                  {isOverriding ? ' (local)' : ''}
                </>
              ) : (
                <>Sin canción aún</>
              )}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          <TouchableOpacity
            style={styles.leaveBtn}
            onPress={() => setShowQr(true)}
            hitSlop={6}
            accessibilityLabel="Mostrar QR del coro"
          >
            <MaterialIcons name="qr-code-2" size={16} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.leaveBtn}
            onPress={handleShare}
            hitSlop={6}
            accessibilityLabel="Compartir enlace del coro"
          >
            <MaterialIcons name="share" size={16} color="#fff" />
          </TouchableOpacity>
          {mode === 'slave' && session?.current ? (
            isOverriding ? (
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => setOverrideTranspose(null)}
              >
                <MaterialIcons name="sync" size={16} color="#fff" />
                <Text style={styles.actionText}>Sincronizar</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => setOverrideTranspose(masterTranspose)}
              >
                <MaterialIcons name="tune" size={16} color="#fff" />
                <Text style={styles.actionText}>Mi tono</Text>
              </TouchableOpacity>
            )
          ) : null}
          <TouchableOpacity
            style={styles.leaveBtn}
            onPress={() => leave()}
            hitSlop={6}
            accessibilityLabel="Salir del coro"
          >
            <MaterialIcons name="close" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <ShareQrModal
        visible={showQr}
        title="QR del coro"
        url={`https://mcm.expo.app/coro?c=${code}`}
        code={code}
        onClose={() => setShowQr(false)}
      />
    </>
  );
};

const createStyles = (isDark: boolean) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.primary,
      borderRadius: radii.md,
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginHorizontal: 12,
      marginTop: 6,
      gap: 8,
      ...Platform.select({
        web: { boxShadow: '0 2px 10px rgba(37,56,131,0.35)' },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.18,
          shadowRadius: 6,
          elevation: 4,
        },
      }),
    },
    left: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    icon: {
      width: 28,
      height: 28,
      borderRadius: radii.lg,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    textBlock: {
      flex: 1,
    },
    role: {
      ...typography.caption,
      fontWeight: '700',
      color: '#fff',
      letterSpacing: 0.2,
    },
    detail: {
      ...typography.footnote,
      color: 'rgba(255,255,255,0.85)',
      marginTop: 1,
    },
    right: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    actionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderRadius: radii.sm,
      backgroundColor: 'rgba(255,255,255,0.18)',
    },
    actionText: {
      color: '#fff',
      ...typography.footnote,
      fontWeight: '700',
    },
    leaveBtn: {
      width: 28,
      height: 28,
      borderRadius: radii.lg,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

export default ChoirSessionBanner;
