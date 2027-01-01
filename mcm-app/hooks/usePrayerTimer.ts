/**
 * El temporizador de oración de Contigo: une la lógica pura
 * (`utils/prayerTimer.ts`), el sonido (`services/prayerTimer/audio.ts`), el
 * aviso de fin con la app en el fondo (`services/prayerTimer/notice.ts`) y el
 * apunte de los minutos en los hábitos de Contigo.
 *
 * - La configuración se recuerda entre ratos (`PRAYER_TIMER_PREFS_KEY`).
 * - El rato en curso se guarda (`PRAYER_TIMER_SESSION_KEY`): si la app se
 *   cierra a mitad, o se vuelve desde el aviso de fin, se retoma donde iba.
 * - Al terminar (o al cortar antes), los minutos rezados se SUMAN a los de
 *   hoy en Contigo, con la emoción que ya hubiera apuntada.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  PRAYER_TIMER_PREFS_KEY,
  PRAYER_TIMER_SESSION_KEY,
} from '@/constants/contigoStorage';
import { useContigoHabits } from '@/hooks/useContigoHabits';
import { principalFamily } from '@/utils/emotionWheel';
import {
  createPrayerAudio,
  type PrayerAudio,
} from '@/services/prayerTimer/audio';
import {
  cancelPrayerEndNotice,
  schedulePrayerEndNotice,
} from '@/services/prayerTimer/notice';
import { prayerDurationEnum } from '@/utils/contigoPrayer';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import type { PrayerSoundId } from '@/utils/prayerSounds';
import {
  DEFAULT_TIMER_CONFIG,
  addPrayerMinutes,
  extendSession,
  isResumable,
  minutesToRecord,
  normalizeTimerConfig,
  parseSession,
  pauseSession,
  pendingBells,
  resumeSession,
  sessionElapsedMs,
  sessionEndsAt,
  sessionView,
  startSession,
  timerBells,
  type PrayerSession,
  type PrayerTimerConfig,
  type PrayerVolume,
  type SessionView,
} from '@/utils/prayerTimer';
import { keepScreenAwake } from '@/utils/screenAwake';
import {
  endPrayerLive,
  listenPrayerLive,
  startPrayerLive,
  updatePrayerLive,
} from '@/services/liveActivity/prayerLive';
import { vibrateBell } from '@/utils/prayerVibration';
import {
  bellAudioState,
  bellsRingWhenLocked,
  offerKeepAwake,
} from '@/utils/prayerCapabilities';

/** ¿Este binario deja sonar las campanas con el móvil bloqueado? (2.7+) */
const RINGS_WHEN_LOCKED = bellsRingWhenLocked(
  Updates.runtimeVersion,
  Platform.OS,
);

/** ¿Hay que pedir pantalla encendida para este rato? */
const wantsAwake = (c: PrayerTimerConfig) =>
  c.keepAwake && offerKeepAwake(RINGS_WHEN_LOCKED, c.sound);

/** Cada cuánto se repinta el reloj. */
const TICK_MS = 250;

export interface PrayerTimerResult {
  /** Fecha en la que se apuntó. */
  date: string;
  /** Minutos de ESTE rato. */
  minutes: number;
  /** Minutos que quedan apuntados hoy (este rato más lo que ya hubiera). */
  totalToday: number;
  /** ¿Se acabó el tiempo, o se cortó antes? */
  completed: boolean;
}

