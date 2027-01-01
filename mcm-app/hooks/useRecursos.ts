/**
 * La estantería de «Lecturas para seguir creciendo», EN VIVO: al darle a «me
 * gusta» o al promocionar una propuesta, todos lo ven al momento. Por eso no
 * usa `useFirebaseData` (que revalida por `updatedAt` al abrir) sino una
 * suscripción, con una copia en AsyncStorage para pintar al instante y sin
 * red.
 *
 * Una sola suscripción para toda la app (módulo): la portada de Contigo, la
 * lista y la ficha comparten los mismos datos.
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDatabase, onValue, ref } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import { RECURSOS_PATH } from '@/services/recursosService';
import {
  parseRecursos,
  splitEstanteria,
  type ReaccionesNode,
  type Recurso,
} from '@/utils/recursos';

const CACHE_KEY = '@contigo_recursos_cache';

interface Snapshot {
  items: Recurso[];
  reacciones: ReaccionesNode;
  loaded: boolean;
}

let state: Snapshot = { items: [], reacciones: {}, loaded: false };
const listeners = new Set<() => void>();
let unsubscribe: (() => void) | null = null;
let users = 0;

function emit(next: Snapshot) {
  state = next;
  listeners.forEach((l) => l());
}

function fromRaw(raw: unknown): Snapshot {
  const o = (raw && typeof raw === 'object' ? raw : {}) as {
    items?: unknown;
    reacciones?: unknown;
  };
  return {
    items: parseRecursos(o.items),
    reacciones:
      o.reacciones && typeof o.reacciones === 'object'
        ? (o.reacciones as ReaccionesNode)
        : {},
    loaded: true,
  };
}

function start() {
  if (unsubscribe) return;
  // Datos de prueba en desarrollo, como `useFirebaseData`.
  if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fixtures = require('@/utils/devFirebaseFixtures');
    const fx = fixtures.devFixtureFor(RECURSOS_PATH);
    const ms = fixtures.devFixtureDelay(RECURSOS_PATH);
    if (ms) setTimeout(() => emit(fromRaw(fx)), ms);
    else emit(fromRaw(fx));
    unsubscribe = () => {};
    return;
  }
  AsyncStorage.getItem(CACHE_KEY)
    .then((raw) => {
      if (raw && !state.loaded) emit(fromRaw(JSON.parse(raw)));
    })
    .catch(() => {});
  try {
    unsubscribe = onValue(
      ref(getDatabase(getFirebaseApp()), RECURSOS_PATH),
      (snap) => {
        const raw = snap.val();
        emit(fromRaw(raw));
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(raw ?? {})).catch(
          () => {},
        );
      },
      (e) => {
        logger.warn('[lecturas] no se ha podido leer la estantería', e);
        if (!state.loaded) emit({ ...state, loaded: true });
      },
    );
  } catch (e) {
    logger.warn('[lecturas] sin Firebase', e);
    emit({ ...state, loaded: true });
  }
}

function stop() {
  unsubscribe?.();
  unsubscribe = null;
}

export function useRecursos() {
  useEffect(() => {
    users++;
    start();
    return () => {
      users--;
      if (users === 0) stop();
    };
  }, []);
  const snap = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  const estanteria = useMemo(() => splitEstanteria(snap.items), [snap.items]);
  return {
    ...estanteria,
    all: snap.items,
    reacciones: snap.reacciones,
    loaded: snap.loaded,
    byId: (id: string) => snap.items.find((r) => r.id === id) ?? null,
  };
}
