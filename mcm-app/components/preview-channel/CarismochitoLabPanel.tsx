import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { router } from 'expo-router';

import CarismochitoMascot from '@/components/CarismochitoMascot';
import { useCarismochito } from '@/contexts/CarismochitoContext';
import { useCarismochitoHunt } from '@/contexts/CarismochitoHuntContext';
import { usePreviewChannel } from '@/contexts/PreviewChannelContext';
import { durations } from '@/constants/animations';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { summarizeCollection } from '@/utils/carismochitoCollection';
import { h } from '@/utils/haptics';

/** Tiempo para el segundo toque de «Empezar de cero». */
const RESET_ARM_MS = 4000;
/**
 * Contraseña fija para completar la colección (para probar, decisión del
 * usuario del 10/12/2026). No protege nada de valor: solo evita completarla
 * sin querer.
 */
const COMPLETE_PASSWORD = 'coco';

/**
 * Panel de la caza de Carismochitos en el Laboratorio Alpha: ver la colección,
 * hacerlo aparecer ya y empezar de cero. Solo se pinta cuando Carismochito está
 * disponible (`global.carismochito`, ver `utils/carismochitoGate.ts`); ya no
 * tiene interruptor propio ni se destapa con toques escondidos.
 */
export function CarismochitoLabPanel() {
  const { isActive } = useCarismochito();
  const { collection, resetCollection, completeCollection, summon } =
    useCarismochitoHunt();
  const { closeSecretMenu } = usePreviewChannel();
  const summary = summarizeCollection(collection);

  // Salir del laboratorio primero: el Modal tapa la navegación que hay debajo.
  const leaveAnd = useCallback(
    (action: () => void) => {
      closeSecretMenu();
      setTimeout(action, durations.slow);
    },
    [closeSecretMenu],
  );

  const openCollection = useCallback(() => {
    h.navigate();
    leaveAnd(() => router.push('/carismochito'));
  }, [leaveAnd]);

  const summonNow = useCallback(() => {
    h.tap();
    leaveAnd(summon);
  }, [leaveAnd, summon]);

  // Borrar pide un segundo toque en el mismo botón. Antes era un `Alert`,
  // que desde el `Modal` del laboratorio no llegaba a salir en el móvil y el
  // botón parecía no hacer nada.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), RESET_ARM_MS);
    return () => clearTimeout(t);
  }, [armed]);
  const onReset = useCallback(() => {
    if (!armed) {
      h.select();
      setArmed(true);
      return;
    }
    setArmed(false);
    h.remove();
    resetCollection();
  }, [armed, resetCollection]);

  // Completar la colección, para probar: con la contraseña del laboratorio.
  const [askPass, setAskPass] = useState(false);
  const [pass, setPass] = useState('');
  const onPass = useCallback(
    (text: string) => {
      setPass(text);
      if (text.trim().toLowerCase() !== COMPLETE_PASSWORD) return;
      h.formSuccess();
      completeCollection();
      setPass('');
      setAskPass(false);
    },
    [completeCollection],
  );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <CarismochitoMascot size={56} dance={1} />
        <View style={styles.headerText}>
          <Text style={styles.title}>Caza de Carismochitos</Text>
        </View>
      </View>

      <Text style={styles.body}>
        Con el modo Carismochito activo (agita el móvil 5 veces), se asoma más a
        menudo, con dibujos distintos, y se puede atrapar tocándolo. Cada uno
        cuenta para tu colección.
      </Text>

      <Text style={styles.stat}>
        {summary.found} de {summary.of} encontrados · {summary.total}{' '}
        {summary.total === 1 ? 'captura' : 'capturas'}
      </Text>

      <LabButton label="Ver mi colección" onPress={openCollection} />
      <LabButton
        label={
          isActive
            ? 'Que aparezca ya'
            : 'Que aparezca ya (activa antes el modo)'
        }
        onPress={summonNow}
        disabled={!isActive}
      />
      {askPass ? (
        <TextInput
          value={pass}
          onChangeText={onPass}
          placeholder="Contraseña"
          placeholderTextColor="rgba(255,255,255,0.5)"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          accessibilityLabel="Contraseña para completar la colección"
          style={styles.input}
        />
      ) : (
        <LabButton
          label="Completar la colección"
          onPress={() => setAskPass(true)}
          subtle
          disabled={summary.complete}
        />
      )}
      <LabButton
        label={
          armed ? '¿Seguro? Toca otra vez para borrarla' : 'Empezar de cero'
        }
        onPress={onReset}
        subtle={!armed}
        danger={armed}
        disabled={summary.total === 0}
      />
    </View>
  );
}

function LabButton({
  label,
  onPress,
  disabled,
  subtle,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  subtle?: boolean;
  danger?: boolean;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      isDisabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.button,
        subtle && styles.buttonSubtle,
        danger && styles.buttonDanger,
        disabled && styles.buttonDisabled,
      ]}
    >
      <PressableFeedback.Highlight />
      <Text style={styles.buttonText}>{label}</Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 460,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(6, 33, 15, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(157, 232, 107, 0.55)',
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: { flex: 1 },
  title: {
    ...typography.h3,
    color: '#fff',
  },
  body: {
    ...typography.subhead,
    color: 'rgba(255,255,255,0.9)',
  },
  stat: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: 'rgba(90, 224, 138, 0.9)',
    overflow: 'hidden',
  },
  buttonSubtle: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  buttonDanger: {
    backgroundColor: 'rgba(225, 92, 98, 0.95)',
  },
  input: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(157, 232, 107, 0.55)',
    color: '#fff',
    ...typography.body,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    ...typography.button,
    color: '#000',
    textAlign: 'center',
  },
});