export function usePrayerTimer() {
  const { todayStr, getRecord, setPrayerDone } = useContigoHabits();
  const [config, setConfigState] =
    useState<PrayerTimerConfig>(DEFAULT_TIMER_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState<PrayerSession | null>(null);
  const [result, setResult] = useState<PrayerTimerResult | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const audioRef = useRef<PrayerAudio | null>(null);
  const audioPromise = useRef<Promise<PrayerAudio | null> | null>(null);
  const sessionRef = useRef<PrayerSession | null>(null);
  const finishingRef = useRef<string | null>(null);
  /** Campanas ya «sonadas» (por índice), para la vibración. */
  const firedRef = useRef<number>(-1);
  /** Hay un aviso de fin programado (la app está en el fondo). */
  const noticeRef = useRef(false);
  /** Se quitó el aviso fiándose de la campana: si esta falla, hay que darlo. */
  const trustedBellRef = useRef(false);
  /** El móvil tiene el volumen tan bajo que la campana no se va a oír. */
  const [lowVolume, setLowVolume] = useState(false);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // ── Audio (perezoso: en web solo puede nacer tras un toque) ──
  const getAudio = useCallback(async (): Promise<PrayerAudio | null> => {
    if (audioRef.current) return audioRef.current;
    if (!audioPromise.current) {
      audioPromise.current = createPrayerAudio()
        .then((a) => {
          audioRef.current = a;
          return a;
        })
        .catch((e) => {
          logger.warn('[oración] sin audio', e);
          audioPromise.current = null;
          return null;
        });
    }
    return audioPromise.current;
  }, []);

  useEffect(
    () => () => {
      audioRef.current?.close();
      audioRef.current = null;
      void keepScreenAwake(false);
    },
    [],
  );

  // ── Cargar preferencias y retomar un rato a medias ──
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [prefs, saved] = await Promise.all([
          AsyncStorage.getItem(PRAYER_TIMER_PREFS_KEY),
          AsyncStorage.getItem(PRAYER_TIMER_SESSION_KEY),
        ]);
        if (cancelled) return;
        if (prefs) setConfigState(normalizeTimerConfig(JSON.parse(prefs)));
        const s = saved ? parseSession(JSON.parse(saved)) : null;
        if (isResumable(s, todayStr, Date.now())) {
          setSession(s);
        } else if (s) {
          await AsyncStorage.removeItem(PRAYER_TIMER_SESSION_KEY);
        }
      } catch (e) {
        logger.warn('[oración] no se ha podido leer el temporizador', e);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Solo al montar: `todayStr` ya viene resuelto del provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback((s: PrayerSession | null) => {
    const op = s
      ? AsyncStorage.setItem(PRAYER_TIMER_SESSION_KEY, JSON.stringify(s))
      : AsyncStorage.removeItem(PRAYER_TIMER_SESSION_KEY);
    op.catch(() => {});
  }, []);

  const setConfig = useCallback((patch: Partial<PrayerTimerConfig>) => {
    setConfigState((prev) => {
      const next = normalizeTimerConfig({ ...prev, ...patch });
      AsyncStorage.setItem(PRAYER_TIMER_PREFS_KEY, JSON.stringify(next)).catch(
        () => {},
      );
      return next;
    });
  }, []);

  // ── Sonido de una sesión que corre ──
  const armAudio = useCallback(
    async (s: PrayerSession) => {
      const audio = await getAudio();
      if (!audio || sessionRef.current?.id !== s.id) return;
      const at = Date.now();
      audio.schedule(pendingBells(s, at), s.config.sound, s.config.volume);
      if (sessionView(s, at).phase !== 'done') {
        audio.startAmbient(s.config.ambient);
      }
    },
    [getAudio],
  );

  // Al retomar un rato guardado que corría, se vuelve a armar el sonido.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (!loaded || restoredRef.current) return;
    restoredRef.current = true;
    const s = sessionRef.current;
    if (s && s.pausedAt === null) {
      firedRef.current = currentBellIndex(s, Date.now());
      void armAudio(s);
      startPrayerLive(s, '', Date.now());
      if (wantsAwake(s.config)) void keepScreenAwake(true);
    }
  }, [loaded, armAudio]);

  // ── Apuntar en Contigo ──
  const record = useCallback(
    async (s: PrayerSession, prayedMs: number, completed: boolean) => {
      if (finishingRef.current === s.id) return;
      finishingRef.current = s.id;
      const minutes = minutesToRecord(prayedMs);
      const prev = getRecord(s.date);
      const already = prev?.prayerDone ? prev.prayerDurationMinutes : 0;
      const totalToday = addPrayerMinutes(already, minutes);
      if (minutes > 0) {
        await setPrayerDone(
          s.date,
          prayerDurationEnum(totalToday),
          prev?.prayerEmotion ?? null,
          totalToday,
          prev?.prayerFeelings,
        );
      }
      setResult({ date: s.date, minutes, totalToday, completed });
    },
    [getRecord, setPrayerDone],
  );

  const endSession = useCallback(
    (s: PrayerSession, prayedMs: number, completed: boolean) => {
      void record(s, prayedMs, completed);
      audioRef.current?.stopAmbient(completed ? 9 : 0);
      endPrayerLive(minutesToRecord(prayedMs));
      void keepScreenAwake(false);
      // Al acabar el tiempo con el aviso puesto NO se quita: es lo que va a
      // sonar, y sale justo ahora (quitarlo aquí lo mataba antes de salir).
      const noticeIsTheBell = completed && noticeRef.current;
      noticeRef.current = false;
      trustedBellRef.current = false;
      if (!noticeIsTheBell) void cancelPrayerEndNotice();
      setLowVolume(false);
      // Ya, sin esperar al repintado: otro tic lo cerraría por segunda vez (y
      // esa sí quitaría el aviso).
      sessionRef.current = null;
      setSession(null);
      persist(null);
    },
    [persist, record],
  );

  // ── Reloj de la interfaz ──
  // Cada tic mira la hora, hace vibrar si toca una campana (sonido
  // «vibración») y cierra el rato al llegar al final. Va en el propio tic, no
  // en un efecto que mire `now`: así no hay renders en cascada.
  const tick = useCallback(() => {
    const t = Date.now();
    setNow(t);
    const s = sessionRef.current;
    if (!s || s.pausedAt !== null) return;
    const idx = currentBellIndex(s, t);
    if (idx > firedRef.current) {
      firedRef.current = idx;
      if (s.config.sound === 'vibracion') {
        const kind = timerBells(s.config)[idx]?.kind;
        if (kind) vibrateBell(kind);
      }
    }
    const v = sessionView(s, t);
    // ¿Va a sonar la campana de verdad? Si otra app se quedó con el audio, el
    // contexto está parado: se intenta reanudar y, al volver, el reloj del
    // audio va retrasado, así que se reprograman las campanas que falten.
    const audio = audioRef.current;
    const bell = bellAudioState(
      s.config.sound,
      audio
        ? {
            running: audio.isRunning(),
            lag: audio.lag(),
            volume: audio.volume(),
          }
        : null,
    );
    if (bell === 'wake') audio?.wake();
    if (bell === 'rearm') void armAudio(s);
    setLowVolume(bell === 'quiet');
    const ringsOnTime = bell === 'ok';
    // Con audio en segundo plano (binario 2.7) la app sigue viva con el móvil
    // bloqueado y la campana suena sola: el aviso de fin, que también trae el
    // gong, se quita justo antes para que no suene dos veces. SOLO si el audio
    // está sonando de verdad: si no, el aviso es lo único que va a sonar. Si
    // la app se hubiera dormido, este código no corre y el aviso suena.
    if (noticeRef.current && v.remainingMs < 3000 && ringsOnTime) {
      noticeRef.current = false;
      trustedBellRef.current = true;
      void cancelPrayerEndNotice();
    }
    if (v.phase === 'done') {
      // La campana falló en los últimos segundos, con el aviso ya quitado.
      const bellFailed = trustedBellRef.current && !ringsOnTime;
      endSession(s, v.prayedMs, true);
      if (bellFailed) {
        void schedulePrayerEndNotice(t, s.config.minutes, s.config.sound);
      }
      // Cuántos ratos acaban sin campana, y por qué. `tardeS`: si es grande,
      // el sistema había dormido la app y no hemos mirado hasta volver.
      if (!ringsOnTime && bell !== 'silent') {
        logger.observe('[oración] el rato ha acabado sin campana', {
          motivo: bell,
          tardeS: Math.round(
            (sessionElapsedMs(s, t) -
              (s.config.prepSeconds + s.config.minutes * 60) * 1000) /
              1000,
          ),
        });
      }
    }
  }, [endSession, armAudio]);

  const running = !!session && session.pausedAt === null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [running, tick]);

  const view: SessionView | null = session ? sessionView(session, now) : null;

  /** Deja puesto el aviso de fin (la app no está delante). */
  const armEndNotice = useCallback((s: PrayerSession) => {
    const endsAt = sessionEndsAt(s, Date.now());
    if (!endsAt) return;
    noticeRef.current = true;
    trustedBellRef.current = false;
    void schedulePrayerEndNotice(endsAt, s.config.minutes, s.config.sound);
  }, []);

  // ── App al fondo / de vuelta ──
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const s = sessionRef.current;
      if (!s || s.pausedAt !== null) return;
      if (state === 'background') {
        armEndNotice(s);
      } else if (state === 'active') {
        noticeRef.current = false;
        trustedBellRef.current = false;
        void cancelPrayerEndNotice();
        tick();
        // El audio pudo dormirse con la app en el fondo: se reprograma con lo
        // que falte desde ahora.
        void armAudio(s);
      }
    });
    return () => sub.remove();
  }, [armAudio, armEndNotice, tick]);

  // ── Acciones ──
  /** `phrase`: la frase del día, para la pantalla de bloqueo. */
  const start = useCallback(
    async (phrase = '') => {
      const at = Date.now();
      const s = startSession(config, todayStr, at);
      finishingRef.current = null;
      firedRef.current = -1;
      setResult(null);
      setSession(s);
      sessionRef.current = s;
      setNow(at);
      persist(s);
      h.select();
      if (wantsAwake(config)) void keepScreenAwake(true);
      startPrayerLive(s, phrase, at);
      await armAudio(s);
    },
    [config, todayStr, persist, armAudio],
  );

  const pause = useCallback(() => {
    const s = sessionRef.current;
    if (!s || s.pausedAt !== null) return;
    const p = pauseSession(s, Date.now());
    audioRef.current?.cancel();
    audioRef.current?.stopAmbient();
    setSession(p);
    sessionRef.current = p;
    persist(p);
    updatePrayerLive(p, Date.now());
    // Pausado desde la pantalla de bloqueo, el aviso de fin ya estaba puesto y
    // decía «ha terminado» con el rato a medias.
    noticeRef.current = false;
    trustedBellRef.current = false;
    setLowVolume(false);
    void cancelPrayerEndNotice();
    h.tap();
  }, [persist]);

  const resume = useCallback(() => {
    const s = sessionRef.current;
    if (!s || s.pausedAt === null) return;
    const r = resumeSession(s, Date.now());
    setSession(r);
    sessionRef.current = r;
    setNow(Date.now());
    persist(r);
    updatePrayerLive(r, Date.now());
    h.tap();
    void armAudio(r);
    // Reanudado con el móvil bloqueado: el aviso, para la hora nueva.
    if (AppState.currentState === 'background') armEndNotice(r);
  }, [persist, armAudio, armEndNotice]);

  /** «+1′»: un minuto más a este rato (no toca lo guardado para otra vez). */
  const addMinute = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    const e = extendSession(s);
    if (e.config.minutes === s.config.minutes) {
      h.limit();
      return;
    }
    setSession(e);
    sessionRef.current = e;
    firedRef.current = currentBellIndex(e, Date.now());
    persist(e);
    updatePrayerLive(e, Date.now());
    h.select();
    // La campana final se mueve: se reprograman las campanas que faltan (el
    // fondo sigue como estaba, sin cortarse).
    if (e.pausedAt === null) {
      audioRef.current?.schedule(
        pendingBells(e, Date.now()),
        e.config.sound,
        e.config.volume,
      );
    }
  }, [persist]);

  /** Cortar el rato antes de tiempo: se apunta lo rezado. */
  const finish = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    audioRef.current?.cancel();
    endSession(s, sessionView(s, Date.now()).prayedMs, false);
  }, [endSession]);

  /** Salir sin apuntar nada (p. ej. durante la preparación). */
  const discard = useCallback(() => {
    audioRef.current?.cancel();
    audioRef.current?.stopAmbient();
    endPrayerLive(null);
    void keepScreenAwake(false);
    noticeRef.current = false;
    trustedBellRef.current = false;
    setLowVolume(false);
    void cancelPrayerEndNotice();
    setSession(null);
    persist(null);
  }, [persist]);

  // «Pausa / seguir» desde la pantalla de bloqueo (Android).
  useEffect(
    () => listenPrayerLive({ onPause: pause, onResume: resume }),
    [pause, resume],
  );

  const resetResult = useCallback(() => setResult(null), []);

  /** Suena una campanada, al volumen que se le diga (o al elegido). */
  const preview = useCallback(
    async (sound: PrayerSoundId, volume?: PrayerVolume) => {
      const audio = await getAudio();
      audio?.preview(sound, volume ?? config.volume);
    },
    [getAudio, config.volume],
  );

  /** Lo que se lleva del rato (la rueda de emociones), después de rezar. */
  const setFeelings = useCallback(
    async (feelings: readonly string[]) => {
      if (!result || result.totalToday <= 0) return;
      await setPrayerDone(
        result.date,
        prayerDurationEnum(result.totalToday),
        principalFamily(feelings),
        result.totalToday,
        feelings,
      );
    },
    [result, setPrayerDone],
  );

  return {
    /** Desde la 2.7 suenan con el móvil bloqueado: sobra «pantalla encendida». */
    ringsWhenLocked: RINGS_WHEN_LOCKED,
    loaded,
    config,
    setConfig,
    session,
    view,
    /** La campana no se va a oír: el volumen del móvil está muy bajo. */
    lowVolume,
    result,
    start,
    pause,
    resume,
    finish,
    discard,
    addMinute,
    resetResult,
    preview,
    setFeelings,
  };
}

/** Índice de la última campana que ya debería haber sonado (-1 = ninguna). */
function currentBellIndex(s: PrayerSession, now: number): number {
  const elapsedS = (now - s.startedAt - s.pausedMs) / 1000;
  const bells = timerBells(s.config);
  let idx = -1;
  bells.forEach((b, i) => {
    if (b.at <= elapsedS) idx = i;
  });
  return idx;
}
