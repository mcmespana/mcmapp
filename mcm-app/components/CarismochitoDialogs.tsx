import React, { useEffect } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import useAnimatedValue from '@/hooks/useAnimatedValue';
import { PressableFeedback } from 'heroui-native';
import { LinearGradient } from 'expo-linear-gradient';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import { h } from '@/utils/haptics';
import { CarismoColors } from '@/constants/colors';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

/* Verdes del modo (en línea con CarismochitoOverlay). */
const G = CarismoColors.light;
const G_LIGHT = CarismoColors.dark;
const G_GLOW = CarismoColors.glow;
const G_DARK = CarismoColors.deep;

/**
 * Tarjeta central con animación de entrada (escala + fade).
 *
 * Con el `Animated` de React Native, NO con Reanimated: esto vive dentro de un
 * `Modal` y ahí las animaciones de Reanimated no corren (lo sufrió la hoja
 * compartida antigua, `components/BottomSheet.tsx` antes de la 2.7.0). Como la tarjeta nace a opacidad 0, quedarse
 * sin animación no era "sale de golpe": era una tarjeta invisible.
 */
/** Media respiración del halo de la mascota en las tarjetas. */
const HALO_BREATH_MS = 1600;

function PopCard({
  children,
  halo: withHalo = true,
}: {
  children: React.ReactNode;
  /** Halo que respira detrás de la mascota (no hace falta sin mascota). */
  halo?: boolean;
}) {
  const enter = useAnimatedValue(0);
  const halo = useAnimatedValue(0);
  useEffect(() => {
    const native = Platform.OS !== 'web';
    // Sube desde abajo y se asienta con un rebote corto: es un momento de
    // celebración, no un diálogo de sistema.
    Animated.spring(enter, {
      toValue: 1,
      useNativeDriver: native,
      tension: 70,
      friction: 8,
    }).start();
    // Halo que respira detrás de la mascota mientras la tarjeta está abierta.
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, {
          toValue: 1,
          duration: HALO_BREATH_MS,
          useNativeDriver: native,
        }),
        Animated.timing(halo, {
          toValue: 0,
          duration: HALO_BREATH_MS,
          useNativeDriver: native,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [enter, halo]);

  const cardStyle = {
    opacity: enter.interpolate({
      inputRange: [0, 0.4, 1],
      outputRange: [0, 1, 1],
    }),
    transform: [
      {
        translateY: enter.interpolate({
          inputRange: [0, 1],
          outputRange: [36, 0],
        }),
      },
      {
        scale: enter.interpolate({
          inputRange: [0, 1],
          outputRange: [0.86, 1],
        }),
      },
    ],
  };
  const haloStyle = {
    opacity: halo.interpolate({
      inputRange: [0, 1],
      outputRange: [0.1, 0.24],
    }),
    transform: [
      {
        scale: halo.interpolate({
          inputRange: [0, 1],
          outputRange: [0.9, 1.12],
        }),
      },
    ],
  };

  return (
    <View style={styles.backdrop}>
      <Animated.View style={[styles.card, cardStyle]}>
        <LinearGradient
          colors={[CarismoColors.deepEdge, G_DARK]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {withHalo ? (
          <View pointerEvents="none" style={styles.haloWrap}>
            <Animated.View style={[styles.halo, haloStyle]} />
          </View>
        ) : null}
        {children}
      </Animated.View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Onboarding / explicación del modo                                          */
/* -------------------------------------------------------------------------- */

export function CarismochitoOnboarding({
  visible,
  onDismiss,
  onExit,
  huntEnabled = false,
  onChangeIcon,
  appIconOn = false,
}: {
  visible: boolean;
  onDismiss: () => void;
  /**
   * Botón "Salir del modo" para quien no puede (o no quiere) agitar el móvil,
   * p. ej. con el iPad sobre el atril. Sin esta prop no se muestra.
   */
  onExit?: () => void;
  /** Con la caza del Laboratorio Alpha encendida ya se pueden atrapar. */
  huntEnabled?: boolean;
  /** Cambiar la respuesta del icono de la app. Sin esta prop no se muestra. */
  onChangeIcon?: () => void;
  /** El icono de Carismochito está puesto ahora mismo. */
  appIconOn?: boolean;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <PopCard>
        <View style={styles.mascotWrap}>
          <CarismochitoMascot size={96} dance={2} />
        </View>

        <Text style={styles.title}>¡Has despertado a Carismochito!</Text>

        <Text style={styles.body}>
          Mientras el modo está activo, Carismochito andará escondido por la
          app. Échale un ojo: aparece y desaparece cuando menos lo esperas. 👀
        </Text>

        {/* Teaser de futuro, sin destripar — salvo con la caza encendida. */}
        <View style={styles.teaser}>
          {huntEnabled ? (
            <Text style={styles.teaserText}>
              ✨ Tócalo cuando se asome para{' '}
              <Text style={styles.teaserStrong}>atraparlo</Text>. Hay más de
              uno, y algunos cuesta verlos.
            </Text>
          ) : (
            <Text style={styles.teaserText}>
              ✨ Muy pronto podrás{' '}
              <Text style={styles.teaserStrong}>coleccionarlos</Text>… y se
              desvelará algo más. Mantente atento.
            </Text>
          )}
        </View>

        <Text style={styles.hint}>
          Para salir, agita el móvil con fuerza un par de veces.
        </Text>

        <Pressable
          onPress={() => {
            h.tap();
            onDismiss();
          }}
          accessibilityRole="button"
          accessibilityLabel="Entendido, cerrar la explicación"
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
          ]}
        >
          <Text style={styles.primaryBtnText}>¡Entendido!</Text>
        </Pressable>

        {onChangeIcon ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              onChangeIcon();
            }}
            accessibilityRole="button"
            accessibilityLabel={
              appIconOn
                ? 'Volver al icono normal de la app'
                : 'Poner el icono de Carismochito en la app'
            }
            style={styles.exitLink}
          >
            <Text style={styles.exitLinkText}>
              {appIconOn
                ? 'Volver al icono normal'
                : 'Poner el icono de Carismochito'}
            </Text>
          </PressableFeedback>
        ) : null}

        {onExit ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              onExit();
            }}
            accessibilityRole="button"
            accessibilityLabel="Salir del modo Carismochito"
            style={styles.exitLink}
          >
            <Text style={styles.exitLinkText}>Salir del modo</Text>
          </PressableFeedback>
        ) : null}
      </PopCard>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Confirmación de salida                                                      */
