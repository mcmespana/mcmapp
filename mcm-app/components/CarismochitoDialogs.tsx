import React, { useEffect } from 'react';
import {
  Animated,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import useAnimatedValue from '@/hooks/useAnimatedValue';
import { PressableFeedback } from 'heroui-native';
import CarismochitoMascot from '@/components/CarismochitoMascot';
import {
  ComicPanel,
  ComicStar,
  INK,
  INK_W,
  PAPER,
  POW,
} from '@/components/CarismochitoComic';
import { h } from '@/utils/haptics';
import { CarismoColors } from '@/constants/colors';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';

/* Verde del modo: el de la propia mascota. */
const G = CarismoColors.light;

/**
 * Viñeta central de cómic: papel, contorno de tinta y sombra dura. Entra
 * cayendo torcida y se asienta casi recta, como una viñeta pegada a mano.
 *
 * Con el `Animated` de React Native, NO con Reanimated: esto vive dentro de un
 * `Modal` y ahí las animaciones de Reanimated no corren (lo sufrió la hoja
 * compartida antigua, `components/BottomSheet.tsx` antes de la 2.7.0). Como la
 * tarjeta nace a opacidad 0, quedarse sin animación no era "sale de golpe":
 * era una tarjeta invisible. Las piezas de `CarismochitoComic` que van dentro
 * son dibujos quietos, así que no les afecta.
 */
function PopCard({
  children,
  kicker,
}: {
  children: React.ReactNode;
  /** Cartela amarilla en la esquina, como el rótulo de una viñeta. */
  kicker?: string;
}) {
  const enter = useAnimatedValue(0);
  useEffect(() => {
    Animated.spring(enter, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      tension: 90,
      friction: 7,
    }).start();
  }, [enter]);

  const cardStyle = {
    opacity: enter.interpolate({
      inputRange: [0, 0.3, 1],
      outputRange: [0, 1, 1],
    }),
    transform: [
      {
        translateY: enter.interpolate({
          inputRange: [0, 1],
          outputRange: [-60, 0],
        }),
      },
      {
        rotate: enter.interpolate({
          inputRange: [0, 1],
          outputRange: ['-9deg', '-1.5deg'],
        }),
      },
      {
        scale: enter.interpolate({
          inputRange: [0, 1],
          outputRange: [1.12, 1],
        }),
      },
    ],
  };

  return (
    <View style={styles.backdrop}>
      <Animated.View style={[styles.cardWrap, cardStyle]}>
        <ComicPanel radius={radii.lg} shadow={7} innerStyle={styles.card}>
          {children}
        </ComicPanel>
        {kicker ? (
          <View style={styles.kicker} pointerEvents="none">
            <Text style={styles.kickerText}>{kicker}</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Botón de cómic: caja plana con tinta y sombra dura que se hunde al tocar. */
function ComicButton({
  label,
  onPress,
  accessibilityLabel,
  color = G,
  style,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
  style?: object;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.btnOuter, style]}
    >
      <ComicPanel
        color={color}
        radius={radii.sm}
        shadow={4}
        innerStyle={styles.btnInner}
      >
        <Text style={styles.btnText}>{label}</Text>
      </ComicPanel>
    </PressableFeedback>
  );
}

/** La mascota dentro de una estrella de golpe verde. */
function StarMascot({ size, dance }: { size: number; dance: 1 | 2 }) {
  return (
    <View style={styles.mascotWrap}>
      <ComicStar size={size * 1.55} fill={G} seed={dance * 3}>
        <CarismochitoMascot size={size} dance={dance} />
      </ComicStar>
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
      <PopCard kicker="¡Modo activado!">
        <StarMascot size={84} dance={2} />

        <Text style={styles.title}>¡Has despertado a Carismochito!</Text>

        <Text style={styles.body}>
          Mientras el modo está activo, Carismochito andará escondido por la
          app. Échale un ojo: aparece y desaparece cuando menos lo esperas.
        </Text>

        {/* Teaser de futuro, sin destripar — salvo con la caza encendida. */}
        <View style={styles.teaser}>
          {huntEnabled ? (
            <Text style={styles.teaserText}>
              Tócalo cuando se asome para{' '}
              <Text style={styles.teaserStrong}>atraparlo</Text>. Hay más de
              uno, y algunos cuesta verlos.
            </Text>
          ) : (
            <Text style={styles.teaserText}>
              Muy pronto podrás{' '}
              <Text style={styles.teaserStrong}>coleccionarlos</Text>… y se
              desvelará algo más. Mantente atento.
            </Text>
          )}
        </View>

        <Text style={styles.hint}>
          Para salir, agita el móvil con fuerza un par de veces.
        </Text>

        <ComicButton
          label="¡Entendido!"
          accessibilityLabel="Entendido, cerrar la explicación"
          onPress={() => {
            h.tap();
            onDismiss();
          }}
          style={styles.primarySpacing}
        />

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
      <PopCard kicker="¿Ya te vas?">
        <StarMascot size={70} dance={1} />

        <Text style={styles.title}>¿Salir del Modo Carismochito?</Text>
        <Text style={styles.body}>
          Volverás al modo normal. Podrás despertarlo otra vez cuando quieras
          agitando el móvil.
        </Text>

        <View style={styles.row}>
          <ComicButton
            label="Seguir"
            accessibilityLabel="Seguir en el modo Carismochito"
            color={PAPER}
            onPress={onCancel}
            style={styles.rowBtn}
          />
          <ComicButton
            label="Salir"
            accessibilityLabel="Salir del modo Carismochito"
            onPress={onConfirm}
            style={styles.rowBtn}
          />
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
      <PopCard kicker="Una cosa más">
        <View style={styles.iconRow}>
          <View style={styles.iconCell}>
            <View style={[styles.iconFrame, currentlyOn && styles.iconPicked]}>
              <Image
                source={ICON_NORMAL}
                style={styles.appIcon}
                accessibilityIgnoresInvertColors
              />
            </View>
            <Text style={styles.iconLabel}>Normal</Text>
          </View>
          <Text style={styles.iconArrow}>→</Text>
          <View style={styles.iconCell}>
            <View style={[styles.iconFrame, !currentlyOn && styles.iconPicked]}>
              <Image
                source={ICON_CARISMO}
                style={styles.appIcon}
                accessibilityIgnoresInvertColors
              />
            </View>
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

        <ComicButton
          label={currentlyOn ? 'Volver al normal' : 'Cambiar el icono'}
          accessibilityLabel={
            currentlyOn ? 'Volver al icono normal' : 'Cambiar el icono'
          }
          onPress={() => onChoose(!currentlyOn)}
          style={styles.primarySpacing}
        />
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
  backdrop: {
    flex: 1,
    // Tinta translúcida: el fondo se apaga sin cambiar de color.
    backgroundColor: 'rgba(21, 18, 14, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  cardWrap: {
    width: '100%',
    maxWidth: 380,
  },
  card: {
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 18,
  },
  kicker: {
    position: 'absolute',
    top: -14,
    left: 14,
    backgroundColor: POW,
    borderWidth: INK_W,
    borderColor: INK,
    borderRadius: radii.xs,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ rotate: '-4deg' }],
  },
  kickerText: {
    color: INK,
    ...typography.caption,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  mascotWrap: {
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    color: INK,
    ...typography.h2,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 10,
  },
  body: {
    color: INK,
    ...typography.subhead,
    lineHeight: 21,
    textAlign: 'center',
    opacity: 0.85,
  },
  teaser: {
    marginTop: 14,
    backgroundColor: CarismoColors.dark,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: INK,
    borderStyle: 'dashed',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  teaserText: {
    color: INK,
    ...typography.subhead,
    lineHeight: 20,
    textAlign: 'center',
  },
  teaserStrong: {
    fontWeight: '900',
  },
  hint: {
    color: INK,
    ...typography.footnote,
    textAlign: 'center',
    marginTop: 14,
    opacity: 0.65,
  },
  primarySpacing: {
    marginTop: 20,
  },
  btnOuter: {
    // Hueco para la sombra dura, que sale por la derecha y por abajo.
    marginRight: 4,
    marginBottom: 4,
  },
  btnInner: {
    minHeight: 50,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: INK,
    ...typography.body,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  exitLink: {
    marginTop: 4,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitLinkText: {
    color: INK,
    ...typography.subhead,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  rowBtn: {
    flex: 1,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginBottom: 16,
  },
  iconCell: {
    alignItems: 'center',
    gap: 6,
  },
  iconFrame: {
    borderRadius: radii.md,
    borderWidth: INK_W,
    borderColor: INK,
    overflow: 'hidden',
    opacity: 0.5,
  },
  iconPicked: {
    opacity: 1,
    transform: [{ rotate: '4deg' }, { scale: 1.08 }],
  },
  appIcon: {
    width: 60,
    height: 60,
  },
  iconLabel: {
    color: INK,
    ...typography.caption,
    fontWeight: '700',
  },
  iconArrow: {
    color: INK,
    ...typography.h3,
    marginBottom: 20,
  },
});
