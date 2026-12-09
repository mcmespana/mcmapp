import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  router,
  useGlobalSearchParams,
  usePathname,
  useRootNavigationState,
} from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useOTAUpdate from '@/hooks/useOTAUpdate';
import { usePreviewChannel } from '@/contexts/PreviewChannelContext';
import OTAUpdatingOverlay from '@/components/OTAUpdatingOverlay';
import {
  LAST_AUTO_APPLY_KEY,
  shouldAutoApply,
  type AutoApplyTrigger,
} from '@/utils/otaAutoApply';
import {
  OTA_RESUME_KEY,
  buildResumePath,
  routeToResume,
  serializeNote,
} from '@/utils/otaResume';

interface OTAContextValue {
  /** Hay una OTA descargada, lista para aplicarse. */
  isReady: boolean;
  isDownloading: boolean;
  error: Error | null;
  /** Aplica ya la OTA descargada, con la pantalla de «un momentín». */
  applyUpdate: () => Promise<void>;
  /** La app se está actualizando (la pantalla de «un momentín» está puesta). */
  applying: boolean;
  /**
   * «Cerrar y hacer más tarde»: quita la pantalla de «un momentín». Si la
   * descarga sigue en marcha, continúa en segundo plano, pero sin recargar la
   * app: el update queda listo (`isReady`) y se aplica en la próxima vuelta o
   * con la insignia de Home.
   */
  dismissApplying: () => void;
  /**
   * Pide que NO se aplique ninguna OTA sola hasta soltarla (devuelve la función
   * que suelta). Si mientras tanto quedó un update listo, se aplica al soltar.
   * Úsalo con `useHoldOTAAutoApply`.
   */
  holdAutoApply: () => () => void;
}

const OTAContext = createContext<OTAContextValue>({
  isReady: false,
  isDownloading: false,
  error: null,
  applyUpdate: async () => {},
  applying: false,
  dismissApplying: () => {},
  holdAutoApply: () => () => {},
});

/**
 * Mínimo que se ve la pantalla de «un momentín» antes de recargar: la OTA ya
 * está descargada y la recarga es casi instantánea, y sin esto la frase no
 * daría tiempo ni a leerse.
 */