/* -------------------------------------------------------------------------- */

export function CarismochitoExitConfirm({
  visible,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <PopCard>
        <View style={styles.mascotWrap}>
          <CarismochitoMascot size={80} dance={1} />
        </View>

        <Text style={styles.title}>¿Salir del Modo Carismochito?</Text>
        <Text style={styles.body}>
          Volverás al modo normal. Podrás despertarlo otra vez cuando quieras
          agitando el móvil.
        </Text>

        <View style={styles.row}>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel="Seguir en el modo Carismochito"
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={styles.secondaryBtnText}>Seguir</Text>
          </Pressable>
          <Pressable
            onPress={onConfirm}
            accessibilityRole="button"
            accessibilityLabel="Salir del modo Carismochito"
            style={({ pressed }) => [
              styles.exitBtn,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
          >
            <Text style={styles.exitBtnText}>Salir</Text>
          </Pressable>
        </View>
      </PopCard>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* ¿Cambiar también el icono de la app?                                        */
/* -------------------------------------------------------------------------- */

const ICON_NORMAL = require('@/assets/images/icon-180.png');
const ICON_CARISMO = require('@/assets/app-icons/carismochito-180.png');

/**
 * El icono del launcher vive fuera de la app (y en iOS el sistema avisa con
 * una alerta al cambiarlo), así que nunca se cambia sin preguntar. Cerrar sin
 * elegir cuenta como «no».
 */
export function CarismochitoIconAsk({
  visible,
  currentlyOn,
  onChoose,
}: {
  visible: boolean;
  /** Ya lleva el icono de Carismochito (se pregunta para quitarlo). */
  currentlyOn: boolean;
  onChoose: (useCarismochitoIcon: boolean) => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => onChoose(currentlyOn)}
      statusBarTranslucent
    >
      <PopCard halo={false}>
        <View style={styles.iconRow}>
          <View style={styles.iconCell}>
            <Image
              source={ICON_NORMAL}
              style={[styles.appIcon, currentlyOn && styles.appIconDim]}
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.iconLabel}>Normal</Text>
          </View>
          <Text style={styles.iconArrow}>→</Text>
          <View style={styles.iconCell}>
            <Image
              source={ICON_CARISMO}
              style={[styles.appIcon, !currentlyOn && styles.appIconGlow]}
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.iconLabel}>Carismochito</Text>
          </View>
        </View>

        <Text style={styles.title}>
          {currentlyOn
            ? '¿Quitar el icono de Carismochito?'
            : '¿Cambiar también el icono de la app?'}
        </Text>
        <Text style={styles.body}>
          {currentlyOn
            ? 'La app volverá a su icono de siempre en la pantalla de inicio. El modo sigue activo.'
            : 'Carismochito puede ocupar el icono de la app en la pantalla de inicio mientras el modo esté activo. Al salir del modo, vuelve el de siempre.'}
        </Text>

        <PressableFeedback
          onPress={() => onChoose(!currentlyOn)}
          accessibilityRole="button"
          accessibilityLabel={
            currentlyOn ? 'Volver al icono normal' : 'Cambiar el icono'
          }
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>
            {currentlyOn ? 'Volver al normal' : 'Cambiar el icono'}
          </Text>
        </PressableFeedback>
        <PressableFeedback
          onPress={() => onChoose(currentlyOn)}
          accessibilityRole="button"
          accessibilityLabel={
            currentlyOn
              ? 'Dejar el icono de Carismochito'
              : 'Dejar el icono normal'
          }
          style={styles.exitLink}
        >
          <Text style={styles.exitLinkText}>
            {currentlyOn ? 'Dejarlo así' : 'Dejar el normal'}
          </Text>
        </PressableFeedback>
      </PopCard>
    </Modal>
  );
}

const styles = StyleSheet.create({
  haloWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    width: 150,
    height: 150,
    borderRadius: radii.pillFull,
    backgroundColor: G_GLOW,
    opacity: 0.3,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 18,
  },
  iconCell: {
    alignItems: 'center',
    gap: 6,
  },
  appIcon: {
    width: 64,
    height: 64,
    borderRadius: radii.md,
  },
  appIconDim: {
    opacity: 0.45,
  },
  appIconGlow: {
    ...Platform.select({
      ios: {
        shadowColor: G_GLOW,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: 12,
      },
      default: {},
    }),
  },
  iconLabel: {
    color: CarismoColors.onDeepMuted,
    ...typography.caption,
  },
  iconArrow: {
    color: G_LIGHT,
    ...typography.h3,
    marginBottom: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 6, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radii.full,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: G,
    ...Platform.select({
      ios: {
        shadowColor: G,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 24,
      },
      android: { elevation: 18 },
      default: {
        // @ts-ignore - web only
        boxShadow: `0px 10px 30px ${G}AA`,
      },
    }),
  },
  mascotWrap: {
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: CarismoColors.onDeep,
    fontSize: 21,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.3,
    marginBottom: 12,
    textShadowColor: G_GLOW,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
  body: {
    color: CarismoColors.onDeepSoft,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  teaser: {
    marginTop: 16,
    backgroundColor: 'rgba(90, 224, 138, 0.12)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(90, 224, 138, 0.3)',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  teaserText: {
    color: G_LIGHT,
    ...typography.subhead,
    lineHeight: 21,
    textAlign: 'center',
  },
  teaserStrong: {
    fontWeight: '900',
    color: CarismoColors.onDeep,
  },
  hint: {
    color: CarismoColors.onDeepMuted,
    ...typography.footnote,
    textAlign: 'center',
    marginTop: 16,
    opacity: 0.85,
  },
  primaryBtn: {
    marginTop: 22,
    backgroundColor: G_LIGHT,
    borderRadius: 26,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: G_DARK,
    fontWeight: '900',
    ...typography.body,
    letterSpacing: 0.5,
  },
  exitLink: {
    marginTop: 8,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitLinkText: {
    color: CarismoColors.onDeepMuted,
    ...typography.subhead,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 26,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: G,
  },
  secondaryBtnText: {
    color: G_LIGHT,
    fontWeight: '800',
    fontSize: 15,
  },
  exitBtn: {
    flex: 1,
    borderRadius: 26,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: G_LIGHT,
  },
  exitBtnText: {
    color: G_DARK,
    fontWeight: '900',
    fontSize: 15,
  },
});
