import { logger } from '@/utils/logger';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  SlideInLeft,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from 'expo-router/react-navigation';
import { MaterialIcons } from '@/components/ui/icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import colors, { Colors, themeColors } from '@/constants/colors';
import { readableOn } from '@/utils/colorUtils';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { useToast } from '@/contexts/AppToastContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';
import { h } from '@/utils/haptics';
import {
  cleanAnswers,
  isQuestionAnswered,
  visibleQuestions,
  type EvalAnswers,
  type EvalAnswerValue,
  type EvaluationConfig,
} from '@/constants/evaluation';
import WelcomePhase from '@/components/evaluation/WelcomePhase';
import QuestionInput from '@/components/evaluation/QuestionInput';
import SuccessPhase from '@/components/evaluation/SuccessPhase';
import { createWizardStyles } from '@/components/evaluation/wizardStyles';

/** Tope para comprobar en Firebase si ya se respondió (sin red no contesta). */
const CHECK_SUBMITTED_TIMEOUT_MS = 5000;

export type EvaluationAnswers = EvalAnswers;

interface EvaluationWizardProps {
  config: EvaluationConfig;
  /** Color de acento del evento (se usa para estrellas y detalles). */
  accentColor: string;
  /** Clave de AsyncStorage anti-duplicado (cache local rápida). */
  doneKey: string;
  onSubmit: (answers: EvaluationAnswers) => Promise<void>;
  /**
   * Comprueba en Firebase si este dispositivo ya envió la evaluación. Si
   * devuelve true, se bloquea el reenvío. Debe ser estable (useCallback).
   */
  checkSubmitted?: () => Promise<boolean>;
  /**
   * La pantalla vive dentro de un tab (evaluación del evento): la barra
   * flotante tapa el pie, así que el botón se sube lo que ocupa la barra. Las
   * pantallas de ruta raíz (app, encuestas) no llevan barra y no lo pasan.
   */
  underTabBar?: boolean;
}

/**
 * Evaluación tipo onboarding: una fase por pregunta, con barra de progreso,
 * transiciones animadas entre fases y una pantalla final de agradecimiento.
 * Las fases (bienvenida, input de pregunta, éxito) y los controles (botón,
 * escala) viven en `components/evaluation/`.
 */
