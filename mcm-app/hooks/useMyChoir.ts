/**
 * "Mi coro": el coro que este dispositivo tiene elegido. Se guarda en
 * AsyncStorage para que solo haya que elegirlo una vez en la vida — a partir
 * de ahí, importar la playlist del domingo es un toque.
 *
 * Guardamos también el nombre para poder pintarlo sin esperar a Firebase
 * (arranque en frío, sin cobertura en el sótano de la parroquia…).
 *
 * Es UN estado para toda la app: lo que se elige en un sitio (la hoja del
 * coro, el onboarding) se ve en todos, y se lee del disco una vez, no una por
 * componente. Lo usa cada fila de la lista de canciones: con una lectura por
 * fila, cada una se pintaba dos veces al aparecer.
 */
import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';
import { isChoirId } from '@/utils/choirIds';

const STORAGE_KEY = '@mcm_my_choir_v1';

export interface MyChoir {
  id: string;
  name: string;
}

interface MyChoirState {
  choir: MyChoir | null;
  isHydrated: boolean;
}

const EMPTY: MyChoirState = { choir: null, isHydrated: false };
let state = EMPTY;
const listeners = new Set<() => void>();
/** Sube al elegir coro: una lectura del disco empezada antes ya no vale. */
let epoch = 0;

function publish(next: MyChoirState) {
  state = next;
  listeners.forEach((l) => l());
}

function parse(raw: string | null): MyChoir | null {
  if (!raw) return null;
  const parsed = JSON.parse(raw) as MyChoir;
  if (!parsed?.id || !isChoirId(parsed.id)) return null;
  return { id: parsed.id, name: parsed.name || parsed.id };
}

async function hydrate() {
  const mine = ++epoch;
  let choir: MyChoir | null = null;
  try {
    choir = parse(await AsyncStorage.getItem(STORAGE_KEY));
  } catch (e) {
    logger.error('my choir restore error', e);
  }
  if (mine === epoch) publish({ choir, isHydrated: true });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Se relee solo cuando no lo miraba nadie. Lo que había sigue a la vista
  // mientras tanto: vaciarlo haría parpadear el coro al cambiar de pantalla.
  if (listeners.size === 1) void hydrate();
  return () => {
    listeners.delete(listener);
  };
}

const getState = () => state;
const getServerState = () => EMPTY;

export function useMyChoir() {
  const { choir, isHydrated } = useSyncExternalStore(
    subscribe,
    getState,
    getServerState,
  );

  const setChoir = useCallback((next: MyChoir | null) => {
    epoch += 1;
    if (next) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    } else {
      AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    }
    publish({ choir: next, isHydrated: true });
  }, []);

  return { choir, setChoir, isHydrated };
}
