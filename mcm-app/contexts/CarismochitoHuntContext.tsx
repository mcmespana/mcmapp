// La "caza" de Carismochitos: la colección y las pantallas donde no debe
// asomarse.
//
// Vive aparte de `CarismochitoContext` a propósito: aquel es la máquina de
// estados del MODO (agitar → cuenta atrás → activo) y este es lo que pasa
// DENTRO del modo. Así cada uno se prueba solo.
//
// **Va con el interruptor de Carismochito** (`global.carismochito` en
// `/profileConfig`, ver `utils/carismochitoGate.ts`): la caza y la colección
// existen cuando Carismochito está disponible y no hay nada más que encender.
// Ya no hay un interruptor escondido propio.
//
// Persistencia: AsyncStorage siempre; `users/{uid}/carismochitos` además
// cuando hay sesión, fusionando por el máximo (ver `mergeCollections`).
// Lo guardado en el móvil es de una cuenta (`COLLECTION_OWNER_KEY`): si entra
// otra, lo de la anterior se aparta en su clave hasta que vuelva. Sin dueño, es
// de la primera que entre; al salir de la cuenta se sigue viendo.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';
import { useCarismochitoAvailable } from '@/hooks/useCarismochitoAvailable';
import {
  clearCarismochitos,
  fetchCarismochitos,
  syncCarismochitoEntry,
} from '@/utils/authHelpers';
import {
  addCatch,
  CARISMOCHITO_VARIANTS,
  getVariant,
  mergeCollections,
  sanitizeCollection,
  type CarismochitoCollection,
  type CarismochitoVariant,
} from '@/utils/carismochitoCollection';
import { trackEvent } from '@/utils/analytics';
import { logger } from '@/utils/logger';

/**
 * Clave del antiguo interruptor escondido de la caza. Ya no se lee ni se
 * escribe; se borra del móvil al arrancar para no dejar basura.
 */
const LEGACY_HUNT_ENABLED_KEY = '@carismochito_hunt_enabled';
export const COLLECTION_KEY = '@carismochito_collection';
/** De qué cuenta es la colección guardada en el móvil. */
export const COLLECTION_OWNER_KEY = '@carismochito_collection_owner';
/** Donde espera la de una cuenta mientras hay otra en este móvil. */
const parkedKey = (uid: string) => `${COLLECTION_KEY}:${uid}`;

export interface CatchResult {
  variant: CarismochitoVariant;
  /** Cuántos de esta variante lleva, contando este. */
  count: number;
  /** Primera vez que atrapa esta variante. */
  isNew: boolean;
}

interface CarismochitoHuntValue {
  /** Ya se ha leído lo guardado en el móvil y se sabe si hay Carismochito. */
  ready: boolean;
  /** La caza y la colección están disponibles (= Carismochito disponible). */
  huntEnabled: boolean;
  collection: CarismochitoCollection;
  /** Suma una captura (local + nube). `null` si la variante no existe. */
  catchCarismochito: (variantId: string) => CatchResult | null;
  /** Empieza de cero: borra la colección local y la de la nube. */
  resetCollection: () => Promise<void>;
  /**
   * Para probar (Laboratorio Alpha, con contraseña): da por atrapados todos
   * los que faltan. Lo que ya tenías se queda como estaba.
   */
  completeCollection: () => void;
  /** Cambia cada vez que se pide "que aparezca ya" desde el laboratorio. */
  summonToken: number;
  summon: () => void;
  /** Hay alguna pantalla en foco que pide que no se asome. */
  suppressed: boolean;
  /** Marca una pantalla como "sin Carismochito". Devuelve cómo soltarla. */
  suppress: () => () => void;
}

const noop = () => {};

/**
 * Valor por defecto sin provider: todo apagado y sin efectos. Así una pantalla
 * que llama a `useSuppressCarismochito` se puede montar en un test suelto sin
 * la torre de providers entera.
 */
const DEFAULT_VALUE: CarismochitoHuntValue = {
  ready: true,
  huntEnabled: false,
  collection: {},
  catchCarismochito: () => null,
  resetCollection: async () => {},
  completeCollection: noop,
  summonToken: 0,
  summon: noop,
  suppressed: false,
  suppress: () => noop,
};

const HuntContext = createContext<CarismochitoHuntValue>(DEFAULT_VALUE);

export function useCarismochitoHunt(): CarismochitoHuntValue {
  return useContext(HuntContext);
}

