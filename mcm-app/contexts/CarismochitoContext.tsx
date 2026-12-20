import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setCarismochitoTheme } from '@/utils/heroUIRuntimeTheme';
import { canChangeAppIcon, syncAppIcon } from '@/utils/appIcon';
import { trackEvent } from '@/utils/analytics';
import { h } from '@/utils/haptics';
import { DEFAULT_SHAKE_COOLDOWN_MS } from '@/hooks/useShakeDetector';
import { useCarismochitoAvailable } from '@/hooks/useCarismochitoAvailable';

export type CarismochitoState = 'idle' | 'countingDown' | 'active';

interface CarismochitoContextValue {
  state: CarismochitoState;
  /** Segundos restantes durante la cuenta atrás. */
  countdown: number;
  /** Duración total de la cuenta atrás (para animar el anillo de progreso). */
  countdownSeconds: number;
  isActive: boolean;
  /**
   * `true` sólo tras una activación recién hecha (cuenta atrás completada),
   * para mostrar la celebración (confeti + badge). En la restauración al
   * reabrir la app es `false`: el modo entra en silencio, sin estorbar.
   */
  freshlyActivated: boolean;
  /** Sacudidas acumuladas mientras se "carga" el modo (estado idle). */
  chargeCount: number;
  /** Sacudidas necesarias para arrancar el countdown. */
  shakesNeeded: number;
  /** Acción asociada a "agitar el móvil": activa, cancela o desactiva según estado. */
  toggleByShake: () => void;
  /** Cancela la cuenta atrás (botón "Cancelar"). */
  cancelCountdown: () => void;
  /** Desactiva el modo (tras confirmar). */
  deactivate: () => void;
  /** True mientras se muestra el onboarding/explicación del modo. */
  onboardingVisible: boolean;
  /** Abre la explicación del modo (p.ej. al tocar el badge). */
  openOnboarding: () => void;
  /** Cierra la explicación y la marca como vista (no se repite sola). */
  dismissOnboarding: () => void;
  /**
   * Pide salir del modo sin agitar (botón de la explicación): cierra la
   * explicación y abre la confirmación de salida.
   */
  requestExit: () => void;
  /** True mientras se pide confirmación para salir del modo. */
  exitConfirmVisible: boolean;
  /** Confirma la salida → desactiva el modo. */
  confirmExit: () => void;
  /** Cancela la salida → permanece en el modo. */
  cancelExit: () => void;
  /**
   * El icono del launcher NO se cambia solo: tras activar el modo se pregunta.
   * `true` mientras se muestra esa pregunta.
   */
  iconAskVisible: boolean;
  /** Respuesta a la pregunta: `true` = poner el icono de Carismochito. */
  chooseAppIcon: (useCarismochitoIcon: boolean) => void;
  /** Vuelve a preguntar (desde la explicación del modo, con el modo puesto). */
  openIconAsk: () => void;
  /** El icono de Carismochito está puesto (o lo estará, si iOS lo acepta). */
  appIconOn: boolean;
  /** El móvil puede cambiar el icono (no en web ni en builds sin el módulo). */
  canChangeIcon: boolean;
}

const COUNTDOWN_SECONDS = 3;
const SHAKES_NEEDED = 5;
const CHARGE_RESET_MS = 2500;
/**
 * Para SALIR del modo: un par de sacudidas fuertes (sin semáforo de carga)
 * dentro de la ventana abren el diálogo de confirmación. Más exigente que
 * activar para que no se salga sin querer.
 */
const EXIT_SHAKES_NEEDED = 2;
/**
 * El detector no dispara dos veces en menos de `DEFAULT_SHAKE_COOLDOWN_MS`,
 * así que la ventana tiene que ser bastante mayor que eso: con 1,5 s la segunda
 * sacudida solo cabía en un hueco de ~300 ms y "un par de veces" casi nunca
 * salía. Se reinicia con cada sacudida (es el hueco ENTRE dos).
 */
const EXIT_WINDOW_MS = DEFAULT_SHAKE_COOLDOWN_MS * 2 + 600;
/**
 * Pausa entre cerrar la explicación y abrir la confirmación de salida: dos
 * `Modal` de RN no se apilan bien (en iOS el segundo no llega a presentarse si
 * el primero aún se está retirando) y el fundido dura ~300 ms.
 */