export const MIN_OVERLAY_MS = 2800;
/** Si pasado esto la app sigue viva, la recarga ha fallado: se quita la pantalla. */
export const RELOAD_GRACE_MS = 4000;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function readLastAutoApply(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_AUTO_APPLY_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/**
 * Comprueba y descarga las OTA en segundo plano (`useOTAUpdate`) y, cuando hay
 * una lista, la APLICA SOLA en el momento menos molesto (`utils/otaAutoApply`):
 * recién abierta la app, o al volver a ella desde el fondo. Nunca a media
 * pantalla: si llega con la app en uso, espera a la próxima vuelta.
 */
export function OTAProvider({ children }: { children: React.ReactNode }) {
  // `OTAProvider` va DENTRO de `PreviewChannelProvider` (ver `app/_layout.tsx`):
  // no buscamos updates hasta que el canal esté reconciliado, para que un
  // tester en modo alpha no acabe pidiéndole el update a `production` por
  // ganarle la carrera al override.
  const { hydrated } = usePreviewChannel();
  const ota = useOTAUpdate({ ready: hydrated });
  const [applying, setApplying] = useState(false);
  const applyingRef = useRef(false);
  // La persona cerró la pantalla con «hacer más tarde» mientras el flujo seguía.
  const dismissedRef = useRef(false);
  // Cuándo la app se hizo activa por última vez (arranque o vuelta del fondo).
  // Se inicia en un efecto y no en el render: `Date.now()` no es puro.
  const activeSinceRef = useRef<number | null>(null);
  const appStateRef = useRef<AppStateStatus>(
    (AppState.currentState ?? 'active') as AppStateStatus,
  );

  const { isReady, applyUpdate: applyOta } = ota;

  // La ruta de ahora, siempre a mano para anotarla justo antes de recargar.
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const routeRef = useRef<string | null>(null);
  useEffect(() => {
    routeRef.current = buildResumePath(pathname, params);
  }, [pathname, params]);

  // Tras la recarga: si hay una ruta anotada hace nada, se vuelve a ella.
  const navKey = useRootNavigationState()?.key;
  const resumedRef = useRef(false);
  useEffect(() => {
    if (!navKey || !hydrated || resumedRef.current) return;
    resumedRef.current = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(OTA_RESUME_KEY);
        if (raw === null) return;
        await AsyncStorage.removeItem(OTA_RESUME_KEY);
        const target = routeToResume(raw, Date.now());
        // `push` y no `replace`: «atrás» lleva al sitio de arranque.
        if (target) router.push(target as never);
      } catch {
        // Sin disco no se vuelve a la ruta; la app arranca como siempre.
      }
    })();
  }, [navKey, hydrated]);
  // Retenciones activas (p. ej. alguien a mitad del onboarding) y si alguna
  // dejó un update esperando.
  const holdsRef = useRef(0);
  const deferredRef = useRef(false);

  const applyUpdate = useCallback(async () => {
    if (applyingRef.current) {
      // Sigue en segundo plano tras un «más tarde»: tocar la insignia de Home
      // vuelve a poner la pantalla y deja que la recarga siga adelante.
      if (dismissedRef.current) {
        dismissedRef.current = false;
        setApplying(true);
      }
      return;
    }
    applyingRef.current = true;
    dismissedRef.current = false;
    setApplying(true);
    await sleep(MIN_OVERLAY_MS);
    // `applyOta` recarga la app: si todo va bien, de aquí no se vuelve. Si la
    // persona ha cerrado la pantalla entretanto, la descarga termina pero no
    // recarga (el update queda listo para la próxima vez).
    await applyOta({
      shouldReload: async () => {
        if (dismissedRef.current) return false;
        // Se anota DONDE ESTABA justo antes de recargar (no al empezar: la
        // persona sigue navegando durante la pantalla de «un momentín»).
        if (routeRef.current) {
          await AsyncStorage.setItem(
            OTA_RESUME_KEY,
            serializeNote(routeRef.current, Date.now()),
          ).catch(() => {});
        }
        return true;
      },
    });
    if (!dismissedRef.current) await sleep(RELOAD_GRACE_MS);
    applyingRef.current = false;
    setApplying(false);
  }, [applyOta]);

  const dismissApplying = useCallback(() => {
    dismissedRef.current = true;
    setApplying(false);
  }, []);

  const tryAutoApply = useCallback(
    async (trigger: AutoApplyTrigger) => {
      if (applyingRef.current) return;
      if (holdsRef.current > 0) {
        deferredRef.current = true;
        return;
      }
      const lastAutoApplyAt = await readLastAutoApply();
      const now = Date.now();
      if (
        !shouldAutoApply({
          trigger,
          now,
          activeSince: activeSinceRef.current ?? now,
          lastAutoApplyAt,
        })
      ) {
        return;
      }
      // La marca se guarda ANTES de recargar: es el cortafuegos contra un
      // bucle de recargas si la OTA no llega a arrancar.
      try {
        await AsyncStorage.setItem(LAST_AUTO_APPLY_KEY, String(now));
      } catch {
        // Sin disco no hay cortafuegos, pero tampoco hay por qué no actualizar.
      }
      await applyUpdate();
    },
    [applyUpdate],
  );

  // Lo último de `tryAutoApply` e `isReady`, para que `holdAutoApply` sea
  // estable (si cambiara, el efecto que retiene soltaría y volvería a retener).
  const tryAutoApplyRef = useRef(tryAutoApply);
  const isReadyRef = useRef(isReady);
  useEffect(() => {
    tryAutoApplyRef.current = tryAutoApply;
    isReadyRef.current = isReady;
  }, [tryAutoApply, isReady]);

  const holdAutoApply = useCallback(() => {
    holdsRef.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holdsRef.current = Math.max(0, holdsRef.current - 1);
      if (holdsRef.current > 0 || !deferredRef.current) return;
      deferredRef.current = false;
      if (isReadyRef.current) void tryAutoApplyRef.current('released');
    };
  }, []);

  useEffect(() => {
    activeSinceRef.current ??= Date.now();
  }, []);

  // Update recién listo → si la app está recién abierta, se aplica.
  useEffect(() => {
    if (isReady) void tryAutoApply('ready');
  }, [isReady, tryAutoApply]);

  // Vuelta del fondo → se reinicia el «recién abierta» y, con un update ya
  // esperando, se aplica.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const prev = appStateRef.current;
      appStateRef.current = next;
      if (prev === 'background' && next === 'active') {
        activeSinceRef.current = Date.now();
        if (isReady) void tryAutoApply('foreground');
      }
    });
    return () => sub.remove();
  }, [isReady, tryAutoApply]);

  return (
    <OTAContext.Provider
      value={{
        isReady: ota.isReady,
        isDownloading: ota.isDownloading,
        error: ota.error,
        applyUpdate,
        applying,
        dismissApplying,
        holdAutoApply,
      }}
    >
      {children}
      {/* Aquí y no en el layout: tiene que verse también si la app está tapada
          por la pantalla de mantenimiento o de actualización obligatoria. */}
      <OTAUpdatingOverlay visible={applying} onDismiss={dismissApplying} />
    </OTAContext.Provider>
  );
}

export function useOTAContext(): OTAContextValue {
  return useContext(OTAContext);
}

/**
 * Mientras `active` sea true, ninguna OTA se aplica sola (la recarga borraría
 * lo que la persona lleva a medias). Al pasar a false o desmontar, si había un
 * update esperando, se aplica entonces con la pantalla de «un momentín».
 */
export function useHoldOTAAutoApply(active: boolean): void {
  const { holdAutoApply } = useOTAContext();
  useEffect(() => {
    if (!active) return;
    return holdAutoApply();
  }, [active, holdAutoApply]);
}