export function CarismochitoHuntProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const { available: huntEnabled, settled } = useCarismochitoAvailable();
  const [collection, setCollection] = useState<CarismochitoCollection>({});
  const [summonToken, setSummonToken] = useState(0);
  const [suppressCount, setSuppressCount] = useState(0);
  // La nube no se toca hasta haber leído el móvil: si no, al fusionar con una
  // colección local todavía vacía, lo que el móvil llevaba de más no se
  // subiría nunca (lo encontró el test "sube lo que este lleva de más").
  const [localLoaded, setLocalLoaded] = useState(false);

  // Fuente de verdad síncrona: dos capturas seguidas (dos toques rápidos)
  // tienen que partir cada una del resultado de la anterior, no de un
  // `collection` cerrado en un render viejo.
  const collectionRef = useRef<CarismochitoCollection>({});
  const commit = useCallback((next: CarismochitoCollection) => {
    collectionRef.current = next;
    setCollection(next);
    AsyncStorage.setItem(COLLECTION_KEY, JSON.stringify(next)).catch((err) =>
      logger.warn('[Carismochito] no se pudo guardar la colección:', err),
    );
  }, []);

  const ownerRef = useRef<string | null>(null);

  // Local al montar.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [stored, owner] = await Promise.all([
          AsyncStorage.getItem(COLLECTION_KEY),
          AsyncStorage.getItem(COLLECTION_OWNER_KEY),
        ]);
        AsyncStorage.removeItem(LEGACY_HUNT_ENABLED_KEY).catch(noop);
        if (!mounted) return;
        ownerRef.current = owner;
        const local = sanitizeCollection(stored ? JSON.parse(stored) : null);
        // Una captura hecha en el primer milisegundo no se pierde: fusionar.
        const merged = mergeCollections(local, collectionRef.current).merged;
        collectionRef.current = merged;
        setCollection(merged);
      } catch (err) {
        logger.warn('[Carismochito] colección local ilegible:', err);
      }
      if (mounted) setLocalLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  /** Con qué cuenta se está sincronizando, y si ya se juntó con su nube. */
  const cloudRef = useRef<{ uid: string; merged: boolean } | null>(null);
  /** Hidrata desde la nube y sube lo que el móvil lleve de más. */
  const mergeWithCloud = useCallback(async () => {
    const cloud = cloudRef.current;
    if (!cloud) return;
    const remote = await fetchCarismochitos(cloud.uid);
    // Si la lectura falla no se sabe cuántos hay arriba: no se sube nada.
    if (!remote || cloudRef.current !== cloud) return;
    cloud.merged = true;
    const { merged, toUpload } = mergeCollections(
      collectionRef.current,
      remote,
    );
    commit(merged);
    for (const id of toUpload) syncCarismochitoEntry(cloud.uid, id, merged[id]);
  }, [commit]);
  useEffect(() => {
    if (!uid || !localLoaded) return;
    let mounted = true;
    (async () => {
      const previous = ownerRef.current;
      if (previous !== uid) {
        try {
          if (previous) {
            // Entra otra cuenta: se aparta lo de la anterior (también lo que no
            // haya llegado a la nube) y se saca lo de esta, si lo hay.
            const mine = await AsyncStorage.getItem(parkedKey(uid))
              .then((raw) => sanitizeCollection(raw ? JSON.parse(raw) : null))
              .catch(() => ({}));
            if (!mounted) return;
            await AsyncStorage.setItem(
              parkedKey(previous),
              JSON.stringify(collectionRef.current),
            );
            if (!mounted) return;
            collectionRef.current = mine;
            setCollection(mine);
          }
          ownerRef.current = uid;
          // Las dos a la vez: la colección nunca queda a nombre de otra cuenta.
          await AsyncStorage.multiSet([
            [COLLECTION_KEY, JSON.stringify(collectionRef.current)],
            [COLLECTION_OWNER_KEY, uid],
          ]);
        } catch (err) {
          logger.warn('[Carismochito] no se pudo cambiar de cuenta:', err);
        }
        if (!mounted || ownerRef.current !== uid) return;
      }
      cloudRef.current = { uid, merged: false };
      void mergeWithCloud();
    })();
    return () => {
      mounted = false;
      cloudRef.current = null;
    };
  }, [uid, localLoaded, mergeWithCloud]);

  /**
   * Sube unas variantes. Sin haber visto aún la nube, primero se junta con
   * ella: subir «1» a ciegas borraría los que llevara desde otro móvil.
   */
  const upload = useCallback(
    (ids: string[]) => {
      const cloud = cloudRef.current;
      if (!cloud) return;
      if (!cloud.merged) {
        void mergeWithCloud();
        return;
      }
      for (const id of ids) {
        syncCarismochitoEntry(cloud.uid, id, collectionRef.current[id]);
      }
    },
    [mergeWithCloud],
  );

  const catchCarismochito = useCallback(
    (variantId: string): CatchResult | null => {
      const variant = getVariant(variantId);
      if (!variant) return null;
      const isNew = !collectionRef.current[variantId];
      const next = addCatch(collectionRef.current, variantId, Date.now());
      commit(next);
      upload([variantId]);
      trackEvent('carismochito_atrapado', {
        rareza: variant.rarity,
        nuevo: isNew,
      });
      return { variant, count: next[variantId].count, isNew };
    },
    [commit, upload],
  );

  const resetCollection = useCallback(async () => {
    commit({});
    if (uid) await clearCarismochitos(uid);
  }, [commit, uid]);

  const completeCollection = useCallback(() => {
    const now = Date.now();
    let next = collectionRef.current;
    const added: string[] = [];
    for (const v of CARISMOCHITO_VARIANTS) {
      if (next[v.id]) continue;
      next = addCatch(next, v.id, now);
      added.push(v.id);
    }
    if (added.length === 0) return;
    commit(next);
    upload(added);
  }, [commit, upload]);

  const summon = useCallback(() => setSummonToken((t) => t + 1), []);

  const suppress = useCallback(() => {
    setSuppressCount((c) => c + 1);
    let released = false;
    return () => {
      // Soltar dos veces (un efecto que se limpia dos veces) no puede dejar
      // el contador en negativo y las pantallas protegidas sin proteger.
      if (released) return;
      released = true;
      setSuppressCount((c) => Math.max(0, c - 1));
    };
  }, []);

  const value = useMemo<CarismochitoHuntValue>(
    () => ({
      ready: localLoaded && settled,
      huntEnabled,
      collection,
      catchCarismochito,
      resetCollection,
      completeCollection,
      summonToken,
      summon,
      suppressed: suppressCount > 0,
      suppress,
    }),
    [
      localLoaded,
      settled,
      huntEnabled,
      collection,
      catchCarismochito,
      resetCollection,
      completeCollection,
      summonToken,
      summon,
      suppressCount,
      suppress,
    ],
  );

  return <HuntContext.Provider value={value}>{children}</HuntContext.Provider>;
}