const EXIT_AFTER_ONBOARDING_MS = 400;
/** Clave de persistencia: recuerda si el modo quedó activo al cerrar la app. */
const STORAGE_KEY = '@carismochito_active';
/** Clave de persistencia: el onboarding del modo ya se mostró una vez. */
const ONBOARDING_KEY = '@carismochito_onboarding_seen';
/**
 * Clave de persistencia: qué contestó la persona a «¿cambiar también el icono
 * de la app?» ('1' sí, '0' no). Sin valor = quien lo activó antes de que se
 * preguntara: entonces el icono SÍ se cambiaba, y se respeta al restaurar.
 */
const ICON_PREF_KEY = '@carismochito_icon';
/**
 * La pregunta del icono espera a que acabe la explosión de la activación: si
 * sale encima, tapa justo lo que se ha ganado agitando.
 */
const ICON_ASK_DELAY_MS = 1600;
/**
 * La explicación de la primera vez también espera a que pase el despertar
 * (estallido + partículas): si no, el `Modal` lo tapa entero.
 */
const ONBOARDING_DELAY_MS = 1400;

const Ctx = createContext<CarismochitoContextValue | null>(null);

export function useCarismochito() {
  const v = useContext(Ctx);
  if (!v) {
    throw new Error(
      'useCarismochito debe usarse dentro de CarismochitoProvider',
    );
  }
  return v;
}