export default function EvaluationWizard({
  config,
  accentColor,
  doneKey,
  onSubmit,
  checkSubmitted,
  underTabBar = false,
}: EvaluationWizardProps) {
  const navigation = useNavigation<any>();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const theme = Colors[scheme ?? 'light'];

  // Acento legible para botones/estructura: el tint del evento puede ser muy
  // claro (el amarillo del Vaticano, por ejemplo) e ilegible sobre blanco. Las
  // estrellas mantienen su color dorado clásico.
  //
  // Antes esto era `getBrightness(accentColor) > 170`, y cuando saltaba
  // **cambiaba el color del evento por el azul de marca**: el evento perdía su
  // identidad justo en su propia encuesta. `readableOn` conserva el tono y solo
  // mueve la luminosidad lo justo, así que el amarillo sigue siendo amarillo
  // (más oscuro) en vez de volverse azul. Y el umbral a ojo —uno de los que
  // quedaban, ver §A6-bis de PLAN_DISENO— desaparece.
  const accentReadable = readableOn(
    accentColor,
    themeColors(isDark).background,
  );
  const starColor = colors.yellow;

  // step: -1 = bienvenida; 0..total-1 = preguntas
  const [step, setStep] = useState(-1);
  const [dir, setDir] = useState<'forward' | 'back'>('forward');
  const [answers, setAnswers] = useState<EvaluationAnswers>({});
  // Solo las preguntas que tocan con lo contestado hasta ahora: las que llevan
  // `showIf` aparecen o no según la pregunta de la que dependen, que siempre
  // va antes, así que el paso actual nunca se desplaza al cambiar la lista.
  const questions = visibleQuestions(config.questions, answers);
  const total = questions.length;
  // Con rutas, el total real no se sabe hasta contestar la primera pregunta.
  const hasBranches = config.questions.some((q) => !!q.showIf);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [alreadyDone, setAlreadyDone] = useState<boolean | null>(null);

  // Comprobación anti-reenvío: primero la cache local (rápida) y, si no, se
  // consulta Firebase (por deviceId). Así una persona no puede volver a enviar
  // la evaluación aunque no haya iniciado sesión.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const local = (await AsyncStorage.getItem(doneKey)) === '1';
        if (local) {
          if (active) setAlreadyDone(true);
          return;
        }
        // Sin red, la consulta a Firebase puede no responder nunca y la
        // pantalla se quedaba en el spinner. Pasado el tope, se deja entrar:
        // el reenvío lo frena igual la marca local al enviar.
        const remote = checkSubmitted
          ? await Promise.race([
              checkSubmitted(),
              new Promise<boolean>((resolve) =>
                setTimeout(() => resolve(false), CHECK_SUBMITTED_TIMEOUT_MS),
              ),
            ])
          : false;
        if (remote) await AsyncStorage.setItem(doneKey, '1');
        if (active) setAlreadyDone(remote);
      } catch {
        if (active) setAlreadyDone(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [doneKey, checkSubmitted]);

  // Barra de progreso animada (0..1).
  const progress = useSharedValue(0);
  useEffect(() => {
    const value = step < 0 ? 0 : (step + 1) / total;
    progress.set(
      withTiming(value, {
        duration: 380,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [step, total, progress]);
  const progressStyle = useAnimatedStyle(() => ({
    width: `${progress.get() * 100}%`,
  }));

  const setAnswer = (id: string, value: EvalAnswerValue) =>
    setAnswers((prev) => ({ ...prev, [id]: value }));

  /**
   * Alterna una opción en una pregunta `multi` (respuesta = array). Respeta el
   * tope `maxSelect`: con el tope alcanzado no deja marcar otra.
   */
  const toggleMulti = (id: string, optionValue: string) => {
    const max = config.questions.find((q) => q.id === id)?.maxSelect;
    setAnswers((prev) => {
      const current = Array.isArray(prev[id]) ? (prev[id] as string[]) : [];
      if (current.includes(optionValue)) {
        return { ...prev, [id]: current.filter((v) => v !== optionValue) };
      }
      if (max && current.length >= max) return prev;
      return { ...prev, [id]: [...current, optionValue] };
    });
  };

  const goNext = () => {
    h.select();
    setDir('forward');
    setStep((s) => s + 1);
  };
  const goBack = () => {
    h.tap();
    setDir('back');
    setStep((s) => s - 1);
  };

  const exit = () => navigation.goBack();

  // Atrás del sistema en Android (botón o gesto) = el «Atrás» de la UI: una
  // pregunta atrás. Antes sacaba de la pantalla y se perdían las respuestas.
  // En la bienvenida y en el agradecimiento no hay paso anterior: ahí sale
  // como siempre. Mientras se envía, se ignora (no hay que dejar a medias el
  // envío ni cambiar de pregunta debajo de él).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (done || alreadyDone) return false;
      if (submitting) return true;
      if (step < 0) return false;
      h.tap();
      setDir('back');
      setStep((s) => s - 1);
      return true;
    });
    return () => sub.remove();
  }, [step, done, alreadyDone, submitting]);

  // Con el teclado abierto, el pie no necesita el hueco de la barra de gestos:
  // el teclado ya la tapa, y sumarlo deja el botón flotando muy por encima.
  const keyboardVisible = useKeyboardVisible();

  const finish = async () => {
    setSubmitting(true);
    try {
      const cleaned = cleanAnswers(config.questions, answers);
      await onSubmit(cleaned);
      await AsyncStorage.setItem(doneKey, '1');
      h.formSuccess();
      setDone(true);
    } catch (e) {
      logger.error('Error enviando evaluación', e);
      h.error();
      // Las respuestas siguen ahí: se puede volver a intentar.
      toast.show({
        variant: 'danger',
        label: 'No se ha podido enviar. Revisa la conexión.',
      });
      setSubmitting(false);
    }
  };

  // ── Validación de la fase actual ──
  const currentQ = step >= 0 ? questions[step] : null;
  const currentVal = currentQ ? answers[currentQ.id] : undefined;
  const currentAnswered = currentQ
    ? isQuestionAnswered(currentQ, currentVal)
    : false;
  const canContinue = !currentQ || currentQ.optional || currentAnswered;
  const isLast = step === total - 1;

  const Entering = dir === 'back' ? SlideInLeft : SlideInRight;
  const styles = createWizardStyles(isDark);

  // Mientras comprobamos si ya evaluó (cache local + Firebase) mostramos un
  // loader breve para no enseñar la bienvenida y saltar a "ya evaluado".
  if (!done && alreadyDone === null) {
    return (
      <View
        style={[
          styles.root,
          styles.loadingWrap,
          { backgroundColor: theme.background },
        ]}
      >
        <ActivityIndicator size="large" color={accentReadable} />
      </View>
    );
  }

  // ── Pantalla de agradecimiento (envío hecho o ya evaluado antes) ──
  // No hay opción de reenviar: una persona solo puede evaluar una vez.
  if (done || alreadyDone) {
    return (
      <SuccessPhase
        accent={accentReadable}
        theme={theme}
        insets={insets}
        justSubmitted={done}
        thanksTitle={config.thanksTitle}
        thanksBody={config.thanksBody}
        onDone={exit}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Top bar: progreso + cerrar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        {step >= 0 ? (
          <Pressable onPress={goBack} hitSlop={12} style={styles.backBtn}>
            <MaterialIcons
              name="arrow-back-ios"
              size={16}
              color={accentReadable}
            />
            <Text style={[styles.backLabel, { color: accentReadable }]}>
              Atrás
            </Text>
          </Pressable>
        ) : (
          <View style={{ width: 60 }} />
        )}

        <View style={styles.progressArea}>
          {step >= 0 && (
            <View style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  { backgroundColor: accentReadable },
                  progressStyle,
                ]}
              />
            </View>
          )}
        </View>

        <Pressable
          onPress={exit}
          hitSlop={12}
          style={styles.closeBtn}
          accessibilityLabel="Cerrar"
          accessibilityRole="button"
        >
          <MaterialIcons name="close" size={22} color={theme.icon} />
        </Pressable>
      </View>

      {/* El pie va DENTRO del KeyboardAvoidingView para que el botón suba con
          el teclado, y con `padding` en las dos plataformas: en Android
          `behavior` era `undefined` (no hacía nada) y, con la ventana en
          edge-to-edge, el sistema tampoco redimensiona — el teclado tapaba la
          respuesta y el botón. Sin `keyboardVerticalOffset`: la pantalla va
          sin header, así que el marco del KAV ya está en coordenadas de
          pantalla. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {step < 0 ? (
          <WelcomePhase
            title={config.title}
            intro={config.intro}
            total={hasBranches ? undefined : total}
            accent={accentReadable}
            theme={theme}
          />
        ) : (
          // Fase de pregunta
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.phaseScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              key={`q${step}`}
              entering={Entering.duration(340).easing(
                Easing.bezier(0.22, 1, 0.36, 1),
              )}
            >
              <Text style={[styles.stepCount, { color: accentReadable }]}>
                {step + 1} / {total}
                {currentQ!.section ? ` · ${currentQ!.section}` : ''}
              </Text>
              <Text style={[styles.question, { color: theme.text }]}>
                {currentQ!.label}
                {!currentQ!.optional ? (
                  <Text style={{ color: accentReadable }}> *</Text>
                ) : null}
              </Text>

              <QuestionInput
                question={currentQ!}
                value={currentVal}
                theme={theme}
                accent={accentReadable}
                isDark={isDark}
                starColor={starColor}
                onAnswer={setAnswer}
                onToggleMulti={toggleMulti}
              />
            </Animated.View>
          </ScrollView>
        )}

        {/* Footer: botón principal */}
        <View
          style={[
            styles.footer,
            {
              paddingBottom:
                (keyboardVisible
                  ? 0
                  : underTabBar
                    ? Math.max(tabBarClearance, insets.bottom)
                    : insets.bottom) + 14,
            },
          ]}
        >
          {step < 0 ? (
            <AppPrimaryButton
              label="Empezar"
              color={accentReadable}
              icon="arrow-forward"
              iconPosition="right"
              onPress={goNext}
              style={styles.footerButton}
            />
          ) : isLast ? (
            <AppPrimaryButton
              label={submitting ? 'Enviando…' : 'Enviar evaluación'}
              color={accentReadable}
              icon="send"
              disabled={!canContinue || submitting}
              loading={submitting}
              onPress={finish}
              style={styles.footerButton}
            />
          ) : (
            <AppPrimaryButton
              label={canContinue && !currentAnswered ? 'Saltar' : 'Continuar'}
              color={accentReadable}
              icon="arrow-forward"
              iconPosition="right"
              disabled={!canContinue}
              onPress={goNext}
              style={styles.footerButton}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