export function CarismochitoProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Interruptor general (`global.carismochito` + modo tester): si no está
  // disponible, el modo NO existe: no se activa agitando, no se ve y se apaga
  // lo que alguien tuviera puesto. Ver `utils/carismochitoGate.ts`.
  const { available, settled } = useCarismochitoAvailable();
  const availableRef = useRef(available);
  availableRef.current = available;
  const [state, setState] = useState<CarismochitoState>('idle');
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [freshlyActivated, setFreshlyActivated] = useState(false);
  const [chargeCount, setChargeCount] = useState(0);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [exitConfirmVisible, setExitConfirmVisible] = useState(false);
  const [iconAskVisible, setIconAskVisible] = useState(false);
  const [appIconOn, setAppIconOn] = useState(false);
  // Hay que preguntar por el icono en cuanto se cierre la explicación.
  const iconAskPendingRef = useRef(false);
  const iconAskTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onboardingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canChangeIcon = canChangeAppIcon();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chargeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chargeRef = useRef(0);
  // Onboarding ya mostrado alguna vez (se carga de AsyncStorage al montar).
  const onboardingSeenRef = useRef(false);
  // Sacudidas acumuladas para SALIR (no se muestran como semáforo).
  const exitShakeRef = useRef(0);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Apertura diferida de la confirmación de salida (ver `requestExit`).
  const exitOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Espejo del estado para decidir en `toggleByShake` sin setState anidado.
  const stateRef = useRef<CarismochitoState>(state);
  stateRef.current = state;
  // Espejo de "hay un diálogo abierto" para ignorar sacudidas mientras tanto.
  const dialogOpenRef = useRef(false);
  dialogOpenRef.current =
    onboardingVisible || exitConfirmVisible || iconAskVisible;

  const scheduleIconAsk = useCallback((delay: number) => {
    iconAskPendingRef.current = false;
    if (iconAskTimerRef.current) clearTimeout(iconAskTimerRef.current);
    iconAskTimerRef.current = setTimeout(() => setIconAskVisible(true), delay);
  }, []);

  const clearIconAsk = useCallback(() => {
    iconAskPendingRef.current = false;
    if (iconAskTimerRef.current) clearTimeout(iconAskTimerRef.current);
    iconAskTimerRef.current = null;
    setIconAskVisible(false);
    if (onboardingTimerRef.current) clearTimeout(onboardingTimerRef.current);
    onboardingTimerRef.current = null;
  }, []);

  const stopTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const resetCharge = useCallback(() => {
    if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current);
    chargeRef.current = 0;
    setChargeCount(0);
  }, []);

  const startCountdown = useCallback(() => {
    stopTimer();
    setCountdown(COUNTDOWN_SECONDS);
    setState('countingDown');
    let remaining = COUNTDOWN_SECONDS;
    intervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        stopTimer();
        setCountdown(0);
        setState('active');
        setFreshlyActivated(true);
        // Recolorea la capa heroui en verde + golpe háptico de celebración.
        setCarismochitoTheme(true);
        // Recordar el modo activo para mantenerlo al reabrir la app.
        AsyncStorage.setItem(STORAGE_KEY, '1').catch(() => {});
        trackEvent('carismochito_activado');
        h.carismoOn();
        // Primera vez: abrir la explicación/onboarding justo tras la cuenta
        // atrás. Las siguientes veces solo la explosión + badge.
        if (!onboardingSeenRef.current) {
          if (onboardingTimerRef.current) {
            clearTimeout(onboardingTimerRef.current);
          }
          onboardingTimerRef.current = setTimeout(
            () => setOnboardingVisible(true),
            ONBOARDING_DELAY_MS,
          );
        }
        // El icono del launcher vive FUERA de la app (y en iOS el sistema
        // avisa con una alerta): no se cambia solo, se pregunta. Tras la
        // explicación si sale; si no, cuando acaba la explosión.
        if (canChangeAppIcon()) {
          if (!onboardingSeenRef.current) iconAskPendingRef.current = true;
          else scheduleIconAsk(ICON_ASK_DELAY_MS);
        }
      } else {
        setCountdown(remaining);
        h.tap();
      }
    }, 1000);
  }, [stopTimer, scheduleIconAsk]);

  const cancelCountdown = useCallback(() => {
    stopTimer();
    setCountdown(COUNTDOWN_SECONDS);
    setState('idle');
    h.carismoOff();
  }, [stopTimer]);

  const deactivate = useCallback(() => {
    stopTimer();
    resetCharge();
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    if (exitOpenTimerRef.current) clearTimeout(exitOpenTimerRef.current);
    exitShakeRef.current = 0;
    setExitConfirmVisible(false);
    setOnboardingVisible(false);
    setCountdown(COUNTDOWN_SECONDS);
    setState('idle');
    setFreshlyActivated(false);
    clearIconAsk();
    setCarismochitoTheme(false);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    setAppIconOn(false);
    syncAppIcon(false);
    h.carismoOff();
  }, [stopTimer, resetCharge, clearIconAsk]);

  const openOnboarding = useCallback(() => {
    setOnboardingVisible(true);
  }, []);

  const dismissOnboarding = useCallback(() => {
    setOnboardingVisible(false);
    onboardingSeenRef.current = true;
    AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => {});
    // Dos `Modal` no se apilan bien: la pregunta espera a que se retire este.
    if (iconAskPendingRef.current) scheduleIconAsk(EXIT_AFTER_ONBOARDING_MS);
  }, [scheduleIconAsk]);

  const chooseAppIcon = useCallback((useCarismochitoIcon: boolean) => {
    iconAskPendingRef.current = false;
    setIconAskVisible(false);
    AsyncStorage.setItem(ICON_PREF_KEY, useCarismochitoIcon ? '1' : '0').catch(
      () => {},
    );
    const apply = useCarismochitoIcon && stateRef.current === 'active';
    setAppIconOn(apply);
    syncAppIcon(apply);
    h.tap();
  }, []);

  const openIconAsk = useCallback(() => {
    if (!canChangeAppIcon() || stateRef.current !== 'active') return;
    setOnboardingVisible(false);
    onboardingSeenRef.current = true;
    AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => {});
    scheduleIconAsk(EXIT_AFTER_ONBOARDING_MS);
  }, [scheduleIconAsk]);

  const requestExit = useCallback(() => {
    // Cerrar la explicación cuenta como haberla visto. Y quien se va no
    // necesita que le pregunten por el icono.
    iconAskPendingRef.current = false;
    setOnboardingVisible(false);
    onboardingSeenRef.current = true;
    AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => {});
    if (exitOpenTimerRef.current) clearTimeout(exitOpenTimerRef.current);
    exitOpenTimerRef.current = setTimeout(
      () => setExitConfirmVisible(true),
      EXIT_AFTER_ONBOARDING_MS,
    );
  }, []);

  const confirmExit = useCallback(() => {
    setExitConfirmVisible(false);
    deactivate();
  }, [deactivate]);

  const cancelExit = useCallback(() => {
    setExitConfirmVisible(false);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    exitShakeRef.current = 0;
    h.tap();
  }, []);

  const toggleByShake = useCallback(() => {
    // Bloqueado: sin interruptor, agitar el móvil no hace NADA.
    if (!availableRef.current) return;
    const prev = stateRef.current;

    // Si hay un diálogo (onboarding o confirmación de salida) abierto, las
    // sacudidas no hacen nada: se decide con los botones.
    if (dialogOpenRef.current) return;

    if (prev === 'idle') {
      // Vibrar en cada sacudida individual.
      h.shake();
      chargeRef.current += 1;
      setChargeCount(chargeRef.current);

      // Reiniciar el temporizador de reset de carga.
      if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current);
      chargeTimerRef.current = setTimeout(() => {
        chargeRef.current = 0;
        setChargeCount(0);
      }, CHARGE_RESET_MS);

      if (chargeRef.current >= SHAKES_NEEDED) {
        resetCharge();
        startCountdown();
      }
    } else if (prev === 'countingDown') {
      h.shake();
      cancelCountdown();
    } else {
      // active → acumular sacudidas fuertes para salir (sin semáforo). A las
      // EXIT_SHAKES_NEEDED dentro de la ventana, pedir confirmación.
      h.shake();
      exitShakeRef.current += 1;
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      exitTimerRef.current = setTimeout(() => {
        exitShakeRef.current = 0;
      }, EXIT_WINDOW_MS);

      if (exitShakeRef.current >= EXIT_SHAKES_NEEDED) {
        exitShakeRef.current = 0;
        setExitConfirmVisible(true);
      }
    }
  }, [startCountdown, cancelCountdown, resetCharge]);

  // Apaga el modo EN SILENCIO (sin háptica ni diálogos): lo que se hace cuando
  // el interruptor lo cierra. A diferencia de `deactivate`, no es una decisión
  // de la persona; por eso no vibra ni pregunta.
  const purge = useCallback(() => {
    stopTimer();
    resetCharge();
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    if (exitOpenTimerRef.current) clearTimeout(exitOpenTimerRef.current);
    exitShakeRef.current = 0;
    setExitConfirmVisible(false);
    setOnboardingVisible(false);
    setCountdown(COUNTDOWN_SECONDS);
    setState('idle');
    setFreshlyActivated(false);
    clearIconAsk();
    setCarismochitoTheme(false);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    // El icono del launcher vive fuera de la app: se devuelve al normal aunque
    // la app crea que ya lo estaba (no hace nada si ya coincide).
    setAppIconOn(false);
    syncAppIcon(false);
  }, [stopTimer, resetCharge, clearIconAsk]);

  // Cuando ya se sabe si hay interruptor (configuración leída y modo tester
  // resuelto): si está CERRADO, se apaga lo que hubiera; si está abierto y el
  // modo quedó activo en una sesión anterior, se restaura (sin cuenta atrás ni
  // háptica) para que persista al reabrir. Hasta que se sepa no se toca nada:
  // apagar el icono por un "todavía no sé" sería una alerta de iOS de más.
  useEffect(() => {
    if (!settled) return;
    if (!available) {
      purge();
      return;
    }
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(ICON_PREF_KEY),
    ])
      .then(([v, iconPref]) => {
        const active = v === '1';
        if (active) {
          setState('active');
          setCarismochitoTheme(true);
        }
        // Sin respuesta guardada = se activó antes de que se preguntara, cuando
        // el icono se cambiaba siempre: se mantiene como lo tenía.
        const icon = active && iconPref !== '0';
        setAppIconOn(icon);
        // Reparación: el icono del launcher persiste fuera de la app, así que
        // puede haber quedado descolgado del estado real (reinstalación,
        // borrado de datos, build sin el icono alternativo). `syncAppIcon` no
        // hace nada si ya coincide, así que esto no molesta en el caso normal.
        syncAppIcon(icon);
      })
      .catch(() => {});
  }, [settled, available, purge]);

  // La explicación del modo ya se mostró alguna vez.
  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((v) => {
        onboardingSeenRef.current = v === '1';
      })
      .catch(() => {});
  }, []);

  // Limpieza: parar timers (NO restauramos el tema aquí para no apagar el
  // modo al desmontar; la persistencia se encarga de mantenerlo).
  useEffect(
    () => () => {
      stopTimer();
      if (chargeTimerRef.current) clearTimeout(chargeTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (exitOpenTimerRef.current) clearTimeout(exitOpenTimerRef.current);
      if (iconAskTimerRef.current) clearTimeout(iconAskTimerRef.current);
      if (onboardingTimerRef.current) clearTimeout(onboardingTimerRef.current);
    },
    [stopTimer],
  );

  return (
    <Ctx.Provider
      value={{
        state,
        countdown,
        countdownSeconds: COUNTDOWN_SECONDS,
        isActive: available && state === 'active',
        freshlyActivated,
        chargeCount,
        shakesNeeded: SHAKES_NEEDED,
        toggleByShake,
        cancelCountdown,
        deactivate,
        onboardingVisible,
        openOnboarding,
        dismissOnboarding,
        requestExit,
        exitConfirmVisible,
        confirmExit,
        cancelExit,
        iconAskVisible,
        chooseAppIcon,
        openIconAsk,
        appIconOn,
        canChangeIcon,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
